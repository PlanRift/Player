// ytm-downloader.js - Server-side YouTube Music Downloader & Persistent Cookie Manager
// Cross-platform (Windows & Linux/macOS) with 128kbps expiration safeguard.
import fs from 'fs/promises';
import fsSync from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { execFile, spawn } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import {
  getFfmpegBinaryPath,
  writeAudioMetadata,
  fetchRemoteCoverBuffer,
  detectImageInfo,
} from './audio-tagger.js';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, '..');

// Persistent cookies storage strictly OUTSIDE G:\Server\Music / STORAGE_DIR
export const COOKIES_CONFIG_DIR = path.resolve(__dirname, 'config');
export const COOKIES_FILE_PATH = path.resolve(COOKIES_CONFIG_DIR, 'cookies.txt');

// Format-aware bitrate safeguard thresholds:
// - 256kbps AAC (.m4a): pause if stream bitrate <= 135kbps (free-tier 128kbps AAC fallback)
// - High-Quality Opus (.opus): pause only if stream bitrate <= 70kbps (format 251 Opus naturally streams at ~128-160kbps)
export const LOW_BITRATE_THRESHOLD_M4A_KBPS = 135;
export const LOW_BITRATE_THRESHOLD_OPUS_KBPS = 70;
export const LOW_BITRATE_THRESHOLD_KBPS = LOW_BITRATE_THRESHOLD_M4A_KBPS;

export function getBitrateThresholdForFormat(format) {
  return String(format || '').toLowerCase() === 'm4a'
    ? LOW_BITRATE_THRESHOLD_M4A_KBPS
    : LOW_BITRATE_THRESHOLD_OPUS_KBPS;
}
const ALLOWED_FORMATS = new Set(['opus', 'm4a']);

// Ranked yt-dlp format selectors. Every chain ends in a generic fallback so a single
// missing format ID (141 / 251) never hard-fails the track; the bitrate safeguard
// judges whatever stream was actually selected.
export const FORMAT_SELECTOR_M4A = '141/bestaudio[ext=m4a][abr>=200]/140/bestaudio[ext=m4a]/bestaudio';
export const FORMAT_SELECTOR_OPUS = '251/bestaudio[acodec=opus]/250/249/bestaudio';

export function getFormatSelectorForFormat(format) {
  return String(format || '').toLowerCase() === 'm4a' ? FORMAT_SELECTOR_M4A : FORMAT_SELECTOR_OPUS;
}

// Player clients that expose YouTube Music Premium streams (141 / 251) for a signed-in session.
// Only sent together with --cookies; anonymous runs keep yt-dlp's own client defaults.
export const YTM_EXTRACTOR_ARGS = 'youtube:player_client=web_music,web,tv';

export function buildYtmClientArgs(cookiesActivePath, { useMusicClients = true } = {}) {
  const args = [];
  if (cookiesActivePath) {
    if (useMusicClients) args.push('--extractor-args', YTM_EXTRACTOR_ARGS);
    args.push('--cookies', cookiesActivePath);
  }
  return args;
}

const FORMAT_UNAVAILABLE_RE = /Requested format is not available/i;

export function isFormatUnavailableError(message) {
  return FORMAT_UNAVAILABLE_RE.test(String(message || ''));
}

/**
 * Explain a yt-dlp "Requested format is not available" failure that survived the whole
 * fallback chain. The chain ends in bare `bestaudio`, so this means yt-dlp was offered no
 * audio stream at all for the track, which a fresh cookies.txt does not change.
 */
export function describeFormatUnavailable(trackLabel) {
  return (
    `[Unavailable] ${trackLabel}: yt-dlp found no downloadable audio stream, even with the full format fallback chain. ` +
    'The track is likely region-locked or unavailable on YouTube Music. This is not a cookie issue. ' +
    'If every track of every album fails this way, update yt-dlp.'
  );
}
const ALLOWED_DEST_MODES = new Set(['current', 'choose', 'auto']);
const ALLOWED_METADATA_MODES = new Set(['auto', 'manual']);
const YT_HOST_RE = /^(?:(?:www|music|m)\.)?(?:youtube\.com|youtu\.be)$/i;
const YTM_ARTIST_HANDLE_RE = /^\/(@[^/]+)(?:\/.*)?$/;
const YTM_ARTIST_CHANNEL_RE = /^\/channel\/(UC[A-Za-z0-9_-]+)(?:\/.*)?$/;
const YTM_RELEASE_MPREB_ID_RE = /^MPREb_[A-Za-z0-9_-]+$/;
const CANONICAL_MPREB_URL_RE = /^https:\/\/music\.youtube\.com\/browse\/MPREb_[A-Za-z0-9_-]+$/;
const YTM_INNERTUBE_CLIENT_NAME = 'WEB_REMIX';
const YTM_INNERTUBE_CLIENT_VERSION = '1.20261201.01.00';
const YTM_INNERTUBE_RESOLVE_URL = 'https://music.youtube.com/youtubei/v1/navigation/resolve_url?prettyPrint=false';
const YTM_INNERTUBE_BROWSE_URL = 'https://music.youtube.com/youtubei/v1/browse?prettyPrint=false';

/**
 * Resolve ffmpeg binary checking FFMPEG_PATH, portable bin/ folder, server/bin/, ffmpeg-static, and PATH.
 */
export function resolveFfmpegBinaryForYtm() {
  const isWin = process.platform === 'win32';
  const exeName = isWin ? 'ffmpeg.exe' : 'ffmpeg';
  if (process.env.FFMPEG_PATH && fsSync.existsSync(process.env.FFMPEG_PATH)) {
    return process.env.FFMPEG_PATH;
  }
  const localCandidates = [
    path.join(PROJECT_DIR, 'bin', exeName),
    path.join(__dirname, 'bin', exeName),
  ];
  for (const cand of localCandidates) {
    if (fsSync.existsSync(cand)) return cand;
  }
  return getFfmpegBinaryPath();
}

/**
 * Strip noisy YouTube title suffixes like "(Official Audio)", "[Official Music Video]", "(Lyrics)", etc.
 */
export function cleanYtmTitle(rawTitle) {
  let s = String(rawTitle || '').normalize('NFC').trim();
  if (!s) return '';
  const suffixRe =
    /\s*[\(\[\{]\s*(?:official\s+(?:music\s+|lyric\s+|visualizer\s+)?(?:audio|video|mv|visualizer|hd|4k)|lyrics?\s*(?:video)?|audio\s*(?:only)?|music\s+video|hd|4k|hq|mv)\s*[\)\]\}]\s*$/i;
  let prev;
  do {
    prev = s;
    s = s.replace(suffixRe, '').trim();
  } while (s !== prev && s.length > 0);
  return s;
}

/**
 * Parse individual artist names from yt-dlp JSON:
 * - Prefers info.artists array when present
 * - Falls back to splitting info.artist (or creator/uploader/channel/fallback) on ", " or "; "
 * - Strips trailing " - Topic" from each entry and deduplicates case-insensitively
 */
export function parseYtmArtists(info, fallbackArtist = '') {
  const obj = info && typeof info === 'object' ? info : {};
  const rawList = [];

  const pushCleaned = (raw) => {
    const cleaned = String(raw || '')
      .normalize('NFC')
      .replace(/\s*-\s*Topic$/i, '')
      .trim();
    if (cleaned) rawList.push(cleaned);
  };

  if (Array.isArray(obj.artists) && obj.artists.length > 0) {
    for (const item of obj.artists) {
      for (const part of String(item || '').split(/\s*(?:,|;)\s*/)) {
        pushCleaned(part);
      }
    }
  } else if (typeof obj.artist === 'string' && obj.artist.trim()) {
    for (const part of obj.artist.split(/\s*(?:,|;)\s*/)) {
      pushCleaned(part);
    }
  } else if (Array.isArray(obj.creators) && obj.creators.length > 0) {
    for (const item of obj.creators) pushCleaned(item);
  } else {
    const single =
      obj.creator ||
      obj.uploader ||
      obj.channel ||
      fallbackArtist ||
      '';
    for (const part of String(single).split(/\s*(?:,|;)\s*/)) {
      pushCleaned(part);
    }
  }

  // Deduplicate case-insensitively while preserving order
  const seen = new Set();
  const artists = [];
  for (const name of rawList) {
    const key = name.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      artists.push(name);
    }
  }
  return artists;
}

/**
 * Extract structured YouTube Music metadata from yt-dlp --dump-single-json / .info.json.
 * - artists: array of individual artists
 * - artist: joined with "; " so Navidrome links each collaborator individually
 * - albumArtist: strictly primary artist (artists[0]) so Navidrome & Auto-Sort never merge collabs
 */
export function extractYtmAutoMetadata(info, fallbackTrack = {}, trackIndex = 1, totalTracks = 1) {
  const obj = info && typeof info === 'object' ? info : {};
  const rawTrack = String(obj.track || '').normalize('NFC').trim();
  const rawTitle = cleanYtmTitle(obj.title || fallbackTrack.title || '');
  const title = rawTrack || rawTitle || `Track ${trackIndex}`;

  const artists = parseYtmArtists(obj, fallbackTrack.artist || '');
  const primaryArtist = artists[0] || '';
  const artist = artists.length > 1 ? artists.join('; ') : primaryArtist;
  const albumArtist = primaryArtist;

  const album = String(obj.album || fallbackTrack.album || obj.playlist_title || '')
    .normalize('NFC')
    .replace(/^Album\s*-\s*/i, '')
    .trim();

  const trackNumber =
    Number(obj.track_number) ||
    Number(obj.playlist_index) ||
    Number(fallbackTrack.trackNumber) ||
    Number(trackIndex) ||
    1;

  const rawYear =
    obj.release_year ||
    (obj.release_date ? String(obj.release_date).slice(0, 4) : '') ||
    (obj.upload_date ? String(obj.upload_date).slice(0, 4) : '') ||
    fallbackTrack.year ||
    '';
  const year = /^\d{4}$/.test(String(rawYear)) ? String(rawYear) : '';

  return {
    title,
    artist,
    artists,
    primaryArtist,
    albumArtist,
    album,
    trackNumber,
    totalTracks: Number(totalTracks) || 1,
    year,
  };
}

/**
 * Locate the googleusercontent.com square artwork URL from yt-dlp info thumbnails and rewrite
 * its size parameter to =w1200-h1200-l90-rj. Also returns the best fallback thumbnail URL.
 */
