#!/usr/bin/env node
// Baut aus der Website einzelne ausführbare Dateien (Demo zum Verschicken, siehe docs/DEMO-EXE.md).
// Jede Datei enthält die Seite und einen kleinen Webserver (Node "Single Executable"), startet im Browser und braucht keine Installation.
//
//   node scripts/demo-exe.mjs [--out Ordner] [--ziele linux-x64,win-x64,mac-arm64,mac-x64]
//
// Nicht enthalten: admin/, docs/, tests/, scripts/, styleguide/, demos/beispiel/, Markdown-Dateien, interne Stände (_stand.json).
// Der Admin-Login braucht GitHub und die Schulumgebung und geht in der Demo nicht.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, statSync, rmSync, chmodSync } from 'node:fs';
import { join, extname, relative, resolve, sep } from 'node:path';
import { execFileSync } from 'node:child_process';
import { tmpdir, homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const OUT = resolve(opt('--out', join(ROOT, 'dist-demo')));
const TARGETS = opt('--ziele', 'linux-x64,win-x64,mac-arm64,mac-x64').split(',');
const V = process.version; // Node-Version des Bauenden = Version der Ausführungsdateien (der Blob muss passen)

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg',
};
const SKIP_DIRS = new Set(['.git', '.github', '.githooks', '.claude', '.superpowers', '.playwright-mcp', 'node_modules', 'admin', 'docs', 'tests', 'scripts', 'test-results', 'playwright-report', 'styleguide', 'dist-demo']);
const SKIP_PATHS = new Set(['demos/beispiel', 'demos/quellen.json']);
const SKIP_FILES = /^(CLAUDE\.md|PROGRESS\.md|README\.md|package(-lock)?\.json|playwright\.config\.js|\.gitignore|_stand\.json|version\.json|backup-.*\.zip)$/;

function collect(dir = ROOT, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, e.name), rel = relative(ROOT, abs).split(sep).join('/');
    if (e.isDirectory()) { if (SKIP_DIRS.has(e.name) || SKIP_PATHS.has(rel)) continue; collect(abs, out); }
    else if (!SKIP_FILES.test(e.name) && !SKIP_PATHS.has(rel) && TYPES[extname(e.name).toLowerCase()]) out.push({ rel, abs });
  }
  return out;
}

const SERVER = `'use strict';
// Webserver in der Demo-Datei: liefert die eingebetteten Dateien aus. /route/ liefert /route/index.html, Unbekanntes die 404-Seite.
const sea = require('node:sea');
const http = require('node:http');
const { spawn } = require('node:child_process');
const manifest = JSON.parse(Buffer.from(sea.getAsset('__manifest.json')).toString('utf8'));
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const wantPort = Number(opt('--port', process.env.PORT || 8080));

function find(pathname) {
  let p;
  try { p = decodeURIComponent(pathname); } catch { return null; }
  p = p.replace(/\\\\/g, '/').split('/').filter((s) => s && s !== '.' && s !== '..').join('/');
  if (pathname.endsWith('/') || p === '') p = p ? p + '/index.html' : 'index.html';
  if (manifest[p]) return { key: p };
  if (manifest[p + '/index.html']) return { redirect: pathname + '/' };
  return null;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/version.json') { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end('{}'); return; }
  const hit = find(url.pathname);
  if (hit && hit.redirect) { res.writeHead(301, { Location: hit.redirect + url.search }); res.end(); return; }
  const key = hit ? hit.key : '404.html';
  res.writeHead(hit ? 200 : 404, { 'Content-Type': manifest[key] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  res.end(Buffer.from(sea.getAsset(key)));
});

function open(url) {
  if (args.includes('--no-browser')) return;
  try {
    const [cmd, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
    spawn(cmd, a, { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
  } catch { /* Browser bitte von Hand öffnen */ }
}

function listen(port, tries) {
  server.once('error', (e) => { if (e.code === 'EADDRINUSE' && tries > 0) listen(tries === 1 ? 0 : port + 1, tries - 1); else { console.error(e.message); process.exit(1); } });
  server.listen(port, '127.0.0.1', () => {
    const url = 'http://localhost:' + server.address().port + '/';
    console.log('');
    console.log('  DBG-Robots, Demo der Website');
    console.log('  Läuft unter ' + url);
    console.log('  Dieses Fenster offen lassen. Beenden mit Strg+C oder Fenster schließen.');
    console.log('');
    open(url);
  });
}
listen(wantPort, 12);
`;

