import { afterEach, describe, expect, it } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  createMotionCoverLookup,
  extractAppleWebTokenFromJs,
  extractSingleMp4FromVariantPlaylist,
  extractSquareEditorialVideoUrl,
  MIN_MOTION_COVER_SCORE,
  parseMasterHlsVariants,
  pickBestHlsVariant,
  scoreMotionCandidate,
  type MotionCoverFetchLike,
  type MotionCoverFetchResponse,
} from './motion-cover';

function makeFakeJwt(header: Record<string, unknown>, payload: Record<string, unknown>): string {
  const h = Buffer.from(JSON.stringify(header)).toString('base64url');
  const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${h}.${p}.sig_${'a'.repeat(30)}`;
}

function makeResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): MotionCoverFetchResponse {
  const lower = Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]),
  );
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name: string) => lower[name.toLowerCase()] ?? null },
    json: async () => body,
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  };
}

const SAMPLE_MASTER_HLS = `#EXTM3U
#EXT-X-VERSION:7
#EXT-X-STREAM-INF:BANDWIDTH=2889356,CODECS="avc1.64001f",RESOLUTION=768x768
https://mvod.itunes.apple.com/v/768_avc.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=5832640,CODECS="avc1.640020",RESOLUTION=1080x1080
https://mvod.itunes.apple.com/v/1080_avc.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=10098045,CODECS="hvc1.2.20000000.L123.B0",RESOLUTION=1080x1080
https://mvod.itunes.apple.com/v/1080_hvc.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=19051822,CODECS="hvc1.2.20000000.H150.B0",RESOLUTION=2160x2160
https://mvod.itunes.apple.com/v/2160_hvc.m3u8
`;

describe('motion-cover helpers', () => {
  it('scores exact album + artist above threshold and rejects mismatched artists', () => {
    const exact = scoreMotionCandidate(
      { kind: 'album', name: 'ReGLOSS', artistName: 'ReGLOSS' },
      { title: '瞬間ハートビート', artist: 'ReGLOSS', album: 'ReGLOSS' },
    );
    expect(exact).toBeGreaterThanOrEqual(MIN_MOTION_COVER_SCORE);

    const single = scoreMotionCandidate(
      { kind: 'album', name: 'アワータイムイエロー - Single', artistName: 'ReGLOSS' },
      { title: 'アワータイムイエロー', artist: 'ReGLOSS' },
    );
    expect(single).toBeGreaterThanOrEqual(MIN_MOTION_COVER_SCORE);

    const wrongArtist = scoreMotionCandidate(
      { kind: 'album', name: 'ReGLOSS', artistName: 'Completely Different Artist' },
      { title: '瞬間ハートビート', artist: 'ReGLOSS', album: 'ReGLOSS' },
    );
    expect(wrongArtist).toBe(0);

    const wrongAlbum = scoreMotionCandidate(
      { kind: 'album', name: 'Unrelated Compilation', artistName: 'ReGLOSS' },
      { title: '瞬間ハートビート', artist: 'ReGLOSS', album: 'ReGLOSS' },
    );
    expect(wrongAlbum).toBe(0);
  });

  it('extracts square editorialVideo URLs and ignores tall-only payloads', () => {
    expect(
      extractSquareEditorialVideoUrl({
        motionDetailSquare: { video: 'https://mvod.itunes.apple.com/square.m3u8' },
        motionDetailTall: { video: 'https://mvod.itunes.apple.com/tall.m3u8' },
      }),
    ).toBe('https://mvod.itunes.apple.com/square.m3u8');

    expect(
      extractSquareEditorialVideoUrl({
        motionDetailTall: { video: 'https://mvod.itunes.apple.com/tall.m3u8' },
      }),
    ).toBeNull();
  });

  it('prefers H.264 avc1 variants capped at 1080px', () => {
    const variants = parseMasterHlsVariants(
      SAMPLE_MASTER_HLS,
      'https://mvod.itunes.apple.com/v/master.m3u8',
    );
    expect(variants.length).toBe(4);
    const best = pickBestHlsVariant(variants);
    expect(best?.url).toBe('https://mvod.itunes.apple.com/v/1080_avc.m3u8');
    expect(best?.width).toBe(1080);
    expect(best?.height).toBe(1080);
    expect(best?.isAvc).toBe(true);
  });

  it('extracts WebPlayKid ES256 token and ignores expired tokens', () => {
    const nowMs = 1_700_000_000_000;
    const expired = makeFakeJwt(
      { typ: 'JWT', alg: 'ES256', kid: 'WebPlayKid' },
      { iss: 'AMPWebPlay', exp: Math.floor(nowMs / 1000) - 10 },
    );
    const valid = makeFakeJwt(
      { typ: 'JWT', alg: 'ES256', kid: 'WebPlayKid' },
      { iss: 'AMPWebPlay', exp: Math.floor(nowMs / 1000) + 3600 },
    );
    const js = `const a="${expired}"; const b="${valid}";`;
    const picked = extractAppleWebTokenFromJs(js, nowMs);
    expect(picked?.token).toBe(valid);
  });

  it('extracts direct MP4 URL from single-file byte-range variant playlist', () => {
    const variantPlaylist = `#EXTM3U
#EXT-X-VERSION:7
#EXT-X-MAP:URI="video_1080x1080-.mp4",BYTERANGE="899@0"
#EXTINF:3.56667,
#EXT-X-BYTERANGE:1519035@899
video_1080x1080-.mp4
#EXTINF:3.56667,
#EXT-X-BYTERANGE:1375909@1519934
video_1080x1080-.mp4
#EXT-X-ENDLIST`;

    expect(
      extractSingleMp4FromVariantPlaylist(
        variantPlaylist,
        'https://mvod.itunes.apple.com/v/1080_avc.m3u8',
      ),
    ).toBe('https://mvod.itunes.apple.com/v/video_1080x1080-.mp4');

    const multiSeg = `#EXTM3U
#EXTINF:4,
seg0.ts
#EXTINF:4,
seg1.ts`;
    expect(
      extractSingleMp4FromVariantPlaylist(
        multiSeg,
        'https://mvod.itunes.apple.com/v/1080_avc.m3u8',
      ),
    ).toBeNull();
  });
});

