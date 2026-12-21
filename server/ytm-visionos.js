// ytm-visionos.js - VisionOS download head for the YTM downloader.
//
// A small, self-contained port of the download head Photon proved in
// production: a VISIONOS InnerTube player call resolves a plain
// (non-ciphered) audio stream, then a bounded-range fetch pulls it
// into staging with resume. Only the head is new. Playlist/album
// expansion, metadata staging, tagging, cover art, destination
// routing, the bitrate safeguard, the queue and SSE progress all
// stay in ytm-downloader.js, and yt-dlp stays as the fallback for
// anything this head cannot resolve. There is no YouTube Music
// server/source switch here; this module only downloads a track
// the existing downloader already queued.
//
// Resolve identity, chosen per job in the downloader UI:
// - anonymous (default): cookieless, visitorData only. The cookie
//   file is never sent, so downloads never touch the account.
// - signed: the existing server/config/cookies.txt session rides
//   the VisionOS player call (Cookie + SAPISIDHASH). This can
//   unlock Premium formats (141 AAC / 774 Opus) and a looser rate
//   bucket, at the account's standing. If the signed leg is
//   rejected, the resolve falls back to anonymous VisionOS, then
//   the caller falls back to yt-dlp, so a bad cookie never loses
//   a track the old downloader could fetch.
//
// Client identities are pinned exactly as proven (PIPEPIPE 1.02,
// then BRAVEPIPE 1.04). Do not auto-update them: YouTube serves
// different streams to newer app versions.
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export const DOWNLOAD_ENGINES = new Set(['visionos', 'yt-dlp']);
export const STREAM_AUTH_MODES = new Set(['anonymous', 'signed']);

/** Engine choice from the UI/API. VisionOS is the new default. */
export function normalizeDownloadEngine(raw) {
  const norm = String(raw || '').trim().toLowerCase().replace(/_/g, '-');
  if (norm === 'yt-dlp' || norm === 'ytdlp' || norm === 'yt') return 'yt-dlp';
  return 'visionos';
}

/** Resolve identity choice. Anonymous is the default. */
export function normalizeStreamAuthMode(raw) {
  const norm = String(raw || '').trim().toLowerCase().replace(/_/g, '-');
  if (norm === 'signed' || norm === 'sign-in' || norm === 'signin' || norm === 'signed-in') {
    return 'signed';
  }
  return 'anonymous';
}

export const VISIONOS_VARIANTS = [
  {
    shapeName: 'PIPEPIPE',
    name: 'VISIONOS',
    version: '1.02',
    id: '101',
    host: 'https://youtubei.googleapis.com',
    userAgent:
      'com.google.visionos.youtube/1.02(RealityDevice14,1; U; CPU visionOS 25_6_0 like Mac OS X; )',
    hl: 'en',
    gl: 'GB',
    acceptLanguage: 'en',
    extra: {
      clientScreen: 'WATCH',
      platform: 'MOBILE',
      deviceMake: 'Apple',
      deviceModel: 'RealityDevice14,1',
      osName: 'visionOS',
      osVersion: '25.6.0.23O471',
      utcOffsetMinutes: 0,
    },
  },
  {
    shapeName: 'BRAVEPIPE',
    name: 'VISIONOS',
    version: '1.04',
    id: '101',
    host: 'https://youtubei.googleapis.com',
    userAgent:
      'com.google.visionos.youtube/1.04(RealityDevice17,1; U; CPU visionOS 26_6_0 like Mac OS X; GB)',
    hl: 'en-GB',
    gl: 'GB',
    acceptLanguage: 'en-GB, en;q=0.9',
    extra: {
      clientScreen: 'WATCH',
      platform: 'MOBILE',
      deviceMake: 'Apple',
      deviceModel: 'RealityDevice17,1',
      osName: 'visionOS',
      osVersion: '26.6.0.23O770',
      utcOffsetMinutes: 0,
    },
  },
];

// The anonymous VisionOS door rate-limits resolve bursts (Photon,
// 2026-12-17: an 18-song album hit it at song 10). One resolve in
// flight at a time, starts spaced, spacing doubles when the door
// answers 429, and a 429 is waited out inside the job instead of
// failing the rest of the album. The signed bucket is looser, so
// it paces lightly. Transfers are CDN fetches and are not paced.
export const VISIONOS_RESOLVE_SPACING_MS = 2500;
export const VISIONOS_RESOLVE_MAX_SPACING_MS = 12000;
export const VISIONOS_SIGNED_RESOLVE_SPACING_MS = 250;
export const VISIONOS_SIGNED_RESOLVE_MAX_SPACING_MS = 4000;
export const VISIONOS_RATE_LIMIT_MAX_WAITS = 6;
export const VISIONOS_STREAM_CHUNK_BYTES = 10 * 1024 * 1024;

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

