// server/discord-bot-rpc.js
// Zero-dependency Node.js ESM helper endpoints for Plenrip Audio's
// zero-standalone-app Discord Rich Presence (Photon OAuth2 PKCE + Gateway v10 architecture).
//
// Endpoints handled (must run BEFORE the /api/* lyrics-relay proxy in server/serve.js):
//   GET  /api/discord/health
//   GET  /api/discord/cover-lookup?title=...&artist=...&album=...
//   GET  /api/cover/lookup?title=...&artist=...&album=...  (Photon-compatible alias)
//   GET  /api/discord/app-info?appId=...
//   POST /api/discord/external-assets

const COVER_CACHE_MAX = 512;
const POSITIVE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const NEGATIVE_TTL_MS = 15 * 60 * 1000;     // 15 minutes
const LOOKUP_TIMEOUT_MS = 4000;
const CJK_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/;

const coverCache = new Map(); // key -> { url: string | null, source: string | null, expiresAt: number }
const appInfoCache = new Map(); // appId -> { data, expiresAt }

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKC')
    .replace(/\((?:feat\.?|ft\.?|featuring|deluxe|remaster(?:ed)?|live|bonus track|expanded|edition|ver\.?|version|radio edit)[^)]*\)/gi, ' ')
    .replace(/\[(?:feat\.?|ft\.?|featuring|deluxe|remaster(?:ed)?|live|bonus track|expanded|edition)[^\]]*\]/gi, ' ')
    .replace(/\b(?:feat\.?|ft\.?|featuring)\s+.+$/i, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenOverlapScore(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.includes(b) || b.includes(a)) return 0.85;
  const setA = new Set(a.split(' ').filter(Boolean));
  const setB = new Set(b.split(' ').filter(Boolean));
  if (setA.size === 0 || setB.size === 0) return 0;
  let hits = 0;
  for (const tok of setA) {
    if (setB.has(tok)) hits += 1;
  }
  return hits / Math.max(setA.size, setB.size);
}

function scoreCandidate(query, candidate) {
  const qArtist = normalizeText(query.artist);
  const qAlbum = normalizeText(query.album);
  const qTitle = normalizeText(query.title);

  const cArtist = normalizeText(candidate.artist);
  const cAlbum = normalizeText(candidate.album);
  const cTitle = normalizeText(candidate.title);

  let score = 0;
  if (qArtist && cArtist) {
    const artistSim = tokenOverlapScore(qArtist, cArtist);
    score += artistSim * 50;
  } else if (!qArtist) {
    score += 20;
  }

  const albumSim = qAlbum && cAlbum ? tokenOverlapScore(qAlbum, cAlbum) : 0;
  const titleSim = qTitle && cTitle ? tokenOverlapScore(qTitle, cTitle) : 0;

  if (qAlbum && qTitle) {
    score += Math.max(albumSim * 45 + titleSim * 15, titleSim * 45 + albumSim * 15);
  } else if (qAlbum) {
    score += albumSim * 55;
  } else if (qTitle) {
    score += titleSim * 55;
  }

  return Math.round(score);
}

function setLruCache(map, key, entry, maxSize) {
  if (map.has(key)) map.delete(key);
  map.set(key, entry);
  while (map.size > maxSize) {
    const oldestKey = map.keys().next().value;
    map.delete(oldestKey);
  }
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = LOOKUP_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function searchDeezerCover({ title, artist, album }) {
  const parts = [];
  if (artist) parts.push(`artist:"${artist}"`);
  if (album) parts.push(`album:"${album}"`);
  else if (title) parts.push(`track:"${title}"`);
  const strictQ = parts.join(' ').trim();
  const looseQ = [artist, album || title].filter(Boolean).join(' ').trim();

  const queries = [strictQ, looseQ].filter(Boolean);
  let best = null;

  for (const q of queries) {
    const data = await fetchJsonWithTimeout(
      `https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=6`
    );
    const items = Array.isArray(data?.data) ? data.data : [];
    for (const item of items) {
      const cover =
        item?.album?.cover_big ||
        item?.album?.cover_xl ||
        item?.album?.cover_medium ||
        item?.album?.cover ||
        null;
      if (!cover || !/^https?:\/\//i.test(cover)) continue;
      const score = scoreCandidate(
        { title, artist, album },
        {
          title: item?.title || '',
          artist: item?.artist?.name || '',
          album: item?.album?.title || '',
        }
      );
      if (!best || score > best.score) {
        best = { url: cover, score, source: 'deezer' };
      }
    }
    if (best && best.score >= 80) break;
  }

  return best;
}

async function searchItunesCover({ title, artist, album }) {
  const term = [artist, album || title].filter(Boolean).join(' ').trim();
  if (!term) return null;
  const hasCjk = CJK_REGEX.test(`${artist} ${album} ${title}`);
  const country = hasCjk ? 'JP' : 'US';
  const entity = album ? 'album' : 'song';

  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=${entity}&country=${country}&limit=6`;
  const data = await fetchJsonWithTimeout(url);
  let items = Array.isArray(data?.results) ? data.results : [];

  // Fallback to US song search if JP/album search returned nothing
  if (items.length === 0 && (country === 'JP' || entity === 'album')) {
    const fallbackUrl = `https://itunes.apple.com/search?term=${encodeURIComponent([artist, title || album].filter(Boolean).join(' '))}&media=music&entity=song&country=US&limit=6`;
    const fb = await fetchJsonWithTimeout(fallbackUrl);
    items = Array.isArray(fb?.results) ? fb.results : [];
  }

  let best = null;
  for (const item of items) {
    const rawArt = item?.artworkUrl100 || item?.artworkUrl60 || '';
    if (!rawArt) continue;
    const upgraded = rawArt.replace(/\d+x\d+bb\./i, '512x512bb.');
    const score = scoreCandidate(
      { title, artist, album },
      {
        title: item?.trackName || item?.collectionName || '',
        artist: item?.artistName || '',
        album: item?.collectionName || '',
      }
    );
    if (!best || score > best.score) {
      best = { url: upgraded, score, source: 'itunes' };
    }
  }
  return best;
}

async function lookupCoverArt({ title = '', artist = '', album = '' }) {
  const cleanTitle = String(title || '').trim();
  const cleanArtist = String(artist || '').trim();
  const cleanAlbum = String(album || '').trim();
  if (!cleanTitle && !cleanArtist && !cleanAlbum) {
    return { url: null, source: null, cached: false };
  }

  const cacheKey = `${normalizeText(cleanArtist)}|${normalizeText(cleanAlbum)}|${normalizeText(cleanTitle)}`;
  const now = Date.now();
  const cached = coverCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return { url: cached.url, source: cached.source, cached: true };
  }

  const [deezer, itunes] = await Promise.all([
    searchDeezerCover({ title: cleanTitle, artist: cleanArtist, album: cleanAlbum }),
    searchItunesCover({ title: cleanTitle, artist: cleanArtist, album: cleanAlbum }),
  ]);

  const candidates = [deezer, itunes].filter(Boolean).sort((a, b) => b.score - a.score);
  const winner = candidates[0] && candidates[0].score >= 65 ? candidates[0] : null;

  const entry = {
    url: winner ? winner.url : null,
    source: winner ? winner.source : null,
    expiresAt: now + (winner ? POSITIVE_TTL_MS : NEGATIVE_TTL_MS),
  };
  setLruCache(coverCache, cacheKey, entry, COVER_CACHE_MAX);
  return { url: entry.url, source: entry.source, cached: false };
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Body too large'));
        req.destroy();
        return;
      }
      raw += chunk.toString('utf8');
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