export function selectYtmThumbnailUrls(info) {
  const list = Array.isArray(info?.thumbnails) ? info.thumbnails.filter((t) => t && t.url) : [];
  const urls = list.map((t) => String(t.url));
  if (info?.thumbnail && typeof info.thumbnail === 'string') {
    urls.push(info.thumbnail);
  }

  let googleOriginalUrl = null;
  for (let i = urls.length - 1; i >= 0; i--) {
    if (/googleusercontent\.com/i.test(urls[i])) {
      googleOriginalUrl = urls[i];
      break;
    }
  }

  let googleHiResUrl = null;
  if (googleOriginalUrl) {
    if (/=[whs]\d+[^\s/?#]*$/i.test(googleOriginalUrl)) {
      googleHiResUrl = googleOriginalUrl.replace(/=[whs]\d+[^\s/?#]*$/i, '=w1200-h1200-l90-rj');
    } else if (googleOriginalUrl.includes('=')) {
      googleHiResUrl = googleOriginalUrl.replace(/=[^/?#]+$/, '=w1200-h1200-l90-rj');
    } else {
      googleHiResUrl = `${googleOriginalUrl}=w1200-h1200-l90-rj`;
    }
  }

  // Pick highest resolution fallback thumbnail (for UGC videos with no googleusercontent.com URL)
  const rankedFallback = list
    .filter((t) => !/googleusercontent\.com/i.test(String(t.url)))
    .sort((a, b) => ((Number(b.width) || 0) * (Number(b.height) || 0)) - ((Number(a.width) || 0) * (Number(a.height) || 0)));
  const fallbackUrl =
    rankedFallback[0]?.url ||
    (info?.thumbnail && !/googleusercontent\.com/i.test(String(info.thumbnail)) ? String(info.thumbnail) : null);

  return { googleHiResUrl, googleOriginalUrl, fallbackUrl };
}

/**
 * Center-crop a non-square (or WebP) image buffer into a clean square JPEG via ffmpeg in os.tmpdir().
 */
async function squareCropImageToJpegBuffer(rawBuffer) {
  const ffmpegBin = resolveFfmpegBinaryForYtm();
  const stamp = `ytm_crop_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const tmpIn = path.join(os.tmpdir(), `${stamp}_in`);
  const tmpOut = path.join(os.tmpdir(), `${stamp}_out.jpg`);
  try {
    await fs.writeFile(tmpIn, rawBuffer);
    await execFileAsync(
      ffmpegBin,
      [
        '-y',
        '-i',
        tmpIn,
        '-vf',
        "crop='min(iw,ih)':'min(iw,ih)',scale='min(1200,iw)':'min(1200,ih)'",
        '-frames:v',
        '1',
        '-q:v',
        '2',
        tmpOut,
      ],
      { timeout: 20000, windowsHide: true }
    );
    const cropped = await fs.readFile(tmpOut);
    detectImageInfo(cropped);
    return cropped;
  } finally {
    await fs.unlink(tmpIn).catch(() => {});
    await fs.unlink(tmpOut).catch(() => {});
  }
}

/**
 * Fetch 1200x1200 native square YouTube Music cover art via Node's built-in fetch,
 * falling back to center-cropped ffmpeg thumbnail when a UGC video has no googleusercontent.com URL.
 */
async function fetchYtmAutoCoverBuffer(info, cacheMap, logFn = () => {}) {
  const { googleHiResUrl, googleOriginalUrl, fallbackUrl } = selectYtmThumbnailUrls(info);

  const tryFetchDirect = async (url) => {
    if (!url) return null;
    if (cacheMap && cacheMap.has(url)) return cacheMap.get(url);
    const buf = await fetchRemoteCoverBuffer(url);
    const imgInfo = detectImageInfo(buf);
    // Ensure MP4/Opus consumers always receive JPEG/PNG (convert WebP cleanly via ffmpeg)
    const finalBuf = imgInfo.mime === 'image/webp' ? await squareCropImageToJpegBuffer(buf) : buf;
    if (cacheMap) cacheMap.set(url, finalBuf);
    return finalBuf;
  };

  if (googleHiResUrl) {
    try {
      const buf = await tryFetchDirect(googleHiResUrl);
      if (buf) {
        logFn(`[AutoMeta] Fetched 1200x1200 square YTM cover art`);
        return buf;
      }
    } catch (_) {
      // Retry original googleusercontent URL before falling back to UGC thumbnail
      if (googleOriginalUrl && googleOriginalUrl !== googleHiResUrl) {
        try {
          const buf = await tryFetchDirect(googleOriginalUrl);
          if (buf) {
            logFn(`[AutoMeta] Fetched native YTM square cover art`);
            return buf;
          }
        } catch (_) {}
      }
    }
  }

  if (fallbackUrl) {
    try {
      if (cacheMap && cacheMap.has(`crop:${fallbackUrl}`)) {
        return cacheMap.get(`crop:${fallbackUrl}`);
      }
      const rawBuf = await fetchRemoteCoverBuffer(fallbackUrl);
      const cropped = await squareCropImageToJpegBuffer(rawBuf);
      if (cacheMap) cacheMap.set(`crop:${fallbackUrl}`, cropped);
      logFn(`[AutoMeta] Center-cropped UGC video thumbnail to square cover art via ffmpeg`);
      return cropped;
    } catch (err) {
      logFn(`[AutoMeta] Cover art fallback warning: ${err.message}`, 'warn');
    }
  }

  return null;
}

/**
 * Construct a standard FLAC/Vorbis METADATA_BLOCK_PICTURE base64 string in pure Node.js (Buffer).
 * Zero external tools (no opustags required).
 */
export function buildFlacPictureBlockBase64(coverBuffer, description = '') {
  const info = detectImageInfo(coverBuffer);
  const mimeBuf = Buffer.from(info.mime || 'image/jpeg', 'ascii');
  const descBuf = Buffer.from(String(description || ''), 'utf8');
  const width = Number(info.width) || 0;
  const height = Number(info.height) || 0;
  const colorDepth = info.mime === 'image/png' ? 32 : 24;

  const headerSize = 4 + 4 + mimeBuf.length + 4 + descBuf.length + 4 + 4 + 4 + 4 + 4;
  const block = Buffer.allocUnsafe(headerSize + coverBuffer.length);
  let off = 0;

  block.writeUInt32BE(3, off); off += 4;                  // Picture type: 3 = Cover (front)
  block.writeUInt32BE(mimeBuf.length, off); off += 4;     // MIME type byte length
  mimeBuf.copy(block, off); off += mimeBuf.length;        // MIME type ASCII string
  block.writeUInt32BE(descBuf.length, off); off += 4;     // Description byte length
  if (descBuf.length > 0) {
    descBuf.copy(block, off); off += descBuf.length;      // Description UTF-8 string
  }
  block.writeUInt32BE(width, off); off += 4;              // Width (px)
  block.writeUInt32BE(height, off); off += 4;             // Height (px)
  block.writeUInt32BE(colorDepth, off); off += 4;         // Color depth (bits/pixel)
  block.writeUInt32BE(0, off); off += 4;                  // Indexed colors (0 for non-indexed)
  block.writeUInt32BE(coverBuffer.length, off); off += 4; // Picture data length
  coverBuffer.copy(block, off);                           // Raw image bytes

  return block.toString('base64');
}

function escapeFfMetadataValue(val) {
  return String(val ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/=/g, '\\=')
    .replace(/;/g, '\\;')
    .replace(/#/g, '\\#')
    .replace(/\r?\n/g, '\\\n');
}

/**
 * Cross-platform zero-dependency metadata + cover embedding using pure Node.js Buffer + ffmpeg:
 * - .m4a (AAC): ffmpeg -y -i <audio> -i <cover> -map 0:a -map 1:v -c copy -disposition:v:0 attached_pic <tmp>
 * - .opus (Ogg Opus): pure Node.js METADATA_BLOCK_PICTURE + ;FFMETADATA1 injected via
 *   ffmpeg -y -i <audio> -i <meta.txt> -map 0:a -map_metadata:s:a:0 0:s:a:0 -map_metadata:s:a:0 1 -c copy <tmp>
 */
export async function embedAutoMetadataAndCover(audioPath, meta, coverBuffer) {
  const ffmpegBin = resolveFfmpegBinaryForYtm();
  const ext = path.extname(audioPath).toLowerCase();
  const stamp = `ytm_embed_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const tempFiles = [];

  try {
    if (ext === '.opus' || ext === '.ogg') {
      const metaFile = path.join(os.tmpdir(), `${stamp}.ffmeta.txt`);
      const tmpOut = path.join(os.tmpdir(), `${stamp}${ext}`);
      tempFiles.push(metaFile, tmpOut);

      const lines = [';FFMETADATA1'];
      const artistTag =
        Array.isArray(meta.artists) && meta.artists.length > 0
          ? meta.artists.join('; ')
          : meta.artist;
      const albumArtistTag =
        meta.albumArtist ||
        (Array.isArray(meta.artists) && meta.artists.length > 0 ? meta.artists[0] : '');

      if (meta.title) lines.push(`TITLE=${escapeFfMetadataValue(meta.title)}`);
      if (artistTag) lines.push(`ARTIST=${escapeFfMetadataValue(artistTag)}`);
      if (albumArtistTag) lines.push(`ALBUMARTIST=${escapeFfMetadataValue(albumArtistTag)}`);
      if (meta.album) lines.push(`ALBUM=${escapeFfMetadataValue(meta.album)}`);
      if (meta.trackNumber) lines.push(`TRACKNUMBER=${escapeFfMetadataValue(String(meta.trackNumber))}`);
      if (meta.totalTracks && meta.totalTracks > 1) {
        lines.push(`TRACKTOTAL=${escapeFfMetadataValue(String(meta.totalTracks))}`);
      }
      if (meta.year) lines.push(`DATE=${escapeFfMetadataValue(meta.year)}`);
      if (coverBuffer && Buffer.isBuffer(coverBuffer) && coverBuffer.length > 0) {
        const b64 = buildFlacPictureBlockBase64(coverBuffer);
        lines.push(`METADATA_BLOCK_PICTURE=${b64}`);
      }

      await fs.writeFile(metaFile, `${lines.join('\n')}\n`, 'utf8');

      await execFileAsync(
        ffmpegBin,
        [
          '-y',
          '-i',
          audioPath,
          '-i',
          metaFile,
          '-map',
          '0:a',
          '-map_metadata:s:a:0',
          '0:s:a:0',
          '-map_metadata:s:a:0',
          '1',
          '-c',
          'copy',
          tmpOut,
        ],
        { timeout: 60000, windowsHide: true }
      );

      await fs.copyFile(tmpOut, audioPath);
      return;
    }

    if (ext === '.m4a' || ext === '.mp4') {
      const tmpOut = path.join(os.tmpdir(), `${stamp}${ext}`);
      tempFiles.push(tmpOut);

      const args = ['-y', '-i', audioPath];
      let hasCover = false;

      if (coverBuffer && Buffer.isBuffer(coverBuffer) && coverBuffer.length > 0) {
        const imgInfo = detectImageInfo(coverBuffer);
        const safeCoverBuf =
          imgInfo.mime === 'image/webp' ? await squareCropImageToJpegBuffer(coverBuffer) : coverBuffer;
        const finalImgInfo = detectImageInfo(safeCoverBuf);
        const coverFile = path.join(os.tmpdir(), `${stamp}${finalImgInfo.ext || '.jpg'}`);
        tempFiles.push(coverFile);
        await fs.writeFile(coverFile, safeCoverBuf);
        args.push('-i', coverFile);
        hasCover = true;
      }

      args.push('-map', '0:a');
      if (hasCover) {
        args.push('-map', '1:v', '-c', 'copy', '-disposition:v:0', 'attached_pic');
      } else {
        args.push('-c', 'copy');
      }

      const artistTag =
        Array.isArray(meta.artists) && meta.artists.length > 0
          ? meta.artists.join('; ')
          : meta.artist;
      const albumArtistTag =
        meta.albumArtist ||
        (Array.isArray(meta.artists) && meta.artists.length > 0 ? meta.artists[0] : '');

      if (meta.title) args.push('-metadata', `title=${meta.title}`);
      if (artistTag) args.push('-metadata', `artist=${artistTag}`);
      if (albumArtistTag) args.push('-metadata', `album_artist=${albumArtistTag}`);
      if (meta.album) args.push('-metadata', `album=${meta.album}`);
      if (meta.trackNumber) {
        const trackStr =
          meta.totalTracks && meta.totalTracks > 1
            ? `${meta.trackNumber}/${meta.totalTracks}`
            : String(meta.trackNumber);
        args.push('-metadata', `track=${trackStr}`);
      }
      if (meta.year) args.push('-metadata', `date=${meta.year}`);
      args.push('-movflags', '+faststart', tmpOut);

      await execFileAsync(ffmpegBin, args, { timeout: 60000, windowsHide: true });
      await fs.copyFile(tmpOut, audioPath);
      return;
    }

    // Fallback for any other audio container
    await writeAudioMetadata(
      audioPath,
      {
        title: meta.title || undefined,
        artist: meta.artist || undefined,
        album: meta.album || undefined,
        year: meta.year || undefined,
        trackNumber: meta.trackNumber || undefined,
        totalTracks: meta.totalTracks || 1,
        coverBuffer: coverBuffer || undefined,
      },
      os.tmpdir()
    );
  } finally {
    for (const f of tempFiles) {
      await fs.unlink(f).catch(() => {});
    }
  }
}
const YT_COOKIE_DOMAINS = ['youtube.com', 'google.com', 'googleusercontent.com'];
const YT_AUTH_COOKIE_NAMES = new Set([
  'SID',
  'HSID',
  'SSID',
  'APISID',
  'SAPISID',
  '__Secure-1PSID',
  '__Secure-3PSID',
  '__Secure-1PAPISID',
  '__Secure-3PAPISID',
  'LOGIN_INFO',
  'SIDCC',
]);

let cachedYtDlp = null;
let lastYtDlpCheck = 0;

/**
 * Resolve yt-dlp executable across Windows, Linux, and macOS (with python module fallback).
 */
export async function resolveYtDlpBinary(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedYtDlp && (cachedYtDlp.available || now - lastYtDlpCheck < 30000)) {
    return cachedYtDlp;
  }
  lastYtDlpCheck = now;

  const isWin = process.platform === 'win32';
  const candidates = [];

  if (process.env.YT_DLP_PATH) {
    candidates.push({ command: process.env.YT_DLP_PATH, prefixArgs: [] });
  }

  const exeName = isWin ? 'yt-dlp.exe' : 'yt-dlp';
  candidates.push({ command: path.join(__dirname, 'bin', exeName), prefixArgs: [] });
  candidates.push({ command: path.join(PROJECT_DIR, 'bin', exeName), prefixArgs: [] });
  candidates.push({ command: 'yt-dlp', prefixArgs: [] });
  if (isWin) {
    candidates.push({ command: 'yt-dlp.exe', prefixArgs: [] });
    candidates.push({ command: 'py', prefixArgs: ['-m', 'yt_dlp'] });
    candidates.push({ command: 'python', prefixArgs: ['-m', 'yt_dlp'] });
    candidates.push({ command: 'python3', prefixArgs: ['-m', 'yt_dlp'] });
  } else {
    candidates.push({ command: 'python3', prefixArgs: ['-m', 'yt_dlp'] });
    candidates.push({ command: 'python', prefixArgs: ['-m', 'yt_dlp'] });
  }

  for (const cand of candidates) {
    // Skip local path candidates that don't exist
    if (
      (cand.command.includes('/') || cand.command.includes('\\')) &&
      !fsSync.existsSync(cand.command)
    ) {
      continue;
    }
    try {
      const { stdout } = await execFileAsync(
        cand.command,
        [...cand.prefixArgs, '--version'],
        { timeout: 4000, windowsHide: true }
      );
      const version = String(stdout || '').trim().split(/\r?\n/)[0] || 'unknown';
      cachedYtDlp = { available: true, command: cand.command, prefixArgs: cand.prefixArgs, version };
      return cachedYtDlp;
    } catch (_) {
      // Try next candidate
    }
  }

  cachedYtDlp = { available: false, command: null, prefixArgs: [], version: null };
  return cachedYtDlp;
}

/**
 * Parse and validate Netscape cookies.txt content without ever exposing secrets.
 */
export function inspectCookiesContent(rawContent) {
  const normalized = String(rawContent || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const domains = new Set();
  let totalCookies = 0;
  let youtubeCookieCount = 0;
  let hasAuthCookies = false;
  let expiredAuthCount = 0;
  let activeAuthCount = 0;
  const nowSec = Math.floor(Date.now() / 1000);

  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (!line) continue;

    // Netscape files often prefix HttpOnly cookies with "#HttpOnly_" — that IS a real cookie line!
    if (line.startsWith('#HttpOnly_')) {
      line = line.slice('#HttpOnly_'.length);
    } else if (line.startsWith('#')) {
      continue;
    }

    const cols = line.split('\t');
    if (cols.length < 7) continue;

    const domain = cols[0].trim().toLowerCase().replace(/^\./, '');
    const expSec = Number(cols[4]) || 0;
    const cookieName = cols[5].trim();
    const cookieValue = cols[6].trim();
    if (!domain || !cookieName) continue;

    totalCookies += 1;
    domains.add(domain);

    const isYtDomain = YT_COOKIE_DOMAINS.some(
      (d) => domain === d || domain.endsWith(`.${d}`)
    );
    if (isYtDomain) {
      youtubeCookieCount += 1;
      if (YT_AUTH_COOKIE_NAMES.has(cookieName) && cookieValue) {
        hasAuthCookies = true;
        if (expSec > 0 && expSec < nowSec) {
          expiredAuthCount += 1;
        } else {
          activeAuthCount += 1;
        }
      }
    }
  }

  const active = totalCookies > 0 && youtubeCookieCount > 0 && hasAuthCookies && activeAuthCount > 0;
  let warning = '';
  if (totalCookies === 0) {
    warning = 'No valid Netscape cookie entries found.';
  } else if (youtubeCookieCount === 0) {
    warning = 'No YouTube or Google domain cookies found in cookies.txt.';
  } else if (!hasAuthCookies) {
    warning = 'No logged-in YouTube session cookies found (export cookies while signed in).';
  } else if (activeAuthCount === 0 && expiredAuthCount > 0) {
    warning = 'All YouTube authentication cookies appear expired.';
  }

  return {
    normalizedText: normalized,
    totalCookies,
    domainCount: domains.size,
    youtubeCookieCount,
    hasAuthCookies,
    activeAuthCount,
    expiredAuthCount,
    active,
    warning,
  };
}

/**
 * Read current server-side cookies.txt status metadata (never returns raw cookie strings).
 */
export async function getCookieStatus() {
  if (!fsSync.existsSync(COOKIES_FILE_PATH)) {
    return {
      exists: false,
      active: false,
      lastUpdated: null,
      lastUpdatedIso: null,
      domainCount: 0,
      totalCookies: 0,
      youtubeCookieCount: 0,
      hasAuthCookies: false,
      expiredAuthCount: 0,
      warning: 'No cookies.txt configured on server (free-tier 128kbps limit may apply).',
    };
  }

  try {
    const [stat, content] = await Promise.all([
      fs.stat(COOKIES_FILE_PATH),
      fs.readFile(COOKIES_FILE_PATH, 'utf8'),
    ]);
    const info = inspectCookiesContent(content);
    return {
      exists: true,
      active: info.active,
      lastUpdated: stat.mtimeMs,
      lastUpdatedIso: new Date(stat.mtimeMs).toISOString(),
      domainCount: info.domainCount,
      totalCookies: info.totalCookies,
      youtubeCookieCount: info.youtubeCookieCount,
      hasAuthCookies: info.hasAuthCookies,
      expiredAuthCount: info.expiredAuthCount,
      warning: info.warning,
    };
  } catch (err) {
    return {
      exists: false,
      active: false,
      lastUpdated: null,
      lastUpdatedIso: null,
      domainCount: 0,
      totalCookies: 0,
      youtubeCookieCount: 0,
      hasAuthCookies: false,
      expiredAuthCount: 0,
      warning: `Could not read server cookies: ${err.message}`,
    };
  }
}

/**
 * Save validated Netscape cookies.txt content atomically outside G:\Server\Music.
 */
export async function saveCookiesContent(rawContent) {
  const input = String(rawContent || '');
  if (input.includes('\0')) {
    throw new Error('Invalid cookies.txt content (null bytes forbidden)');
  }

  const parsed = inspectCookiesContent(input);
  if (parsed.totalCookies === 0) {
    throw new Error(
      'Invalid cookies.txt format: expected Netscape HTTP Cookie File tab-separated lines (export from YouTube Music using "Get cookies.txt LOCALLY").'
    );
  }

  await fs.mkdir(COOKIES_CONFIG_DIR, { recursive: true });
  let finalContent = parsed.normalizedText.trimStart();
  if (!finalContent.startsWith('# Netscape HTTP Cookie File') && !finalContent.startsWith('# HTTP Cookie File')) {
    finalContent = `# Netscape HTTP Cookie File\n${finalContent}`;
  }
  if (!finalContent.endsWith('\n')) finalContent += '\n';

  const stagePath = path.join(
    COOKIES_CONFIG_DIR,
    `.cookies_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.tmp`
  );
  await fs.writeFile(stagePath, finalContent, { encoding: 'utf8', mode: 0o600 });
  await fs.rename(stagePath, COOKIES_FILE_PATH);
  try {
    await fs.chmod(COOKIES_FILE_PATH, 0o600);
  } catch (_) {}

  return await getCookieStatus();
}

export async function deleteCookiesFile() {
  if (fsSync.existsSync(COOKIES_FILE_PATH)) {
    await fs.unlink(COOKIES_FILE_PATH);
  }
  return await getCookieStatus();
}

/**
 * Validate a YouTube / YouTube Music URL safely.
 */
export function validateYtmUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error('Invalid URL format. Please enter a valid https://music.youtube.com or YouTube URL.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('URL must start with https:// or http://');
  }
  if (!YT_HOST_RE.test(parsed.hostname)) {
    throw new Error(`Unsupported host "${parsed.hostname}". Only YouTube and YouTube Music URLs are supported.`);
  }
  return parsed.toString();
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

export function isYtmReleaseShelfTitle(title) {
  const norm = String(title || '').trim().toLowerCase();
  return norm === 'albums' || norm === 'singles' || norm === 'singles & eps';
}

function extractMprebBrowseIdFromTwoRowItem(item) {
  const renderer = item?.musicTwoRowItemRenderer;
  if (!renderer || typeof renderer !== 'object') return null;
  const browseEp = renderer.navigationEndpoint?.browseEndpoint;
  const browseId = String(browseEp?.browseId || '').trim();
  if (!YTM_RELEASE_MPREB_ID_RE.test(browseId)) return null;
  const pageType =
    browseEp?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType || '';
  if (pageType !== 'MUSIC_PAGE_TYPE_ALBUM') return null;
  return browseId;
}

function getBrowseSections(browseJson) {
  const tabs = browseJson?.contents?.singleColumnBrowseResultsRenderer?.tabs;
  if (!Array.isArray(tabs) || tabs.length === 0) return [];
  const contents = tabs[0]?.tabRenderer?.content?.sectionListRenderer?.contents;
  return Array.isArray(contents) ? contents : [];
}

/**
 * Extract matching "Albums" / "Singles" / "Singles & EPs" carousel shelves from
 * an artist browse response, including each shelf's inline MPREb_ IDs and optional
 * `moreContentButton` browse endpoint (`browseId` + `params`) for full grid expansion.
 */
export function extractArtistReleaseShelvesFromBrowse(browseJson) {
  const sections = getBrowseSections(browseJson);
  const shelves = [];

  for (const section of sections) {
    const carousel = section?.musicCarouselShelfRenderer;
    if (!carousel || typeof carousel !== 'object') continue;
    const header = carousel.header?.musicCarouselShelfBasicHeaderRenderer;
    const title = getRunsText(header?.title);
    if (!isYtmReleaseShelfTitle(title)) continue;

    const inlineIds = [];
    const items = Array.isArray(carousel.contents) ? carousel.contents : [];
    for (const item of items) {
      const id = extractMprebBrowseIdFromTwoRowItem(item);
      if (id) inlineIds.push(id);
    }

    const moreEp =
      header?.moreContentButton?.buttonRenderer?.navigationEndpoint?.browseEndpoint ||
      header?.title?.runs?.[0]?.navigationEndpoint?.browseEndpoint ||
      null;
    const moreBrowseId = String(moreEp?.browseId || '').trim();
    const moreParams = String(moreEp?.params || '').trim();

    shelves.push({
      title,
      inlineIds,
      moreEndpoint: moreBrowseId && moreParams ? { browseId: moreBrowseId, params: moreParams } : null,
    });
  }

  return shelves;
}

/**
 * Extract MPREb_ release browse IDs from a `moreContentButton` browse response (`gridRenderer`).
 */
export function extractMprebIdsFromGridBrowse(gridBrowseJson) {
  const sections = getBrowseSections(gridBrowseJson);
  const ids = [];
  let nextContinuation = null;

  for (const section of sections) {
    const grid = section?.gridRenderer;
    if (!grid || typeof grid !== 'object') continue;
    const items = Array.isArray(grid.items) ? grid.items : [];
    for (const item of items) {
      const id = extractMprebBrowseIdFromTwoRowItem(item);
      if (id) ids.push(id);
    }
    const cont = grid.continuations?.[0]?.nextContinuationData?.continuation;
    if (typeof cont === 'string' && cont.trim()) {
      nextContinuation = cont.trim();
    }
  }

  // Also support continuation responses (`continuationContents.gridContinuation`)
  const gridCont = gridBrowseJson?.continuationContents?.gridContinuation;
  if (gridCont && typeof gridCont === 'object') {
    const items = Array.isArray(gridCont.items) ? gridCont.items : [];
    for (const item of items) {
      const id = extractMprebBrowseIdFromTwoRowItem(item);
      if (id) ids.push(id);
    }
    const cont = gridCont.continuations?.[0]?.nextContinuationData?.continuation;
    if (typeof cont === 'string' && cont.trim()) {
      nextContinuation = cont.trim();
    }
  }

  return { ids, nextContinuation };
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

  // Fallback if the input was already a /channel/UC... URL
  const parsed = new URL(normalizedUrl);
  const channelMatch = parsed.pathname.match(YTM_ARTIST_CHANNEL_RE);
  if (channelMatch) {
    return channelMatch[1];
  }

  throw new Error(`Could not resolve YouTube Music channel ID for artist URL: ${normalizedUrl}`);
}

/**
 * Expand a YouTube Music artist URL into canonical `https://music.youtube.com/browse/MPREb_<ID>`
 * release URLs via direct YouTube Music InnerTube (`WEB_REMIX`) API calls.
 */
export async function expandYtmArtistReleases(artistUrl, { fetchImpl = fetch } = {}) {
  const normalizedUrl = normalizeYtmArtistUrl(artistUrl);
  if (!normalizedUrl) {
    throw new Error(`Not a valid YouTube Music artist URL: ${artistUrl}`);
  }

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

  const shelves = extractArtistReleaseShelvesFromBrowse(artistBrowse);
  const seenIds = new Set();
  const releaseUrls = [];

  const addBrowseId = (browseId) => {
    const id = String(browseId || '').trim();
    if (!YTM_RELEASE_MPREB_ID_RE.test(id)) return;
    if (seenIds.has(id)) return;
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
      let { ids, nextContinuation } = extractMprebIdsFromGridBrowse(gridJson);
      for (const id of ids) addBrowseId(id);

      let pageGuard = 0;
      while (nextContinuation && pageGuard < 10) {
        pageGuard += 1;
        const contJson = await postYtmInnerTube(
          `${YTM_INNERTUBE_BROWSE_URL}&ctoken=${encodeURIComponent(nextContinuation)}&continuation=${encodeURIComponent(nextContinuation)}`,
          { continuation: nextContinuation },
          { fetchImpl }
        );
        const next = extractMprebIdsFromGridBrowse(contJson);
        for (const id of next.ids) addBrowseId(id);
        nextContinuation = next.nextContinuation;
      }

      // Also include any inline carousel IDs in case grid omitted any
      for (const id of shelf.inlineIds) addBrowseId(id);
    } else {
      for (const id of shelf.inlineIds) addBrowseId(id);
    }
  }

  if (releaseUrls.length === 0) {
    throw new Error(`No official Albums or Singles MPREb_ releases found for artist URL: ${normalizedUrl}`);
  }

  return {
    artistUrl: normalizedUrl,
    channelId,
    artistTitle,
    releaseUrls,
  };
}

/**
 * Normalize an incoming download request body (`urls` array/string or single `url`)
 * into an ordered, deduplicated list of raw URL strings.
 */
export function parseIncomingBatchUrls(body) {
  const rawList = [];
  const pushTokens = (val) => {
    if (Array.isArray(val)) {
      for (const item of val) pushTokens(item);
      return;
    }
    if (typeof val !== 'string') return;
    const trimmed = val.trim();
    if (!trimmed) return;
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          pushTokens(parsed);
          return;
        }
      } catch (_) {}
    }
    for (const tok of trimmed.split(/[\r\n\s]+/)) {
      const clean = tok.trim();
      if (clean) rawList.push(clean);
    }
  };

  if (body?.urls !== undefined && body?.urls !== null) {
    pushTokens(body.urls);
  } else if (body?.url !== undefined && body?.url !== null) {
    pushTokens(body.url);
  }

  const seen = new Set();
  const out = [];
  for (const u of rawList) {
    if (!seen.has(u)) {
      seen.add(u);
      out.push(u);
    }
  }
  return out;
}

