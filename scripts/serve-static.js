// ============================================================
// STATIC FILE SERVER for the frontend SPA
// Phase 6 of SCALING_ROADMAP.md
//
// Replaces `serve` (which has cross-platform flag-parsing bugs —
// on Windows it DNS-resolves `-l` as a hostname and crashes).
//
// Pure Node.js, no external deps, no flag parsing. Just serves
// frontend/dist on a configurable port.
//
// Usage:
//   node scripts/serve-static.js                  (default port 3000)
//   PORT=3000 node scripts/serve-static.js
//   SERVE_HOST=127.0.0.1 node scripts/serve-static.js
// ============================================================

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const DIST_DIR = path.resolve(__dirname, '..', 'frontend', 'dist');
const PORT = parseInt(process.env.PORT) || 3000;
const HOST = process.env.SERVE_HOST || '0.0.0.0';

// MIME types — minimal but covers what Vite emits.
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.mjs':  'application/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif':  'image/gif',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
  '.woff': 'font/woff',
  '.woff2':'font/woff2',
  '.ttf':  'font/ttf',
  '.map':  'application/json',
  '.txt':  'text/plain; charset=utf-8',
};

if (!fs.existsSync(DIST_DIR)) {
  console.error(`[STATIC] ERROR: ${DIST_DIR} does not exist.`);
  console.error('[STATIC] Run `npm run build:frontend` first (or `cd frontend && npm run build`).');
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const parsed = url.parse(req.url);
  let pathname = decodeURIComponent(parsed.pathname || '/');

  // Resolve safely — reject anything that escapes the dist dir.
  const filePath = path.resolve(DIST_DIR, '.' + pathname);
  if (!filePath.startsWith(DIST_DIR)) {
    res.writeHead(403); res.end('Forbidden'); return;
  }

  // If the path is a directory, serve index.html (SPA fallback).
  fs.stat(filePath, (err, stat) => {
    if (err) {
      // File not found — fall back to index.html for SPA routing.
      const indexPath = path.join(DIST_DIR, 'index.html');
      fs.readFile(indexPath, (e2, data) => {
        if (e2) { res.writeHead(404); res.end('Not Found'); return; }
        res.writeHead(200, { 'Content-Type': MIME['.html'] });
        res.end(data);
      });
      return;
    }
    if (stat.isDirectory()) {
      const indexPath = path.join(filePath, 'index.html');
      fs.readFile(indexPath, (e2, data) => {
        if (e2) { res.writeHead(403); res.end('Forbidden'); return; }
        res.writeHead(200, { 'Content-Type': MIME['.html'] });
        res.end(data);
      });
      return;
    }
    // Serve the file.
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': mime,
      // Light cache: 1h for hashed assets (Vite emits /assets/foo-HASH.js),
      // no-cache for index.html so deploys are picked up immediately.
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
    });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`[STATIC] Serving ${DIST_DIR} on http://${HOST}:${PORT}`);
});

['SIGINT', 'SIGTERM'].forEach((sig) => {
  process.on(sig, () => {
    console.log(`[STATIC] ${sig} received, shutting down`);
    server.close(() => process.exit(0));
  });
});
