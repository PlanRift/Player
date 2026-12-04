// server/history-store.js
// Zero-dependency Node.js ESM per-user server-side Listening History & Summary store.
// Stores one flat JSON file per sanitized username under server/data/history/<username>.json.
//
// Endpoints:
//   POST /api/history                  -> log a play with 60s same-track deduplication
//   GET  /api/history?username=<user>  -> return chronological history + pre-computed summary stats
//   POST /api/history/sync             -> bulk bidirectional merge (used to migrate existing local plays)
//   GET  /api/history/health           -> health & poller status
//
// Optional background poller:
//   Polls Navidrome getNowPlaying.view every 30s when NAVIDROME_URL / VITE_NAVIDROME_URL +
//   credentials are configured in process.env or project .env, capturing plays from third-party
//   Subsonic clients into each listener's <username>.json with the same 60s dedupe guard.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
export const HISTORY_DIR = path.resolve(__dirname, 'data', 'history');

const DEDUPE_WINDOW_MS = 60 * 1000;
const MAX_EVENTS_PER_USER = 25000;
const MAX_BODY_BYTES = 4 * 1024 * 1024;
const POLLER_INTERVAL_MS = 30 * 1000;

const VALID_END_REASONS = new Set(['completed', 'next', 'prev', 'select', 'pause-abandon', 'error']);
const VALID_SOURCES = new Set([
  'web',
  'now-playing-poller',
  'home',
  'queue',
  'search',
  'album',
  'playlist',
  'artists',
  'songs',
  'radio',
  'other',
]);

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

export function sanitizeUsername(raw) {
  const trimmed = String(raw || '').trim().toLowerCase();
  if (!trimmed) return '';
  const safe = trimmed.replace(/[^a-z0-9._-]/g, '_').replace(/^\.+/, '').slice(0, 48);
  const hash = crypto.createHash('sha1').update(trimmed).digest('hex').slice(0, 8);
  return safe && safe === trimmed ? safe : `${safe || 'user'}_${hash}`;
}

export function userHistoryFilePath(username) {
  const safe = sanitizeUsername(username);
  if (!safe) return '';
  return path.join(HISTORY_DIR, `${safe}.json`);
}

function sanitizeTrack(rawTrack, fallback = {}) {
  const t = rawTrack && typeof rawTrack === 'object' ? rawTrack : {};
  const id = String(t.id ?? fallback.songId ?? fallback.id ?? '').trim().slice(0, 160);
  if (!id) return null;

  const duration = Math.max(
    0,
    Number.isFinite(Number(t.duration))
      ? Number(t.duration)
      : Number.isFinite(Number(fallback.duration))
        ? Number(fallback.duration)
        : 0
  );

  return {
    id,
    title: String(t.title ?? fallback.title ?? '').trim().slice(0, 300),
    artist: String(t.artist ?? fallback.artist ?? '').trim().slice(0, 300),
    album: String(t.album ?? fallback.album ?? '').trim().slice(0, 300),
    albumId: String(t.albumId ?? fallback.albumId ?? '').trim().slice(0, 160),
    artistId: String(t.artistId ?? fallback.artistId ?? '').trim().slice(0, 160),
    coverArt: String(t.coverArt ?? fallback.coverArt ?? t.albumId ?? fallback.albumId ?? '').trim().slice(0, 160),
    duration,
  };
}

function sanitizeHistoryEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const track = sanitizeTrack(raw.track, raw);
  const songId = track?.id || String(raw.songId || '').trim().slice(0, 160);
  if (!songId) return null;

  const rawPlayedAt = raw.playedAt ?? raw.startedAt;
  const playedAt = Number.isFinite(Number(rawPlayedAt)) && Number(rawPlayedAt) > 0
    ? Math.round(Number(rawPlayedAt))
    : Date.now();

  const duration = Math.max(
    0,
    Number.isFinite(Number(raw.duration))
      ? Number(raw.duration)
      : track?.duration || 0
  );

  const defaultListened = duration > 0 ? Math.min(duration, Math.max(30, Math.round(duration * 0.5))) : 30;
  const listenedSeconds = Number.isFinite(Number(raw.listenedSeconds))
    ? Math.max(0, Number(raw.listenedSeconds))
    : defaultListened;

  const endPosition = Number.isFinite(Number(raw.endPosition))
    ? Math.max(0, Number(raw.endPosition))
    : listenedSeconds;

  const id = String(raw.id || `${songId}:${playedAt}`).trim().slice(0, 180);

  const entry = {
    id,
    songId,
    startedAt: playedAt,
    playedAt,
    listenedSeconds,
    endPosition,
    endReason: VALID_END_REASONS.has(raw.endReason) ? raw.endReason : 'completed',
    source: VALID_SOURCES.has(raw.source) ? raw.source : 'web',
    starredAtStart: Boolean(raw.starredAtStart),
    duration,
  };

  if (track?.artistId) entry.artistId = track.artistId;
  else if (typeof raw.artistId === 'string' && raw.artistId.trim()) entry.artistId = raw.artistId.trim().slice(0, 160);

  if (track?.albumId) entry.albumId = track.albumId;
  else if (typeof raw.albumId === 'string' && raw.albumId.trim()) entry.albumId = raw.albumId.trim().slice(0, 160);

  if (track) entry.track = track;
  return entry;
}

export function readUserHistory(username) {
  const userKey = sanitizeUsername(username);
  if (!userKey) return { username: '', updatedAt: 0, entries: [] };
  const filePath = userHistoryFilePath(userKey);
  try {
    if (!fs.existsSync(filePath)) {
      return { username: userKey, updatedAt: 0, entries: [] };
    }
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const rawList = Array.isArray(parsed?.history)
      ? parsed.history
      : Array.isArray(parsed?.events)
        ? parsed.events
        : [];
    const entries = rawList.map(sanitizeHistoryEntry).filter(Boolean);
    entries.sort((a, b) => a.playedAt - b.playedAt);
    return {
      username: userKey,
      updatedAt: Number(parsed?.updatedAt) || 0,
      entries,
    };
  } catch {
    return { username: userKey, updatedAt: 0, entries: [] };
  }
}