/**
 * Extract a bare videoId from a track URL (watch, youtu.be, shorts,
 * live, embed) or a bare id. Album/playlist/browse URLs return
 * null: expanding those stays with the existing yt-dlp path.
 */
export function extractYtmVideoId(raw) {
  const input = String(raw || '').trim();
  if (VIDEO_ID_RE.test(input)) return input;
  let parsed;
  try {
    parsed = new URL(input);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (host === 'youtu.be') {
    const id = parsed.pathname.split('/').filter(Boolean)[0] || '';
    return VIDEO_ID_RE.test(id) ? id : null;
  }
  if (!/(^|\.)youtube\.com$/.test(host)) return null;
  const v = parsed.searchParams.get('v') || '';
  if (VIDEO_ID_RE.test(v)) return v;
  const parts = parsed.pathname.split('/').filter(Boolean);
  if (['shorts', 'live', 'embed', 'v'].includes(parts[0]) && VIDEO_ID_RE.test(parts[1] || '')) {
    return parts[1];
  }
  return null;
}

/**
 * Parse the existing Netscape cookies.txt export into a jar,
 * keeping only YouTube/Google domain cookies. Returns null when
 * the file holds no usable session cookies.
 */
export function parseNetscapeCookieJar(rawContent) {
  const jar = new Map();
  let tabRows = 0;
  for (const rawLine of String(rawContent || '').split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('#HttpOnly_')) {
      line = line.slice('#HttpOnly_'.length);
    } else if (line.startsWith('#')) {
      continue;
    }
    const cols = line.split('\t');
    if (cols.length < 7) continue;
    tabRows += 1;
    const domain = cols[0].trim().toLowerCase().replace(/^\./, '');
    if (
      domain !== 'youtube.com' &&
      !domain.endsWith('.youtube.com') &&
      domain !== 'google.com' &&
      !domain.endsWith('.google.com')
    ) {
      continue;
    }
    const expiresAtSec = Number(cols[4]);
    if (expiresAtSec > 0 && expiresAtSec * 1000 <= Date.now()) continue;
    const name = cols[5].trim();
    const value = cols[6].trim();
    if (!name || /[\s;=]/.test(name) || !value) continue;
    jar.set(name, value);
  }
  return tabRows > 0 && jar.size > 0 ? jar : null;
}

function sapisidHash(sapisid, origin, nowMs) {
  const ts = Math.floor(nowMs / 1000);
  const digest = crypto.createHash('sha1').update(`${ts} ${sapisid} ${origin}`).digest('hex');
  return `${ts}_${digest}`;
}