export function handleDiscordRoutes(req, res, pathname, rawUrl) {
  if (pathname === '/api/discord/health' && req.method === 'GET') {
    sendJson(res, 200, {
      ok: true,
      service: 'plenrip-discord-rpc',
      mode: 'direct-oauth2-gateway-v10',
      coverCacheSize: coverCache.size,
    });
    return true;
  }

  if ((pathname === '/api/discord/cover-lookup' || pathname === '/api/cover/lookup') && req.method === 'GET') {
    const parsed = new URL(rawUrl, 'http://localhost');
    const title = parsed.searchParams.get('title') || '';
    const artist = parsed.searchParams.get('artist') || '';
    const album = parsed.searchParams.get('album') || '';

    lookupCoverArt({ title, artist, album })
      .then((result) => sendJson(res, 200, result))
      .catch(() => sendJson(res, 200, { url: null, source: null, cached: false }));
    return true;
  }

  if (pathname === '/api/discord/app-info' && req.method === 'GET') {
    const parsed = new URL(rawUrl, 'http://localhost');
    const appId = String(parsed.searchParams.get('appId') || '').trim();
    if (!/^\d{17,22}$/.test(appId)) {
      sendJson(res, 400, { error: 'invalid_app_id' });
      return true;
    }

    const now = Date.now();
    const cached = appInfoCache.get(appId);
    if (cached && cached.expiresAt > now) {
      sendJson(res, 200, cached.data);
      return true;
    }

    fetchJsonWithTimeout(`https://discord.com/api/v10/oauth2/applications/${appId}/rpc`, {}, 4000)
      .then((data) => {
        if (!data || !data.id) {
          sendJson(res, 404, { error: 'app_not_found' });
          return;
        }
        const info = {
          id: String(data.id),
          name: String(data.name || ''),
          icon: data.icon ? `https://cdn.discordapp.com/app-icons/${data.id}/${data.icon}.png?size=128` : null,
        };
        setLruCache(appInfoCache, appId, { data: info, expiresAt: now + POSITIVE_TTL_MS }, 64);
        sendJson(res, 200, info);
      })
      .catch(() => sendJson(res, 502, { error: 'discord_unreachable' }));
    return true;
  }

  if (pathname === '/api/discord/external-assets' && req.method === 'POST') {
    const authHeader = String(req.headers.authorization || '').trim();
    if (!authHeader.startsWith('Bearer ')) {
      sendJson(res, 401, { error: 'missing_bearer_token' });
      return true;
    }

    readJsonBody(req)
      .then(async (body) => {
        const appId = String(body?.appId || '').trim();
        const urls = Array.isArray(body?.urls)
          ? body.urls.filter((u) => typeof u === 'string' && /^https?:\/\//i.test(u)).slice(0, 2)
          : [];
        if (!/^\d{17,22}$/.test(appId) || urls.length === 0) {
          sendJson(res, 400, { error: 'invalid_payload' });
          return;
        }
        const upstream = await fetch(`https://discord.com/api/v10/applications/${appId}/external-assets`, {
          method: 'POST',
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ urls }),
          signal: AbortSignal.timeout(5000),
        });
        const text = await upstream.text();
        res.writeHead(upstream.status, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(text);
      })
      .catch((err) => {
        sendJson(res, 502, { error: 'external_assets_failed', message: String(err?.message || err) });
      });
    return true;
  }

  return false;
}