function writeUserHistory(userKey, entries) {
  fs.mkdirSync(HISTORY_DIR, { recursive: true });
  const filePath = userHistoryFilePath(userKey);
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${crypto.randomBytes(3).toString('hex')}.tmp`;
  const trimmed = entries.length > MAX_EVENTS_PER_USER
    ? entries.slice(entries.length - MAX_EVENTS_PER_USER)
    : entries;
  const payload = {
    version: 2,
    username: userKey,
    updatedAt: Date.now(),
    history: trimmed,
    events: trimmed,
  };
  fs.writeFileSync(tmpPath, JSON.stringify(payload), 'utf8');
  fs.renameSync(tmpPath, filePath);
  return payload;
}

function mergeTrackMeta(prevTrack, nextTrack) {
  if (!prevTrack) return nextTrack || undefined;
  if (!nextTrack) return prevTrack;
  return {
    id: prevTrack.id || nextTrack.id,
    title: nextTrack.title || prevTrack.title,
    artist: nextTrack.artist || prevTrack.artist,
    album: nextTrack.album || prevTrack.album,
    albumId: nextTrack.albumId || prevTrack.albumId,
    artistId: nextTrack.artistId || prevTrack.artistId,
    coverArt: nextTrack.coverArt || prevTrack.coverArt,
    duration: nextTrack.duration || prevTrack.duration,
  };
}

/**
 * Append a single play entry for a user with a 60-second same-track deduplication guard.
 */
export function recordHistoryPlay(username, input) {
  const userKey = sanitizeUsername(username);
  if (!userKey) {
    throw new Error('Missing username');
  }
  const entry = sanitizeHistoryEntry(input);
  if (!entry) {
    throw new Error('Invalid track payload: track.id is required');
  }

  const store = readUserHistory(userKey);
  const entries = store.entries;

  // 60-second deduplication guard: scan entries for same track.id within +/- 60s
  let dupIdx = -1;
  for (let i = entries.length - 1; i >= 0; i--) {
    const existing = entries[i];
    if (existing.songId === entry.songId && Math.abs(existing.playedAt - entry.playedAt) <= DEDUPE_WINDOW_MS) {
      dupIdx = i;
      break;
    }
    // Entries are sorted ascending; once older than playedAt - 60s we can stop early
    if (existing.playedAt < entry.playedAt - DEDUPE_WINDOW_MS) {
      break;
    }
  }

  if (dupIdx >= 0) {
    const prev = entries[dupIdx];
    const mergedTrack = mergeTrackMeta(prev.track, entry.track);
    const enriched = {
      ...prev,
      listenedSeconds: Math.max(prev.listenedSeconds || 0, entry.listenedSeconds || 0),
      endPosition: Math.max(prev.endPosition || 0, entry.endPosition || 0),
      duration: prev.duration || entry.duration,
      artistId: prev.artistId || entry.artistId,
      albumId: prev.albumId || entry.albumId,
      ...(mergedTrack ? { track: mergedTrack } : {}),
    };
    const changed =
      enriched.listenedSeconds !== prev.listenedSeconds ||
      Boolean(mergedTrack && (!prev.track?.title && mergedTrack.title));
    if (changed) {
      entries[dupIdx] = enriched;
      writeUserHistory(userKey, entries);
    }
    return {
      ok: true,
      username: userKey,
      deduplicated: true,
      entry: enriched,
      totalPlays: entries.length,
    };
  }

  entries.push(entry);
  entries.sort((a, b) => a.playedAt - b.playedAt);
  const saved = writeUserHistory(userKey, entries);

  return {
    ok: true,
    username: userKey,
    deduplicated: false,
    entry,
    updatedAt: saved.updatedAt,
    totalPlays: saved.history.length,
  };
}

/**
 * Bulk-merge an array of plays into the user's file (preserving 60s same-track dedupe + id dedupe).
 */
export function mergeUserHistory(username, incomingRaw = []) {
  const userKey = sanitizeUsername(username);
  if (!userKey) throw new Error('Missing username');

  const store = readUserHistory(userKey);
  const byId = new Map(store.entries.map((e) => [e.id, e]));
  let added = 0;
  let updated = 0;

  for (const raw of Array.isArray(incomingRaw) ? incomingRaw : []) {
    const ev = sanitizeHistoryEntry(raw);
    if (!ev) continue;

    // Check exact ID first
    const prevById = byId.get(ev.id);
    if (prevById) {
      const mergedTrack = mergeTrackMeta(prevById.track, ev.track);
      const nextListened = Math.max(prevById.listenedSeconds || 0, ev.listenedSeconds || 0);
      if (
        nextListened > (prevById.listenedSeconds || 0) ||
        (ev.endReason === 'completed' && prevById.endReason !== 'completed') ||
        (mergedTrack?.title && !prevById.track?.title)
      ) {
        byId.set(ev.id, {
          ...prevById,
          ...ev,
          id: prevById.id,
          listenedSeconds: nextListened,
          ...(mergedTrack ? { track: mergedTrack } : {}),
        });
        updated += 1;
      }
      continue;
    }

    // Check 60s same-track dedupe
    let nearKey = null;
    for (const [k, existing] of byId.entries()) {
      if (existing.songId === ev.songId && Math.abs(existing.playedAt - ev.playedAt) <= DEDUPE_WINDOW_MS) {
        nearKey = k;
        break;
      }
    }
    if (nearKey) {
      const prev = byId.get(nearKey);
      const mergedTrack = mergeTrackMeta(prev.track, ev.track);
      byId.set(nearKey, {
        ...prev,
        listenedSeconds: Math.max(prev.listenedSeconds || 0, ev.listenedSeconds || 0),
        duration: prev.duration || ev.duration,
        ...(mergedTrack ? { track: mergedTrack } : {}),
      });
      updated += 1;
      continue;
    }

    byId.set(ev.id, ev);
    added += 1;
  }

  let merged = Array.from(byId.values()).sort((a, b) => a.playedAt - b.playedAt);
  if (merged.length > MAX_EVENTS_PER_USER) {
    merged = merged.slice(merged.length - MAX_EVENTS_PER_USER);
  }

  let updatedAt = store.updatedAt;
  if (added > 0 || updated > 0 || (store.entries.length === 0 && merged.length > 0)) {
    const saved = writeUserHistory(userKey, merged);
    updatedAt = saved.updatedAt;
  }

  return {
    ok: true,
    username: userKey,
    added,
    updated,
    totalCount: merged.length,
    updatedAt,
    history: merged,
    events: merged,
    summary: computeHistorySummary(merged),
  };
}

/**
 * Compute pre-aggregated summary statistics:
 * totalPlays, totalListeningSeconds, activeDays, topTracks, topArtists, topAlbums.
 */
export function computeHistorySummary(entries = []) {
  let totalPlays = 0;
  let totalListeningSeconds = 0;
  const activeDayKeys = new Set();
  const trackMap = new Map();
  const artistMap = new Map();
  const albumMap = new Map();

  for (const ev of entries) {
    if (!ev || !ev.songId) continue;
    totalPlays += 1;
    const listened = Number(ev.listenedSeconds) || Number(ev.duration) || 0;
    totalListeningSeconds += listened;

    if (Number.isFinite(ev.playedAt) && ev.playedAt > 0) {
      const d = new Date(ev.playedAt);
      activeDayKeys.add(`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`);
    }

    const t = ev.track || {};
    const trackId = ev.songId;
    const existingTrack = trackMap.get(trackId) || {
      id: trackId,
      title: t.title || '',
      artist: t.artist || '',
      album: t.album || '',
      albumId: t.albumId || ev.albumId || '',
      artistId: t.artistId || ev.artistId || '',
      coverArt: t.coverArt || t.albumId || ev.albumId || '',
      duration: t.duration || ev.duration || 0,
      plays: 0,
      seconds: 0,
    };
    existingTrack.plays += 1;
    existingTrack.seconds += listened;
    if (!existingTrack.title && t.title) existingTrack.title = t.title;
    if (!existingTrack.artist && t.artist) existingTrack.artist = t.artist;
    if (!existingTrack.album && t.album) existingTrack.album = t.album;
    if (!existingTrack.coverArt && (t.coverArt || t.albumId)) existingTrack.coverArt = t.coverArt || t.albumId;
    trackMap.set(trackId, existingTrack);

    const artistName = String(t.artist || '').trim();
    const artistId = String(t.artistId || ev.artistId || '').trim();
    if (artistName || artistId) {
      const aKey = artistId || artistName.toLowerCase();
      const existingArtist = artistMap.get(aKey) || {
        artistId,
        name: artistName || 'Unknown Artist',
        plays: 0,
        seconds: 0,
      };
      existingArtist.plays += 1;
      existingArtist.seconds += listened;
      if (existingArtist.name === 'Unknown Artist' && artistName) existingArtist.name = artistName;
      if (!existingArtist.artistId && artistId) existingArtist.artistId = artistId;
      artistMap.set(aKey, existingArtist);
    }

    const albumName = String(t.album || '').trim();
    const albumId = String(t.albumId || ev.albumId || '').trim();
    if (albumName || albumId) {
      const albKey = albumId || `${albumName.toLowerCase()}::${artistName.toLowerCase()}`;
      const existingAlbum = albumMap.get(albKey) || {
        albumId,
        name: albumName || 'Unknown Album',
        artist: artistName || '',
        coverArt: t.coverArt || albumId || '',
        plays: 0,
        seconds: 0,
      };
      existingAlbum.plays += 1;
      existingAlbum.seconds += listened;
      if (existingAlbum.name === 'Unknown Album' && albumName) existingAlbum.name = albumName;
      if (!existingAlbum.artist && artistName) existingAlbum.artist = artistName;
      if (!existingAlbum.coverArt && (t.coverArt || albumId)) existingAlbum.coverArt = t.coverArt || albumId;
      albumMap.set(albKey, existingAlbum);
    }
  }

  const sortDesc = (a, b) => b.plays - a.plays || b.seconds - a.seconds;
  return {
    totalPlays,
    totalListeningSeconds: Math.round(totalListeningSeconds),
    activeDays: activeDayKeys.size,
    topTracks: Array.from(trackMap.values()).sort(sortDesc).slice(0, 10),
    topArtists: Array.from(artistMap.values()).sort(sortDesc).slice(0, 10),
    topAlbums: Array.from(albumMap.values()).sort(sortDesc).slice(0, 10),
  };
}

// ============================================================================
// Optional Lightweight Navidrome getNowPlaying.view Poller (every 30s)
// Detects plays from third-party Subsonic clients (Symfonium, Amperfy, etc.)
// ============================================================================
function loadEnvFileVars() {
  const vars = {};
  const envPath = path.join(PROJECT_ROOT, '.env');
  try {
    if (!fs.existsSync(envPath)) return vars;
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const k = trimmed.slice(0, eq).trim();
      let v = trimmed.slice(eq + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      vars[k] = v;
    }
  } catch {
    // Ignore .env parse errors
  }
  return vars;
}

function getPollerNavidromeConfig() {
  const envFile = loadEnvFileVars();
  const pick = (...keys) => {
    for (const k of keys) {
      const v = String(process.env[k] || envFile[k] || '').trim();
      if (v) return v;
    }
    return '';
  };

  const url = pick('NAVIDROME_URL', 'VITE_NAVIDROME_URL').replace(/\/+$/, '');
  const username = pick('NAVIDROME_USER', 'VITE_NAVIDROME_USER');
  const password = pick('NAVIDROME_PASSWORD', 'VITE_NAVIDROME_PASSWORD');
  if (!url || !username || !password) return null;
  return { url, username, password };
}

function buildSubsonicAuthParams(username, password) {
  const salt = crypto.randomBytes(6).toString('hex');
  const token = crypto.createHash('md5').update(`${password}${salt}`).digest('hex');
  return new URLSearchParams({
    u: username,
    t: token,
    s: salt,
    v: '1.16.1',
    c: 'plenrip-history-poller',
    f: 'json',
  });
}

const pollerState = {
  started: false,
  enabled: false,
  timer: null,
  lastPollAt: 0,
  lastLoggedByListener: new Map(), // `${username}:${player}` -> { songId, loggedAt }
};

async function pollNowPlayingOnce() {
  const cfg = getPollerNavidromeConfig();
  if (!cfg) return;
  pollerState.lastPollAt = Date.now();

  try {
    const qs = buildSubsonicAuthParams(cfg.username, cfg.password);
    const res = await fetch(`${cfg.url}/rest/getNowPlaying.view?${qs.toString()}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return;
    const json = await res.json();
    const raw = json?.['subsonic-response']?.nowPlaying?.entry;
    const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
    const now = Date.now();

    for (const item of list) {
      const entry = item?.entry && typeof item.entry === 'object' ? { ...item.entry, ...item } : item;
      const listenerUser = String(entry?.username || '').trim();
      const songId = String(entry?.id || '').trim();
      if (!listenerUser || !songId) continue;

      // Only log active / recent streams (avoid stale entries lingering for minutes)
      const minsAgo = Number(entry?.minutesAgo);
      if (Number.isFinite(minsAgo) && minsAgo > 2) continue;

      const listenerKey = `${listenerUser.toLowerCase()}::${String(entry?.playerId || entry?.playerName || 'default')}`;
      const last = pollerState.lastLoggedByListener.get(listenerKey);
      const trackDurMs = Math.max(60000, (Number(entry?.duration) || 180) * 1000);

      // Avoid repeatedly logging the same ongoing playback across 30s polls
      if (last && last.songId === songId && now - last.loggedAt < Math.max(DEDUPE_WINDOW_MS, trackDurMs * 0.85)) {
        continue;
      }

      recordHistoryPlay(listenerUser, {
        track: {
          id: songId,
          title: entry.title || '',
          artist: entry.artist || '',
          album: entry.album || '',
          albumId: entry.albumId || '',
          artistId: entry.artistId || '',
          coverArt: entry.coverArt || entry.albumId || '',
          duration: Number(entry.duration) || 0,
        },
        playedAt: now,
        listenedSeconds: Number(entry.duration) || 180,
        endReason: 'completed',
        source: 'now-playing-poller',
      });

      pollerState.lastLoggedByListener.set(listenerKey, { songId, loggedAt: now });
    }
  } catch {
    // Navidrome unreachable or offline — retry quietly on next interval
  }
}

