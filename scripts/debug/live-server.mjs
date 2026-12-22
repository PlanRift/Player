// live-server.mjs - Debug & Testing Live Server for Plenrip Audio
// Runs on an isolated localhost port (default 5555) with full feature parity:
//   - Serves client/ with Cache-Control: no-store
//   - Live-reloads browser automatically on client/ edits (CSS hot-swaps without full reload!)
//   - Reverse-proxies File Bridge (/bridge/*, /api/files/*, /api/ytm/*, /api/metadata/*, /api/update-cover)
//   - Reverse-proxies Lyrics Relay (/api/*)
//   - Runs Discord RPC helper routes (/api/discord/*, /api/cover/lookup) & History sync (/api/history*)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleDiscordRoutes } from '../../server/discord-bot-rpc.js';
import { handleHistoryRoutes, startNowPlayingHistoryPoller } from '../../server/history-store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, '..', '..');
const WEB_ROOT = path.join(PROJECT_DIR, 'client');

const PORT = Number(process.env.WEB_PORT || process.env.PORT || 5555);
const BRIDGE_PORT = Number(process.env.FILE_BRIDGE_PORT || process.env.BRIDGE_PORT || 3011);
const LYRICS_PORT = Number(process.env.LYRICS_PORT || 3055);
const LIVE_RELOAD = process.env.NO_RELOAD !== '1' && process.env.LIVE_RELOAD !== '0';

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
  '.opus': 'audio/opus',
};

const LIVE_RELOAD_SNIPPET = `
<!-- Plenrip Debug Live-Reload Client -->
<script>
(function () {
  if (window.__plenripDebugReloadInit) return;
  window.__plenripDebugReloadInit = true;
  var es = new EventSource('/__debug_reload');
  es.addEventListener('reload', function (ev) {
    try {
      var data = JSON.parse(ev.data || '{}');
      if (data.kind === 'css') {
        var links = document.querySelectorAll('link[rel="stylesheet"]');
        var swapped = false;
        links.forEach(function (link) {
          var href = link.getAttribute('href') || '';
          if (!href || href.startsWith('http://') || href.startsWith('https://')) return;
          var base = href.split('?')[0];
          link.setAttribute('href', base + '?v=' + Date.now());
          swapped = true;
        });
        if (swapped) {
          console.info('[Plenrip Debug] Hot-reloaded CSS:', data.file || '');
          return;
        }
      }
    } catch (_) {}
    console.info('[Plenrip Debug] Reloading page...');
    window.location.reload();
  });
})();
</script>
`;

const sseClients = new Set();

