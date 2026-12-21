// VisionOS downloader head tests. Mocked InnerTube + CDN; no
// network, no real cookies. Run: node --test server/ytm-visionos.test.js

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  createVisionosDownloader,
  extractYtmVideoId,
  isCappedStreamUrl,
  isStreamTooShort,
  probeStreamTotalBytes,
  normalizeDownloadEngine,
  normalizeStreamAuthMode,
  parseNetscapeCookieJar,
  pickVisionosFormat,
  synthesizeVisionosTrackInfo,
  visionosAuthHeaders,
} from './ytm-visionos.js';

const VIDEO_ID = 'dQw4w9WgXcQ';
const COOKIES_TXT = [
  '# Netscape HTTP Cookie File',
  '.youtube.com\tTRUE\t/\tTRUE\t1893456000\tSAPISID\ttest-sapisid-value',
  '.youtube.com\tTRUE\t/\tTRUE\t1893456000\t__Secure-1PAPISID\ttest-1p-value',
  '#HttpOnly_.youtube.com\tTRUE\t/\tTRUE\t1893456000\tSID\ttest-sid-value',
  '.example.com\tTRUE\t/\tTRUE\t1893456000\tSAPISID\tmust-be-dropped',
  '.youtube.com\tTRUE\t/\tTRUE\t1000000000\tOLD\texpired-value',
].join('\n');

function playerPayload({ signed = false, capped = false } = {}) {
  const fexp = capped ? '&fexp=52227522' : '';
  const formats = [
    {
      itag: 251,
      mimeType: 'audio/webm; codecs="opus"',
      bitrate: 136000,
      contentLength: '4096',
      url: `https://cdn.example.test/audio251?sig=a${fexp}`,
    },
    {
      itag: 140,
      mimeType: 'audio/mp4; codecs="mp4a.40.2"',
      bitrate: 131000,
      contentLength: '4096',
      url: `https://cdn.example.test/audio140?sig=b${fexp}`,
    },
  ];
  if (signed) {
    formats.unshift({
      itag: 141,
      mimeType: 'audio/mp4; codecs="mp4a.40.2"',
      bitrate: 256000,
      contentLength: '4096',
      url: `https://cdn.example.test/audio141?sig=c${fexp}`,
    });
  }
  return {
    playabilityStatus: { status: 'OK' },
    videoDetails: {
      title: 'Test Song',
      author: 'Test Artist - Topic',
      lengthSeconds: '180',
      thumbnail: {
        thumbnails: [
          { url: 'https://lh3.googleusercontent.com/cover=w1200-h1200', width: 1200, height: 1200 },
        ],
      },
    },
    streamingData: { adaptiveFormats: formats },
  };
}

const AUDIO_BYTES = Buffer.alloc(4096, 7);

/** fetch mock: visitor bootstrap, player, CDN HEAD/GET ranges. */
function makeFetch({ playerResponder } = {}) {
  const calls = [];
  let visitorCount = 0;
  const fetchImpl = async (url, init = {}) => {
    const headers = init.headers || {};
    calls.push({ url: String(url), method: init.method || 'GET', headers, body: init.body });
    const u = String(url);
    if (u.includes('/youtubei/v1/visitor_id')) {
      visitorCount += 1;
      return Response.json({ responseContext: { visitorData: `VISITOR-${visitorCount}` } });
    }
    if (u.includes('/youtubei/v1/player')) {
      if (playerResponder) {
        const custom = await playerResponder({ headers, body: init.body, calls });
        if (custom) return custom;
      }
      const signed = Boolean(headers.Cookie);
      return Response.json(playerPayload({ signed }));
    }
    if (u.startsWith('https://cdn.example.test/')) {
      if ((init.method || 'GET') === 'HEAD') {
        return new Response(null, { status: 200, headers: { 'content-length': '4096' } });
      }
      const range = headers.Range || '';
      const match = /bytes=(\d+)-(\d+)/.exec(range);
      const start = match ? Number(match[1]) : 0;
      const end = match ? Math.min(Number(match[2]), AUDIO_BYTES.length - 1) : AUDIO_BYTES.length - 1;
      return new Response(AUDIO_BYTES.subarray(start, end + 1), {
        status: 206,
        headers: { 'content-range': `bytes ${start}-${end}/${AUDIO_BYTES.length}` },
      });
    }
    throw new Error(`unexpected fetch ${u}`);
  };
  return { fetchImpl, calls };
}

function makeDownloader(fetchImpl, extra = {}) {
  return createVisionosDownloader({
    fetchImpl,
    getCookieJar: () => parseNetscapeCookieJar(COOKIES_TXT),
    sleep: async () => {},
    anonymousSpacingMs: 0,
    signedSpacingMs: 0,
    ...extra,
  });
}