describe('createMotionCoverLookup', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) rmSync(dir, { recursive: true, force: true });
    }
  });

  function makeTempCacheFile(): string {
    const dir = mkdtempSync(join(tmpdir(), 'player-motion-cover-'));
    tempDirs.push(dir);
    return join(dir, 'motion-covers.json');
  }

  it('persists hits and misses to disk cache and respects TTL', async () => {
    let clock = 1_700_000_000_000;
    const cacheFile = makeTempCacheFile();
    const validJwt = makeFakeJwt(
      { typ: 'JWT', alg: 'ES256', kid: 'WebPlayKid' },
      { iss: 'AMPWebPlay', exp: Math.floor(clock / 1000) + 86400 },
    );

    let searchCalls = 0;
    const fetchImpl: MotionCoverFetchLike = async (url) => {
      if (url.includes('/us/browse')) {
        return makeResponse(200, '<script src="/assets/index~abc.js"></script>');
      }
      if (url.includes('/assets/index~abc.js')) {
        return makeResponse(200, `const tok="${validJwt}";`);
      }
      if (url.includes('amp-api.music.apple.com')) {
        searchCalls += 1;
        if (url.includes('ReGLOSS')) {
          return makeResponse(200, {
            results: {
              albums: {
                data: [
                  {
                    type: 'albums',
                    attributes: {
                      name: 'ReGLOSS',
                      artistName: 'ReGLOSS',
                      editorialVideo: {
                        motionDetailSquare: {
                          video: 'https://mvod.itunes.apple.com/v/master.m3u8',
                        },
                      },
                    },
                  },
                ],
              },
            },
          });
        }
        return makeResponse(200, { results: { albums: { data: [] }, songs: { data: [] } } });
      }
      if (url.includes('master.m3u8')) {
        return makeResponse(200, SAMPLE_MASTER_HLS);
      }
      return makeResponse(404, '');
    };

    const instance1 = createMotionCoverLookup({
      fetchImpl,
      now: () => clock,
      cacheFile,
      hitTtlMs: 10_000,
      missTtlMs: 5_000,
    });

    const hit = await instance1.lookup({
      title: '瞬間ハートビート',
      artist: 'ReGLOSS',
      album: 'ReGLOSS',
    });
    expect(hit.found).toBe(true);
    expect(hit.url).toBe('https://mvod.itunes.apple.com/v/1080_avc.m3u8');
    expect(hit.width).toBe(1080);
    expect(hit.height).toBe(1080);
    expect(hit.matchScore).toBeGreaterThanOrEqual(MIN_MOTION_COVER_SCORE);

    const miss = await instance1.lookup({
      title: 'Doujin Track',
      artist: 'Indie Circle',
      album: 'C104 Album',
    });
    expect(miss.found).toBe(false);
    expect(miss.url).toBeNull();

    const callsAfterFirstPass = searchCalls;

    // Fresh instance reading the same disk cache should serve both hit and miss without upstream calls.
    const instance2 = createMotionCoverLookup({
      fetchImpl,
      now: () => clock + 1_000,
      cacheFile,
      hitTtlMs: 10_000,
      missTtlMs: 5_000,
    });

    const cachedHit = await instance2.lookup({
      title: '瞬間ハートビート',
      artist: 'ReGLOSS',
      album: 'ReGLOSS',
    });
    expect(cachedHit).toEqual(hit);

    const cachedMiss = await instance2.lookup({
      title: 'Doujin Track',
      artist: 'Indie Circle',
      album: 'C104 Album',
    });
    expect(cachedMiss.found).toBe(false);
    expect(searchCalls).toBe(callsAfterFirstPass);

    // Advance past miss TTL; miss should re-query.
    clock += 6_000;
    await instance2.lookup({
      title: 'Doujin Track',
      artist: 'Indie Circle',
      album: 'C104 Album',
    });
    expect(searchCalls).toBeGreaterThan(callsAfterFirstPass);
  });

  it('serializes upstream lookups so only one request runs at a time', async () => {
    const nowMs = 1_700_000_000_000;
    const validJwt = makeFakeJwt(
      { typ: 'JWT', alg: 'ES256', kid: 'WebPlayKid' },
      { iss: 'AMPWebPlay', exp: Math.floor(nowMs / 1000) + 86400 },
    );

    let activeSearchCount = 0;
    let maxConcurrentSearches = 0;

    const fetchImpl: MotionCoverFetchLike = async (url) => {
      if (url.includes('/us/browse')) {
        return makeResponse(200, '<script src="/assets/index~abc.js"></script>');
      }
      if (url.includes('/assets/index~abc.js')) {
        return makeResponse(200, `const tok="${validJwt}";`);
      }
      if (url.includes('amp-api.music.apple.com')) {
        activeSearchCount += 1;
        maxConcurrentSearches = Math.max(maxConcurrentSearches, activeSearchCount);
        await new Promise((r) => setTimeout(r, 15));
        activeSearchCount -= 1;
        return makeResponse(200, { results: { albums: { data: [] }, songs: { data: [] } } });
      }
      return makeResponse(404, '');
    };

    const lookupSvc = createMotionCoverLookup({
      fetchImpl,
      now: () => nowMs,
      cacheFile: null,
    });

    await Promise.all([
      lookupSvc.lookup({ title: 'Track A', artist: 'Artist A' }),
      lookupSvc.lookup({ title: 'Track B', artist: 'Artist B' }),
      lookupSvc.lookup({ title: 'Track C', artist: 'Artist C' }),
    ]);

    expect(maxConcurrentSearches).toBe(1);
  });

  it('stops immediately on 429/401/403 with cooldown and zero retries', async () => {
    let clock = 1_700_000_000_000;
    const validJwt = makeFakeJwt(
      { typ: 'JWT', alg: 'ES256', kid: 'WebPlayKid' },
      { iss: 'AMPWebPlay', exp: Math.floor(clock / 1000) + 86400 },
    );

    let apiCalls = 0;
    const fetchImpl: MotionCoverFetchLike = async (url) => {
      if (url.includes('/us/browse')) {
        return makeResponse(200, '<script src="/assets/index~abc.js"></script>');
      }
      if (url.includes('/assets/index~abc.js')) {
        return makeResponse(200, `const tok="${validJwt}";`);
      }
      if (url.includes('amp-api.music.apple.com')) {
        apiCalls += 1;
        return makeResponse(429, { error: 'rate limited' }, { 'Retry-After': '120' });
      }
      return makeResponse(404, '');
    };

    const lookupSvc = createMotionCoverLookup({
      fetchImpl,
      now: () => clock,
      cacheFile: null,
      cooldown429Ms: 60_000,
    });

    const first = await lookupSvc.lookup({ title: 'Song 1', artist: 'Artist 1' });
    expect(first.found).toBe(false);
    expect(apiCalls).toBe(1);
    expect(lookupSvc.getBlockedUntil()).toBeGreaterThanOrEqual(clock + 120_000);

    // Subsequent lookup during cooldown must not call Apple at all.
    const second = await lookupSvc.lookup({ title: 'Song 2', artist: 'Artist 2' });
    expect(second.found).toBe(false);
    expect(apiCalls).toBe(1);
  });
});