function broadcastReload(kind, file) {
  const payload = `event: reload\ndata: ${JSON.stringify({ kind, file, ts: Date.now() })}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

function startClientWatcher() {
  if (!LIVE_RELOAD) return;
  let debounceTimer = null;
  let pendingFile = '';
  let pendingKind = 'full';

  const trigger = (filename) => {
    const clean = String(filename || '').replace(/\\/g, '/');
    if (!clean || clean.startsWith('.') || clean.includes('/.')) return;
    const ext = path.extname(clean).toLowerCase();
    if (!['.html', '.css', '.js', '.mjs', '.json', '.svg'].includes(ext)) return;

    // If any non-CSS file changed in the debounce window, force a full reload
    if (ext !== '.css') pendingKind = 'full';
    else if (!pendingFile) pendingKind = 'css';
    pendingFile = clean;

    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      const kind = pendingKind;
      const file = pendingFile;
      pendingFile = '';
      pendingKind = 'full';
      console.log(`[Debug LiveReload] ${kind === 'css' ? 'CSS hot-swap' : 'Reload'} -> client/${file}`);
      broadcastReload(kind, file);
    }, 120);
  };

  try {
    fs.watch(WEB_ROOT, { recursive: true }, (_eventType, filename) => {
      trigger(filename);
    });
  } catch {
    // Fallback for Linux environments without recursive fs.watch support
    const watchDir = (dir) => {
      try {
        fs.watch(dir, (_eventType, filename) => {
          if (filename) trigger(path.relative(WEB_ROOT, path.join(dir, filename)));
        });
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          if (entry.isDirectory() && !entry.name.startsWith('.')) {
            watchDir(path.join(dir, entry.name));
          }
        }
      } catch {
        // Ignore unwatched subdirs
      }
    };
    watchDir(WEB_ROOT);
  }
}

function serveHtmlWithReload(res, htmlPath, { injectBase = false } = {}) {
  fs.readFile(htmlPath, 'utf8', (err, html) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('500 Could not load HTML file');
      return;
    }
    let out = html;
    if (injectBase && !out.includes('<base ')) {
      out = out.replace('<head>', '<head>\n  <base href="/" />');
    }
    if (LIVE_RELOAD && out.includes('</body>')) {
      out = out.replace('</body>', `${LIVE_RELOAD_SNIPPET}</body>`);
    }
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': Buffer.byteLength(out),
      'Cache-Control': 'no-store',
    });
    res.end(out);
  });
}

function proxyRequest(req, res, targetPort, targetPath, errorCode) {
  const proxyReq = http.request(
    {
      hostname: '127.0.0.1',
      port: targetPort,
      path: targetPath,
      method: req.method,
      headers: {
        ...req.headers,
        host: `127.0.0.1:${targetPort}`,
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
    res.end(JSON.stringify({ error: errorCode, port: targetPort, message: err.message }));
  });

  req.pipe(proxyReq);
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const rawUrl = req.url || '/';
  let pathname = decodeURI(rawUrl.split('?')[0]);

  // Debug Live-Reload SSE endpoint
  if (pathname === '/__debug_reload') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders?.();
    res.write(': connected\n\n');
    sseClients.add(res);
    const ping = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(ping);
        sseClients.delete(res);
      }
    }, 20000);
    req.on('close', () => {
      clearInterval(ping);
      sseClients.delete(res);
    });
    return;
  }

  // Debug health endpoint
  if (pathname === '/__debug_health') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(
      JSON.stringify({
        ok: true,
        mode: 'debug-live-server',
        port: PORT,
        bridgePort: BRIDGE_PORT,
        lyricsPort: LYRICS_PORT,
        liveReload: LIVE_RELOAD,
      })
    );
    return;
  }

  // Discord OAuth2 PKCE callback
  if (pathname === '/discord/callback' || pathname === '/discord/callback/') {
    serveHtmlWithReload(res, path.join(WEB_ROOT, 'index.html'), { injectBase: true });
    return;
  }

  // Discord RPC helper routes (/api/discord/*, /api/cover/lookup)
  if (handleDiscordRoutes(req, res, pathname, rawUrl)) {
    return;
  }

  // Listening History sync routes (/api/history, /api/history/sync)
  if (handleHistoryRoutes(req, res, pathname, rawUrl)) {
    return;
  }

  // Reverse proxy for Debug File Bridge (/bridge/*, /api/files/*, /api/update-cover, /api/metadata/*, /api/ytm/*, /api/download/*)
  if (
    pathname === '/bridge' ||
    pathname.startsWith('/bridge/') ||
    pathname === '/api/files' ||
    pathname.startsWith('/api/files/') ||
    pathname.startsWith('/api/update-cover') ||
    pathname.startsWith('/api/metadata') ||
    pathname === '/api/ytm' ||
    pathname.startsWith('/api/ytm/') ||
    pathname.startsWith('/api/download/')
  ) {
    const targetPath = rawUrl.startsWith('/bridge') ? (rawUrl.replace(/^\/bridge/, '') || '/') : rawUrl;
    proxyRequest(req, res, BRIDGE_PORT, targetPath, 'debug_file_bridge_unavailable');
    return;
  }

  // Reverse proxy for Debug Lyrics Relay (/api/*)
  if (pathname === '/api' || pathname.startsWith('/api/')) {
    proxyRequest(req, res, LYRICS_PORT, rawUrl, 'debug_lyrics_relay_unavailable');
    return;
  }

  if (pathname === '/' || pathname === '') {
    serveHtmlWithReload(res, path.join(WEB_ROOT, 'index.html'));
    return;
  }

  const safePath = path.normalize(path.join(WEB_ROOT, pathname));
  if (!safePath.startsWith(WEB_ROOT)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('403 Forbidden');
    return;
  }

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
    if (ext === '.html' && safePath === path.join(WEB_ROOT, 'index.html')) {
      serveHtmlWithReload(res, safePath);
      return;
    }

    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Content-Length': stats.size,
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(safePath).pipe(res);
  });
});

server.timeout = 0;
server.keepAliveTimeout = 120000;
server.headersTimeout = 120000;
if (typeof server.requestTimeout !== 'undefined') {
  server.requestTimeout = 0;
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  Plenrip Audio — Debug Live Server`);
  console.log(`  Local:       http://localhost:${PORT}/`);
  console.log(`  File Bridge: http://127.0.0.1:${BRIDGE_PORT} (proxied via /api/files, /api/ytm, /bridge)`);
  console.log(`  Lyrics:      http://127.0.0.1:${LYRICS_PORT} (proxied via /api/*)`);
  console.log(`  Live Reload: ${LIVE_RELOAD ? 'ON (CSS hot-swap + JS/HTML auto-reload)' : 'OFF'}\n`);
  startClientWatcher();
  startNowPlayingHistoryPoller();
});