test('engine and auth mode normalization keep safe defaults', () => {
  assert.equal(normalizeDownloadEngine(), 'visionos');
  assert.equal(normalizeDownloadEngine('visionos'), 'visionos');
  assert.equal(normalizeDownloadEngine('yt-dlp'), 'yt-dlp');
  assert.equal(normalizeDownloadEngine('ytdlp'), 'yt-dlp');
  assert.equal(normalizeDownloadEngine('anything-else'), 'visionos');
  assert.equal(normalizeStreamAuthMode(), 'anonymous');
  assert.equal(normalizeStreamAuthMode('signed'), 'signed');
  assert.equal(normalizeStreamAuthMode('sign-in'), 'signed');
  assert.equal(normalizeStreamAuthMode('nope'), 'anonymous');
});

test('videoId extraction accepts tracks and refuses albums/playlists', () => {
  assert.equal(extractYtmVideoId(VIDEO_ID), VIDEO_ID);
  assert.equal(extractYtmVideoId(`https://music.youtube.com/watch?v=${VIDEO_ID}`), VIDEO_ID);
  assert.equal(extractYtmVideoId(`https://youtu.be/${VIDEO_ID}`), VIDEO_ID);
  assert.equal(
    extractYtmVideoId('https://music.youtube.com/playlist?list=OLAK5uy_abc'),
    null
  );
  assert.equal(
    extractYtmVideoId('https://music.youtube.com/browse/MPREb_abc'),
    null
  );
  assert.equal(extractYtmVideoId('https://music.youtube.com/@someartist'), null);
});

test('format pick honours the chosen family, never ciphered URLs', () => {
  const payload = playerPayload({ signed: true });
  assert.equal(pickVisionosFormat(payload, 'opus').itag, 251);
  assert.equal(pickVisionosFormat(payload, 'm4a').itag, 141);

  const opusOnly = playerPayload();
  opusOnly.streamingData.adaptiveFormats = opusOnly.streamingData.adaptiveFormats.filter(
    (f) => f.itag === 251
  );
  assert.equal(pickVisionosFormat(opusOnly, 'm4a'), null);

  const ciphered = playerPayload();
  ciphered.streamingData.adaptiveFormats = ciphered.streamingData.adaptiveFormats.map((f) => ({
    ...f,
    url: undefined,
    signatureCipher: 's=abc&url=https%3A%2F%2Fcdn.example.test%2Fx',
  }));
  assert.equal(pickVisionosFormat(ciphered, 'opus'), null);
});

test('capped stream detection', () => {
  assert.equal(isCappedStreamUrl('https://cdn.example.test/a?fexp=52227522'), true);
  assert.equal(isCappedStreamUrl('https://cdn.example.test/a?fexp=123'), false);
  assert.equal(isCappedStreamUrl('https://cdn.example.test/a'), false);
});

test('cookie jar parsing filters domains and expiry, auth headers hash', () => {
  const jar = parseNetscapeCookieJar(COOKIES_TXT);
  assert.equal(jar.get('SAPISID'), 'test-sapisid-value');
  assert.equal(jar.get('SID'), 'test-sid-value');
  assert.equal(jar.has('OLD'), false);
  const headers = visionosAuthHeaders(jar, 'https://music.youtube.com', 1700000000000);
  assert.match(headers.Authorization, /SAPISIDHASH 1700000000_[0-9a-f]{40}/);
  assert.match(headers.Authorization, /SAPISID1PHASH 1700000000_[0-9a-f]{40}/);
  assert.ok(headers.Cookie.includes('SAPISID='));
});

test('anonymous resolve sends visitorData and never cookies', async () => {
  const { fetchImpl, calls } = makeFetch();
  const downloader = makeDownloader(fetchImpl);
  const resolved = await downloader.resolve(VIDEO_ID, { format: 'opus', authMode: 'anonymous' });
  assert.equal(resolved.authModeUsed, 'anonymous');
  assert.equal(resolved.format.itag, 251);
  const playerCalls = calls.filter((c) => c.url.includes('/player'));
  assert.equal(playerCalls.length, 1);
  assert.equal(playerCalls[0].headers.Cookie, undefined);
  assert.equal(playerCalls[0].headers['X-Goog-Visitor-Id'], 'VISITOR-1');
});

test('signed resolve sends cookie session, no visitorData, Premium m4a', async () => {
  const { fetchImpl, calls } = makeFetch();
  const downloader = makeDownloader(fetchImpl);
  const resolved = await downloader.resolve(VIDEO_ID, { format: 'm4a', authMode: 'signed' });
  assert.equal(resolved.authModeUsed, 'signed');
  assert.equal(resolved.format.itag, 141);
  assert.equal(resolved.format.bitrateKbps, 256);
  const playerCalls = calls.filter((c) => c.url.includes('/player'));
  assert.ok(playerCalls[0].headers.Cookie.includes('SAPISID='));
  assert.match(playerCalls[0].headers.Authorization, /SAPISIDHASH/);
  assert.equal(playerCalls[0].headers['X-Goog-Visitor-Id'], undefined);
  assert.equal(calls.some((c) => c.url.includes('visitor_id')), false);
});

