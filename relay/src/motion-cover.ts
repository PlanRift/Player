// motion-cover.ts - Apple Music animated cover (editorialVideo) lookup for Player.
//
// Looks up a track in Apple Music's catalog API (amp-api.music.apple.com) using
// Apple's anonymous web-player JWT, selects a square H.264 HLS stream up to
// 1080px, and caches hits and misses on disk with TTL.
//
// Guarantees:
// - Never touches Subsonic or Navidrome credentials.
// - Strict match threshold (MIN_MOTION_COVER_SCORE = 75): a miss beats a wrong video.
// - Serialized upstream requests (one at a time) plus in-flight deduplication.
// - Stops immediately on HTTP 401, 403, or 429 with a cooldown window (no retry loops).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export interface MotionCoverQuery {
  title: string;
  artist: string;
  album?: string;
  duration?: number;
}

export interface MotionCoverResult {
  found: boolean;
  url: string | null;
  width: number | null;
  height: number | null;
  matchScore: number;
}

export interface MotionCoverFetchResponse {
  ok: boolean;
  status: number;
  headers?: { get(name: string): string | null };
  json(): Promise<unknown>;
  text(): Promise<string>;
}

export type MotionCoverFetchLike = (
  input: string,
  init?: { headers?: Record<string, string>; signal?: AbortSignal },
) => Promise<MotionCoverFetchResponse>;

export interface MotionCoverLookupOptions {
  fetchImpl?: MotionCoverFetchLike;
  now?: () => number;
  cacheFile?: string | null;
  timeoutMs?: number;
  hitTtlMs?: number;
  missTtlMs?: number;
  maxEntries?: number;
  cooldown401Ms?: number;
  cooldown403Ms?: number;
  cooldown429Ms?: number;
}

export const MOTION_COVER_TIMEOUT_MS = 6_000;
export const MOTION_COVER_HIT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const MOTION_COVER_MISS_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const MOTION_COVER_MAX_ENTRIES = 1024;
export const MIN_MOTION_COVER_SCORE = 75;
export const MAX_VIDEO_DIMENSION = 1080;

const COOLDOWN_401_MS = 10 * 60 * 1000;
const COOLDOWN_403_MS = 15 * 60 * 1000;
const COOLDOWN_429_MS = 15 * 60 * 1000;
const MAX_COOLDOWN_MS = 60 * 60 * 1000;
const TOKEN_FALLBACK_TTL_MS = 12 * 60 * 60 * 1000;
const TOKEN_EXPIRY_BUFFER_MS = 5 * 60 * 1000;

const APPLE_WEB_ORIGIN = 'https://music.apple.com';
const APPLE_WEB_REFERER = 'https://music.apple.com/';
const APPLE_BROWSE_URL = 'https://music.apple.com/us/browse';
const APPLE_API_BASE = 'https://amp-api.music.apple.com/v1/catalog';
const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const CJK_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]/;
const CJK_CHAR_CLASS =
  '[\u3005\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]';
const CJK_INTER_SPACE_REGEX = new RegExp(
  `(?<=${CJK_CHAR_CLASS})\\s+(?=${CJK_CHAR_CLASS})`,
  'gu',
);
const SMALL_KANA_MAP: Record<string, string> = {
  ぁ: 'あ',
  ぃ: 'い',
  ぅ: 'う',
  ぇ: 'え',
  ぉ: 'お',
  ゃ: 'や',
  ゅ: 'ゆ',
  ょ: 'よ',
  ゎ: 'わ',
  ァ: 'ア',
  ィ: 'イ',
  ゥ: 'ウ',
  ェ: 'エ',
  ォ: 'オ',
  ャ: 'ヤ',
  ュ: 'ユ',
  ョ: 'ヨ',
  ヮ: 'ワ',
};
const SMALL_KANA_REGEX = /[ぁぃぅぇぉゃゅょゎァィゥェォャュョヮ]/g;
const JWT_REGEX = /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/g;
const RELEASE_SUFFIX_REGEX = /\s*(?:-|\(|\[)?\s*(?:single|ep|deluxe(?:\s+edition)?|remastered|original\s+motion\s+picture\s+soundtrack)\s*(?:\)|\])?\s*$/iu;

