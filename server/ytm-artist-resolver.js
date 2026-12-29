// ytm-artist-resolver.js - Direct YouTube Music InnerTube (WEB_REMIX) artist release resolver
// Resolves @handle and /channel/UC... URLs to strictly canonical https://music.youtube.com/browse/MPREb_<ID> URLs.

export const YTM_ARTIST_HANDLE_RE = /^\/(@[^/]+)(?:\/.*)?$/;
export const YTM_ARTIST_CHANNEL_RE = /^\/channel\/(UC[A-Za-z0-9_-]+)(?:\/.*)?$/;
export const YTM_RELEASE_MPREB_ID_RE = /^MPREb_[A-Za-z0-9_-]+$/;
export const CANONICAL_MPREB_URL_RE = /^https:\/\/music\.youtube\.com\/browse\/MPREb_[A-Za-z0-9_-]+$/;
export const YTM_VARIANT_TITLE_RE = /\b(sped up|slowed|reverb|instrumental|acapella|remix|live|karaoke)\b/i;

export const ALLOWED_ARTIST_SCOPES = new Set(['all', 'albums', 'singles']);

const YTM_INNERTUBE_CLIENT_NAME = 'WEB_REMIX';
const YTM_INNERTUBE_CLIENT_VERSION = '1.20261201.01.00';
const YTM_INNERTUBE_RESOLVE_URL = 'https://music.youtube.com/youtubei/v1/navigation/resolve_url?prettyPrint=false';
const YTM_INNERTUBE_BROWSE_URL = 'https://music.youtube.com/youtubei/v1/browse?prettyPrint=false';

export function normalizeArtistScope(rawScope) {
  const norm = String(rawScope || 'all').trim().toLowerCase();
  return ALLOWED_ARTIST_SCOPES.has(norm) ? norm : 'all';
}

export function normalizeExcludeVariants(rawVal) {
  if (rawVal === undefined || rawVal === null || rawVal === '') return true;
  if (rawVal === false || rawVal === 'false' || rawVal === '0' || rawVal === 0) return false;
  return Boolean(rawVal);
}

/**
 * Detect a YouTube Music artist URL (music.youtube.com/@... or music.youtube.com/channel/UC...)
 * and normalize it to its clean canonical base artist URL (stripping sub-tabs & query params).
 * Returns null if the URL is not a YouTube Music artist URL.
 */
export function normalizeYtmArtistUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  if (parsed.hostname.toLowerCase() !== 'music.youtube.com') return null;

  const handleMatch = parsed.pathname.match(YTM_ARTIST_HANDLE_RE);
  if (handleMatch && handleMatch[1].length > 1) {
    return `https://music.youtube.com/${handleMatch[1]}`;
  }

  const channelMatch = parsed.pathname.match(YTM_ARTIST_CHANNEL_RE);
  if (channelMatch) {
    return `https://music.youtube.com/channel/${channelMatch[1]}`;
  }

  return null;
}

export function isYtmArtistUrl(rawUrl) {
  return normalizeYtmArtistUrl(rawUrl) !== null;
}

export function isCanonicalMprebUrl(url) {
  return CANONICAL_MPREB_URL_RE.test(String(url || ''));
}

export function isVariantReleaseTitle(title) {
  return YTM_VARIANT_TITLE_RE.test(String(title || ''));
}

/**
 * Match YouTube Music artist release shelf headers based on `artistScope`:
 *   - "albums":  only "Albums"
 *   - "singles": only "Singles" / "Singles & EPs"
 *   - "all":     both "Albums" and "Singles" / "Singles & EPs"
 */
export function isYtmReleaseShelfTitle(title, artistScope = 'all') {
  const scope = normalizeArtistScope(artistScope);
  const norm = String(title || '').trim().toLowerCase();
  const isAlbums = norm === 'albums';
  const isSingles = norm === 'singles' || norm === 'singles & eps';

  if (scope === 'albums') return isAlbums;
  if (scope === 'singles') return isSingles;
  return isAlbums || isSingles;
}

function buildYtmInnerTubeContext() {
  return {
    client: {
      clientName: YTM_INNERTUBE_CLIENT_NAME,
      clientVersion: YTM_INNERTUBE_CLIENT_VERSION,
      hl: 'en',
      gl: 'US',
    },
  };
}