test('signed rejection falls back to anonymous VisionOS', async () => {
  const { fetchImpl } = makeFetch({
    playerResponder: ({ headers }) =>
      headers.Cookie
        ? Response.json({ error: { message: 'session rejected' } }, { status: 403 })
        : null,
  });
  const downloader = makeDownloader(fetchImpl);
  const resolved = await downloader.resolve(VIDEO_ID, { format: 'opus', authMode: 'signed' });
  assert.equal(resolved.authModeUsed, 'anonymous');
  assert.match(resolved.fallbackReason, /signed VisionOS failed/);
});

test('429 is waited out inside the resolve gate', async () => {
  let playerHits = 0;
  const waits = [];
  const { fetchImpl } = makeFetch({
    playerResponder: () => {
      playerHits += 1;
      if (playerHits === 1) {
        return new Response('rate limited', {
          status: 429,
          headers: { 'retry-after': '3' },
        });
      }
      return null;
    },
  });
  const downloader = makeDownloader(fetchImpl, {
    sleep: async (ms) => waits.push(ms),
  });
  const waited = [];
  const resolved = await downloader.resolve(VIDEO_ID, {
    format: 'opus',
    authMode: 'anonymous',
    onWait: (sec) => waited.push(sec),
  });
  assert.equal(resolved.format.itag, 251);
  assert.deepEqual(waited, [4]);
  assert.ok(waits.includes(4000));
});

test('capped anonymous stream rotates the visitor once', async () => {
  let playerHits = 0;
  const { fetchImpl, calls } = makeFetch({
    playerResponder: () => {
      playerHits += 1;
      return Response.json(playerPayload({ capped: playerHits === 1 }));
    },
  });
  const downloader = makeDownloader(fetchImpl);
  const resolved = await downloader.resolve(VIDEO_ID, { format: 'opus', authMode: 'anonymous' });
  assert.equal(isCappedStreamUrl(resolved.format.url), false);
  const visitorCalls = calls.filter((c) => c.url.includes('visitor_id'));
  assert.equal(visitorCalls.length, 2);
});

test('synthesized track info keeps staged album, artists and year', () => {
  const info = synthesizeVisionosTrackInfo({
    videoId: VIDEO_ID,
    facts: {
      title: 'Player Title',
      author: 'Someone - Topic',
      durationSec: 180,
      thumbnails: [
        { url: 'https://lh3.googleusercontent.com/cover=w1200-h1200', width: 1200, height: 1200 },
      ],
    },
    track: {
      title: 'Staged Title',
      artist: 'Main Artist',
      artists: ['Main Artist', 'Guest'],
      album: 'Staged Album',
      year: '2024',
      trackNumber: 3,
    },
  });
  assert.equal(info.track, 'Staged Title');
  assert.equal(info.artist, 'Main Artist');
  assert.deepEqual(info.artists, ['Main Artist', 'Guest']);
  assert.equal(info.album, 'Staged Album');
  assert.equal(info.release_year, '2024');
  assert.equal(info.thumbnails.length, 1);
});

test('transfer assembles bounded ranges and remuxes webm to opus', async (t) => {
  const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'visionos-test-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const fixture = path.join(tmp, 'fixture.webm');
  try {
    execFileSync(ffmpeg, [
      '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1',
      '-c:a', 'libopus', '-b:a', '96k', '-y', fixture,
    ]);
  } catch {
    t.skip('ffmpeg unavailable');
    return;
  }
  const fixtureBytes = fs.readFileSync(fixture);

  const fetchImpl = async (url, init = {}) => {
    const headers = init.headers || {};
    if ((init.method || 'GET') === 'HEAD') {
      return new Response(null, {
        status: 200,
        headers: { 'content-length': String(fixtureBytes.length) },
      });
    }
    const match = /bytes=(\d+)-(\d+)/.exec(headers.Range || '');
    const start = match ? Number(match[1]) : 0;
    const end = match
      ? Math.min(Number(match[2]), fixtureBytes.length - 1)
      : fixtureBytes.length - 1;
    return new Response(fixtureBytes.subarray(start, end + 1), {
      status: 206,
      headers: { 'content-range': `bytes ${start}-${end}/${fixtureBytes.length}` },
    });
  };

  const downloader = createVisionosDownloader({ fetchImpl, sleep: async () => {} });
  const stagingDir = path.join(tmp, 'staging');
  const { stagedFilePath } = await downloader.transfer(
    {
      videoId: VIDEO_ID,
      authModeUsed: 'anonymous',
      leg: 'VISIONOS 1.02',
      format: {
        itag: 251,
        url: 'https://cdn.example.test/audio251',
        mimeType: 'audio/webm; codecs="opus"',
        acodec: 'opus',
        bitrateKbps: 96,
        contentLength: fixtureBytes.length,
      },
      facts: { title: 'Test Song', author: 'Test Artist' },
    },
    { stagingDir, ffmpegBin: ffmpeg }
  );
  assert.match(stagedFilePath, /\.opus$/);
  const out = fs.readFileSync(stagedFilePath);
  assert.ok(out.length > 0);
  assert.equal(out.subarray(0, 4).toString(), 'OggS');
});