/**
 * Expand a batch of incoming URLs by replacing any YouTube Music artist URL
 * (`music.youtube.com/@...` or `music.youtube.com/channel/UC...`) in-place with
 * its strictly filtered, deduplicated canonical `MPREb_` release URLs.
 */
export async function expandYtmBatchUrls(
  rawUrls,
  { fetchImpl = fetch, expandArtist = expandYtmArtistReleases } = {}
) {
  const expandedUrls = [];
  const seenExpanded = new Set();
  const expandedArtists = [];
  const failedUrls = [];

  const pushUnique = (u) => {
    if (!seenExpanded.has(u)) {
      seenExpanded.add(u);
      expandedUrls.push(u);
    }
  };

  for (const rawUrl of rawUrls) {
    let validUrl;
    try {
      validUrl = validateYtmUrl(rawUrl);
    } catch (err) {
      failedUrls.push(`${rawUrl}: ${err.message}`);
      continue;
    }

    if (isYtmArtistUrl(validUrl)) {
      try {
        const result = await expandArtist(validUrl, { fetchImpl });
        const validatedReleases = [];
        for (const releaseUrl of result.releaseUrls || []) {
          if (!CANONICAL_MPREB_URL_RE.test(String(releaseUrl || ''))) {
            throw new Error(`Strict MPREb_ guard rejected invalid expanded artist URL: ${releaseUrl}`);
          }
          validatedReleases.push(releaseUrl);
          pushUnique(releaseUrl);
        }
        if (validatedReleases.length === 0) {
          throw new Error(`No valid MPREb_ releases resolved for artist URL: ${validUrl}`);
        }
        expandedArtists.push({
          artistUrl: result.artistUrl || validUrl,
          channelId: result.channelId || '',
          artistTitle: result.artistTitle || '',
          releaseCount: validatedReleases.length,
        });
      } catch (err) {
        failedUrls.push(`${validUrl}: ${err.message}`);
      }
    } else {
      pushUnique(validUrl);
    }
  }

  return { expandedUrls, expandedArtists, failedUrls };
}