/** Cookie + SAPISIDHASH headers for a signed resolve. Never logged. */
export function visionosAuthHeaders(jar, origin, nowMs) {
  const parts = [];
  const sapisid = jar.get('SAPISID') || jar.get('__Secure-3PAPISID');
  if (sapisid) parts.push(`SAPISIDHASH ${sapisidHash(sapisid, origin, nowMs)}`);
  const oneP = jar.get('__Secure-1PAPISID');
  if (oneP) parts.push(`SAPISID1PHASH ${sapisidHash(oneP, origin, nowMs)}`);
  const threeP = jar.get('__Secure-3PAPISID');
  if (threeP) parts.push(`SAPISID3PHASH ${sapisidHash(threeP, origin, nowMs)}`);
  const headers = {
    Cookie: [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; '),
  };
  if (parts.length > 0) headers.Authorization = parts.join(' ');
  return headers;
}

/**
 * Absorb Set-Cookie rotation into the in-memory jar. The user's
 * cookies.txt file is never rewritten; rotation only keeps this
 * process's signed resolves alive. Deletion cookies are ignored.
 */
export function absorbSetCookies(jar, setCookies, nowMs) {
  let changed = false;
  for (const raw of setCookies || []) {
    const segments = String(raw).split(';');
    const first = segments[0] || '';
    const eq = first.indexOf('=');
    if (eq <= 0) continue;
    const name = first.slice(0, eq).trim();
    const value = first.slice(eq + 1).trim();
    if (!name || !value || value.toUpperCase() === 'EXPIRED') continue;
    let deletion = false;
    for (const attr of segments.slice(1)) {
      const a = attr.trim();
      const lower = a.toLowerCase();
      if (lower.startsWith('max-age=')) {
        const age = Number(lower.slice('max-age='.length));
        if (Number.isFinite(age) && age <= 0) deletion = true;
      } else if (lower.startsWith('expires=')) {
        const when = Date.parse(a.slice('expires='.length));
        if (Number.isFinite(when) && when <= nowMs) deletion = true;
      }
    }
    if (deletion) continue;
    if (jar.get(name) !== value) {
      jar.set(name, value);
      changed = true;
    }
  }
  return changed;
}

function setCookiesOf(res) {
  const headers = res.headers;
  if (headers && typeof headers.getSetCookie === 'function') {
    try {
      const list = headers.getSetCookie();
      if (Array.isArray(list) && list.length > 0) return list;
    } catch {
      // fall through to the combined header
    }
  }
  const combined = headers?.get?.('set-cookie');
  if (!combined) return [];
  return combined.split(/,\s*(?=[^;,=]+?=)/);
}

export function buildVisionosContext(variant, visitorData) {
  const client = {
    clientName: variant.name,
    clientVersion: variant.version,
    hl: variant.hl,
    gl: variant.gl,
    ...variant.extra,
  };
  if (visitorData) client.visitorData = visitorData;
  return {
    client,
    request: { internalExperimentFlags: [], useSsl: true },
    user: { lockedSafetyMode: false },
  };
}

export function visionosHeaders(variant, visitorData, jar, nowMs) {
  const headers = {
    'User-Agent': variant.userAgent,
    'Content-Type': 'application/json',
    'Accept-Language': variant.acceptLanguage,
    'X-Goog-Api-Format-Version': '2',
    'X-YouTube-Client-Name': variant.id,
    'X-YouTube-Client-Version': variant.version,
  };
  if (visitorData) headers['X-Goog-Visitor-Id'] = visitorData;
  if (jar) Object.assign(headers, visionosAuthHeaders(jar, variant.host, nowMs));
  return headers;
}

/**
 * Capped-stream flag: the fexp list carries 52227522 on URLs the
 * CDN serves only to about the first megabyte. Such a stream is
 * never downloaded; the anonymous visitor rotates once instead.
 */
export function isCappedStreamUrl(url) {
  return String(url || '')
    .split(/[?&]/)
    .filter((part) => part.startsWith('fexp='))
    .some((flags) =>
      flags
        .slice('fexp='.length)
        .split(/%2C|,/)
        .some((flag) => flag === '52227522')
    );
}

// BitChord StreamLengthProbe guard (from Photon): catch 30-second
// preview clips or truncated files disguised under a full-length
// row, before any bytes are staged. Fails open when the server
// omits byte length, so a missing header never blocks a download.
export const STREAM_LOSSLESS_FLOOR_KBPS = 200;
export const STREAM_LOSSY_FLOOR_KBPS = 64;

/**
 * Total byte length from a single `Range: bytes=0-0` probe, or
 * null when the server omits it or the probe fails.
 */
export async function probeStreamTotalBytes(url, userAgent, fetchImpl = fetch) {
  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      headers: { 'User-Agent': userAgent, Range: 'bytes=0-0' },
    });
    await res.body?.cancel().catch(() => {});
    if (res.status === 206) {
      const cr = res.headers.get('content-range');
      if (!cr) return null;
      const slash = cr.lastIndexOf('/');
      if (slash === -1) return null;
      const total = Number(cr.slice(slash + 1).trim());
      return Number.isFinite(total) && total > 0 ? total : null;
    }
    if (res.status === 200) {
      const len = Number(res.headers.get('content-length'));
      return Number.isFinite(len) && len > 0 ? len : null;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * True when totalBytes is conservatively too small to hold
 * expectedSec of audio, even at the lowest plausible bitrate
 * floor. Unknown length or duration fails open (false).
 */
export function isStreamTooShort(totalBytes, opts = {}) {
  const expectedSec = Number(opts.expectedSec) || 0;
  if (!totalBytes || totalBytes <= 0 || expectedSec <= 0) return false;
  const slackSec = opts.slackSec ?? 15;
  const floorKbps = opts.isLossless
    ? STREAM_LOSSLESS_FLOOR_KBPS
    : opts.bitrateKbps && opts.bitrateKbps > 0
      ? Math.min(opts.bitrateKbps, STREAM_LOSSY_FLOOR_KBPS)
      : STREAM_LOSSY_FLOOR_KBPS;
  const mostSec = (totalBytes * 8) / (floorKbps * 1000);
  return mostSec < expectedSec - slackSec;
}

function rec(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

function num(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

/**
 * Pick the plain-URL audio format for the requested container.
 * Opus jobs take 774/251/250/249-class Opus, m4a jobs take
 * 141/140-class AAC. A family mismatch returns null so the caller
 * falls back to yt-dlp instead of silently changing the format
 * the user picked. Ciphered formats are never picked.
 */
export function pickVisionosFormat(playerPayload, requestedFormat = 'opus') {
  const root = rec(playerPayload);
  const streaming = rec(root?.streamingData);
  const formats = Array.isArray(streaming?.adaptiveFormats) ? streaming.adaptiveFormats : [];
  const plain = [];
  for (const entry of formats) {
    const f = rec(entry);
    if (!f) continue;
    const mimeType = typeof f.mimeType === 'string' ? f.mimeType : '';
    const url = typeof f.url === 'string' ? f.url : '';
    if (!mimeType.startsWith('audio/') || !url.startsWith('https://')) continue;
    const bitrate = num(f.averageBitrate) ?? num(f.bitrate);
    plain.push({
      itag: num(f.itag),
      mimeType,
      url,
      bitrate,
      bitrateKbps: bitrate ? Math.round(bitrate / 1000) : 0,
      contentLength: num(f.contentLength),
      acodec: /opus/i.test(mimeType) ? 'opus' : /mp4a/i.test(mimeType) ? 'mp4a' : '',
    });
  }
  if (plain.length === 0) return null;
  const wantM4a = String(requestedFormat || '').toLowerCase() === 'm4a';
  const family = plain.filter((f) =>
    wantM4a ? /audio\/mp4/i.test(f.mimeType) : /opus/i.test(f.mimeType)
  );
  if (family.length === 0) return null;
  const preference = wantM4a ? [141, 140] : [774, 251, 250, 249];
  for (const itag of preference) {
    const hit = family.find((f) => f.itag === itag);
    if (hit) return hit;
  }
  return family.slice().sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0];
}

/** The player facts the downloader needs, nothing more. */
export function visionosPlayerFacts(playerPayload) {
  const root = rec(playerPayload);
  const playability = rec(root?.playabilityStatus);
  const details = rec(root?.videoDetails);
  const microformat = rec(rec(root?.microformat)?.playerMicroformatRenderer);
  const liveDetails = rec(microformat?.liveBroadcastDetails);
  const thumbnails = Array.isArray(details?.thumbnail?.thumbnails)
    ? details.thumbnail.thumbnails
        .filter((t) => t && typeof t.url === 'string')
        .map((t) => ({ url: t.url, width: num(t.width) || 0, height: num(t.height) || 0 }))
    : [];
  return {
    playability: typeof playability?.status === 'string' ? playability.status : null,
    playabilityReason: typeof playability?.reason === 'string' ? playability.reason : null,
    title: typeof details?.title === 'string' ? details.title : '',
    author: typeof details?.author === 'string' ? details.author : '',
    durationSec: num(details?.lengthSeconds),
    isLive: Boolean(
      details?.isLive === true ||
        (details?.isLiveContent === true && liveDetails?.isLiveNow === true)
    ),
    thumbnails,
    visitorData:
      typeof rec(root?.responseContext)?.visitorData === 'string'
        ? root.responseContext.visitorData
        : null,
  };
}

/**
 * Shape VisionOS player facts like the yt-dlp info.json the rest
 * of the downloader already consumes, enriched with whatever the
 * queued track already knows (album/artist/year from playlist
 * expansion or manual staging win over the bare player facts).
 * That keeps Auto Metadata, manual staging, cover fetch and
 * Auto-Sort working exactly as they did on the yt-dlp head.
 */
export function synthesizeVisionosTrackInfo({ videoId, facts, track = {} }) {
  const trackArtist = String(track.artist || '').trim();
  const author = String(facts?.author || '').replace(/\s*-\s*Topic$/i, '').trim();
  const artist = trackArtist || author;
  const artists = Array.isArray(track.artists) && track.artists.length > 0
    ? track.artists
    : artist
      ? artist.split(/\s*(?:;|,)\s*/).filter(Boolean)
      : [];
  const stagedTitle = String(track.title || '').trim();
  const title =
    stagedTitle && stagedTitle !== 'YouTube Music Track'
      ? stagedTitle
      : String(facts?.title || '').trim();
  return {
    id: videoId,
    title,
    track: title,
    artist,
    artists,
    album: String(track.album || '').trim(),
    playlist_title: String(track.album || '').trim(),
    playlist_index: Number(track.trackNumber) || undefined,
    track_number: Number(track.trackNumber) || undefined,
    release_year: /^\d{4}$/.test(String(track.year || '')) ? String(track.year) : undefined,
    duration: Number(track.duration) || facts?.durationSec || 0,
    thumbnails: facts?.thumbnails || [],
    thumbnail: facts?.thumbnails?.[facts.thumbnails.length - 1]?.url || '',
    webpage_url: `https://music.youtube.com/watch?v=${videoId}`,
  };
}

export class VisionosResolveError extends Error {
  constructor(kind, message, retryAfterSec = null) {
    super(message);
    this.name = 'VisionosResolveError';
    this.kind = kind;
    this.retryAfterSec = retryAfterSec;
  }
}

function parseRetryAfterSec(headerValue, nowMs) {
  if (!headerValue) return null;
  const seconds = Number(headerValue);
  if (Number.isFinite(seconds) && seconds > 0) return Math.ceil(seconds);
  const when = Date.parse(headerValue);
  if (Number.isFinite(when) && when > nowMs) return Math.ceil((when - nowMs) / 1000);
  return null;
}

function abortableSleep(ms, signal) {
  return new Promise((resolvePromise, reject) => {
    if (signal?.aborted) {
      reject(new VisionosResolveError('cancelled', 'Download cancelled'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener?.('abort', onAbort);
      resolvePromise();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new VisionosResolveError('cancelled', 'Download cancelled'));
    };
    signal?.addEventListener?.('abort', onAbort, { once: true });
  });
}

/** Link a caller abort signal with a per-request timeout. */
function linkedSignal(signal, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('request timed out')), timeoutMs);
  const onAbort = () => controller.abort(signal?.reason);
  if (signal?.aborted) controller.abort(signal.reason);
  else signal?.addEventListener?.('abort', onAbort, { once: true });
  return {
    signal: controller.signal,
    clear() {
      clearTimeout(timer);
      signal?.removeEventListener?.('abort', onAbort);
    },
  };
}

const WEB_REMIX_VERSION = '1.20261201.01.00';

/**
 * Create the VisionOS download head.
 *
 * deps:
 * - fetchImpl: fetch-compatible function (tests inject a mock)
 * - getCookieJar: async () => Map | null, the cookies.txt session
 * - now / sleep / spacingMs / signedSpacingMs: pacing test seams
 */
export function createVisionosDownloader(deps = {}) {
  const fetchImpl = deps.fetchImpl || fetch;
  const getCookieJar = deps.getCookieJar || (async () => null);
  const now = deps.now || Date.now;
  const sleep = deps.sleep || abortableSleep;

  let visitorData = null;
  let visitorInFlight = null;

  async function ensureVisitor(signal) {
    if (visitorData) return visitorData;
    if (!visitorInFlight) {
      visitorInFlight = (async () => {
        try {
          const linked = linkedSignal(signal, 15000);
          try {
            const res = await fetchImpl(
              'https://music.youtube.com/youtubei/v1/visitor_id?prettyPrint=false',
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'X-YouTube-Client-Name': '67',
                  'X-YouTube-Client-Version': WEB_REMIX_VERSION,
                  Origin: 'https://music.youtube.com',
                  Referer: 'https://music.youtube.com/',
                  'User-Agent':
                    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
                },
                body: JSON.stringify({
                  context: {
                    client: {
                      clientName: 'WEB_REMIX',
                      clientVersion: WEB_REMIX_VERSION,
                      hl: 'en',
                      gl: 'US',
                    },
                  },
                }),
                signal: linked.signal,
              }
            );
            if (!res.ok) return null;
            const json = await res.json().catch(() => null);
            const fresh = json?.responseContext?.visitorData;
            if (typeof fresh === 'string' && fresh) visitorData = fresh;
            return visitorData;
          } finally {
            linked.clear();
          }
        } catch {
          return null;
        } finally {
          visitorInFlight = null;
        }
      })();
    }
    return visitorInFlight;
  }

  async function preflightOk(url, userAgent, contentLength, signal) {
    // HEAD first (explicit 403/410 means this leg is dead), then
    // the last-256-bytes tail probe Photon trusts before a stream
    // is handed to the downloader.
    try {
      const linked = linkedSignal(signal, 10000);
      try {
        const res = await fetchImpl(url, {
          method: 'HEAD',
          headers: { 'User-Agent': userAgent },
          signal: linked.signal,
        });
        await res.body?.cancel?.().catch(() => {});
        if (res.status === 403 || res.status === 410) return false;
      } finally {
        linked.clear();
      }
    } catch (err) {
      if (signal?.aborted) throw err;
      // A failed HEAD proves nothing; the tail probe decides.
    }
    const range =
      contentLength !== null && contentLength > 256
        ? `bytes=${contentLength - 256}-${contentLength - 1}`
        : 'bytes=-256';
    try {
      const linked = linkedSignal(signal, 10000);
      try {
        const res = await fetchImpl(url, {
          method: 'GET',
          headers: { 'User-Agent': userAgent, Range: range },
          signal: linked.signal,
        });
        await res.body?.cancel?.().catch(() => {});
        if (res.status === 206) return true;
        return res.status === 200 && contentLength !== null && contentLength <= 256;
      } finally {
        linked.clear();
      }
    } catch (err) {
      if (signal?.aborted) throw err;
      return false;
    }
  }

  /**
   * One resolve attempt in one identity. Signed tries the cookie
   * session; anonymous is cookieless with visitor rotation once
   * on a capped answer. Throws VisionosResolveError with an
   * honest kind; the caller decides the fallback.
   */
  async function resolveOnce(videoId, { format, authMode, signal }) {
    const signed = authMode === 'signed';
    const jar = signed ? await getCookieJar() : null;
    if (signed && !jar) {
      throw new VisionosResolveError(
        'no_cookies',
        'Signed-in resolve needs an active cookies.txt on the server'
      );
    }
    if (!signed) await ensureVisitor(signal);
    let rotated = false;
    for (;;) {
      let cappedSeen = false;
      let unplayableReason = null;
      let lastError = null;
      for (const variant of VISIONOS_VARIANTS) {
        if (signal?.aborted) {
          throw new VisionosResolveError('cancelled', 'Download cancelled');
        }
        const cpn = crypto.randomBytes(12).toString('base64url').slice(0, 12);
        let res;
        const linked = linkedSignal(signal, 20000);
        try {
          res = await fetchImpl(`${variant.host}/youtubei/v1/player?prettyPrint=false`, {
            method: 'POST',
            headers: visionosHeaders(variant, signed ? null : visitorData, jar, now()),
            body: JSON.stringify({
              context: buildVisionosContext(variant, signed ? null : visitorData),
              videoId,
              cpn,
              contentCheckOk: true,
              racyCheckOk: true,
            }),
            signal: linked.signal,
          });
        } catch (err) {
          if (signal?.aborted) {
            throw new VisionosResolveError('cancelled', 'Download cancelled');
          }
          lastError = err;
          continue;
        } finally {
          linked.clear();
        }
        if (signed && jar) absorbSetCookies(jar, setCookiesOf(res), now());
        if (res.status === 429) {
          await res.body?.cancel?.().catch(() => {});
          throw new VisionosResolveError(
            'rate_limited',
            'YouTube is rate limiting VisionOS resolves',
            parseRetryAfterSec(res.headers?.get?.('retry-after'), now()) ?? 15
          );
        }
        if (res.status === 401 || res.status === 403) {
          await res.body?.cancel?.().catch(() => {});
          if (signed) {
            throw new VisionosResolveError(
              'auth',
              `Signed-in VisionOS resolve was refused (HTTP ${res.status})`
            );
          }
          lastError = new Error(`VisionOS ${variant.version} answered HTTP ${res.status}`);
          continue;
        }
        if (!res.ok) {
          await res.body?.cancel?.().catch(() => {});
          lastError = new Error(`VisionOS ${variant.version} answered HTTP ${res.status}`);
          continue;
        }
        const json = await res.json().catch(() => null);
        if (!json) {
          lastError = new Error(`VisionOS ${variant.version} answered unreadably`);
          continue;
        }
        const facts = visionosPlayerFacts(json);
        if (!signed && facts.visitorData) visitorData = facts.visitorData;
        if (facts.isLive) {
          throw new VisionosResolveError(
            'live',
            'This is a live stream; VisionOS downloads do not take live streams'
          );
        }
        if (facts.playability && facts.playability !== 'OK') {
          unplayableReason = facts.playabilityReason || facts.playability;
          if (signed && facts.playability === 'LOGIN_REQUIRED') {
            throw new VisionosResolveError(
              'auth',
              'Signed-in VisionOS resolve was asked to log in again'
            );
          }
          continue;
        }
        const picked = pickVisionosFormat(json, format);
        if (!picked) {
          lastError = new Error(
            `VisionOS ${variant.version} offered no plain ${format} stream for this track`
          );
          continue;
        }
        if (!/[?&]cpn=/.test(picked.url)) {
          picked.url += `${picked.url.includes('?') ? '&' : '?'}cpn=${encodeURIComponent(cpn)}`;
        }
        if (isCappedStreamUrl(picked.url)) {
          if (!signed && !rotated) {
            cappedSeen = true;
            break;
          }
          throw new VisionosResolveError(
            'capped',
            'YouTube served a capped stream for this track'
          );
        }
        if (!(await preflightOk(picked.url, variant.userAgent, picked.contentLength, signal))) {
          lastError = new Error(
            `VisionOS ${variant.version} stream failed its tail check (itag ${picked.itag ?? '?'})`
          );
          continue;
        }
        return {
          videoId,
          format: picked,
          facts,
          userAgent: variant.userAgent,
          leg: `VISIONOS ${variant.version}${signed ? ' signed' : ''}`,
          authModeUsed: signed ? 'signed' : 'anonymous',
        };
      }
      if (cappedSeen && !rotated) {
        rotated = true;
        visitorData = null;
        await ensureVisitor(signal);
        continue;
      }
      if (unplayableReason) {
        throw new VisionosResolveError(
          'unplayable',
          `YouTube does not allow downloading this one this way (${unplayableReason})`
        );
      }
      throw new VisionosResolveError(
        'failed',
        lastError?.message || 'Could not resolve a VisionOS stream for this track'
      );
    }
  }

  // Serialised, spaced, self-resuming resolve gate. A rate-limited
  // call holds the gate through its cooldown so no queued resolve
  // fires into the limit and adds a strike.
  const spacingMs = {
    anonymous: deps.spacingMs ?? VISIONOS_RESOLVE_SPACING_MS,
    signed: deps.signedSpacingMs ?? VISIONOS_SIGNED_RESOLVE_SPACING_MS,
  };
  const maxSpacingMs = {
    anonymous: VISIONOS_RESOLVE_MAX_SPACING_MS,
    signed: VISIONOS_SIGNED_RESOLVE_MAX_SPACING_MS,
  };
  let lastResolveStartAt = Number.NEGATIVE_INFINITY;
  let gateTail = Promise.resolve();

  async function gatedResolve(videoId, options) {
    const mode = options.authMode === 'signed' ? 'signed' : 'anonymous';
    for (let waits = 0; ; waits++) {
      if (options.signal?.aborted) {
        throw new VisionosResolveError('cancelled', 'Download cancelled');
      }
      const spacingWaitMs = lastResolveStartAt + spacingMs[mode] - now();
      if (spacingWaitMs > 0) await sleep(spacingWaitMs, options.signal);
      if (options.signal?.aborted) {
        throw new VisionosResolveError('cancelled', 'Download cancelled');
      }
      lastResolveStartAt = now();
      try {
        return await resolveWithAuthFallback(videoId, options);
      } catch (err) {
        const retryAfterSec =
          err instanceof VisionosResolveError && err.kind === 'rate_limited'
            ? err.retryAfterSec ?? 15
            : null;
        if (retryAfterSec === null || waits >= VISIONOS_RATE_LIMIT_MAX_WAITS) throw err;
        spacingMs[mode] = Math.min(spacingMs[mode] * 2, maxSpacingMs[mode]);
        const waitSec = retryAfterSec + 1;
        options.onWait?.(waitSec);
        await sleep(waitSec * 1000, options.signal);
      }
    }
  }

  async function resolveWithAuthFallback(videoId, options) {
    if (options.authMode !== 'signed') {
      return resolveOnce(videoId, { ...options, authMode: 'anonymous' });
    }
    try {
      return await resolveOnce(videoId, { ...options, authMode: 'signed' });
    } catch (err) {
      if (
        err instanceof VisionosResolveError &&
        (err.kind === 'rate_limited' || err.kind === 'cancelled')
      ) {
        throw err;
      }
      // A rejected signed leg never loses the track: anonymous
      // VisionOS is the same plain-stream door without the cookie.
      const fallback = await resolveOnce(videoId, { ...options, authMode: 'anonymous' });
      return {
        ...fallback,
        fallbackReason: `signed VisionOS failed (${err?.kind || 'error'}), used anonymous`,
      };
    }
  }

  /**
   * Resolve one track through the pacing gate.
   * options: { format, authMode, signal, onWait }
   */
  function resolve(videoId, options = {}) {
    const normalized = {
      format: String(options.format || 'opus').toLowerCase() === 'm4a' ? 'm4a' : 'opus',
      authMode: normalizeStreamAuthMode(options.authMode),
      signal: options.signal,
      onWait: options.onWait,
    };
    const result = gateTail.then(
      () => gatedResolve(videoId, normalized),
      () => gatedResolve(videoId, normalized)
    );
    gateTail = result.catch(() => {});
    return result;
  }

  /**
   * Bounded-range transfer of a resolved stream into staging,
   * with resume: a dead stream URL (403/410/416) or a dropped
   * connection re-resolves and continues from the staged offset,
   * at most twice. Original stream bytes are kept; the only
   * transform is a container remux with stream copy where the
   * container requires it (WebM/Opus to .opus), never a re-encode.
   */
  async function transfer(resolved, options) {
    const { stagingDir, signal, onProgress, ffmpegBin, reResolve, expectedDurationSec } =
      options;
    // BitChord guard: a stream far too small for the track's
    // duration is a preview clip or truncated file, not the song.
    // Reject before staging so the caller can fall back to yt-dlp.
    // Known contentLength judges directly; unknown length gets
    // the single bytes=0-0 probe. No length at all fails open.
    if (expectedDurationSec && expectedDurationSec > 0) {
      const knownBytes = resolved.format.contentLength;
      const totalBytes =
        knownBytes && knownBytes > 0
          ? knownBytes
          : await probeStreamTotalBytes(resolved.format.url, resolved.userAgent, fetchImpl);
      if (
        isStreamTooShort(totalBytes, {
          expectedSec: expectedDurationSec,
          bitrateKbps: resolved.format.bitrateKbps || undefined,
        })
      ) {
        throw new VisionosResolveError(
          'preview',
          'The resolved VisionOS stream looks shorter than the track duration (possible preview clip)'
        );
      }
    }
    await fs.mkdir(stagingDir, { recursive: true });
    const rawPath = path.join(stagingDir, 'stream.raw');
    await fs.writeFile(rawPath, '');
    let current = resolved;
    let offset = 0;
    let resumes = 0;
    onProgress?.(0);
    for (;;) {
      if (signal?.aborted) {
        throw new VisionosResolveError('cancelled', 'Download cancelled');
      }
      const total = current.format.contentLength;
      if (total !== null && offset >= total) break;
      const end =
        total !== null ? Math.min(offset + VISIONOS_STREAM_CHUNK_BYTES, total) - 1 : null;
      let res;
      const linked = linkedSignal(signal, 120000);
      try {
        res = await fetchImpl(current.format.url, {
          method: 'GET',
          headers: {
            'User-Agent': current.userAgent,
            ...(end !== null ? { Range: `bytes=${offset}-${end}` } : {}),
          },
          signal: linked.signal,
        });
      } catch (err) {
        if (signal?.aborted) {
          throw new VisionosResolveError('cancelled', 'Download cancelled');
        }
        if (resumes >= 2 || !reResolve) {
          throw new Error('The VisionOS download connection dropped and did not recover');
        }
        resumes += 1;
        await sleep(500 * resumes, signal);
        current = await reResolve();
        if (current.format.contentLength !== total) {
          offset = 0;
          await fs.writeFile(rawPath, '');
        }
        continue;
      } finally {
        linked.clear();
      }
      if (res.status === 403 || res.status === 410 || res.status === 416) {
        await res.body?.cancel?.().catch(() => {});
        if (resumes >= 2 || !reResolve) {
          throw new Error('YouTube refused the VisionOS stream partway through this download');
        }
        resumes += 1;
        current = await reResolve();
        if (current.format.contentLength !== total) {
          offset = 0;
          await fs.writeFile(rawPath, '');
        }
        continue;
      }
      if (res.status !== 200 && res.status !== 206) {
        await res.body?.cancel?.().catch(() => {});
        throw new Error(`YouTube answered ${res.status} during this VisionOS download`);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      if (total === null || res.status === 200) {
        // No known length, or upstream ignored the range: take
        // the body as the whole file from the start.
        await fs.writeFile(rawPath, buf);
        offset = buf.length;
        onProgress?.(100);
        break;
      }
      if (buf.length === 0) {
        throw new Error('YouTube sent an empty part of this VisionOS download');
      }
      await fs.appendFile(rawPath, buf);
      offset += buf.length;
      onProgress?.(Math.min(100, Math.round((offset / total) * 100)));
    }
    const total = current.format.contentLength;
    if (total !== null && offset !== total) {
      throw new Error('This VisionOS download came down incomplete and was not kept');
    }
    const mime = current.format.mimeType;
    const isOpus = /opus/i.test(mime);
    const needsRemux = isOpus ? !/ogg/i.test(mime) : !/mp4/i.test(mime);
    const ext = isOpus ? '.opus' : '.m4a';
    const stagedFilePath = path.join(stagingDir, `track${ext}`);
    if (needsRemux) {
      if (!ffmpegBin) {
        throw new Error('ffmpeg is required to remux the VisionOS Opus stream into .opus');
      }
      try {
        await execFileAsync(
          ffmpegBin,
          ['-nostdin', '-y', '-i', rawPath, '-map', '0:a:0', '-c:a', 'copy', stagedFilePath],
          { timeout: 120000, windowsHide: true }
        );
      } catch {
        throw new Error('ffmpeg could not remux this VisionOS stream into its container');
      }
      await fs.unlink(rawPath).catch(() => {});
    } else {
      await fs.rename(rawPath, stagedFilePath);
    }
    onProgress?.(100);
    return { stagedFilePath, resolved: current };
  }

  return { resolve, transfer };
}