function buildYtmInnerTubeHeaders() {
  return {
    'Content-Type': 'application/json',
    'X-YouTube-Client-Name': '67',
    'X-YouTube-Client-Version': YTM_INNERTUBE_CLIENT_VERSION,
    Origin: 'https://music.youtube.com',
    Referer: 'https://music.youtube.com/',
    'User-Agent':
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  };
}

async function postYtmInnerTube(endpointUrl, payload, { fetchImpl = fetch, timeoutMs = 20000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(endpointUrl, {
      method: 'POST',
      headers: buildYtmInnerTubeHeaders(),
      body: JSON.stringify({
        context: buildYtmInnerTubeContext(),
        ...payload,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`YouTube Music InnerTube request failed with HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error(`YouTube Music InnerTube request timed out after ${Math.round(timeoutMs / 1000)}s`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function getRunsText(textObj) {
  if (!textObj || typeof textObj !== 'object') return '';
  if (typeof textObj.simpleText === 'string') return textObj.simpleText.trim();
  if (Array.isArray(textObj.runs)) {
    return textObj.runs.map((r) => String(r?.text || '')).join('').trim();
  }
  return '';
}

function extractMprebItemFromTwoRow(item) {
  const renderer = item?.musicTwoRowItemRenderer;
  if (!renderer || typeof renderer !== 'object') return null;
  const browseEp = renderer.navigationEndpoint?.browseEndpoint;
  const browseId = String(browseEp?.browseId || '').trim();
  if (!YTM_RELEASE_MPREB_ID_RE.test(browseId)) return null;
  const pageType =
    browseEp?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType || '';
  if (pageType !== 'MUSIC_PAGE_TYPE_ALBUM') return null;
  const title = getRunsText(renderer.title);
  return { browseId, title };
}

function getBrowseSections(browseJson) {
  const tabs = browseJson?.contents?.singleColumnBrowseResultsRenderer?.tabs;
  if (!Array.isArray(tabs) || tabs.length === 0) return [];
  const contents = tabs[0]?.tabRenderer?.content?.sectionListRenderer?.contents;
  return Array.isArray(contents) ? contents : [];
}

/**
 * Extract matching carousel shelves from an artist browse response filtered by `artistScope`.
 */
export function extractArtistReleaseShelvesFromBrowse(browseJson, { artistScope = 'all' } = {}) {
  const scope = normalizeArtistScope(artistScope);
  const sections = getBrowseSections(browseJson);
  const shelves = [];

  for (const section of sections) {
    const carousel = section?.musicCarouselShelfRenderer;
    if (!carousel || typeof carousel !== 'object') continue;
    const header = carousel.header?.musicCarouselShelfBasicHeaderRenderer;
    const title = getRunsText(header?.title);
    if (!isYtmReleaseShelfTitle(title, scope)) continue;

    const inlineItems = [];
    const contents = Array.isArray(carousel.contents) ? carousel.contents : [];
    for (const item of contents) {
      const parsed = extractMprebItemFromTwoRow(item);
      if (parsed) inlineItems.push(parsed);
    }

    const moreEp =
      header?.moreContentButton?.buttonRenderer?.navigationEndpoint?.browseEndpoint ||
      header?.title?.runs?.[0]?.navigationEndpoint?.browseEndpoint ||
      null;
    const moreBrowseId = String(moreEp?.browseId || '').trim();
    const moreParams = String(moreEp?.params || '').trim();

    shelves.push({
      title,
      inlineItems,
      inlineIds: inlineItems.map((it) => it.browseId),
      moreEndpoint: moreBrowseId && moreParams ? { browseId: moreBrowseId, params: moreParams } : null,
    });
  }

  return shelves;
}

/**
 * Extract MPREb_ release items (`{ browseId, title }`) from a `moreContentButton` `gridRenderer` browse response.
 */
export function extractMprebItemsFromGridBrowse(gridBrowseJson) {
  const sections = getBrowseSections(gridBrowseJson);
  const items = [];
  let nextContinuation = null;

  for (const section of sections) {
    const grid = section?.gridRenderer;
    if (!grid || typeof grid !== 'object') continue;
    const gridItems = Array.isArray(grid.items) ? grid.items : [];
    for (const item of gridItems) {
      const parsed = extractMprebItemFromTwoRow(item);
      if (parsed) items.push(parsed);
    }
    const cont = grid.continuations?.[0]?.nextContinuationData?.continuation;
    if (typeof cont === 'string' && cont.trim()) {
      nextContinuation = cont.trim();
    }
  }

  const gridCont = gridBrowseJson?.continuationContents?.gridContinuation;
  if (gridCont && typeof gridCont === 'object') {
    const contItems = Array.isArray(gridCont.items) ? gridCont.items : [];
    for (const item of contItems) {
      const parsed = extractMprebItemFromTwoRow(item);
      if (parsed) items.push(parsed);
    }
    const cont = gridCont.continuations?.[0]?.nextContinuationData?.continuation;
    if (typeof cont === 'string' && cont.trim()) {
      nextContinuation = cont.trim();
    }
  }

  return { items, ids: items.map((it) => it.browseId), nextContinuation };
}

/**
 * Resolve a YouTube Music `@handle` or `/channel/UC...` URL via InnerTube `resolve_url`
 * to its canonical `UC...` channel `browseId`.
 */
export async function resolveYtmArtistChannelId(artistUrl, { fetchImpl = fetch } = {}) {
  const normalizedUrl = normalizeYtmArtistUrl(artistUrl);
  if (!normalizedUrl) {
    throw new Error(`Not a valid YouTube Music artist URL: ${artistUrl}`);
  }

  const resolved = await postYtmInnerTube(
    YTM_INNERTUBE_RESOLVE_URL,
    { url: normalizedUrl },
    { fetchImpl }
  );
  const resolvedId = String(resolved?.endpoint?.browseEndpoint?.browseId || '').trim();
  if (/^UC[A-Za-z0-9_-]+$/.test(resolvedId)) {
    return resolvedId;
  }

  const parsed = new URL(normalizedUrl);
  const channelMatch = parsed.pathname.match(YTM_ARTIST_CHANNEL_RE);
  if (channelMatch) {
    return channelMatch[1];
  }

  throw new Error(`Could not resolve YouTube Music channel ID for artist URL: ${normalizedUrl}`);
}

/**
 * Resolve a YouTube Music artist URL into canonical `https://music.youtube.com/browse/MPREb_<ID>`
 * release URLs via direct YouTube Music InnerTube (`WEB_REMIX`) API calls.
 *
 * Options:
 *   - artistScope: "all" | "albums" | "singles" (default "all")
 *   - excludeVariants: boolean (default true) — skips sped up, slowed, reverb, instrumental, acapella, remix, live, karaoke
 */
export async function resolveArtistReleases(
  artistUrl,
  { artistScope = 'all', excludeVariants = true, fetchImpl = fetch } = {}
) {
  const normalizedUrl = normalizeYtmArtistUrl(artistUrl);
  if (!normalizedUrl) {
    throw new Error(`Not a valid YouTube Music artist URL: ${artistUrl}`);
  }

  const scope = normalizeArtistScope(artistScope);
  const skipVariants = normalizeExcludeVariants(excludeVariants);

  const channelId = await resolveYtmArtistChannelId(normalizedUrl, { fetchImpl });
  const artistBrowse = await postYtmInnerTube(
    YTM_INNERTUBE_BROWSE_URL,
    { browseId: channelId },
    { fetchImpl }
  );

  const artistTitle =
    getRunsText(artistBrowse?.header?.musicImmersiveHeaderRenderer?.title) ||
    getRunsText(artistBrowse?.header?.musicVisualHeaderRenderer?.title) ||
    getRunsText(artistBrowse?.header?.musicHeaderRenderer?.title) ||
    '';

  const shelves = extractArtistReleaseShelvesFromBrowse(artistBrowse, { artistScope: scope });
  const seenIds = new Set();
  const seenSkippedIds = new Set();
  const releaseUrls = [];
  let skippedVariants = 0;

  const addItem = ({ browseId, title }) => {
    const id = String(browseId || '').trim();
    if (!YTM_RELEASE_MPREB_ID_RE.test(id)) return;
    if (seenIds.has(id) || seenSkippedIds.has(id)) return;

    if (skipVariants && isVariantReleaseTitle(title)) {
      seenSkippedIds.add(id);
      skippedVariants += 1;
      return;
    }

    const canonicalUrl = `https://music.youtube.com/browse/${id}`;
    if (!CANONICAL_MPREB_URL_RE.test(canonicalUrl)) {
      throw new Error(`Rejected non-canonical artist release URL: ${canonicalUrl}`);
    }
    seenIds.add(id);
    releaseUrls.push(canonicalUrl);
  };

  for (const shelf of shelves) {
    if (shelf.moreEndpoint) {
      const gridJson = await postYtmInnerTube(
        YTM_INNERTUBE_BROWSE_URL,
        {
          browseId: shelf.moreEndpoint.browseId,
          params: shelf.moreEndpoint.params,
        },
        { fetchImpl }
      );
      let { items, nextContinuation } = extractMprebItemsFromGridBrowse(gridJson);
      for (const it of items) addItem(it);

      let pageGuard = 0;
      while (nextContinuation && pageGuard < 10) {
        pageGuard += 1;
        const contJson = await postYtmInnerTube(
          `${YTM_INNERTUBE_BROWSE_URL}&ctoken=${encodeURIComponent(nextContinuation)}&continuation=${encodeURIComponent(nextContinuation)}`,
          { continuation: nextContinuation },
          { fetchImpl }
        );
        const next = extractMprebItemsFromGridBrowse(contJson);
        for (const it of next.items) addItem(it);
        nextContinuation = next.nextContinuation;
      }

      for (const it of shelf.inlineItems) addItem(it);
    } else {
      for (const it of shelf.inlineItems) addItem(it);
    }
  }

  if (releaseUrls.length === 0) {
    throw new Error(
      `No matching MPREb_ releases found for artist URL (${scope}${skipVariants ? ', variants excluded' : ''}): ${normalizedUrl}`
    );
  }

  return {
    artistUrl: normalizedUrl,
    channelId,
    artistTitle,
    artistScope: scope,
    excludeVariants: skipVariants,
    skippedVariants,
    releaseUrls,
  };
}

export { resolveArtistReleases as expandYtmArtistReleases };

// ============================================================================
// MusicBrainz Artist ID Disambiguation (resolves same-name artist collisions)
// ============================================================================
export const MBID_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MB_API_BASE = 'https://musicbrainz.org/ws/2';
const MB_USER_AGENT = 'PlenripAudio/1.0 (https://github.com/PlanRift/Player)';

const mbArtistCache = new Map();
let mbLastRequestAt = 0;

export function normalizeTitleForMatch(str) {
  return String(str || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s*[\(\[【（][^)\]】）]*(?:official|video|audio|lyric|mv|ver\.?|version|deluxe|remaster|explicit|clean|feat\.?|ft\.?)[^)\]】）]*[\)\]】）]/gi, ' ')
    .replace(/[\s\-–—_.,!?'":;()\[\]{}「」『』【】・/\\|]+/g, ' ')
    .trim();
}

function escapeMbLucene(str) {
  return String(str || '').replace(/([+\-&|!(){}[\]^"~*?:\\/])/g, '\\$1').trim();
}

async function fetchMusicBrainzJson(url, { fetchImpl = fetch, timeoutMs = 10000 } = {}) {
  if (fetchImpl === fetch) {
    const waitMs = Math.max(0, 1100 - (Date.now() - mbLastRequestAt));
    if (waitMs > 0) {
      await new Promise((r) => setTimeout(r, waitMs));
    }
    mbLastRequestAt = Date.now();
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': MB_USER_AGENT,
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function scoreMusicBrainzArtistCandidate(item, { artist, album = '', title = '' }) {
  if (!item || typeof item !== 'object') return null;
  const normArtist = normalizeTitleForMatch(artist);
  const normAlbum = normalizeTitleForMatch(album);
  const normTitle = normalizeTitleForMatch(title);
  if (!normArtist) return null;

  const credits = Array.isArray(item['artist-credit']) ? item['artist-credit'] : [];
  let matchedArtistId = null;
  let artistScore = 0;

  for (const ac of credits) {
    const mbArtist = ac?.artist;
    const id = String(mbArtist?.id || '').trim();
    if (!MBID_UUID_RE.test(id)) continue;

    const creditName = normalizeTitleForMatch(ac?.name || '');
    const canonicalName = normalizeTitleForMatch(mbArtist?.name || '');
    const sortName = normalizeTitleForMatch(mbArtist?.['sort-name'] || '');

    if (creditName === normArtist || canonicalName === normArtist) {
      matchedArtistId = id;
      artistScore = 60;
      break;
    }
    if (
      sortName === normArtist ||
      (creditName && (creditName.includes(normArtist) || normArtist.includes(creditName))) ||
      (canonicalName && (canonicalName.includes(normArtist) || normArtist.includes(canonicalName)))
    ) {
      if (artistScore < 35) {
        matchedArtistId = id;
        artistScore = 35;
      }
    }
  }

  if (!matchedArtistId) return null;

  const itemTitle = normalizeTitleForMatch(item.title || '');
  let titleScore = 0;
  if (normTitle && itemTitle) {
    if (itemTitle === normTitle) titleScore = Math.max(titleScore, 55);
    else if (itemTitle.includes(normTitle) || normTitle.includes(itemTitle)) titleScore = Math.max(titleScore, 30);
  }
  if (normAlbum && itemTitle) {
    if (itemTitle === normAlbum) titleScore = Math.max(titleScore, 55);
    else if (itemTitle.includes(normAlbum) || normAlbum.includes(itemTitle)) titleScore = Math.max(titleScore, 30);
  }

  if (normAlbum && Array.isArray(item.releases)) {
    for (const rel of item.releases) {
      const relTitle = normalizeTitleForMatch(rel?.title || '');
      if (relTitle && relTitle === normAlbum) {
        titleScore += 35;
        break;
      }
      if (relTitle && (relTitle.includes(normAlbum) || normAlbum.includes(relTitle))) {
        titleScore += 18;
        break;
      }
    }
  }

  if (titleScore === 0) return null;

  const mbApiScore = Math.max(0, Math.min(100, Number(item.score) || 0));
  return {
    mbid: matchedArtistId,
    score: artistScore + titleScore + Math.round(mbApiScore * 0.2),
  };
}

export async function lookupMusicBrainzArtistId(
  { artist = '', album = '', title = '', channelId = '', cache = null, fetchImpl = fetch } = {}
) {
  const cleanArtist = String(artist || '').trim();
  const cleanAlbum = String(album || '').trim();
  const cleanTitle = String(title || '').trim();
  const cleanChannelId = String(channelId || '').trim();

  if (!cleanArtist || (!cleanAlbum && !cleanTitle)) return null;

  const normArtist = normalizeTitleForMatch(cleanArtist);
  const normAlbum = normalizeTitleForMatch(cleanAlbum);
  const normTitle = normalizeTitleForMatch(cleanTitle);

  const channelKey = cleanChannelId ? `ch:${cleanChannelId}` : '';
  const releaseKey = `art:${normArtist}|alb:${normAlbum || normTitle}`;

  if (channelKey && cache?.has(channelKey)) return cache.get(channelKey);
  if (cache?.has(releaseKey)) return cache.get(releaseKey);
  if (channelKey && mbArtistCache.has(channelKey)) return mbArtistCache.get(channelKey);
  if (mbArtistCache.has(releaseKey)) return mbArtistCache.get(releaseKey);

  let best = null;
  const considerItems = (items) => {
    if (!Array.isArray(items)) return;
    for (const item of items) {
      const scored = scoreMusicBrainzArtistCandidate(item, {
        artist: cleanArtist,
        album: cleanAlbum,
        title: cleanTitle,
      });
      if (scored && (!best || scored.score > best.score)) {
        best = scored;
      }
    }
  };

  if (cleanAlbum) {
    const q = `release:"${escapeMbLucene(cleanAlbum)}" AND artist:"${escapeMbLucene(cleanArtist)}"`;
    const data = await fetchMusicBrainzJson(
      `${MB_API_BASE}/release/?query=${encodeURIComponent(q)}&fmt=json&limit=8`,
      { fetchImpl }
    );
    considerItems(data?.releases);
  }

  if ((!best || best.score < 110) && cleanTitle) {
    const q = `recording:"${escapeMbLucene(cleanTitle)}" AND artist:"${escapeMbLucene(cleanArtist)}"`;
    const data = await fetchMusicBrainzJson(
      `${MB_API_BASE}/recording/?query=${encodeURIComponent(q)}&fmt=json&limit=8`,
      { fetchImpl }
    );
    considerItems(data?.recordings);
  }

  const resolvedMbid = best && MBID_UUID_RE.test(best.mbid) ? best.mbid : null;
  if (resolvedMbid) {
    if (channelKey) {
      mbArtistCache.set(channelKey, resolvedMbid);
      cache?.set(channelKey, resolvedMbid);
    }
    mbArtistCache.set(releaseKey, resolvedMbid);
    cache?.set(releaseKey, resolvedMbid);
  }
  return resolvedMbid;
}