/**
 * Inspect downloaded audio file bitrate via bundled ffmpeg binary.
 */
async function inspectLocalAudioFileBitrateKbps(filePath) {
  const ffmpegBin = resolveFfmpegBinaryForYtm();
  let stderr = '';
  try {
    await execFileAsync(ffmpegBin, ['-i', filePath], { timeout: 10000, windowsHide: true });
  } catch (err) {
    // ffmpeg -i without output exits code 1 with stream summary in stderr
    stderr = String(err?.stderr || err?.message || '');
  }

  // Try overall bitrate in Duration line: "Duration: 00:03:21.45, start: ..., bitrate: 256 kb/s"
  const containerMatch = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?).*?bitrate:\s*(\d+)\s*kb\/s/i);
  if (containerMatch) {
    const kbps = Number(containerMatch[4]);
    if (kbps > 0) return kbps;
  }

  // Fallback to Audio stream line: "Stream #0:0: Audio: ..., 256 kb/s"
  const streamMatch = stderr.match(/Audio:.*?,\s*(\d+)\s*kb\/s/i);
  if (streamMatch) {
    const kbps = Number(streamMatch[1]);
    if (kbps > 0) return kbps;
  }

  // Last resort: compute from Duration + file size
  const durMatch = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/i);
  if (durMatch) {
    const totalSec = Number(durMatch[1]) * 3600 + Number(durMatch[2]) * 60 + Number(durMatch[3]);
    if (totalSec > 0.5) {
      const stat = await fs.stat(filePath);
      const calcKbps = Math.round((stat.size * 8) / (totalSec * 1000));
      if (calcKbps > 0) return calcKbps;
    }
  }

  return 0;
}

/**
 * Spawn yt-dlp with `--js-runtimes node` and collect stdout/stderr cleanly.
 */
function spawnYtDlpCollect(ytDlp, args, { timeoutMs = 45000 } = {}) {
  return new Promise((resolve, reject) => {
    const fullArgs = [...ytDlp.prefixArgs, '--js-runtimes', 'node', ...args];
    const child = spawn(ytDlp.command, fullArgs, { windowsHide: true });

    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      killSpawnedProcess(child).finally(() => {
        reject(new Error(`yt-dlp timed out after ${Math.round(timeoutMs / 1000)}s`));
      });
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      if (stdout.length < 30 * 1024 * 1024) {
        stdout += chunk.toString('utf8');
      }
    });

    child.stderr.on('data', (chunk) => {
      stderr = (stderr + chunk.toString('utf8')).slice(-2000);
    });

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code !== 0) {
        return reject(new Error(stderr.trim() || `yt-dlp exited with code ${code}`));
      }
      resolve({ stdout, stderr });
    });
  });
}

function extractCleanArtist(info) {
  if (!info || typeof info !== 'object') return '';
  const parsed = parseYtmArtists(info);
  if (parsed.length > 0) return parsed[0];
  return '';
}

function pickAudioStreamFromInfo(info, requestedFormat = 'opus') {
  const formats = Array.isArray(info?.formats) ? info.formats : [];
  const audioOnly = formats.filter(
    (f) => f && (!f.vcodec || f.vcodec === 'none') && f.acodec && f.acodec !== 'none'
  );

  const byBitrateDesc = (a, b) => (Number(b.abr || b.tbr) || 0) - (Number(a.abr || a.tbr) || 0);

  let chosen = null;
  if (audioOnly.length > 0) {
    if (requestedFormat === 'm4a') {
      chosen =
        audioOnly.find((f) => String(f.format_id) === '141') ||
        audioOnly
          .filter((f) => f.ext === 'm4a' || f.audio_ext === 'm4a' || String(f.acodec).includes('mp4a'))
          .sort(byBitrateDesc)[0] ||
        audioOnly.slice().sort(byBitrateDesc)[0];
    } else {
      chosen =
        audioOnly.find((f) => String(f.format_id) === '251') ||
        audioOnly
          .filter((f) => String(f.acodec).includes('opus') || f.ext === 'webm')
          .sort(byBitrateDesc)[0] ||
        audioOnly.slice().sort(byBitrateDesc)[0];
    }
  }

  if (chosen) {
    const abr = Number(chosen.abr);
    const tbr = Number(chosen.tbr);
    return {
      formatId: String(chosen.format_id || ''),
      acodec: String(chosen.acodec || ''),
      ext: String(chosen.ext || ''),
      streamBitrateKbps: abr > 0 ? Math.round(abr) : tbr > 0 ? Math.round(tbr) : 0,
    };
  }

  const rawAbr = Number(info?.abr);
  const rawTbr = Number(info?.tbr);
  const isAudioOnly = !info?.vcodec || info.vcodec === 'none';
  return {
    formatId: String(info?.format_id || ''),
    acodec: String(info?.acodec || ''),
    ext: String(info?.ext || ''),
    streamBitrateKbps: rawAbr > 0 ? Math.round(rawAbr) : isAudioOnly && rawTbr > 0 ? Math.round(rawTbr) : 0,
  };
}

/**
 * Extract stream bitrate & metadata using yt-dlp --dump-single-json (without -f format filtering).
 */
async function inspectTrackStreamInfo(ytDlp, trackUrl, cookiesActivePath, requestedFormat = 'opus') {
  const args = [
    '--no-playlist',
    '--no-warnings',
    '--dump-single-json',
    // Inspection only reads the format list, so a track with no formats must not abort here.
    '--ignore-no-formats-error',
    ...buildYtmClientArgs(cookiesActivePath),
  ];
  args.push('--', trackUrl);

  const { stdout } = await spawnYtDlpCollect(ytDlp, args, { timeoutMs: 45000 });
  const info = JSON.parse(stdout);
  const stream = pickAudioStreamFromInfo(info, requestedFormat);

  return {
    id: info.id || '',
    title: cleanYtmTitle(info.track || info.title) || 'Unknown Track',
    artist: extractCleanArtist(info),
    album: info.album || info.playlist_title || '',
    rawInfo: info,
    formatId: stream.formatId,
    acodec: stream.acodec,
    ext: stream.ext,
    streamBitrateKbps: stream.streamBitrateKbps,
  };
}

/**
 * Resolve single track or playlist/album entries via yt-dlp --flat-playlist --dump-single-json.
 */
async function fetchUrlPlaylistInfo(ytDlp, url, cookiesActivePath) {
  const args = [
    '--flat-playlist',
    '--no-warnings',
    '--dump-single-json',
  ];
  if (cookiesActivePath) {
    args.push('--cookies', cookiesActivePath);
  }
  args.push('--', url);

  const { stdout } = await spawnYtDlpCollect(ytDlp, args, { timeoutMs: 45000 });
  const data = JSON.parse(stdout);

  const rawTopYear =
    data.release_year ||
    (data.release_date ? String(data.release_date).slice(0, 4) : '') ||
    (data.upload_date ? String(data.upload_date).slice(0, 4) : '') ||
    '';
  const topYear = /^\d{4}$/.test(String(rawTopYear)) ? String(rawTopYear) : '';

  if (Array.isArray(data.entries) && data.entries.length > 0) {
    const rawCollectionTitle = String(data.album || data.title || data.playlist_title || '')
      .replace(/^Album\s*-\s*/i, '')
      .trim();
    const topArtist =
      extractCleanArtist(data) ||
      extractCleanArtist(data.entries.find(Boolean));

    const tracks = data.entries
      .filter(Boolean)
      .map((entry, idx) => {
        const entryUrl =
          entry.webpage_url ||
          entry.url ||
          (entry.id ? `https://music.youtube.com/watch?v=${entry.id}` : '');
        const entryAlbum = String(entry.album || rawCollectionTitle || '')
          .replace(/^Album\s*-\s*/i, '')
          .trim();
        return {
          index: idx + 1,
          trackNumber: idx + 1,
          id: entry.id || '',
          title: entry.track || entry.title || `Track ${idx + 1}`,
          artist: extractCleanArtist(entry) || topArtist,
          album: entryAlbum,
          duration: Number(entry.duration) || 0,
          url: entryUrl.startsWith('http') ? entryUrl : `https://music.youtube.com/watch?v=${entry.id}`,
        };
      })
      .filter((t) => Boolean(t.url));

    const isPlaylist = tracks.length > 1 || data._type === 'playlist';
    return {
      isPlaylist,
      scope: isPlaylist ? 'album' : 'single',
      trackCount: tracks.length,
      collectionTitle: rawCollectionTitle,
      title: isPlaylist ? rawCollectionTitle : (tracks[0]?.title || ''),
      artist: topArtist || tracks[0]?.artist || '',
      album: rawCollectionTitle || tracks[0]?.album || '',
      year: topYear,
      tracks,
    };
  }

  const singleTitle = data.track || data.title || 'YouTube Music Track';
  const singleArtist = extractCleanArtist(data);
  const singleAlbum = String(data.album || '')
    .replace(/^Album\s*-\s*/i, '')
    .trim();

  return {
    isPlaylist: false,
    scope: 'single',
    trackCount: 1,
    collectionTitle: singleAlbum,
    title: singleTitle,
    artist: singleArtist,
    album: singleAlbum,
    year: topYear,
    tracks: [
      {
        index: 1,
        trackNumber: 1,
        id: data.id || '',
        title: singleTitle,
        artist: singleArtist,
        album: singleAlbum,
        duration: Number(data.duration) || 0,
        url: data.webpage_url || url,
      },
    ],
  };
}

/**
 * Kill a spawned yt-dlp process cleanly across Windows and POSIX.
 */
async function killSpawnedProcess(child) {
  if (!child || child.killed || child.exitCode !== null) return;
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    child.once('close', finish);
    setTimeout(finish, 3000);

    try {
      if (process.platform === 'win32' && child.pid) {
        execFile('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true }, () => finish());
      } else {
        child.kill('SIGKILL');
      }
    } catch (_) {
      finish();
    }
  });
}

/**
 * Create and register all /api/ytm/* endpoints plus the background download queue engine.
 */
