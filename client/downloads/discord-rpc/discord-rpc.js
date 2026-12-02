'use strict';

/**
 * Plenrip Audio — Standalone Discord Rich Presence Companion Bridge
 *
 * Pure CommonJS, zero external npm dependencies (Node.js 18+ built-ins only).
 * Works cleanly both inside the Plenrip repository and when extracted anywhere standalone.
 *
 * Usage:
 *   node discord-rpc.js
 *   node discord-rpc.js --client-id=YOUR_DISCORD_APP_ID --port=6463
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const net = require('net');
const http = require('http');
const https = require('https');
const crypto = require('crypto');

const VERSION = '1.1.0';
const BRIDGE_ID = 'plenrip-discord-rpc';
const DEFAULT_CLIENT_ID = '1577673754211913919';
const LEGACY_CLIENT_IDS = new Set(['1577671121069940807']);
const FALLBACK_COVER_ASSET = 'plenrip_logo';
const DEFAULT_PORTS = [6463, 6473, 6474];
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

// Parse CLI flags (--client-id=..., --port=...)
function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a.startsWith('--client-id=')) out.clientId = a.slice('--client-id='.length).trim();
    else if (a === '--client-id' && argv[i + 1]) out.clientId = argv[++i].trim();
    else if (a.startsWith('--port=')) out.port = parseInt(a.slice('--port='.length), 10);
    else if (a === '--port' && argv[i + 1]) out.port = parseInt(argv[++i], 10);
  }
  return out;
}

function normalizeClientId(raw) {
  const clean = String(raw || '').trim();
  if (!/^\d{15,22}$/.test(clean) || LEGACY_CLIENT_IDS.has(clean)) return '';
  return clean;
}

const args = parseArgs(process.argv.slice(2));
let activeClientId = normalizeClientId(args.clientId)
  || normalizeClientId(process.env.DISCORD_CLIENT_ID)
  || DEFAULT_CLIENT_ID;

const envPort = parseInt(process.env.RPC_PORT || '', 10);
const preferredPorts = Number.isFinite(args.port) && args.port > 0
  ? [args.port]
  : Number.isFinite(envPort) && envPort > 0
    ? [envPort]
    : DEFAULT_PORTS;

let activePort = preferredPorts[0];
let discordSocket = null;
let discordReady = false;
let connectingIpc = false;
let lastIpcError = '';
let pendingPresence = null;
let lastPayloadSummary = null;
let reconnectTimer = null;
const wsClients = new Set();

// Cover Art Lookup LRU Cache (max 500 entries)
const coverCache = new Map();

function setCachedCover(key, url) {
  if (coverCache.has(key)) coverCache.delete(key);
  coverCache.set(key, url || '');
  if (coverCache.size > 500) {
    const oldest = coverCache.keys().next().value;
    if (oldest !== undefined) coverCache.delete(oldest);
  }
}

function normalizeMatchText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/\((feat\.|ft\.|with|remaster|deluxe|explicit)[^)]*\)/gi, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasCjkText(str) {
  return /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/.test(String(str || ''));
}

function tokenOverlapScore(query, candidate) {
  const q = normalizeMatchText(query);
  const c = normalizeMatchText(candidate);
  if (!q || !c) return 0;
  if (q === c) return 100;
  if (c.includes(q) || q.includes(c)) return 88;
  const qTokens = new Set(q.split(' ').filter(Boolean));
  const cTokens = new Set(c.split(' ').filter(Boolean));
  let hits = 0;
  for (const t of qTokens) {
    if (cTokens.has(t)) hits += 1;
  }
  if (hits > 0) {
    return Math.round((hits / Math.max(qTokens.size, cTokens.size)) * 80);
  }
  // CJK strings often have no spaces — fall back to character bigram overlap
  if (hasCjkText(q) && hasCjkText(c)) {
    const qCompact = q.replace(/\s+/g, '');
    const cCompact = c.replace(/\s+/g, '');
    if (qCompact.length >= 2 && cCompact.length >= 2) {
      const qBi = new Set();
      for (let i = 0; i < qCompact.length - 1; i += 1) qBi.add(qCompact.slice(i, i + 2));
      let biHits = 0;
      for (let i = 0; i < cCompact.length - 1; i += 1) {
        if (qBi.has(cCompact.slice(i, i + 2))) biHits += 1;
      }
      if (biHits > 0) {
        return Math.min(80, Math.round((biHits / Math.max(qBi.size, 1)) * 80));
      }
    }
  }
  return 0;
}

function fetchJson(url, timeoutMs = 4500) {
  return new Promise((resolve) => {
    const req = https.get(url, {
      timeout: timeoutMs,
      headers: {
        'User-Agent': 'PlenripAudioRPC/1.1',
        Accept: 'application/json',
      },
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        resolve(fetchJson(res.headers.location, timeoutMs));
        return;
      }
      if (res.statusCode < 200 || res.statusCode >= 300) {
        res.resume();
        resolve(null);
        return;
      }
      const chunks = [];
      let total = 0;
      res.on('data', (chunk) => {
        total += chunk.length;
        if (total <= 512 * 1024) chunks.push(chunk);
      });
      res.on('end', () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        } catch {
          resolve(null);
        }
      });
    });
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });
    req.on('error', () => resolve(null));
  });
}

function isPublicHttpsUrl(u) {
  if (!u || typeof u !== 'string') return false;
  try {
    const parsed = new URL(u);
    if (parsed.protocol !== 'https:') return false;
    const h = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '0.0.0.0' ||
      h === '::1' ||
      h.endsWith('.local') ||
      h.endsWith('.internal')
    ) {
      return false;
    }
    if (/^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(h)) return false;
    if (/^(fc|fd|fe80)/i.test(h)) return false;
    // Reject unauthenticated Subsonic / Navidrome /rest/getCoverArt URLs (Discord proxy cannot authenticate)
    if (parsed.pathname.toLowerCase().includes('/rest/getcoverart')) {
      const hasTokenAuth = parsed.searchParams.has('t') && parsed.searchParams.has('s') && parsed.searchParams.has('u');
      const hasPassAuth = parsed.searchParams.has('p') && parsed.searchParams.has('u');
      if (!hasTokenAuth && !hasPassAuth) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function upgradeItunesArtworkUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  return rawUrl
    .replace(/^http:\/\//i, 'https://')
    .replace(/\/\d+x\d+bb\.(jpg|jpeg|png)$/i, '/600x600bb.jpg');
}

async function queryItunesCover(query, { title, artist, album, country = '' } = {}) {
  const countryParam = country ? `&country=${encodeURIComponent(country)}` : '';
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=3${countryParam}`;
  const it = await fetchJson(url);
  const list = Array.isArray(it?.results) ? it.results : [];
  if (list.length === 0) return '';

  let bestUrl = '';
  let bestScore = 0;
  for (const item of list) {
    if (!item.artworkUrl100) continue;
    const tScore = title ? tokenOverlapScore(title, item.trackName || item.collectionName) : 0;
    const albScore = album ? tokenOverlapScore(album, item.collectionName) : 0;
    const aScore = artist ? tokenOverlapScore(artist, item.artistName) : 65;
    const mainScore = Math.max(tScore, albScore);
    const combined = Math.round(mainScore * 0.65 + aScore * 0.35);
    if ((combined >= 50 || mainScore >= 75) && combined > bestScore) {
      bestScore = combined;
      bestUrl = upgradeItunesArtworkUrl(item.artworkUrl100);
    }
  }
  // If iTunes returned a top song match for a specific artist+title query (e.g. Romaji vs Kanji), use it if artwork exists
  if (!bestUrl && list[0]?.artworkUrl100 && artist && (title || album)) {
    bestUrl = upgradeItunesArtworkUrl(list[0].artworkUrl100);
  }
  return bestUrl;
}

async function queryDeezerCover(query, { title, artist, album } = {}) {
  const url = `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=5`;
  const dz = await fetchJson(url);
  const list = Array.isArray(dz?.data) ? dz.data : [];
  if (list.length === 0) return '';

  let bestUrl = '';
  let bestScore = 0;
  for (const item of list) {
    const art = item.album?.cover_xl || item.album?.cover_big || item.album?.cover_medium || '';
    if (!art) continue;
    const tScore = title ? tokenOverlapScore(title, item.title) : 0;
    const albScore = album ? tokenOverlapScore(album, item.album?.title) : 0;
    const aScore = artist ? tokenOverlapScore(artist, item.artist?.name) : 65;
    const mainScore = Math.max(tScore, albScore);
    const combined = Math.round(mainScore * 0.65 + aScore * 0.35);
    if ((combined >= 50 || mainScore >= 75) && combined > bestScore) {
      bestScore = combined;
      bestUrl = String(art).replace(/^http:\/\//i, 'https://');
    }
  }
  return bestUrl;
}

async function resolvePublicCoverArt({ trackTitle, artist, album, coverUrl }) {
  if (isPublicHttpsUrl(coverUrl)) return coverUrl;
  const title = String(trackTitle || '').trim();
  const artistStr = String(artist || '').trim();
  const albumStr = String(album || '').trim();
  if (!title && !albumStr) return '';

  const cacheKey = `${artistStr.toLowerCase()}::${albumStr.toLowerCase()}::${title.toLowerCase()}`;
  if (coverCache.has(cacheKey)) {
    return coverCache.get(cacheKey);
  }

  const primaryQuery = [artistStr, title || albumStr].filter(Boolean).join(' ');
  const albumQuery = albumStr && albumStr.toLowerCase() !== title.toLowerCase()
    ? [artistStr, albumStr].filter(Boolean).join(' ')
    : '';
  const cjk = hasCjkText(primaryQuery) || hasCjkText(albumQuery);
  const matchCtx = { title, artist: artistStr, album: albumStr };

  let bestUrl = '';

  // 1. Public iTunes Search API (prefer Japan store first for Japanese/CJK tracks)
  try {
    if (cjk) {
      bestUrl = await queryItunesCover(primaryQuery, { ...matchCtx, country: 'jp' });
    }
    if (!bestUrl) {
      bestUrl = await queryItunesCover(primaryQuery, matchCtx);
    }
    if (!bestUrl && albumQuery) {
      bestUrl = await queryItunesCover(albumQuery, { ...matchCtx, country: cjk ? 'jp' : '' });
    }
  } catch {
    // Fallback to Deezer
  }

  // 2. Public Deezer Search API fallback
  if (!bestUrl) {
    try {
      bestUrl = await queryDeezerCover(primaryQuery, matchCtx);
      if (!bestUrl && albumQuery) {
        bestUrl = await queryDeezerCover(albumQuery, matchCtx);
      }
    } catch {
      // Ignore
    }
  }

  setCachedCover(cacheKey, bestUrl);
  return bestUrl;
}

// ============================================================================
// Native Discord Desktop IPC Client (Named Pipe on Windows, Unix Socket on Mac/Linux)
// ============================================================================
const IPC_OP = {
  HANDSHAKE: 0,
  FRAME: 1,
  CLOSE: 2,
  PING: 3,
  PONG: 4,
};

function encodeIpcFrame(op, obj) {
  const json = Buffer.from(JSON.stringify(obj), 'utf8');
  const header = Buffer.allocUnsafe(8);
  header.writeUInt32LE(op, 0);
  header.writeUInt32LE(json.length, 4);
  return Buffer.concat([header, json]);
}

function getIpcSocketPaths() {
  if (process.platform === 'win32') {
    const pipes = [];
    for (let i = 0; i < 10; i += 1) pipes.push(`\\\\?\\pipe\\discord-ipc-${i}`);
    return pipes;
  }
  const uid = typeof process.getuid === 'function' ? process.getuid() : '';
  const dirs = [
    process.env.XDG_RUNTIME_DIR,
    process.env.TMPDIR,
    process.env.TMP,
    process.env.TEMP,
    '/tmp',
    uid ? `/run/user/${uid}/app/com.discordapp.Discord` : '',
    uid ? `/run/user/${uid}/snap.discord` : '',
  ].filter(Boolean);

  const uniqueDirs = [...new Set(dirs.map((d) => d.replace(/\/+$/, '')))];
  const paths = [];
  for (const dir of uniqueDirs) {
    for (let i = 0; i < 10; i += 1) {
      paths.push(path.join(dir, `discord-ipc-${i}`));
    }
  }
  return paths;
}

function tryConnectSocket(socketPath) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32' && !fs.existsSync(socketPath)) {
      resolve(null);
      return;
    }
    const sock = net.createConnection(socketPath);
    let settled = false;
    const done = (res) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(res);
    };
    const timer = setTimeout(() => {
      sock.destroy();
      done(null);
    }, 800);
    sock.once('connect', () => done(sock));
    sock.once('error', () => {
      sock.destroy();
      done(null);
    });
  });
}

function disconnectIpc() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (discordSocket) {
    try { discordSocket.destroy(); } catch {}
    discordSocket = null;
  }
  discordReady = false;
}

function scheduleIpcReconnect() {
  if (reconnectTimer || !activeClientId) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    void ensureDiscordIpc();
  }, 5000);
}

async function ensureDiscordIpc() {
  if (!activeClientId) {
    lastIpcError = 'No Discord Client ID set. Add your Discord App ID in Settings > Discord RPC.';
    return false;
  }
  if (discordReady && discordSocket) return true;
  if (connectingIpc) return false;
  connectingIpc = true;

  try {
    const candidates = getIpcSocketPaths();
    let sock = null;
    for (const p of candidates) {
      sock = await tryConnectSocket(p);
      if (sock) break;
    }

    if (!sock) {
      discordReady = false;
      lastIpcError = 'Discord Desktop app not detected on local IPC.';
      scheduleIpcReconnect();
      broadcastStatus();
      return false;
    }

    discordSocket = sock;
    discordReady = false;
    lastIpcError = '';
    let rxBuf = Buffer.alloc(0);

    sock.on('data', (chunk) => {
      rxBuf = Buffer.concat([rxBuf, chunk]);
      while (rxBuf.length >= 8) {
        const op = rxBuf.readUInt32LE(0);
        const len = rxBuf.readUInt32LE(4);
        if (rxBuf.length < 8 + len) break;
        const bodyBuf = rxBuf.subarray(8, 8 + len);
        rxBuf = rxBuf.subarray(8 + len);

        if (op === IPC_OP.PING) {
          try { sock.write(encodeIpcFrame(IPC_OP.PONG, {})); } catch {}
          continue;
        }
        if (op === IPC_OP.CLOSE) {
          sock.destroy();
          continue;
        }
        try {
          const msg = JSON.parse(bodyBuf.toString('utf8'));
          if (msg.cmd === 'DISPATCH' && msg.evt === 'READY') {
            discordReady = true;
            lastIpcError = '';
            broadcastStatus();
            if (pendingPresence) {
              const queued = pendingPresence;
              pendingPresence = null;
              void applyPresencePayload(queued);
            }
          } else if (msg.evt === 'ERROR') {
            lastIpcError = msg.data?.message || 'Discord RPC error';
            broadcastStatus();
          }
        } catch {
          // Ignore malformed packet
        }
      }
    });

    sock.on('close', () => {
      discordSocket = null;
      discordReady = false;
      broadcastStatus();
      scheduleIpcReconnect();
    });
    sock.on('error', (err) => {
      lastIpcError = err?.message || 'Discord IPC socket error';
    });

    sock.write(encodeIpcFrame(IPC_OP.HANDSHAKE, { v: 1, client_id: activeClientId }));
    return true;
  } finally {
    connectingIpc = false;
  }
}

function clampRpcText(text) {
  const s = String(text || '').trim();
  if (!s) return undefined;
  const trimmed = s.slice(0, 128);
  return trimmed.length === 1 ? `${trimmed} ` : trimmed;
}

function sendSetActivity(activity) {
  if (!discordSocket || !discordReady) return false;
  const nonce = crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
  const payload = {
    cmd: 'SET_ACTIVITY',
    args: {
      pid: process.pid,
      activity: activity || null,
    },
    nonce,
  };
  try {
    discordSocket.write(encodeIpcFrame(IPC_OP.FRAME, payload));
    return true;
  } catch (err) {
    lastIpcError = err?.message || 'Failed writing to Discord IPC';
    return false;
  }
}

async function applyPresencePayload(payload = {}) {
  const desiredClientId = normalizeClientId(payload.clientId) || DEFAULT_CLIENT_ID;
  if (desiredClientId !== activeClientId) {
    activeClientId = desiredClientId;
    disconnectIpc();
  }

  if (payload.paused && payload.pauseBehavior === 'clear') {
    lastPayloadSummary = null;
    sendSetActivity(null);
    broadcastStatus();
    return;
  }

  pendingPresence = payload;
  if (!discordReady) {
    await ensureDiscordIpc();
    if (!discordReady) return;
  }
  pendingPresence = null;

  let resolvedCover = '';
  if (payload.showCover !== false) {
    if (payload.trackTitle || payload.album || payload.coverUrl) {
      resolvedCover = await resolvePublicCoverArt({
        trackTitle: payload.trackTitle,
        artist: payload.artist,
        album: payload.album,
        coverUrl: payload.coverUrl,
      });
    }
    if (!resolvedCover) {
      resolvedCover = FALLBACK_COVER_ASSET;
    }
  }

  const activityType = payload.activityType === 'playing' || payload.type === 0 ? 0 : 2;
  const rawDisplayType = payload.statusDisplayType ?? payload.status_display_type;
  const statusDisplayType = [0, 1, 2].includes(Number(rawDisplayType)) ? Number(rawDisplayType) : 0;
  const details = clampRpcText(payload.details || payload.trackTitle || 'Plenrip Audio');
  const stateLine = clampRpcText(payload.state || '');
  const activity = {
    type: activityType,
    status_display_type: statusDisplayType,
  };
  if (details) activity.details = details;
  if (stateLine) activity.state = stateLine;

  if (!payload.paused && payload.showTimestamps !== false && Number.isFinite(payload.startTimestamp)) {
    const startSec = payload.startTimestamp > 1e12
      ? Math.floor(payload.startTimestamp / 1000)
      : Math.floor(payload.startTimestamp);
    const ts = { start: startSec };
    if (Number.isFinite(payload.endTimestamp) && payload.endTimestamp > payload.startTimestamp) {
      ts.end = payload.endTimestamp > 1e12
        ? Math.floor(payload.endTimestamp / 1000)
        : Math.floor(payload.endTimestamp);
    }
    activity.timestamps = ts;
  }

  const assets = {};
  if (resolvedCover) assets.large_image = resolvedCover;
  const largeText = clampRpcText(payload.largeText || payload.album || '');
  if (largeText) assets.large_text = largeText;
  const smallText = clampRpcText(payload.smallText || '');
  if (smallText) assets.small_text = smallText;
  if (Object.keys(assets).length > 0) {
    activity.assets = assets;
  }

  lastPayloadSummary = {
    details: activity.details || '',
    state: activity.state || '',
    statusDisplayType,
    largeText: assets.large_text || '',
    coverUrl: resolvedCover || '',
    paused: Boolean(payload.paused),
  };

  sendSetActivity(activity);
  broadcastStatus();
}

function clearPresence() {
  pendingPresence = null;
  lastPayloadSummary = null;
  sendSetActivity(null);
  broadcastStatus();
}

function buildStatusPayload() {
  return {
    ok: true,
    bridge: BRIDGE_ID,
    version: VERSION,
    port: activePort,
    discordConnected: discordReady,
    ipcConnected: Boolean(discordSocket),
    clientIdSet: Boolean(activeClientId),
    clientId: activeClientId || DEFAULT_CLIENT_ID,
    defaultClientId: DEFAULT_CLIENT_ID,
    usingDefaultClientId: activeClientId === DEFAULT_CLIENT_ID,
    lastError: lastIpcError,
    currentActivity: lastPayloadSummary,
  };
}

// ============================================================================
// HTTP + Native RFC 6455 WebSocket Server (CORS + PNA compliant)
// ============================================================================
function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
}

function sendJson(res, status, obj) {
  setCorsHeaders(res);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

function encodeWsTextFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x81;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function sendWsPong(sock, data) {
  const payload = Buffer.isBuffer(data) ? data.subarray(0, 125) : Buffer.alloc(0);
  const frame = Buffer.allocUnsafe(2 + payload.length);
  frame[0] = 0x8a;
  frame[1] = payload.length;
  payload.copy(frame, 2);
  try { sock.write(frame); } catch {}
}

function broadcastStatus() {
  if (wsClients.size === 0) return;
  const frame = encodeWsTextFrame(JSON.stringify({ type: 'status', ...buildStatusPayload() }));
  for (const sock of wsClients) {
    if (sock.destroyed) {
      wsClients.delete(sock);
      continue;
    }
    try { sock.write(frame); } catch {}
  }
}

function handleWsMessage(rawText) {
  let msg;
  try {
    msg = JSON.parse(rawText);
  } catch {
    return;
  }
  if (!msg || typeof msg !== 'object') return;
  if (msg.action === 'presence') {
    void applyPresencePayload(msg);
  } else if (msg.action === 'clear') {
    clearPresence();
  } else if (msg.action === 'ping' || msg.action === 'status') {
    broadcastStatus();
  }
}

function attachWsClient(sock) {
  wsClients.add(sock);
  let buf = Buffer.alloc(0);
  let fragChunks = [];

  try {
    sock.write(encodeWsTextFrame(JSON.stringify({ type: 'status', ...buildStatusPayload() })));
  } catch {}

  sock.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const b0 = buf[0];
      const b1 = buf[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (buf.length < offset + 2) break;
        payloadLen = buf.readUInt16BE(offset);
        offset += 2;
      } else if (payloadLen === 127) {
        if (buf.length < offset + 8) break;
        const bigLen = buf.readBigUInt64BE(offset);
        if (bigLen > BigInt(1024 * 1024)) {
          sock.destroy();
          return;
        }
        payloadLen = Number(bigLen);
        offset += 8;
      }

      const maskLen = masked ? 4 : 0;
      if (buf.length < offset + maskLen + payloadLen) break;

      let maskKey = null;
      if (masked) {
        maskKey = buf.subarray(offset, offset + 4);
        offset += 4;
      }
      const payload = Buffer.from(buf.subarray(offset, offset + payloadLen));
      buf = buf.subarray(offset + payloadLen);

      if (maskKey) {
        for (let i = 0; i < payload.length; i += 1) {
          payload[i] ^= maskKey[i % 4];
        }
      }

      if (opcode === 0x8) {
        // Close
        try { sock.end(Buffer.from([0x88, 0x00])); } catch {}
        wsClients.delete(sock);
        return;
      }
      if (opcode === 0x9) {
        sendWsPong(sock, payload);
        continue;
      }
      if (opcode === 0xa) continue;

      if (opcode === 0x1 || opcode === 0x0) {
        fragChunks.push(payload);
        if (fin) {
          const text = Buffer.concat(fragChunks).toString('utf8');
          fragChunks = [];
          handleWsMessage(text);
        }
      }
    }
  });

  sock.on('close', () => wsClients.delete(sock));
  sock.on('error', () => wsClients.delete(sock));
}

function readRequestBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (c) => {
      total += c.length;
      if (total > maxBytes) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const reqPath = (req.url || '/').split('?')[0];

  if (req.method === 'GET' && (reqPath === '/status' || reqPath === '/')) {
    sendJson(res, 200, buildStatusPayload());
    return;
  }

  if (req.method === 'POST' && reqPath === '/presence') {
    try {
      const raw = await readRequestBody(req);
      const body = raw ? JSON.parse(raw) : {};
      await applyPresencePayload(body);
      sendJson(res, 200, buildStatusPayload());
    } catch (err) {
      sendJson(res, 400, { ok: false, bridge: BRIDGE_ID, error: err?.message || 'Invalid JSON' });
    }
    return;
  }

  if (req.method === 'POST' && reqPath === '/clear') {
    clearPresence();
    sendJson(res, 200, { ...buildStatusPayload(), cleared: true });
    return;
  }

  sendJson(res, 404, { ok: false, bridge: BRIDGE_ID, error: 'Not found' });
});

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.destroy();
    return;
  }
  const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
  socket.write([
    'HTTP/1.1 101 Switching Protocols',
    'Upgrade: websocket',
    'Connection: Upgrade',
    `Sec-WebSocket-Accept: ${accept}`,
    '',
    '',
  ].join('\r\n'));
  attachWsClient(socket);
});

function listenOnPort(port) {
  return new Promise((resolve, reject) => {
    const onErr = (err) => {
      server.removeListener('listening', onOk);
      reject(err);
    };
    const onOk = () => {
      server.removeListener('error', onErr);
      resolve(port);
    };
    server.once('error', onErr);
    server.once('listening', onOk);
    server.listen(port, '127.0.0.1');
  });
}

async function main() {
  let bound = false;
  for (const p of preferredPorts) {
    try {
      activePort = await listenOnPort(p);
      bound = true;
      break;
    } catch (err) {
      if (err?.code === 'EADDRINUSE') {
        console.log(`[Plenrip RPC] Port ${p} is busy, trying fallback...`);
        continue;
      }
      console.error(`[Plenrip RPC] Failed starting on 127.0.0.1:${p}:`, err?.message || err);
      process.exit(1);
    }
  }

  if (!bound) {
    console.error(`[Plenrip RPC] All ports busy (${preferredPorts.join(', ')}). Pass --port=PORT to pick another.`);
    process.exit(1);
  }

  console.log('');
  console.log('====================================================');
  console.log('  Plenrip Audio — Discord RPC Companion Bridge');
  console.log(`  Listening: http://127.0.0.1:${activePort}`);
  console.log(`  Client ID: ${activeClientId}${activeClientId === DEFAULT_CLIENT_ID ? ' (built-in default)' : ' (custom)'}`);
  console.log('  Press Ctrl+C to stop cleanly.');
  console.log('====================================================');
  console.log('');

  if (activeClientId) {
    void ensureDiscordIpc();
  }
}

function shutdown() {
  console.log('\n[Plenrip RPC] Clearing Discord presence and shutting down...');
  clearPresence();
  disconnectIpc();
  for (const sock of wsClients) {
    try { sock.destroy(); } catch {}
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1000).unref();
}

if (require.main === module) {
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  void main();
} else {
  module.exports = {
    DEFAULT_CLIENT_ID,
    FALLBACK_COVER_ASSET,
    normalizeClientId,
    isPublicHttpsUrl,
    resolvePublicCoverArt,
    upgradeItunesArtworkUrl,
  };
}
