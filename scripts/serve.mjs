// Minimaler lokaler Server für statische Dateien (nur Node-Bordmittel).
// /route/ liefert /route/index.html, unbekannte Pfade liefern 404.html.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { version } from './version.mjs';

const root = resolve(import.meta.dirname, '..');
const port = Number(process.env.PORT) || 8080;
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

async function resolveFile(urlPath) {
  const clean = normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '');
  let file = join(root, clean);
  if (!file.startsWith(root)) return null;
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    await stat(file);
    return file;
  } catch { return null; }
}

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  // Revision für den Footer direkt aus Git (auf dem Schulserver liegt dafür eine Datei, scripts/version.mjs)
  if (pathname === '/version.json') {
    const v = version();
    res.writeHead(v ? 200 : 404, { 'Content-Type': types['.json'] });
    res.end(v ? JSON.stringify(v) : '{}');
    return;
  }
  let file = await resolveFile(pathname);
  let status = 200;
  if (!file) { file = join(root, '404.html'); status = 404; }
  res.writeHead(status, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
  try { res.end(await readFile(file)); } catch { res.end('404'); }
}).listen(port, () => console.log(`http://localhost:${port}/`));
