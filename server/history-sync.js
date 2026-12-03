// server/history-sync.js
// Zero-dependency Node.js ESM per-account Listening History sync store.
// Persists merged PlayEventRow logs per Navidrome username under server/data/history/<user>.json
// so PC, laptop, and mobile browsers share one unified Listening History & Monthly Summary.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HISTORY_DIR = path.resolve(__dirname, 'data', 'history');
const MAX_EVENTS_PER_USER = 25000;
const MAX_BODY_BYTES = 4 * 1024 * 1024; // 4 MB sync payload cap
const VALID_END_REASONS = new Set(['completed', 'next', 'prev', 'select', 'pause-abandon', 'error']);
const VALID_SOURCES = new Set(['home', 'queue', 'search', 'album', 'playlist', 'artists', 'songs', 'radio', 'other']);

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function normalizeUserKey(raw) {
  const trimmed = String(raw || '').trim().toLowerCase();
  if (!trimmed) return '';
  const safe = trimmed.replace(/[^a-z0-9._-]/g, '_').slice(0, 48);
  const hash = crypto.createHash('sha1').update(trimmed).digest('hex').slice(0, 8);
  return safe === trimmed ? safe : `${safe || 'user'}_${hash}`;
}

function userFilePath(userKey) {
  return path.join(HISTORY_DIR, `${userKey}.json`);
}

function sanitizeEvent(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const songId = String(raw.songId || '').trim();
  if (!songId) return null;
  const startedAt = Number.isFinite(Number(raw.startedAt)) ? Math.round(Number(raw.startedAt)) : 0;
  if (startedAt <= 0) return null;

  const id = String(raw.id || `${songId}:${startedAt}`).trim().slice(0, 160);
  if (!id) return null;

  const row = {
    id,
    songId: songId.slice(0, 160),
    startedAt,
    listenedSeconds: Math.max(0, Number.isFinite(Number(raw.listenedSeconds)) ? Number(raw.listenedSeconds) : 0),
    endPosition: Math.max(0, Number.isFinite(Number(raw.endPosition)) ? Number(raw.endPosition) : 0),
    endReason: VALID_END_REASONS.has(raw.endReason) ? raw.endReason : 'select',
    source: VALID_SOURCES.has(raw.source) ? raw.source : 'other',
    starredAtStart: Boolean(raw.starredAtStart),
    duration: Math.max(0, Number.isFinite(Number(raw.duration)) ? Number(raw.duration) : 0),
  };
  if (typeof raw.artistId === 'string' && raw.artistId.trim()) row.artistId = raw.artistId.trim().slice(0, 160);
  if (typeof raw.albumId === 'string' && raw.albumId.trim()) row.albumId = raw.albumId.trim().slice(0, 160);
  return row;
}

function readUserStore(userKey) {
  const filePath = userFilePath(userKey);
  try {
    if (!fs.existsSync(filePath)) {
      return { user: userKey, updatedAt: 0, events: [] };
    }
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const events = Array.isArray(parsed?.events) ? parsed.events.map(sanitizeEvent).filter(Boolean) : [];
    return {
      user: userKey,
      updatedAt: Number(parsed?.updatedAt) || 0,
      events,
    };
  } catch {
    return { user: userKey, updatedAt: 0, events: [] };
  }
}

function writeUserStore(userKey, events) {
  fs.mkdirSync(HISTORY_DIR, { recursive: true });
  const filePath = userFilePath(userKey);
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  const payload = {
    version: 1,
    user: userKey,
    updatedAt: Date.now(),
    events,
  };
  fs.writeFileSync(tmpPath, JSON.stringify(payload), 'utf8');
  fs.renameSync(tmpPath, filePath);
  return payload;
}

function mergeEvents(existingEvents, incomingEvents) {
  const byId = new Map();
  for (const ev of existingEvents) {
    byId.set(ev.id, ev);
  }
  let added = 0;
  let updated = 0;
  for (const raw of incomingEvents) {
    const ev = sanitizeEvent(raw);
    if (!ev) continue;
    const prev = byId.get(ev.id);
    if (!prev) {
      byId.set(ev.id, ev);
      added += 1;
    } else if (ev.listenedSeconds > prev.listenedSeconds || (ev.endReason === 'completed' && prev.endReason !== 'completed')) {
      byId.set(ev.id, { ...prev, ...ev });
      updated += 1;
    }
  }

  let merged = Array.from(byId.values()).sort((a, b) => a.startedAt - b.startedAt);
  if (merged.length > MAX_EVENTS_PER_USER) {
    merged = merged.slice(merged.length - MAX_EVENTS_PER_USER);
  }
  return { merged, added, updated };
}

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
    sendJson(res, 200, { ok: true, service: 'plenrip-history-sync' });
    return true;
  }

  if (pathname === '/api/history' && req.method === 'GET') {
    const parsed = new URL(rawUrl, 'http://localhost');
    const userKey = normalizeUserKey(parsed.searchParams.get('user'));
    if (!userKey) {
      sendJson(res, 400, { ok: false, error: 'missing_user' });
      return true;
    }
    const store = readUserStore(userKey);
    sendJson(res, 200, {
      ok: true,
      user: userKey,
      updatedAt: store.updatedAt,
      totalCount: store.events.length,
      events: store.events,
    });
    return true;
  }

  if (pathname === '/api/history/sync' && req.method === 'POST') {
    readJsonBody(req)
      .then((body) => {
        const userKey = normalizeUserKey(body?.user);
        if (!userKey) {
          sendJson(res, 400, { ok: false, error: 'missing_user' });
          return;
        }
        const incoming = Array.isArray(body?.events) ? body.events : [];
        const store = readUserStore(userKey);
        const { merged, added, updated } = mergeEvents(store.events, incoming);
        let updatedAt = store.updatedAt;
        if (added > 0 || updated > 0 || (store.events.length === 0 && merged.length > 0)) {
          const saved = writeUserStore(userKey, merged);
          updatedAt = saved.updatedAt;
        }
        sendJson(res, 200, {
          ok: true,
          user: userKey,
          added,
          updated,
          totalCount: merged.length,
          updatedAt,
          events: merged,
        });
      })
      .catch((err) => {
        sendJson(res, 400, { ok: false, error: 'invalid_payload', message: String(err?.message || err) });
      });
    return true;
  }

  return false;
}
