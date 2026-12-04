// serve.js - Pure zero-dependency static file server for Plenrip Audio
// Works seamlessly in Bun, Node.js (18+), and Deno.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleDiscordRoutes } from './discord-bot-rpc.js';
import { handleHistoryRoutes, startNowPlayingHistoryPoller } from './history-store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = path.resolve(__dirname, '..', 'client');
const PORT = Number(process.env.WEB_PORT || process.env.PORT || 5500);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp3': 'audio/mpeg',
  '.flac': 'audio/flac',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
};

const server = http.createServer((req, res) => {
  // CORS support
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  let rawUrl = req.url || '/';
  let pathname = decodeURI(rawUrl.split('?')[0]);

  // Zero-standalone-app Discord OAuth2 PKCE callback (serve SPA index.html with <base href="/" />)
  if (pathname === '/discord/callback' || pathname === '/discord/callback/') {
    const indexPath = path.join(WEB_ROOT, 'index.html');
    fs.readFile(indexPath, 'utf8', (err, html) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('500 Could not load index.html');
        return;
      }
      const withBase = html.includes('<base ') ? html : html.replace('<head>', '<head>\n  <base href="/" />');
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Length': Buffer.byteLength(withBase),
        'Cache-Control': 'no-store',
      });
      res.end(withBase);
    });
    return;
  }

  // Zero-standalone-app Discord RPC helper endpoints (/api/discord/*, /api/cover/lookup)
  // Must run BEFORE the /api/* lyrics-relay reverse proxy.
  if (handleDiscordRoutes(req, res, pathname, rawUrl)) {
    return;
  }

  // Per-account cross-device Listening History sync (/api/history, /api/history/sync)
  // Must run BEFORE the /api/* lyrics-relay reverse proxy.
  if (handleHistoryRoutes(req, res, pathname, rawUrl)) {
    return;
  }

  // Reverse proxy for NAS file bridge (/bridge/*, /api/files/*, /api/update-cover, /api/metadata/*, /api/ytm/*)
  if (
    pathname === '/bridge' ||
    pathname.startsWith('/bridge/') ||
    pathname === '/api/files' ||
    pathname.startsWith('/api/files/') ||
    pathname.startsWith('/api/update-cover') ||
    pathname.startsWith('/api/metadata') ||
    pathname === '/api/ytm' ||
    pathname.startsWith('/api/ytm/')
  ) {
    const bridgePort = Number(process.env.FILE_BRIDGE_PORT || process.env.BRIDGE_PORT || 3001);
    const targetPath = rawUrl.startsWith('/bridge') ? (rawUrl.replace(/^\/bridge/, '') || '/') : rawUrl;
    const proxyReq = http.request(
      {
        hostname: '127.0.0.1',
        port: bridgePort,
        path: targetPath,
        method: req.method,
        headers: {
          ...req.headers,
          host: `127.0.0.1:${bridgePort}`,
        },
      },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode, proxyRes.headers);
        res.flushHeaders?.();
        req.socket?.setNoDelay?.(true);
        proxyRes.pipe(res);
      }
    );

    proxyReq.on('error', (err) => {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'file_bridge_unavailable', message: err.message }));
    });

    req.pipe(proxyReq);
    return;
  }

  // Reverse proxy for lyrics relay (/api/*)
  if (pathname === '/api' || pathname.startsWith('/api/')) {
    const relayPort = Number(process.env.LYRICS_PORT || 3005);
    const proxyReq = http.request(
      {
        hostname: '127.0.0.1',
        port: relayPort,
        path: rawUrl,
        method: req.method,
        headers: {
          ...req.headers,
          host: `127.0.0.1:${relayPort}`,
        },
      },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode, proxyRes.headers);
        res.flushHeaders?.();
        req.socket?.setNoDelay?.(true);
        proxyRes.pipe(res);
      }
    );

    proxyReq.on('error', (err) => {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'lyrics_relay_unavailable', message: err.message }));
    });

    req.pipe(proxyReq);
    return;
  }

  if (pathname === '/' || pathname === '') pathname = '/index.html';

  const safePath = path.normalize(path.join(WEB_ROOT, pathname));
  if (!safePath.startsWith(WEB_ROOT)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('403 Forbidden');
    return;
  }

  // Never serve dotfiles (e.g. .env): credentials live in localStorage / Settings, not on disk.
  if (path.basename(safePath).startsWith('.')) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('404 Not Found');
    return;
  }

  fs.stat(safePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end(`404 Not Found: ${pathname}`);
      return;
    }

    const ext = path.extname(safePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'Cache-Control': 'no-cache',
    });

    const stream = fs.createReadStream(safePath);
    stream.pipe(res);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  Plenrip Audio (Vanilla Client)`);
  console.log(`  Local:   http://localhost:${PORT}/`);
  console.log(`  Network: http://127.0.0.1:${PORT}/\n`);
  startNowPlayingHistoryPoller();
});

// Disable timeout limits for long-running / multi-gigabyte uploads
server.timeout = 0;
server.keepAliveTimeout = 120000;
server.headersTimeout = 120000;
if (typeof server.requestTimeout !== 'undefined') {
  server.requestTimeout = 0;
}

