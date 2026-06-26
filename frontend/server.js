// ============================================================
// FRONTEND STATIC SERVER — FuelTracks
// Serves the production-built SPA via Express.
// All routes fall back to index.html for client-side routing.
// ============================================================

const { createServer } = require('http');
const { readFileSync, existsSync } = require('fs');
const { join, extname } = require('path');

const DIST = join(__dirname, 'dist');
const PORT = parseInt(process.env.FRONTEND_PORT) || 3000;

const MIME_TYPES = {
  '.html': 'text/html',
  '.js':   'application/javascript',
  '.css':  'text/css',
  '.json': 'application/json',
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
};

// Pre-read index.html into memory — it's tiny and never changes
// between deploys. Saves an fs read on every SPA navigation.
let indexHtml;
try {
  indexHtml = readFileSync(join(DIST, 'index.html'));
} catch (e) {
  console.error('[FRONTEND] dist/index.html not found — did you run `npm run build`?');
  process.exit(1);
}

const server = createServer((req, res) => {
  // Strip query string
  const urlPath = req.url.split('?')[0];
  const filePath = join(DIST, urlPath);

  // Try to serve static file
  const ext = extname(urlPath);
  if (ext && existsSync(filePath)) {
    try {
      const data = readFileSync(filePath);
      const mime = MIME_TYPES[ext] || 'application/octet-stream';
      // Immutable cache for hashed assets (Vite adds content hashes)
      const cacheControl = urlPath.includes('/assets/')
        ? 'public, max-age=31536000, immutable'
        : 'public, max-age=3600';
      res.writeHead(200, {
        'Content-Type': mime,
        'Content-Length': data.length,
        'Cache-Control': cacheControl,
      });
      res.end(data);
      return;
    } catch (e) {
      // Fall through to SPA fallback
    }
  }

  // SPA fallback — serve index.html for all non-file routes
  res.writeHead(200, {
    'Content-Type': 'text/html',
    'Content-Length': indexHtml.length,
    'Cache-Control': 'no-cache',
  });
  res.end(indexHtml);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[FRONTEND] Serving SPA from dist/ on port ${PORT}`);
});