test('transfer re-resolves and resumes after a 403 drop', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'visionos-test-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  let downloadHits = 0;
  const fetchImpl = async (url, init = {}) => {
    const headers = init.headers || {};
    if ((init.method || 'GET') === 'HEAD') {
      return new Response(null, { status: 200, headers: { 'content-length': '4096' } });
    }
    downloadHits += 1;
    if (downloadHits === 1) return new Response('gone', { status: 403 });
    const match = /bytes=(\d+)-(\d+)/.exec(headers.Range || '');
    const start = match ? Number(match[1]) : 0;
    const end = match ? Math.min(Number(match[2]), 4095) : 4095;
    return new Response(AUDIO_BYTES.subarray(start, end + 1), {
      status: 206,
      headers: { 'content-range': `bytes ${start}-${end}/4096` },
    });
  };
  const resolvedShape = (url) => ({
    videoId: VIDEO_ID,
    authModeUsed: 'anonymous',
    leg: 'VISIONOS 1.02',
    format: {
      itag: 140,
      url,
      mimeType: 'audio/mp4; codecs="mp4a.40.2"',
      acodec: 'mp4a.40.2',
      bitrateKbps: 131,
      contentLength: 4096,
    },
    facts: { title: 'Test Song', author: 'Test Artist' },
  });
  const downloader = createVisionosDownloader({ fetchImpl, sleep: async () => {} });
  const { stagedFilePath } = await downloader.transfer(
    resolvedShape('https://cdn.example.test/old'),
    {
      stagingDir: path.join(tmp, 'staging'),
      ffmpegBin: 'ffmpeg',
      reResolve: async () => resolvedShape('https://cdn.example.test/new'),
    }
  );
  assert.equal(fs.statSync(stagedFilePath).size, 4096);
});

test('BitChord guard: preview clip is too short, full track and unknown pass', async () => {
  // 30s preview at ~128 kbps under a 180s row
  assert.equal(isStreamTooShort(480_000, { expectedSec: 180, bitrateKbps: 128 }), true);
  // Full 180s track
  assert.equal(isStreamTooShort(2_880_000, { expectedSec: 180, bitrateKbps: 128 }), false);
  // Fails open: unknown length or duration never blocks
  assert.equal(isStreamTooShort(null, { expectedSec: 180 }), false);
  assert.equal(isStreamTooShort(480_000, { expectedSec: 0 }), false);

  const probeFetch = async () =>
    new Response(new Uint8Array([1]), {
      status: 206,
      headers: { 'content-range': 'bytes 0-0/480000' },
    });
  assert.equal(
    await probeStreamTotalBytes('https://cdn.example.test/x', 'UA', probeFetch),
    480000
  );
  const deadFetch = async () => {
    throw new Error('down');
  };
  assert.equal(await probeStreamTotalBytes('https://cdn.example.test/x', 'UA', deadFetch), null);
});

test('BitChord guard: transfer rejects a preview before staging bytes', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'visionos-test-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  let downloadHits = 0;
  const fetchImpl = async () => {
    downloadHits += 1;
    return new Response(AUDIO_BYTES, { status: 206 });
  };
  const downloader = createVisionosDownloader({ fetchImpl, sleep: async () => {} });
  await assert.rejects(
    downloader.transfer(
      {
        videoId: VIDEO_ID,
        authModeUsed: 'anonymous',
        leg: 'VISIONOS 1.02',
        format: {
          itag: 251,
          url: 'https://cdn.example.test/preview',
          mimeType: 'audio/webm; codecs="opus"',
          acodec: 'opus',
          bitrateKbps: 128,
          contentLength: 480_000,
        },
        facts: { title: 'Test Song', author: 'Test Artist', durationSec: 180 },
      },
      {
        stagingDir: path.join(tmp, 'staging'),
        ffmpegBin: 'ffmpeg',
        expectedDurationSec: 180,
      }
    ),
    /shorter than the track duration \(possible preview clip\)/
  );
  assert.equal(downloadHits, 0);
});