export function registerYtmRoutes(app, deps) {
  const {
    STORAGE_DIR,
    MUSIC_DIR,
    TMP_CHUNKS_DIR,
    stagingUpload,
    resolveSafePath,
    sanitizePathSegment,
    assertSafeFileWriteTarget,
    verifyFilesAccess,
  } = deps;

  const jobs = new Map();
  const MAX_HISTORY_JOBS = 40;
  const pendingJobQueue = [];
  let activeQueueRunning = false;

  function enqueueDownloadJob(job, startIndex = 0) {
    pendingJobQueue.push({ job, startIndex });
    drainDownloadQueue();
  }

  function drainDownloadQueue() {
    if (activeQueueRunning) return;
    while (pendingJobQueue.length > 0) {
      const next = pendingJobQueue.shift();
      if (!next?.job || next.job.cancelRequested || next.job.status === 'cancelled') {
        continue;
      }
      activeQueueRunning = true;
      setImmediate(async () => {
        try {
          await runDownloadJob(next.job, next.startIndex);
        } finally {
          activeQueueRunning = false;
          drainDownloadQueue();
        }
      });
      return;
    }
  }

  const resolvedStorageRoot = path.resolve(STORAGE_DIR);
  const resolvedMusicRoot = path.resolve(MUSIC_DIR);
  const musicRelFromStorage = path.relative(resolvedStorageRoot, resolvedMusicRoot).replace(/\\/g, '/');

  function canonicalComparePath(targetPath) {
    const resolved = path.resolve(String(targetPath || ''));
    const stripped = resolved.replace(/[\\/.\s]+$/, '');
    return process.platform === 'win32' ? stripped.toLowerCase() : stripped;
  }

  const CANONICAL_MUSIC_ROOT = canonicalComparePath(resolvedMusicRoot);

  function assertInsideMusicRoot(resolvedCandidate) {
    const resolved = path.resolve(resolvedCandidate);
    const canonical = canonicalComparePath(resolved);
    if (
      canonical !== CANONICAL_MUSIC_ROOT &&
      !canonical.startsWith(CANONICAL_MUSIC_ROOT + path.sep)
    ) {
      throw new Error(
        `Security boundary violation: Destination "${resolved}" must stay inside Music root "${resolvedMusicRoot}"`
      );
    }
    return resolved;
  }

  /**
   * Resolve a relative path strictly inside MUSIC_DIR via path.resolve.
   * Accepts paths relative to MUSIC_DIR (e.g. "Artist/Album") or prefixed with musicRelFromStorage (e.g. "Music/Artist/Album").
   */
  function resolveSafeMusicSubPath(rawRel = '', { stripMusicPrefix = true } = {}) {
    const input = String(rawRel ?? '').normalize('NFC').trim();
    if (input.includes('\0')) {
      throw new Error('Security boundary violation: null byte in destination path');
    }

    let parts = input.replace(/\\/g, '/').split('/').filter(Boolean);
    if (
      stripMusicPrefix &&
      musicRelFromStorage &&
      parts.length > 0 &&
      parts[0].toLowerCase() === musicRelFromStorage.split('/')[0].toLowerCase()
    ) {
      const musicParts = musicRelFromStorage.split('/').filter(Boolean);
      const matchesPrefix =
        parts.length >= musicParts.length &&
        musicParts.every((mp, idx) => parts[idx].toLowerCase() === mp.toLowerCase());
      if (matchesPrefix) {
        parts = parts.slice(musicParts.length);
      }
    }

    const cleanParts = [];
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed === '.') continue;
      if (/^\.{2,}$/.test(trimmed)) {
        throw new Error(`Security boundary violation: traversal segment "${trimmed}" is forbidden`);
      }
      if (trimmed.replace(/[\s.]+$/, '') === '') {
        throw new Error(`Security boundary violation: invalid segment "${trimmed}"`);
      }
      const clean = sanitizePathSegment(trimmed);
      if (!clean) {
        throw new Error(`Security boundary violation: invalid path segment "${trimmed}"`);
      }
      cleanParts.push(clean);
    }

    const resolved =
      cleanParts.length > 0
        ? path.resolve(resolvedMusicRoot, ...cleanParts)
        : path.resolve(resolvedMusicRoot);
    return assertInsideMusicRoot(resolved);
  }

  /**
   * Resolve a Files UI active folder path (relative to STORAGE_DIR) and verify via path.resolve
   * that it sits strictly inside MUSIC_DIR (G:\Server\Music).
   */
  function resolveCurrentFolderInMusic(rawStorageRel = '') {
    const input = String(rawStorageRel ?? '').normalize('NFC').trim();
    if (input.includes('\0')) {
      throw new Error('Security boundary violation: null byte in folder path');
    }
    const parts = input.replace(/\\/g, '/').split('/').filter(Boolean);
    const cleanParts = [];
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed === '.') continue;
      if (/^\.{2,}$/.test(trimmed)) {
        throw new Error(`Security boundary violation: traversal segment "${trimmed}" is forbidden`);
      }
      const clean = sanitizePathSegment(trimmed);
      if (!clean) {
        throw new Error(`Security boundary violation: invalid path segment "${trimmed}"`);
      }
      cleanParts.push(clean);
    }

    const resolved =
      cleanParts.length > 0
        ? path.resolve(resolvedStorageRoot, ...cleanParts)
        : resolvedStorageRoot;

    return assertInsideMusicRoot(resolved);
  }

  /**
   * Compute and validate Root\Music\(Artist)\(Album/Single) directory via path.resolve for Auto-Sort mode.
   */
  function resolveAutoSortTrackDir({ artist, album, trackTitle, collectionTitle, isPlaylist }) {
    const rawArtist = String(artist || '').replace(/\s*-\s*Topic$/i, '').trim();
    const artistSeg = sanitizePathSegment(rawArtist) || 'Unknown Artist';

    const rawAlbum =
      String(album || '').trim() ||
      String(collectionTitle || '').trim() ||
      (isPlaylist ? 'Unknown Album' : String(trackTitle || '').trim()) ||
      'Singles';
    const albumSeg = sanitizePathSegment(rawAlbum) || 'Singles';

    const candidate = path.resolve(resolvedMusicRoot, artistSeg, albumSeg);
    return assertInsideMusicRoot(candidate);
  }

  const sseClients = new Set();

  function broadcastSse(event, payload) {
    if (sseClients.size === 0) return;
    const msg = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of sseClients) {
      try {
        res.write(msg);
      } catch (_) {
        sseClients.delete(res);
      }
    }
  }

  function appendJobLog(job, text, level = 'info') {
    if (!job || !text) return;
    const clean = String(text).trim();
    if (!clean) return;
    if (!Array.isArray(job.logs)) job.logs = [];
    const entry = {
      ts: Date.now(),
      text: clean,
      level,
    };
    job.logs.push(entry);
    if (job.logs.length > 120) {
      job.logs.splice(0, job.logs.length - 120);
    }
    broadcastSse('log', {
      jobId: job.id,
      log: entry,
      currentTrackPercent: job.currentTrackPercent || 0,
      currentProgressLine: job.currentProgressLine || '',
      status: job.status,
    });
  }

  function emitJobUpdate(job) {
    if (!job) return;
    broadcastSse('job', { job: serializeJob(job) });
  }

  async function triggerBackendNavidromeScan(job) {
    if (!job) return;
    const scanUrl = String(job.navidromeScanUrl || '').trim();
    if (scanUrl && (scanUrl.startsWith('http://') || scanUrl.startsWith('https://'))) {
      try {
        await fetch(scanUrl, { signal: AbortSignal.timeout(6000) });
        appendJobLog(job, '[Navidrome] Triggered library rescan via Subsonic API');
      } catch (err) {
        appendJobLog(job, `[Navidrome] Server rescan ping note: ${err.message}`, 'warn');
      }
    } else {
      appendJobLog(job, '[Navidrome] Queue complete — notifying client to rescan library');
    }
    broadcastSse('completed', {
      jobId: job.id,
      job: serializeJob(job),
      triggerNavidromeRescan: true,
    });
  }

  function pruneOldJobs() {
    if (jobs.size <= MAX_HISTORY_JOBS) return;
    const list = [...jobs.values()].sort((a, b) => a.createdAt - b.createdAt);
    for (const j of list) {
      if (jobs.size <= MAX_HISTORY_JOBS) break;
      if (j.status === 'completed' || j.status === 'cancelled' || j.status === 'failed') {
        jobs.delete(j.id);
      }
    }
  }

  function serializeJob(job) {
    if (!job) return null;
    const thresholdKbps = job.bitrateThreshold || getBitrateThresholdForFormat(job.format);
    return {
      id: job.id,
      url: job.url,
      format: job.format,
      metadataMode: job.metadataMode || 'manual',
      destMode: job.destMode,
      destRelPath: job.destRelPath,
      collectionTitle: job.collectionTitle,
      status: job.status,
      pausedReason: job.pausedReason,
      totalTracks: job.totalTracks,
      completedTracks: job.completedTracks,
      currentTrackIndex: job.currentTrackIndex,
      currentTrackTitle: job.currentTrackTitle,
      currentTrackPercent: job.currentTrackPercent || 0,
      currentProgressLine: job.currentProgressLine || '',
      detectedBitrateKbps: job.detectedBitrateKbps,
      bitrateThresholdKbps: thresholdKbps,
      allowLowBitrate: job.allowLowBitrate,
      stagedMetadata: job.stagedMetadata
        ? {
            title: job.stagedMetadata.title || '',
            artist: job.stagedMetadata.artist || '',
            album: job.stagedMetadata.album || '',
            year: job.stagedMetadata.year || '',
            hasCover: Boolean(job.stagedMetadata.coverBuffer || job.stagedMetadata.coverUrl),
          }
        : null,
      lowBitrateAlert: job.lowBitrateAlert
        ? {
            trackTitle: job.lowBitrateAlert.trackTitle,
            bitrateKbps: job.lowBitrateAlert.bitrateKbps,
            formatId: job.lowBitrateAlert.formatId,
            acodec: job.lowBitrateAlert.acodec,
            plannedFileName: job.lowBitrateAlert.plannedFileName,
            cookiesWereUsed: job.lowBitrateAlert.cookiesWereUsed,
            thresholdKbps: job.lowBitrateAlert.thresholdKbps || thresholdKbps,
          }
        : null,
      downloadedFiles: job.downloadedFiles,
      failedTracks: job.failedTracks,
      logs: Array.isArray(job.logs) ? job.logs.slice(-60) : [],
      error: job.error,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    };
  }

  /**
   * Move a downloaded track from staging into its verified NTFS/Linux-safe MUSIC_DIR destination.
   */
  async function commitStagedTrackToDest(stagedFilePath, destDir, trackIndex, totalTracks, desiredBaseName = '') {
    const safeDestDir = assertInsideMusicRoot(destDir);
    await fs.mkdir(safeDestDir, { recursive: true });
    const ext = path.extname(stagedFilePath);
    const rawStem = desiredBaseName || path.basename(stagedFilePath, ext);
    const cleanStem = sanitizePathSegment(rawStem) || `track_${trackIndex}`;
    const prefix = totalTracks > 1 ? `${String(trackIndex).padStart(2, '0')} - ` : '';

    // Avoid redundant numeric prefix if filename already starts with "01 - "
    const hasPrefix = /^\d{2,3}\s*[-._]\s*/.test(cleanStem);
    const baseWithPrefix = hasPrefix ? cleanStem : `${prefix}${cleanStem}`;
    const finalFileName = `${baseWithPrefix}${ext}`;

    const relDestDir = path.relative(STORAGE_DIR, safeDestDir);
    const verifiedDir = resolveSafePath(relDestDir, { forbidRoot: true });
    assertInsideMusicRoot(verifiedDir);
    const finalTarget = path.resolve(verifiedDir, finalFileName);
    assertInsideMusicRoot(finalTarget);
    assertSafeFileWriteTarget(finalTarget, verifiedDir);

    await fs.copyFile(stagedFilePath, finalTarget);
    await fs.unlink(stagedFilePath).catch(() => {});

    return {
      fileName: finalFileName,
      fullPath: finalTarget,
      relPath: path.relative(STORAGE_DIR, finalTarget).replace(/\\/g, '/'),
      folderRelPath: path.relative(STORAGE_DIR, verifiedDir).replace(/\\/g, '/'),
    };
  }

  /**
   * Download a single track into staging using explicit format selectors & JS runtime.
   * Skips YouTube's native thumbnails (--no-embed-thumbnail) so clean staged art can be injected.
   */
  async function downloadTrackIntoStaging(job, ytDlp, track, cookiesActivePath, { useMusicClients = true } = {}) {
    await fs.mkdir(job.stagingDir, { recursive: true });
    // Clear previous files inside stagingDir before single track extraction
    const existing = await fs.readdir(job.stagingDir);
    for (const f of existing) {
      await fs.unlink(path.join(job.stagingDir, f)).catch(() => {});
    }

    const ffmpegBin = resolveFfmpegBinaryForYtm();
    const outTemplate = path.join(job.stagingDir, '%(title).180B.%(ext)s');

    const formatSelector = getFormatSelectorForFormat(job.format);
    const audioFormat = job.format === 'm4a' ? 'm4a' : 'opus';

    const args = [
      ...ytDlp.prefixArgs,
      '--js-runtimes',
      'node',
      '--no-playlist',
      '--no-warnings',
      '--newline',
      '--windows-filenames',
      '--ffmpeg-location',
      ffmpegBin.includes(path.sep) ? path.dirname(ffmpegBin) : ffmpegBin,
      '-f',
      formatSelector,
      '-x',
      '--audio-format',
      audioFormat,
      '--audio-quality',
      '0',
      '--add-metadata',
      '--no-embed-thumbnail',
      '--write-info-json',
    ];

    args.push(...buildYtmClientArgs(cookiesActivePath, { useMusicClients }));
    args.push('-o', outTemplate, '--', track.url);

    job.currentTrackPercent = 0;
    job.currentProgressLine = '';

    await new Promise((resolve, reject) => {
      let stderrTail = '';
      let lastProgressEmit = 0;
      const child = spawn(ytDlp.command, args, { windowsHide: true });
      job.activeChild = child;

      const handleOutputChunk = (chunk, isErr = false) => {
        const text = chunk.toString('utf8');
        if (isErr) {
          stderrTail = (stderrTail + text).slice(-1500);
        }
        const lines = text.split(/\r?\n|\r/).map((l) => l.trim()).filter(Boolean);
        for (const line of lines) {
          const dlMatch = line.match(/\[download\]\s+(\d+(?:\.\d+)?)%/i);
          if (dlMatch) {
            const pct = Math.min(100, Math.max(0, parseFloat(dlMatch[1]) || 0));
            job.currentTrackPercent = pct;
            job.currentProgressLine = line;
            const now = Date.now();
            if (pct >= 100 || now - lastProgressEmit >= 250) {
              lastProgressEmit = now;
              appendJobLog(job, line);
            }
          } else if (
            line.startsWith('[download]') ||
            line.startsWith('[ExtractAudio]') ||
            line.startsWith('[Metadata]') ||
            line.startsWith('ERROR:')
          ) {
            appendJobLog(job, line, line.startsWith('ERROR:') ? 'error' : 'info');
          }
        }
      };

      child.stdout.on('data', (chunk) => handleOutputChunk(chunk, false));
      child.stderr.on('data', (chunk) => handleOutputChunk(chunk, true));

      child.on('error', (err) => {
        job.activeChild = null;
        reject(err);
      });

      child.on('close', (code) => {
        job.activeChild = null;
        if (job.cancelRequested) {
          return reject(new Error('Job cancelled by user'));
        }
        if (code !== 0) {
          return reject(new Error(stderrTail.trim() || `yt-dlp exited with code ${code}`));
        }
        job.currentTrackPercent = 100;
        resolve();
      });
    });

    const stagingEntries = await fs.readdir(job.stagingDir);
    let trackInfoJson = null;
    const infoFile = stagingEntries.find((f) => f.endsWith('.info.json'));
    if (infoFile) {
      try {
        trackInfoJson = JSON.parse(await fs.readFile(path.join(job.stagingDir, infoFile), 'utf8'));
      } catch (_) {}
    }

    const audioFiles = stagingEntries.filter((f) => {
      const lower = f.toLowerCase();
      return (
        !lower.endsWith('.part') &&
        !lower.endsWith('.ytdl') &&
        !lower.endsWith('.info.json') &&
        !lower.endsWith('.temp') &&
        /\.(opus|m4a|mp3|flac|ogg|aac|wav|webm|mp4)$/i.test(lower)
      );
    });

    if (audioFiles.length === 0) {
      throw new Error('yt-dlp finished without producing an audio file');
    }

    const stagedFilePath = path.join(job.stagingDir, audioFiles[0]);
    const fileBitrateKbps = await inspectLocalAudioFileBitrateKbps(stagedFilePath);
    return { stagedFilePath, fileBitrateKbps, trackInfoJson };
  }

  /**
   * Inject staged cover art, artist, album, year, individual track title, and track number
   * into a ripped audio file inside stagingDir.
   */
  async function injectStagedMetadataIntoAudioFile(job, stagedFilePath, track, trackIndex) {
    const sm = job.stagedMetadata || {};

    // Fetch remote staged coverUrl once per job if not already buffered
    if (!sm.coverBuffer && sm.coverUrl && !sm.coverFetchAttempted) {
      sm.coverFetchAttempted = true;
      try {
        appendJobLog(job, `[AudioTagger] Downloading staged cover art from ${sm.coverUrl.slice(0, 60)}...`);
        sm.coverBuffer = await fetchRemoteCoverBuffer(sm.coverUrl);
      } catch (covErr) {
        appendJobLog(job, `[AudioTagger] Cover fetch warning: ${covErr.message}`, 'warn');
      }
    }

    const finalTitle = String(
      track.stagedTitle ||
      (job.totalTracks === 1 && sm.title ? sm.title : '') ||
      track.title ||
      `Track ${trackIndex}`
    ).trim();
    const finalArtist = String(sm.artist || track.artist || '').trim();
    const finalAlbum = String(sm.album || track.album || job.collectionTitle || '').trim();
    const finalYear = String(sm.year || track.year || '').trim();
    const trackNumber = Number(track.trackNumber) || trackIndex;

    track.title = finalTitle;
    if (finalArtist) track.artist = finalArtist;
    if (finalAlbum) track.album = finalAlbum;
    if (finalYear) track.year = finalYear;

    const updates = {
      title: finalTitle,
      artist: finalArtist || undefined,
      album: finalAlbum || undefined,
      year: finalYear || undefined,
      trackNumber,
      totalTracks: job.totalTracks || 1,
      coverBuffer: sm.coverBuffer || undefined,
    };

    try {
      await writeAudioMetadata(stagedFilePath, updates, job.stagingDir);
      appendJobLog(
        job,
        `[AudioTagger] Embedded tags${sm.coverBuffer ? ' + cover art' : ''} → #${String(trackNumber).padStart(2, '0')} "${finalTitle}"`
      );
    } catch (tagErr) {
      appendJobLog(job, `[AudioTagger] Tag injection warning on "${finalTitle}": ${tagErr.message}`, 'warn');
    }
  }

  /**
   * Sequential queue worker with format-aware bitrate safeguard (.m4a <= 135kbps, .opus <= 70kbps)
   * and post-rip staged metadata + cover art injection.
   */
  async function runDownloadJob(job, startIndex = 0) {
    try {
      const ytDlp = await resolveYtDlpBinary();
      if (!ytDlp.available) {
        throw new Error(
          'yt-dlp binary is not installed on the server. Install yt-dlp (e.g. winget install yt-dlp or pip install yt-dlp) and restart the bridge.'
        );
      }

      const cookiesExist = fsSync.existsSync(COOKIES_FILE_PATH);
      const cookiesPathForCmd = cookiesExist ? COOKIES_FILE_PATH : null;

      if (job.tracks.length === 0) {
        job.status = 'inspecting';
        job.updatedAt = Date.now();
        appendJobLog(job, `[Queue] Inspecting URL metadata via yt-dlp...`);
        emitJobUpdate(job);

        const playlistInfo = await fetchUrlPlaylistInfo(ytDlp, job.url, cookiesPathForCmd);
        job.tracks = playlistInfo.tracks;
        job.totalTracks = playlistInfo.tracks.length;
        job.collectionTitle = job.stagedMetadata?.album || playlistInfo.collectionTitle;
        job.isPlaylist = Boolean(playlistInfo.isPlaylist);
        appendJobLog(job, `[Queue] Found ${job.totalTracks} track(s) (${job.format.toUpperCase()})`);
        emitJobUpdate(job);
      }

      if (job.cancelRequested) {
        job.status = 'cancelled';
        emitJobUpdate(job);
        return;
      }

      for (let i = startIndex; i < job.tracks.length; i++) {
        if (job.cancelRequested) {
          job.status = 'cancelled';
          emitJobUpdate(job);
          return;
        }

        const track = job.tracks[i];
        job.currentTrackIndex = i + 1;
        job.currentTrackTitle = track.stagedTitle || track.title || `Track ${i + 1}`;
        job.currentTrackPercent = 0;
        job.status = i === 0 && !job.allowLowBitrate ? 'inspecting' : 'downloading';
        job.updatedAt = Date.now();
        appendJobLog(
          job,
          `[Track ${i + 1}/${job.totalTracks}] Starting "${job.currentTrackTitle}"...`
        );
        emitJobUpdate(job);

        try {
          let streamInfo = null;
          if (i === 0 && !job.allowLowBitrate) {
            appendJobLog(
              job,
              `[Safeguard] Inspecting Track #1 stream bitrate (threshold: ≤ ${job.bitrateThreshold} kbps for .${job.format})...`
            );
            streamInfo = await inspectTrackStreamInfo(ytDlp, track.url, cookiesPathForCmd, job.format);
            if (streamInfo.title && !track.stagedTitle) {
              track.title = streamInfo.title;
              job.currentTrackTitle = streamInfo.title;
            }
            if (streamInfo.artist && !job.stagedMetadata?.artist) track.artist = streamInfo.artist;
            if (streamInfo.album && !job.stagedMetadata?.album) track.album = streamInfo.album;
          }

          if (job.cancelRequested) {
            job.status = 'cancelled';
            emitJobUpdate(job);
            return;
          }

          job.status = 'downloading';
          job.updatedAt = Date.now();
          emitJobUpdate(job);

          let staged;
          try {
            staged = await downloadTrackIntoStaging(job, ytDlp, track, cookiesPathForCmd);
          } catch (dlErr) {
            // The music client list is only sent with cookies. If it exposes no stream for this
            // track, give yt-dlp's own default clients one attempt before giving up.
            if (!cookiesPathForCmd || job.cancelRequested || !isFormatUnavailableError(dlErr.message)) {
              throw dlErr;
            }
            appendJobLog(
              job,
              `[Retry] Track ${i + 1}: no stream from the YouTube Music clients, retrying once with yt-dlp default clients...`,
              'warn'
            );
            emitJobUpdate(job);
            staged = await downloadTrackIntoStaging(job, ytDlp, track, cookiesPathForCmd, {
              useMusicClients: false,
            });
          }
          const { stagedFilePath, fileBitrateKbps, trackInfoJson } = staged;

          if (job.metadataMode === 'auto') {
            // Mode A — Auto Metadata (YouTube Music Direct):
            // Structured extraction from yt-dlp JSON + 1200x1200 square cover + zero-dep pure-Node/ffmpeg embed
            const mergedInfo = {
              ...(streamInfo?.rawInfo || {}),
              ...(trackInfoJson || {}),
              playlist_title:
                trackInfoJson?.playlist_title ||
                job.collectionTitle ||
                track.album ||
                '',
              playlist_index:
                trackInfoJson?.playlist_index ||
                Number(track.trackNumber) ||
                i + 1,
            };
            const autoMeta = extractYtmAutoMetadata(
              mergedInfo,
              {
                title: track.title,
                artist: track.artist,
                album: track.album || job.collectionTitle,
                trackNumber: Number(track.trackNumber) || i + 1,
                year: track.year,
              },
              i + 1,
              job.totalTracks
            );

            track.title = autoMeta.title;
            track.artist = autoMeta.artist;
            track.albumArtist = autoMeta.primaryArtist || autoMeta.albumArtist || autoMeta.artist;
            track.album = autoMeta.album;
            track.year = autoMeta.year;
            track.trackNumber = autoMeta.trackNumber;
            job.currentTrackTitle = autoMeta.title;

            const autoCoverBuf = await fetchYtmAutoCoverBuffer(
              mergedInfo,
              job.autoCoverCache,
              (msg, lvl) => appendJobLog(job, msg, lvl)
            );

            try {
              await embedAutoMetadataAndCover(stagedFilePath, autoMeta, autoCoverBuf);
              appendJobLog(
                job,
                `[AutoMeta] Embedded YTM tags${autoCoverBuf ? ' + 1200×1200 cover' : ''} → #${String(autoMeta.trackNumber).padStart(2, '0')} "${autoMeta.title}"${autoMeta.artist ? ` — ${autoMeta.artist}` : ''}${autoMeta.album ? ` [${autoMeta.album}]` : ''}`
              );
            } catch (tagErr) {
              appendJobLog(job, `[AutoMeta] Tag/cover embedding warning on "${autoMeta.title}": ${tagErr.message}`, 'warn');
            }
          } else {
            // Mode B — OG Manual Metadata Changer (exact existing workflow)
            if (trackInfoJson) {
              const jsonTitle = trackInfoJson.track || trackInfoJson.title;
              const jsonArtist = extractCleanArtist(trackInfoJson);
              const jsonAlbum = String(trackInfoJson.album || trackInfoJson.playlist_title || '')
                .replace(/^Album\s*-\s*/i, '')
                .trim();
              if (jsonTitle && !track.stagedTitle) {
                track.title = jsonTitle;
                job.currentTrackTitle = jsonTitle;
              }
              if (jsonArtist && !job.stagedMetadata?.artist) track.artist = jsonArtist;
              if (jsonAlbum && !job.stagedMetadata?.album) track.album = jsonAlbum;
            }

            // Inject staged cover art, artist, album, year, individual track title, and track number
            await injectStagedMetadataIntoAudioFile(job, stagedFilePath, track, i + 1);
            job.currentTrackTitle = track.title || job.currentTrackTitle;
          }

          // Determine track destination directory
          let trackDestDir = job.destDir;
          if (job.destMode === 'auto') {
            trackDestDir = resolveAutoSortTrackDir({
              artist:
                job.metadataMode === 'auto'
                  ? (track.albumArtist || track.artist)
                  : (job.stagedMetadata?.artist || track.artist),
              album:
                job.metadataMode === 'auto'
                  ? track.album
                  : (job.stagedMetadata?.album || track.album),
              trackTitle: track.title,
              collectionTitle:
                job.metadataMode === 'auto'
                  ? (track.album || job.collectionTitle)
                  : (job.stagedMetadata?.album || job.collectionTitle),
              isPlaylist: job.isPlaylist || job.totalTracks > 1,
            });
            job.destDir = trackDestDir;
            job.destRelPath = path.relative(STORAGE_DIR, trackDestDir).replace(/\\/g, '/');
          } else {
            trackDestDir = assertInsideMusicRoot(job.destDir);
          }

          // Determine pre-transcode source stream bitrate vs file bitrate
          const detectedKbps =
            streamInfo && streamInfo.streamBitrateKbps > 0
              ? streamInfo.streamBitrateKbps
              : fileBitrateKbps;

          if (i === 0 && detectedKbps > 0) {
            job.detectedBitrateKbps = detectedKbps;
            appendJobLog(
              job,
              `[Safeguard] Track #1 stream bitrate: ${detectedKbps} kbps (format .${job.format}, threshold ≤ ${job.bitrateThreshold} kbps)`
            );
          }

          // =================================================================
          // FORMAT-AWARE BITRATE SAFEGUARD:
          // - .m4a (256kbps AAC): pause if <= 135kbps
          // - .opus (High-Quality Opus): pause only if <= 70kbps
          // =================================================================
          if (
            i === 0 &&
            !job.allowLowBitrate &&
            detectedKbps > 0 &&
            detectedKbps <= job.bitrateThreshold
          ) {
            const stagedExt = path.extname(stagedFilePath);
            const cleanTitle = sanitizePathSegment(track.title || path.basename(stagedFilePath, stagedExt)) || 'track_1';
            job.status = 'paused_low_bitrate';
            job.pausedReason = 'low_bitrate_safeguard';
            job.lowBitrateAlert = {
              trackTitle: track.title || cleanTitle,
              bitrateKbps: detectedKbps,
              thresholdKbps: job.bitrateThreshold,
              formatId: streamInfo?.formatId || '',
              acodec: streamInfo?.acodec || '',
              stagedFilePath,
              plannedDestDir: trackDestDir,
              plannedFileName: `${job.totalTracks > 1 ? '01 - ' : ''}${cleanTitle}${stagedExt}`,
              cookiesWereUsed: Boolean(cookiesPathForCmd),
            };
            job.updatedAt = Date.now();
            appendJobLog(
              job,
              `[Safeguard] PAUSED: Track #1 bitrate (${detectedKbps} kbps) is ≤ ${job.bitrateThreshold} kbps threshold for .${job.format}. Waiting for user confirmation.`,
              'warn'
            );
            emitJobUpdate(job);
            return; // Pause queue immediately until user chooses Cancel & Update Cookies or Continue Anyway
          }

          const committed = await commitStagedTrackToDest(
            stagedFilePath,
            trackDestDir,
            Number(track.trackNumber) || i + 1,
            job.totalTracks,
            track.title
          );
          job.downloadedFiles.push(committed);
          job.completedTracks = job.downloadedFiles.length;
          job.currentTrackPercent = 100;
          job.updatedAt = Date.now();
          appendJobLog(job, `[Saved] /${committed.relPath}`);
          emitJobUpdate(job);
        } catch (trackErr) {
          if (job.cancelRequested) {
            job.status = 'cancelled';
            appendJobLog(job, `[Aborted] Download cancelled by user`, 'warn');
            emitJobUpdate(job);
            return;
          }
          appendJobLog(job, `[Error] Track ${i + 1} failed: ${trackErr.message}`, 'error');
          if (isFormatUnavailableError(trackErr.message)) {
            appendJobLog(
              job,
              describeFormatUnavailable(`Track ${i + 1} "${track.title || `Track ${i + 1}`}"`),
              'warn'
            );
          }
          job.failedTracks.push({
            index: i + 1,
            title: track.title || `Track ${i + 1}`,
            error: trackErr.message,
          });
          emitJobUpdate(job);
          if (i === 0 && job.totalTracks === 1) {
            throw trackErr;
          }
        }
      }

      if (job.downloadedFiles.length === 0 && job.failedTracks.length > 0) {
        job.status = 'failed';
        job.error = job.failedTracks[0]?.error || 'All tracks failed to download';
        appendJobLog(job, `[Failed] ${job.error}`, 'error');
      } else {
        job.status = 'completed';
        appendJobLog(
          job,
          `[Completed] Finished ${job.downloadedFiles.length}/${job.totalTracks} track(s) → /${job.destRelPath}`
        );
      }
      job.updatedAt = Date.now();
      await fs.rm(job.stagingDir, { recursive: true, force: true }).catch(() => {});
      emitJobUpdate(job);

      if (job.status === 'completed' && job.downloadedFiles.length > 0) {
        await triggerBackendNavidromeScan(job);
      }
    } catch (err) {
      if (job.cancelRequested) {
        job.status = 'cancelled';
        appendJobLog(job, `[Aborted] Download cancelled by user`, 'warn');
      } else {
        job.status = 'failed';
        job.error = err.message;
        appendJobLog(job, `[Failed] ${err.message}`, 'error');
      }
      job.updatedAt = Date.now();
      await fs.rm(job.stagingDir, { recursive: true, force: true }).catch(() => {});
      emitJobUpdate(job);
    }
  }

  // Enforce the exact same Files UI authentication on every /api/ytm/* route
  app.use('/api/ytm', (req, res, next) => {
    if (req.method === 'OPTIONS') return next();
    if (typeof verifyFilesAccess === 'function' && !verifyFilesAccess(req)) {
      return res.status(403).json({
        error: 'Forbidden: Files UI authentication is required for YTM Downloader endpoints.',
      });
    }
    next();
  });

  // GET /api/ytm/status - Tool health, cookie status, and active/recent jobs
  app.get('/api/ytm/status', async (req, res) => {
    try {
      const [ytDlp, cookies] = await Promise.all([resolveYtDlpBinary(), getCookieStatus()]);
      const ffmpegPath = resolveFfmpegBinaryForYtm();
      const jobList = [...jobs.values()]
        .sort((a, b) => b.createdAt - a.createdAt)
        .map(serializeJob);

      const defaultMusicRel = musicRelFromStorage || 'Music';
      res.json({
        ytDlp: {
          available: ytDlp.available,
          version: ytDlp.version,
        },
        ffmpeg: {
          available: Boolean(ffmpegPath),
        },
        cookies,
        defaultMusicRelPath: defaultMusicRel,
        musicRootDisplay: resolvedMusicRoot,
        bitrateThresholdKbps: LOW_BITRATE_THRESHOLD_KBPS,
        bitrateThresholds: {
          opus: LOW_BITRATE_THRESHOLD_OPUS_KBPS,
          m4a: LOW_BITRATE_THRESHOLD_M4A_KBPS,
        },
        jobs: jobList,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET /api/ytm/events - Server-Sent Events (SSE) stream for real-time download progress & logs
  app.get('/api/ytm/events', (req, res) => {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders?.();
    req.socket?.setNoDelay?.(true);

    sseClients.add(res);

    const jobList = [...jobs.values()]
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(serializeJob);
    try {
      res.write(`event: init\ndata: ${JSON.stringify({ jobs: jobList })}\n\n`);
    } catch (_) {}

    const heartbeat = setInterval(() => {
      try {
        res.write(': heartbeat\n\n');
      } catch (_) {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 15000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  // POST /api/ytm/prepare - Pre-Download Metadata Staging (yt-dlp --dump-single-json --flat-playlist)
  app.post(['/api/ytm/prepare', '/api/ytm/inspect', '/api/ytm/stage'], async (req, res) => {
    try {
      const url = validateYtmUrl(req.body?.url);
      const ytDlp = await resolveYtDlpBinary();
      if (!ytDlp.available) {
        return res.status(400).json({
          error:
            'yt-dlp binary is not installed on the server. Install yt-dlp (e.g. winget install yt-dlp or pip install yt-dlp) and restart the bridge.',
        });
      }

      const cookiesExist = fsSync.existsSync(COOKIES_FILE_PATH);
      const cookiesPathForCmd = cookiesExist ? COOKIES_FILE_PATH : null;

      const info = await fetchUrlPlaylistInfo(ytDlp, url, cookiesPathForCmd);
      res.json({
        success: true,
        staged: {
          url,
          isPlaylist: Boolean(info.isPlaylist),
          scope: info.scope || (info.isPlaylist ? 'album' : 'single'),
          trackCount: info.tracks.length,
          title: info.title || '',
          artist: info.artist || '',
          album: info.album || info.collectionTitle || '',
          year: info.year || '',
          tracks: info.tracks,
        },
      });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // GET /api/ytm/folders - Lightweight directory browser strictly scoped to G:\Server\Music (MUSIC_DIR)
  app.get('/api/ytm/folders', async (req, res) => {
    try {
      const rawPath = String(req.query.path || '').trim();
      const targetDir = resolveSafeMusicSubPath(rawPath, { stripMusicPrefix: true });

      if (!fsSync.existsSync(targetDir)) {
        return res.status(404).json({ error: 'Folder not found inside Music directory' });
      }
      const stat = await fs.lstat(targetDir);
      if (!stat.isDirectory()) {
        return res.status(400).json({ error: 'Requested path is not a folder' });
      }

      const entries = await fs.readdir(targetDir, { withFileTypes: true });
      const folders = entries
        .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
        .map((e) => {
          const full = path.resolve(targetDir, e.name);
          return {
            name: e.name,
            musicSubPath: path.relative(resolvedMusicRoot, full).replace(/\\/g, '/'),
            storageRelPath: path.relative(resolvedStorageRoot, full).replace(/\\/g, '/'),
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name));

      const musicSubPath = path.relative(resolvedMusicRoot, targetDir).replace(/\\/g, '/');
      const parentFull = path.dirname(targetDir);
      const isRoot = canonicalComparePath(targetDir) === CANONICAL_MUSIC_ROOT;
      const parentMusicSubPath = isRoot
        ? ''
        : path.relative(resolvedMusicRoot, parentFull).replace(/\\/g, '/');

      res.json({
        musicSubPath,
        storageRelPath: path.relative(resolvedStorageRoot, targetDir).replace(/\\/g, '/'),
        displayPath: targetDir,
        parentMusicSubPath,
        isRoot,
        folders,
      });
    } catch (err) {
      res.status(403).json({ error: err.message });
    }
  });

  // POST /api/ytm/folders - Create a new subfolder strictly inside G:\Server\Music (MUSIC_DIR)
  app.post('/api/ytm/folders', async (req, res) => {
    try {
      const rawParent = String(req.body?.path || '').trim();
      const rawName = String(req.body?.name || '').trim();
      if (!rawName || rawName.includes('/') || rawName.includes('\\') || /^\.+$/.test(rawName)) {
        return res.status(400).json({ error: 'Invalid folder name' });
      }
      const cleanName = sanitizePathSegment(rawName);
      if (!cleanName) {
        return res.status(400).json({ error: 'Folder name contains only invalid characters' });
      }

      const parentDir = resolveSafeMusicSubPath(rawParent, { stripMusicPrefix: true });
      const newDir = assertInsideMusicRoot(path.resolve(parentDir, cleanName));
      await fs.mkdir(newDir, { recursive: true });

      res.json({
        success: true,
        folder: {
          name: cleanName,
          musicSubPath: path.relative(resolvedMusicRoot, newDir).replace(/\\/g, '/'),
          storageRelPath: path.relative(resolvedStorageRoot, newDir).replace(/\\/g, '/'),
        },
      });
    } catch (err) {
      res.status(403).json({ error: err.message });
    }
  });

  // GET /api/ytm/cookies - Return cookie status metadata (never exposes secrets)
  app.get('/api/ytm/cookies', async (req, res) => {
    try {
      const status = await getCookieStatus();
      res.json(status);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/ytm/cookies - Save pasted or uploaded cookies.txt outside MUSIC_DIR
  app.post('/api/ytm/cookies', stagingUpload.any(), async (req, res) => {
    const stagedFiles = Array.isArray(req.files) ? req.files : [];
    try {
      let rawText = '';
      if (stagedFiles.length > 0 && stagedFiles[0]?.path) {
        rawText = await fs.readFile(stagedFiles[0].path, 'utf8');
      } else if (typeof req.body?.content === 'string') {
        rawText = req.body.content;
      } else if (typeof req.body?.cookies === 'string') {
        rawText = req.body.cookies;
      }

      const cookies = await saveCookiesContent(rawText);
      res.json({ success: true, cookies });
    } catch (err) {
      res.status(400).json({ error: err.message });
    } finally {
      for (const f of stagedFiles) {
        if (f?.path && fsSync.existsSync(f.path)) {
          await fs.unlink(f.path).catch(() => {});
        }
      }
    }
  });

  // DELETE /api/ytm/cookies - Delete server/config/cookies.txt
  app.delete('/api/ytm/cookies', async (req, res) => {
    try {
      const cookies = await deleteCookiesFile();
      res.json({ success: true, cookies });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/ytm/download - Queue single or batch YouTube Music URL downloads
  // Automatically expands YouTube Music artist URLs (@handle or /channel/UC...) into official releases
  app.post('/api/ytm/download', stagingUpload.any(), async (req, res) => {
    const uploadedFiles = Array.isArray(req.files) ? req.files : [];
    try {
      const incomingUrls = parseIncomingBatchUrls(req.body);
      if (incomingUrls.length === 0) {
        throw new Error('Invalid URL format. Please enter a valid https://music.youtube.com or YouTube URL.');
      }

      const requestedFormat = String(req.body?.format || 'opus').toLowerCase();
      const format = ALLOWED_FORMATS.has(requestedFormat) ? requestedFormat : 'opus';
      const bitrateThreshold = getBitrateThresholdForFormat(format);

      const requestedMode = String(req.body?.destMode || 'auto').toLowerCase();
      const destMode = ALLOWED_DEST_MODES.has(requestedMode) ? requestedMode : 'auto';
      const requestedMetaMode = String(req.body?.metadataMode || 'manual').toLowerCase();
      const metadataMode = ALLOWED_METADATA_MODES.has(requestedMetaMode) ? requestedMetaMode : 'manual';
      const rawTargetDir = String(req.body?.targetDir || '').trim();

      let baseDestDir = resolvedMusicRoot;
      if (destMode === 'current') {
        if (!rawTargetDir) {
          baseDestDir = resolvedMusicRoot;
        } else {
          try {
            baseDestDir = resolveCurrentFolderInMusic(rawTargetDir);
          } catch (boundaryErr) {
            throw new Error(
              `Current Open Folder must be inside ${resolvedMusicRoot}. Navigate into Music first or switch to Choose Folder / Auto-Sort.`
            );
          }
        }
        if (fsSync.existsSync(baseDestDir) && !fsSync.lstatSync(baseDestDir).isDirectory()) {
          throw new Error('Target download destination exists and is not a folder');
        }
      } else if (destMode === 'choose') {
        baseDestDir = resolveSafeMusicSubPath(rawTargetDir, { stripMusicPrefix: true });
        if (fsSync.existsSync(baseDestDir) && !fsSync.lstatSync(baseDestDir).isDirectory()) {
          throw new Error('Target download destination exists and is not a folder');
        }
      } else {
        // auto mode
        baseDestDir = resolvedMusicRoot;
      }

      // Parse optional staged metadata & uploaded cover file
      let rawMeta = {};
      if (req.body?.stagedMetadata) {
        try {
          rawMeta =
            typeof req.body.stagedMetadata === 'string'
              ? JSON.parse(req.body.stagedMetadata)
              : req.body.stagedMetadata;
        } catch (_) {
          rawMeta = {};
        }
      }

      let stagedCoverBuffer = null;
      if (uploadedFiles.length > 0 && uploadedFiles[0]?.path) {
        const rawBuf = await fs.readFile(uploadedFiles[0].path);
        detectImageInfo(rawBuf);
        stagedCoverBuffer = rawBuf;
      }

      const stagedMetadata = {
        title: String(rawMeta?.title ?? req.body?.title ?? '').normalize('NFC').trim(),
        artist: String(rawMeta?.artist ?? req.body?.artist ?? '').normalize('NFC').trim(),
        album: String(rawMeta?.album ?? req.body?.album ?? '').normalize('NFC').trim(),
        year: String(rawMeta?.year ?? req.body?.year ?? '').normalize('NFC').trim(),
        coverUrl: String(rawMeta?.coverUrl ?? req.body?.coverUrl ?? '').trim(),
        coverBuffer: stagedCoverBuffer,
        coverFetchAttempted: false,
      };

      // Parse optional pre-staged tracks array
      let rawTracks = rawMeta?.tracks ?? req.body?.tracks ?? null;
      if (typeof rawTracks === 'string') {
        try {
          rawTracks = JSON.parse(rawTracks);
        } catch (_) {
          rawTracks = null;
        }
      }

      const preStagedTracks = [];
      if (Array.isArray(rawTracks) && rawTracks.length > 0) {
        for (let i = 0; i < rawTracks.length; i++) {
          const item = rawTracks[i];
          if (!item) continue;
          const rawTrackUrl =
            item.url || (item.id ? `https://music.youtube.com/watch?v=${item.id}` : '');
          if (!rawTrackUrl) continue;
          const validTrackUrl = validateYtmUrl(rawTrackUrl);
          const confirmedTitle = String(item.title || item.stagedTitle || `Track ${i + 1}`)
            .normalize('NFC')
            .trim();
          preStagedTracks.push({
            index: i + 1,
            trackNumber: Number(item.trackNumber) || i + 1,
            id: String(item.id || ''),
            title: confirmedTitle,
            stagedTitle: confirmedTitle,
            artist: String(stagedMetadata.artist || item.artist || '').normalize('NFC').trim(),
            album: String(stagedMetadata.album || item.album || '').normalize('NFC').trim(),
            year: stagedMetadata.year,
            url: validTrackUrl,
          });
        }
      }

      // Expand any YouTube Music artist URLs in the batch into canonical MPREb_ release URLs
      const dryRun =
        req.body?.dryRun === true ||
        req.body?.dryRun === 'true' ||
        req.query?.dryRun === 'true';

      let expandedUrls = [];
      let expandedArtists = [];
      let failedUrls = [];

      if (preStagedTracks.length > 0) {
        expandedUrls = [validateYtmUrl(incomingUrls[0])];
      } else {
        const expanded = await expandYtmBatchUrls(incomingUrls);
        expandedUrls = expanded.expandedUrls;
        expandedArtists = expanded.expandedArtists;
        failedUrls = expanded.failedUrls;

        if (expandedUrls.length === 0) {
          throw new Error(failedUrls[0] || 'No valid downloadable YouTube Music URLs found.');
        }
      }

      if (dryRun) {
        return res.json({
          success: true,
          dryRun: true,
          totalUrls: expandedUrls.length,
          expandedUrls,
          expandedArtists,
          failedUrls,
        });
      }

      const navidromeScanUrl = String(req.body?.navidromeScanUrl || '').trim();
      const allowLowBitrate =
        req.body?.allowLowBitrate === true || req.body?.allowLowBitrate === 'true';
      const baseTime = Date.now();
      const createdJobs = [];

      for (let idx = 0; idx < expandedUrls.length; idx++) {
        const url = expandedUrls[idx];
        const jobTracks = idx === 0 ? preStagedTracks : [];
        const id = `ytm_${baseTime + idx}_${crypto.randomBytes(4).toString('hex')}`;
        const stagingDir = path.join(TMP_CHUNKS_DIR, id);
        const isPlaylist = jobTracks.length > 1 || Boolean(rawMeta?.isPlaylist);
        const jobStagedMetadata = { ...stagedMetadata, coverFetchAttempted: false };
        const collectionTitle =
          jobStagedMetadata.album ||
          (isPlaylist ? '' : jobStagedMetadata.title) ||
          '';

        const job = {
          id,
          url,
          format,
          metadataMode,
          autoCoverCache: new Map(),
          destMode,
          baseDestDir,
          destDir: baseDestDir,
          destRelPath: path.relative(resolvedStorageRoot, baseDestDir).replace(/\\/g, '/'),
          explicitSubfolder: destMode !== 'auto',
          createdDestFolder: false,
          isPlaylist,
          stagingDir,
          collectionTitle,
          stagedMetadata: jobStagedMetadata,
          navidromeScanUrl,
          tracks: jobTracks,
          totalTracks: jobTracks.length,
          completedTracks: 0,
          currentTrackIndex: 0,
          currentTrackTitle: jobTracks[0]?.title || jobStagedMetadata.title || '',
          currentTrackPercent: 0,
          currentProgressLine: '',
          detectedBitrateKbps: 0,
          bitrateThreshold,
          allowLowBitrate,
          status: 'queued',
          pausedReason: null,
          lowBitrateAlert: null,
          downloadedFiles: [],
          failedTracks: [],
          logs: [],
          error: null,
          cancelRequested: false,
          activeChild: null,
          createdAt: baseTime + idx,
          updatedAt: baseTime + idx,
        };

        jobs.set(id, job);
        pruneOldJobs();
        appendJobLog(
          job,
          `[Queue] Queued YTM download (${format.toUpperCase()}, ${
            metadataMode === 'auto' ? 'Auto YTM Metadata' : 'OG Manual Metadata'
          }, safeguard ≤ ${bitrateThreshold} kbps)${
            jobTracks.length > 0 ? ` · ${jobTracks.length} staged track(s)` : ''
          }`
        );
        emitJobUpdate(job);

        // Enqueue into sequential download worker (handles single URLs & bulk multi-URL pastes cleanly)
        enqueueDownloadJob(job, 0);
        createdJobs.push(serializeJob(job));
      }

      res.json({
        success: true,
        job: createdJobs[0],
        jobs: createdJobs,
        expandedUrls,
        expandedArtists,
        failedUrls,
      });
    } catch (err) {
      res.status(400).json({ error: err.message });
    } finally {
      for (const f of uploadedFiles) {
        if (f?.path && fsSync.existsSync(f.path)) {
          await fs.unlink(f.path).catch(() => {});
        }
      }
    }
  });

  // GET /api/ytm/jobs/:id - Poll single download job status
  app.get('/api/ytm/jobs/:id', (req, res) => {
    const job = jobs.get(req.params.id);
    if (!job) {
      return res.status(404).json({ error: 'Download job not found' });
    }
    res.json({ job: serializeJob(job) });
  });

  // POST /api/ytm/jobs/:id/resume - Continue Anyway after low-bitrate safeguard pause
  app.post('/api/ytm/jobs/:id/resume', async (req, res) => {
    const job = jobs.get(req.params.id);
    if (!job) {
      return res.status(404).json({ error: 'Download job not found' });
    }
    if (job.status !== 'paused_low_bitrate') {
      return res.status(400).json({ error: `Job is not paused (${job.status})` });
    }

    try {
      job.allowLowBitrate = true;
      job.pausedReason = null;
      appendJobLog(job, '[Safeguard] User chose Continue Anyway — resuming queue...');

      // Commit staged Track #1 to final destination inside MUSIC_DIR
      const alert = job.lowBitrateAlert;
      if (alert?.stagedFilePath && fsSync.existsSync(alert.stagedFilePath)) {
        const track1 = job.tracks[0];
        const destForTrack1 = alert.plannedDestDir || job.destDir;
        const committed = await commitStagedTrackToDest(
          alert.stagedFilePath,
          destForTrack1,
          Number(track1?.trackNumber) || 1,
          job.totalTracks,
          track1?.title || alert.trackTitle
        );
        job.downloadedFiles.push(committed);
        job.completedTracks = job.downloadedFiles.length;
        appendJobLog(job, `[Saved] /${committed.relPath}`);
      }

      job.lowBitrateAlert = null;

      if (job.totalTracks <= 1) {
        job.status = 'completed';
        job.updatedAt = Date.now();
        await fs.rm(job.stagingDir, { recursive: true, force: true }).catch(() => {});
        emitJobUpdate(job);
        if (job.downloadedFiles.length > 0) {
          await triggerBackendNavidromeScan(job);
        }
      } else {
        job.status = 'downloading';
        job.updatedAt = Date.now();
        emitJobUpdate(job);
        enqueueDownloadJob(job, 1);
      }

      res.json({ success: true, job: serializeJob(job) });
    } catch (err) {
      job.status = 'failed';
      job.error = err.message;
      emitJobUpdate(job);
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/ytm/jobs/:id/cancel - Abort remaining tracks & optionally delete low-bitrate file
  app.post('/api/ytm/jobs/:id/cancel', async (req, res) => {
    const job = jobs.get(req.params.id);
    if (!job) {
      return res.status(404).json({ error: 'Download job not found' });
    }

    job.cancelRequested = true;
    if (job.activeChild) {
      await killSpawnedProcess(job.activeChild);
    }

    const deleteLowBitrate = req.body?.deleteLowBitrateFile !== false;
    const deletedFiles = [];

    if (deleteLowBitrate && job.lowBitrateAlert?.stagedFilePath) {
      if (fsSync.existsSync(job.lowBitrateAlert.stagedFilePath)) {
        await fs.unlink(job.lowBitrateAlert.stagedFilePath).catch(() => {});
        deletedFiles.push(path.basename(job.lowBitrateAlert.stagedFilePath));
      }
    }

    // Also delete any Track 1 file if already committed and deleteLowBitrate was requested during safeguard cancel
    if (deleteLowBitrate && job.status === 'paused_low_bitrate' && job.downloadedFiles.length > 0) {
      for (const df of job.downloadedFiles) {
        if (df.fullPath && fsSync.existsSync(df.fullPath)) {
          await fs.unlink(df.fullPath).catch(() => {});
          deletedFiles.push(df.fileName);
        }
      }
      job.downloadedFiles = [];
      job.completedTracks = 0;
    }

    // Remove staging folder and any empty newly created playlist directory
    await fs.rm(job.stagingDir, { recursive: true, force: true }).catch(() => {});
    if (job.createdDestFolder && fsSync.existsSync(job.destDir)) {
      try {
        const remaining = await fs.readdir(job.destDir);
        if (remaining.length === 0) {
          await fs.rmdir(job.destDir);
        }
      } catch (_) {}
    }

    job.status = 'cancelled';
    job.pausedReason = null;
    job.lowBitrateAlert = null;
    job.updatedAt = Date.now();
    appendJobLog(job, '[Cancelled] Download job aborted by user', 'warn');
    emitJobUpdate(job);

    res.json({ success: true, deletedFiles, job: serializeJob(job) });
  });
}
