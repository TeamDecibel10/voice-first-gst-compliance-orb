// Production server for Docker / any Node host: serves the exported web app + /api routes.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApi } from './router.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)), 'dist');
const PORT = Number(process.env.PORT || 3000);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.ttf': 'font/ttf',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.map': 'application/json', '.wav': 'audio/wav',
};

async function serveFile(res, file) {
  const data = await readFile(file);
  const ext = extname(file);
  res.writeHead(200, {
    'content-type': TYPES[ext] || 'application/octet-stream',
    'cache-control': file.includes(`${join('_expo')}`) || file.includes('assets') ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  res.end(data);
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api')) return await handleApi(req, res, url.pathname);
    const safe = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
    let file = join(ROOT, safe);
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    const s = await stat(file).catch(() => null);
    if (s?.isDirectory()) file = join(file, 'index.html');
    if (!s && extname(safe)) { res.writeHead(404); return res.end('Not found'); }
    if (!s && !extname(safe)) file = join(ROOT, 'index.html'); // SPA fallback
    await serveFile(res, file);
  } catch (e) {
    console.error(e); res.writeHead(500); res.end('Server error');
  }
}).listen(PORT, '0.0.0.0', () => console.log(`Decibel GST Voice web → http://localhost:${PORT}`));