/** Normalize a title/artist/album string for fuzzy equality checks. */
export function normalizeLookupText(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[''`’‘"]/g, '')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(SMALL_KANA_REGEX, (ch) => SMALL_KANA_MAP[ch] ?? ch)
    .replace(CJK_INTER_SPACE_REGEX, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Strip trailing parenthetical reading/aliases often found in tagged JP
 * libraries (e.g. "松浦亜弥 (まつうら あや)" -> "松浦亜弥") so search APIs
 * do not choke on the extra tokens.
 */
export function stripArtistParenthetical(artist: string): string {
  const cleaned = artist.replace(/\s*[(\uff08][^)\uff09]*[)\uff09]\s*$/u, '').trim();
  return cleaned || artist.trim();
}

const MISS_RESULT: MotionCoverResult = {
  found: false,
  url: null,
  width: null,
  height: null,
  matchScore: 0,
};

interface CachedEntry {
  result: MotionCoverResult;
  expiresAt: number;
  cachedAt: number;
}

interface DiskCachePayload {
  version: 1;
  entries: Record<string, CachedEntry>;
}

interface AppleEditorialVideoEntry {
  video?: string;
}

interface AppleEditorialVideo {
  motionDetailSquare?: AppleEditorialVideoEntry;
  motionSquareVideo1x1?: AppleEditorialVideoEntry;
  [key: string]: AppleEditorialVideoEntry | undefined;
}

interface AppleResource {
  id?: string;
  type?: string;
  attributes?: {
    name?: string;
    artistName?: string;
    albumName?: string;
    durationInMillis?: number;
    editorialVideo?: AppleEditorialVideo;
  };
}

interface AppleSearchResponse {
  results?: {
    songs?: { data?: AppleResource[] };
    albums?: { data?: AppleResource[] };
  };
}

export interface HlsVariant {
  url: string;
  width: number;
  height: number;
  bandwidth: number;
  codecs: string;
  isAvc: boolean;
}

class UpstreamBlockedError extends Error {
  readonly status: number;
  readonly retryAfterMs: number | null;
  constructor(status: number, retryAfterMs: number | null = null) {
    super(`Apple Music upstream returned HTTP ${status}`);
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

export function isSafeHttpsVideoUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (!parsed.hostname) return false;
  if (parsed.username !== '' || parsed.password !== '') return false;
  return true;
}

function stripReleaseSuffix(value: string): string {
  const stripped = value.replace(RELEASE_SUFFIX_REGEX, '').trim();
  return stripped || value.trim();
}

function isStrongContainment(a: string, b: string): boolean {
  if (!a || !b) return false;
  const shorter = a.length <= b.length ? a : b;
  const longer = a.length <= b.length ? b : a;
  if (shorter.length < 3) return false;
  if (!longer.includes(shorter)) return false;
  return shorter.length / longer.length >= 0.5;
}

function scoreArtist(candArtistRaw: string, queryArtistRaw: string): number {
  const qNorm = normalizeLookupText(stripArtistParenthetical(queryArtistRaw));
  const cNorm = normalizeLookupText(stripArtistParenthetical(candArtistRaw));
  if (!qNorm || !cNorm) return 0;
  if (qNorm === cNorm) return 40;
  if (isStrongContainment(qNorm, cNorm)) return 30;
  return 0;
}

function scoreNameMatch(candRaw: string, queryRaw: string, exactPts: number, containPts: number): number {
  const qNorm = normalizeLookupText(stripReleaseSuffix(queryRaw));
  const cNorm = normalizeLookupText(stripReleaseSuffix(candRaw));
  if (!qNorm || !cNorm) return 0;
  if (qNorm === cNorm) return exactPts;
  if (isStrongContainment(qNorm, cNorm)) return containPts;
  return 0;
}

export function scoreMotionCandidate(
  candidate: {
    kind: 'album' | 'song';
    name: string;
    artistName: string;
    albumName?: string;
    durationInMillis?: number;
  },
  query: MotionCoverQuery,
): number {
  const artistPts = scoreArtist(candidate.artistName, query.artist);
  if (artistPts === 0) return 0;

  let score = artistPts;

  if (candidate.kind === 'album') {
    const albumPts = query.album ? scoreNameMatch(candidate.name, query.album, 55, 40) : 0;
    const singleTitlePts = scoreNameMatch(candidate.name, query.title, 45, 35);
    const bestNamePts = Math.max(albumPts, singleTitlePts);
    if (bestNamePts === 0) return 0;
    score += bestNamePts;
  } else {
    const titlePts = scoreNameMatch(candidate.name, query.title, 45, 35);
    if (titlePts === 0) return 0;
    score += titlePts;

    if (query.album && candidate.albumName) {
      score += scoreNameMatch(candidate.albumName, query.album, 15, 10);
    }

    if (
      typeof query.duration === 'number' &&
      query.duration > 0 &&
      typeof candidate.durationInMillis === 'number' &&
      candidate.durationInMillis > 0
    ) {
      const diffSec = Math.abs(candidate.durationInMillis / 1000 - query.duration);
      if (diffSec <= 3) score += 10;
      else if (diffSec <= 6) score += 5;
      else if (diffSec > 15) score -= 30;
    }
  }

  return Math.max(0, Math.min(100, score));
}

export function extractSquareEditorialVideoUrl(ev?: AppleEditorialVideo): string | null {
  if (!ev || typeof ev !== 'object') return null;
  const preferred = [ev.motionDetailSquare?.video, ev.motionSquareVideo1x1?.video];
  for (const url of preferred) {
    if (typeof url === 'string' && isSafeHttpsVideoUrl(url)) {
      return url.trim();
    }
  }
  return null;
}

export function parseMasterHlsVariants(masterText: string, masterUrl: string): HlsVariant[] {
  const lines = masterText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const variants: HlsVariant[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.startsWith('#EXT-X-STREAM-INF:')) continue;
    const nextLine = lines[i + 1];
    if (!nextLine || nextLine.startsWith('#')) continue;

    let resolvedUrl: string;
    try {
      resolvedUrl = new URL(nextLine, masterUrl).toString();
    } catch {
      continue;
    }
    if (!isSafeHttpsVideoUrl(resolvedUrl)) continue;

    const resMatch = line.match(/RESOLUTION=(\d+)x(\d+)/i);
    if (!resMatch) continue;
    const width = Number(resMatch[1]);
    const height = Number(resMatch[2]);
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) continue;

    const bwMatch = line.match(/(?:^|,)\s*BANDWIDTH=(\d+)/i);
    const bandwidth = bwMatch ? Number(bwMatch[1]) : 0;
    const codecsMatch = line.match(/CODECS="([^"]+)"/i);
    const codecs = codecsMatch ? codecsMatch[1] : '';
    const isAvc = /\bavc1\b/i.test(codecs);

    variants.push({
      url: resolvedUrl,
      width,
      height,
      bandwidth,
      codecs,
      isAvc,
    });
  }

  return variants;
}

export function extractSingleMp4FromVariantPlaylist(
  variantText: string,
  variantUrl: string,
): string | null {
  const mapMatch = variantText.match(/#EXT-X-MAP:URI="([^"]+)"/i);
  const mapUri = mapMatch ? mapMatch[1].trim() : null;
  const segmentUris = [
    ...new Set(
      variantText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0 && !l.startsWith('#')),
    ),
  ];
  if (segmentUris.length !== 1) return null;
  const segUri = segmentUris[0];
  if (mapUri && mapUri !== segUri) return null;
  if (!/\.mp4(?:$|\?)/i.test(segUri)) return null;
  try {
    const resolved = new URL(segUri, variantUrl).toString();
    return isSafeHttpsVideoUrl(resolved) ? resolved : null;
  } catch {
    return null;
  }
}

export function pickBestHlsVariant(variants: HlsVariant[], maxDim = MAX_VIDEO_DIMENSION): HlsVariant | null {
  if (variants.length === 0) return null;

  const squareOrAll = variants.filter((v) => Math.abs(v.width - v.height) <= 8);
  const pool = squareOrAll.length > 0 ? squareOrAll : variants;
  const withinCap = pool.filter((v) => v.width <= maxDim && v.height <= maxDim);
  const sized = withinCap.length > 0 ? withinCap : pool;

  const avcPool = sized.filter((v) => v.isAvc);
  const finalPool = avcPool.length > 0 ? avcPool : sized;

  const sorted = [...finalPool].sort((a, b) => {
    const dimDiff = Math.max(b.width, b.height) - Math.max(a.width, a.height);
    if (dimDiff !== 0) return dimDiff;
    return b.bandwidth - a.bandwidth;
  });

  return sorted[0] ?? null;
}

function decodeJwtPayload(token: string): { header?: Record<string, unknown>; payload?: Record<string, unknown> } {
  const parts = token.split('.');
  if (parts.length !== 3) return {};
  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as Record<string, unknown>;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as Record<string, unknown>;
    return { header, payload };
  } catch {
    return {};
  }
}

export function extractAppleWebTokenFromJs(jsText: string, nowMs: number): { token: string; expiresAt: number } | null {
  const matches = jsText.match(JWT_REGEX);
  if (!matches || matches.length === 0) return null;

  const candidates: Array<{ token: string; expiresAt: number; priority: number }> = [];
  for (const token of matches) {
    const { header, payload } = decodeJwtPayload(token);
    if (!header || !payload) continue;
    if (header.alg !== 'ES256') continue;
    const expSec = typeof payload.exp === 'number' ? payload.exp : 0;
    const expiresAt = expSec > 0 ? expSec * 1000 : nowMs + TOKEN_FALLBACK_TTL_MS;
    if (expiresAt <= nowMs + 60_000) continue;

    let priority = 1;
    if (header.kid === 'WebPlayKid' || payload.iss === 'AMPWebPlay') {
      priority = 3;
    } else if (typeof header.kid === 'string' && typeof payload.iss === 'string') {
      priority = 2;
    }
    candidates.push({ token, expiresAt, priority });
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.priority - a.priority || b.expiresAt - a.expiresAt);
  return { token: candidates[0].token, expiresAt: candidates[0].expiresAt };
}

function parseRetryAfterMs(headerValue: string | null): number | null {
  if (!headerValue) return null;
  const trimmed = headerValue.trim();
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(MAX_COOLDOWN_MS, seconds * 1000);
  }
  const parsedDate = Date.parse(trimmed);
  if (Number.isFinite(parsedDate)) {
    const delta = parsedDate - Date.now();
    if (delta > 0) return Math.min(MAX_COOLDOWN_MS, delta);
  }
  return null;
}

function cacheKeyForQuery(query: MotionCoverQuery): string {
  const artist = normalizeLookupText(stripArtistParenthetical(query.artist));
  const album = query.album ? normalizeLookupText(stripReleaseSuffix(query.album)) : '';
  const title = normalizeLookupText(stripReleaseSuffix(query.title));
  return `${artist}|${album}|${title}`;
}

export function createMotionCoverLookup(options: MotionCoverLookupOptions = {}) {
  const fetchImpl: MotionCoverFetchLike = options.fetchImpl ?? ((url, init) => fetch(url, init));
  const now = options.now ?? (() => Date.now());
  const cacheFile =
    options.cacheFile === undefined
      ? join(import.meta.dir, '..', '.cache', 'motion-covers.json')
      : options.cacheFile;
  const timeoutMs = options.timeoutMs ?? MOTION_COVER_TIMEOUT_MS;
  const hitTtlMs = options.hitTtlMs ?? MOTION_COVER_HIT_TTL_MS;
  const missTtlMs = options.missTtlMs ?? MOTION_COVER_MISS_TTL_MS;
  const maxEntries = options.maxEntries ?? MOTION_COVER_MAX_ENTRIES;
  const cooldown401Ms = options.cooldown401Ms ?? COOLDOWN_401_MS;
  const cooldown403Ms = options.cooldown403Ms ?? COOLDOWN_403_MS;
  const cooldown429Ms = options.cooldown429Ms ?? COOLDOWN_429_MS;

  const cache = new Map<string, CachedEntry>();
  const inflight = new Map<string, Promise<MotionCoverResult>>();
  let queueTail: Promise<void> = Promise.resolve();

  let cachedToken: { token: string; expiresAt: number } | null = null;
  let blockedUntil = 0;
  let diskLoaded = false;

  function loadDiskCacheOnce(): void {
    if (diskLoaded || !cacheFile) return;
    diskLoaded = true;
    try {
      if (!existsSync(cacheFile)) return;
      const raw = readFileSync(cacheFile, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DiskCachePayload>;
      if (!parsed || typeof parsed.entries !== 'object' || !parsed.entries) return;
      const t = now();
      for (const [k, entry] of Object.entries(parsed.entries)) {
        if (
          entry &&
          typeof entry.expiresAt === 'number' &&
          entry.expiresAt > t &&
          entry.result &&
          typeof entry.result.found === 'boolean'
        ) {
          cache.set(k, entry);
        }
      }
    } catch {
      // Corrupt or unreadable disk cache starts fresh.
    }
  }

  function persistDiskCache(): void {
    if (!cacheFile) return;
    try {
      mkdirSync(dirname(cacheFile), { recursive: true });
      const entries: Record<string, CachedEntry> = {};
      for (const [k, v] of cache.entries()) {
        entries[k] = v;
      }
      const payload: DiskCachePayload = { version: 1, entries };
      writeFileSync(cacheFile, JSON.stringify(payload), 'utf8');
    } catch {
      // Disk write errors never fail a lookup.
    }
  }

  function writeCache(key: string, result: MotionCoverResult): void {
    const t = now();
    const ttl = result.found ? hitTtlMs : missTtlMs;
    if (cache.has(key)) {
      cache.delete(key);
    } else if (cache.size >= maxEntries) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey !== undefined) cache.delete(oldestKey);
    }
    cache.set(key, { result, expiresAt: t + ttl, cachedAt: t });
    persistDiskCache();
  }

  async function fetchWithTimeout(
    url: string,
    headers: Record<string, string>,
  ): Promise<MotionCoverFetchResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetchImpl(url, { headers, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  async function ensureAppleToken(): Promise<string | null> {
    const t = now();
    if (cachedToken && cachedToken.expiresAt - TOKEN_EXPIRY_BUFFER_MS > t) {
      return cachedToken.token;
    }

    const pageRes = await fetchWithTimeout(APPLE_BROWSE_URL, {
      'User-Agent': USER_AGENT,
      Accept: 'text/html',
    });
    if (pageRes.status === 401 || pageRes.status === 403 || pageRes.status === 429) {
      throw new UpstreamBlockedError(pageRes.status, parseRetryAfterMs(pageRes.headers?.get('retry-after') ?? null));
    }
    if (!pageRes.ok) return null;

    const html = await pageRes.text();
    const jsMatches = [...html.matchAll(/\/assets\/index[^"']+\.js/g)].map((m) => m[0]);
    const uniqueJs = [...new Set(jsMatches)].slice(0, 3);

    for (const jsPath of uniqueJs) {
      const jsUrl = `${APPLE_WEB_ORIGIN}${jsPath}`;
      const jsRes = await fetchWithTimeout(jsUrl, {
        'User-Agent': USER_AGENT,
        Referer: APPLE_WEB_REFERER,
      });
      if (jsRes.status === 401 || jsRes.status === 403 || jsRes.status === 429) {
        throw new UpstreamBlockedError(jsRes.status, parseRetryAfterMs(jsRes.headers?.get('retry-after') ?? null));
      }
      if (!jsRes.ok) continue;
      const jsText = await jsRes.text();
      const extracted = extractAppleWebTokenFromJs(jsText, t);
      if (extracted) {
        cachedToken = extracted;
        return extracted.token;
      }
    }

    return null;
  }

  async function searchCatalog(
    token: string,
    storefront: string,
    term: string,
  ): Promise<AppleSearchResponse | null> {
    const url = `${APPLE_API_BASE}/${storefront}/search?types=songs,albums&limit=10&extend=editorialVideo&term=${encodeURIComponent(term)}`;
    const res = await fetchWithTimeout(url, {
      Authorization: `Bearer ${token}`,
      Origin: APPLE_WEB_ORIGIN,
      Referer: APPLE_WEB_REFERER,
      Accept: 'application/json',
      'User-Agent': USER_AGENT,
    });
    if (res.status === 401 || res.status === 403 || res.status === 429) {
      throw new UpstreamBlockedError(res.status, parseRetryAfterMs(res.headers?.get('retry-after') ?? null));
    }
    if (!res.ok) return null;
    return (await res.json()) as AppleSearchResponse;
  }

  async function resolveHlsStream(
    masterUrl: string,
  ): Promise<{ url: string; width: number | null; height: number | null }> {
    try {
      const res = await fetchWithTimeout(masterUrl, {
        'User-Agent': USER_AGENT,
        Accept: 'application/vnd.apple.mpegurl, text/plain, */*',
      });
      if (!res.ok) {
        return { url: masterUrl, width: null, height: null };
      }
      const text = await res.text();
      const variants = parseMasterHlsVariants(text, masterUrl);
      const best = pickBestHlsVariant(variants, MAX_VIDEO_DIMENSION);
      if (best) {
        try {
          const variantRes = await fetchWithTimeout(best.url, {
            'User-Agent': USER_AGENT,
            Accept: 'application/vnd.apple.mpegurl, text/plain, */*',
          });
          if (variantRes.ok) {
            const variantText = await variantRes.text();
            const directMp4 = extractSingleMp4FromVariantPlaylist(variantText, best.url);
            if (directMp4) {
              return { url: directMp4, width: best.width, height: best.height };
            }
          }
        } catch {
          // Fall back to the variant playlist URL.
        }
        return { url: best.url, width: best.width, height: best.height };
      }
    } catch {
      // Fall back to the master manifest URL if variant parsing fails.
    }
    return { url: masterUrl, width: null, height: null };
  }

  function findBestCandidate(
    data: AppleSearchResponse,
    query: MotionCoverQuery,
  ): { videoUrl: string; score: number } | null {
    let best: { videoUrl: string; score: number } | null = null;

    const consider = (
      kind: 'album' | 'song',
      resource: AppleResource,
    ) => {
      const attrs = resource.attributes;
      if (!attrs) return;
      const videoUrl = extractSquareEditorialVideoUrl(attrs.editorialVideo);
      if (!videoUrl) return;
      const score = scoreMotionCandidate(
        {
          kind,
          name: attrs.name ?? '',
          artistName: attrs.artistName ?? '',
          albumName: attrs.albumName,
          durationInMillis: attrs.durationInMillis,
        },
        query,
      );
      if (score >= MIN_MOTION_COVER_SCORE && (!best || score > best.score)) {
        best = { videoUrl, score };
      }
    };

    for (const album of data.results?.albums?.data ?? []) {
      consider('album', album);
    }
    for (const song of data.results?.songs?.data ?? []) {
      consider('song', song);
    }

    return best;
  }

  function enqueueSerial<T>(task: () => Promise<T>): Promise<T> {
    const run = queueTail.then(task, task);
    queueTail = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  async function executeUpstreamLookup(query: MotionCoverQuery): Promise<{
    result: MotionCoverResult;
    cacheable: boolean;
  }> {
    if (now() < blockedUntil) {
      return { result: MISS_RESULT, cacheable: false };
    }

    try {
      const token = await ensureAppleToken();
      if (!token) {
        return { result: MISS_RESULT, cacheable: false };
      }

      const cleanArtist = stripArtistParenthetical(query.artist).trim();
      const cleanAlbum = query.album ? stripReleaseSuffix(query.album).trim() : '';
      const cleanTitle = stripReleaseSuffix(query.title).trim();

      const hasCjk = CJK_REGEX.test(`${query.title} ${query.artist} ${query.album ?? ''}`);
      const storefronts = hasCjk ? ['jp', 'us'] : ['us'];
      const terms = [...new Set([
        cleanAlbum ? `${cleanArtist} ${cleanAlbum}` : '',
        `${cleanArtist} ${cleanTitle}`,
      ].filter((s) => s.trim().length > 0))];

      let bestMatch: { videoUrl: string; score: number } | null = null;

      for (const sf of storefronts) {
        for (const term of terms) {
          const data = await searchCatalog(token, sf, term);
          if (!data) continue;
          const hit = findBestCandidate(data, query);
          if (hit && (!bestMatch || hit.score > bestMatch.score)) {
            bestMatch = hit;
            if (bestMatch.score >= 90) break;
          }
        }
        if (bestMatch) break;
      }

      if (!bestMatch) {
        return { result: MISS_RESULT, cacheable: true };
      }

      const stream = await resolveHlsStream(bestMatch.videoUrl);
      return {
        result: {
          found: true,
          url: stream.url,
          width: stream.width,
          height: stream.height,
          matchScore: bestMatch.score,
        },
        cacheable: true,
      };
    } catch (err) {
      if (err instanceof UpstreamBlockedError) {
        const baseCooldown =
          err.status === 401
            ? cooldown401Ms
            : err.status === 403
              ? cooldown403Ms
              : cooldown429Ms;
        if (err.status === 401) {
          cachedToken = null;
        }
        const waitMs = Math.max(baseCooldown, err.retryAfterMs ?? 0);
        blockedUntil = Math.max(blockedUntil, now() + waitMs);
        return { result: MISS_RESULT, cacheable: false };
      }
      return { result: MISS_RESULT, cacheable: false };
    }
  }

  async function lookup(query: MotionCoverQuery): Promise<MotionCoverResult> {
    const title = query.title.trim();
    const artist = query.artist.trim();
    const album = query.album?.trim() || undefined;
    if (!title || !artist) return MISS_RESULT;

    loadDiskCacheOnce();

    const normalizedQuery: MotionCoverQuery = {
      title,
      artist,
      album,
      duration: typeof query.duration === 'number' && Number.isFinite(query.duration) && query.duration > 0
        ? query.duration
        : undefined,
    };

    const key = cacheKeyForQuery(normalizedQuery);
    const existing = cache.get(key);
    if (existing && existing.expiresAt > now()) {
      return existing.result;
    }

    if (now() < blockedUntil) {
      return MISS_RESULT;
    }

    const pending = inflight.get(key);
    if (pending) return pending;

    const work = enqueueSerial(async () => {
      const recheck = cache.get(key);
      if (recheck && recheck.expiresAt > now()) {
        return recheck.result;
      }
      const { result, cacheable } = await executeUpstreamLookup(normalizedQuery);
      if (cacheable) {
        writeCache(key, result);
      }
      return result;
    }).finally(() => {
      inflight.delete(key);
    });

    inflight.set(key, work);
    return work;
  }

  function clear(): void {
    cache.clear();
    inflight.clear();
    cachedToken = null;
    blockedUntil = 0;
    diskLoaded = false;
  }

  function getBlockedUntil(): number {
    return blockedUntil;
  }

  return { lookup, clear, getBlockedUntil };
}

export const motionCoverLookup = createMotionCoverLookup();