function run(cmd, a, opts = {}) { return execFileSync(cmd, a, { stdio: ['ignore', 'pipe', 'inherit'], ...opts }); }

const files = collect();
const manifest = Object.fromEntries(files.map((f) => [f.rel, TYPES[extname(f.rel).toLowerCase()]]));
const total = files.reduce((n, f) => n + statSync(f.abs).size, 0);
console.log(`${files.length} Dateien, ${(total / 1e6).toFixed(1)} MB eingebettet`);

const work = join(tmpdir(), 'dbg-demo-exe-' + process.pid);
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
writeFileSync(join(work, 'server.cjs'), SERVER);
writeFileSync(join(work, 'manifest.json'), JSON.stringify(manifest));
writeFileSync(join(work, 'sea-config.json'), JSON.stringify({
  main: join(work, 'server.cjs'), output: join(work, 'app.blob'), disableExperimentalSEAWarning: true, useCodeCache: false, useSnapshot: false,
  assets: { '__manifest.json': join(work, 'manifest.json'), ...Object.fromEntries(files.map((f) => [f.rel, f.abs])) },
}));
run(process.execPath, ['--experimental-sea-config', join(work, 'sea-config.json')]);

const cache = join(homedir(), '.cache', 'dbg-demo-exe', V);
mkdirSync(cache, { recursive: true });
mkdirSync(OUT, { recursive: true });

const BASE = 'https://nodejs.org/dist/' + V + '/';
const SPEC = {
  'linux-x64': { file: 'node-' + V + '-linux-x64.tar.xz', inner: 'node-' + V + '-linux-x64/bin/node', name: 'DBG-Robots-Demo-linux', macho: false },
  'win-x64': { file: 'win-x64/node.exe', inner: null, name: 'DBG-Robots-Demo-windows.exe', macho: false },
  'mac-arm64': { file: 'node-' + V + '-darwin-arm64.tar.gz', inner: 'node-' + V + '-darwin-arm64/bin/node', name: 'DBG-Robots-Demo-mac-apple-silicon', macho: true },
  'mac-x64': { file: 'node-' + V + '-darwin-x64.tar.gz', inner: 'node-' + V + '-darwin-x64/bin/node', name: 'DBG-Robots-Demo-mac-intel', macho: true },
};

for (const t of TARGETS) {
  const s = SPEC[t];
  if (!s) { console.warn('Unbekanntes Ziel: ' + t); continue; }
  const dl = join(cache, s.file.replace('/', '_'));
  if (!existsSync(dl)) { console.log('Lade ' + BASE + s.file); run('curl', ['-fsSL', '-o', dl, BASE + s.file]); }
  let bin = dl;
  if (s.inner) { run('tar', ['-xf', dl, '-C', cache, s.inner]); bin = join(cache, s.inner); }
  const target = join(OUT, s.name);
  copyFileSync(bin, target);
  chmodSync(target, 0o755);
  const pj = ['--yes', 'postject@1.0.0-alpha.6', target, 'NODE_SEA_BLOB', join(work, 'app.blob'), '--sentinel-fuse', 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2'];
  if (s.macho) pj.push('--macho-segment-name', 'NODE_SEA');
  run('npx', pj);
  console.log('Fertig: ' + target + ' (' + (statSync(target).size / 1e6).toFixed(0) + ' MB)');
}
rmSync(work, { recursive: true, force: true });