export function startNowPlayingHistoryPoller() {
  if (pollerState.started) return;
  pollerState.started = true;
  const cfg = getPollerNavidromeConfig();
  if (!cfg) {
    pollerState.enabled = false;
    return;
  }
  pollerState.enabled = true;
  void pollNowPlayingOnce();
  pollerState.timer = setInterval(() => {
    void pollNowPlayingOnce();
  }, POLLER_INTERVAL_MS);
  pollerState.timer.unref?.();
}

// ============================================================================
// HTTP Route Handler (Zero-dep Node http.Server)
// ============================================================================
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Payload too large'));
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

export function handleHistoryRoutes(req, res, pathname, rawUrl) {
  if (pathname === '/api/history/health' && req.method === 'GET') {
    sendJson(res, 200, {
      ok: true,
      service: 'plenrip-history-store',
      pollerEnabled: pollerState.enabled,
      lastPollAt: pollerState.lastPollAt,
    });
    return true;
  }

  // GET /api/history?username=<user> (also accepts ?user=<user>)
  if (pathname === '/api/history' && req.method === 'GET') {
    const parsed = new URL(rawUrl, 'http://localhost');
    const rawUser = parsed.searchParams.get('username') || parsed.searchParams.get('user') || '';
    const userKey = sanitizeUsername(rawUser);
    if (!userKey) {
      sendJson(res, 400, { ok: false, error: 'missing_username' });
      return true;
    }
    const store = readUserHistory(userKey);
    const summary = computeHistorySummary(store.entries);
    sendJson(res, 200, {
      ok: true,
      username: userKey,
      user: userKey,
      updatedAt: store.updatedAt,
      totalCount: store.entries.length,
      history: store.entries,
      events: store.entries,
      summary,
    });
    return true;
  }

  // POST /api/history -> append single play with 60s deduplication guard
  if (pathname === '/api/history' && req.method === 'POST') {
    readJsonBody(req)
      .then((body) => {
        const rawUser = body?.username || body?.user || '';
        const result = recordHistoryPlay(rawUser, body);
        sendJson(res, 200, result);
      })
      .catch((err) => {
        sendJson(res, 400, { ok: false, error: 'invalid_history_entry', message: String(err?.message || err) });
      });
    return true;
  }

  // POST /api/history/sync -> bulk merge (backward compatibility + initial local migration)
  if (pathname === '/api/history/sync' && req.method === 'POST') {
    readJsonBody(req)
      .then((body) => {
        const rawUser = body?.username || body?.user || '';
        const incoming = Array.isArray(body?.history)
          ? body.history
          : Array.isArray(body?.events)
            ? body.events
            : [];
        const result = mergeUserHistory(rawUser, incoming);
        sendJson(res, 200, result);
      })
      .catch((err) => {
        sendJson(res, 400, { ok: false, error: 'invalid_payload', message: String(err?.message || err) });
      });
    return true;
  }

  return false;
}
