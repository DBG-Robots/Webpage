// Holt die Demos aus dem Minigames-Repo nach demos/<id>/ (Konfiguration: demos/quellen.json).
// Übernommen wird nur der committete Stand des Branches, nie halbfertige lokale Änderungen.
// Quelle: lokaler Pfad (git archive) oder Git-URL (git clone --depth 1). Überschreiben mit MINIGAMES_REPO / MINIGAMES_BRANCH.
// Aufruf: npm run demos   (optional: node scripts/sync-demos.mjs <projektordner>, für Tests)
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, lstatSync, mkdtempSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, relative, sep } from 'node:path';

const root = resolve(process.argv[2] || '.');
const config = JSON.parse(readFileSync(join(root, 'demos/quellen.json'), 'utf8'));
const repo = process.env.MINIGAMES_REPO || config.repo;
const branch = process.env.MINIGAMES_BRANCH || config.branch;
const ID = /^[a-z0-9-]+$/;
for (const item of config.items) if (!ID.test(item.id)) throw new Error(`Ungültige Kennung: ${item.id}`);

// Quelle in einen Temp-Ordner holen
function holen(repo, branch, tmp) {
  if (existsSync(repo) && statSync(repo).isDirectory()) {
    // Lokales Repo: nur committeter Stand des Branches (Arbeitskopie bleibt unberührt)
    const tar = execFileSync('git', ['-C', repo, 'archive', '--format=tar', branch]);
    execFileSync('tar', ['-x', '-C', tmp], { input: tar });
  } else {
    execFileSync('git', ['clone', '--quiet', '--depth', '1', '--branch', branch, repo, tmp], { stdio: 'inherit' });
    rmSync(join(tmp, '.git'), { recursive: true, force: true });
  }
}

// Beispiele eines CPU-Playgrounds weglassen: gepackt in examples.bin (Format: tools/mkexamples.py) oder als Eintrag in app.js.
// Nötig für Material, das nicht auf die Website darf (Rechte).
function ohneBeispiele(dir, names) {
  const gefunden = new Set();
  const binPath = join(dir, 'examples.bin');
  if (existsSync(binPath)) {
    const buf = readFileSync(binPath);
    if (buf.toString('latin1', 0, 8) !== 'CPUEXAM1') throw new Error('examples.bin: unbekanntes Format');
    const keep = [];
    let p = 12;
    for (let k = 0; k < buf.readUInt32LE(8); k++) {
      const start = p;
      const len = buf.readUInt16LE(p); p += 2;
      const name = buf.toString('utf8', p, p + len); p += len;
      p += 4 + buf.readUInt32LE(p);
      p += 8 + 4 * (buf.readUInt32LE(p) + buf.readUInt32LE(p + 4));
      if (names.includes(name)) gefunden.add(name); else keep.push(buf.subarray(start, p));
    }
    const head = Buffer.from(buf.subarray(0, 12));
    head.writeUInt32LE(keep.length, 8);
    writeFileSync(binPath, Buffer.concat([head, ...keep]));
  }
  const appPath = join(dir, 'app.js');
  if (existsSync(appPath)) {
    let app = readFileSync(appPath, 'utf8');
    for (const name of names) {
      const start = app.indexOf(`    {\n      name: '${name}',\n`);
      if (start < 0) continue;
      const end = app.indexOf('\n    },\n', start);
      if (end < 0) throw new Error(`app.js: Ende des Beispiels fehlt: ${name}`);
      app = app.slice(0, start) + app.slice(end + '\n    },\n'.length);
      gefunden.add(name);
    }
    writeFileSync(appPath, app);
  }
  for (const name of names) if (!gefunden.has(name)) throw new Error(`Beispiel nicht gefunden: ${name}`);
}

// Jede Quelle nur einmal holen. Ohne eigene Angabe gilt das Minigames-Repo oben in quellen.json.
const quellen = new Map();
function quelle(item) {
  const r = item.repo || repo;
  const b = item.repo ? item.branch || 'main' : branch;
  const key = r + '#' + b;
  if (!quellen.has(key)) {
    const dir = mkdtempSync(join(tmpdir(), 'demos-'));
    quellen.set(key, dir);
    holen(r, b, dir);
  }
  return quellen.get(key);
}

try {

  const listPath = join(root, 'demos/demos.json');
  const list = JSON.parse(readFileSync(listPath, 'utf8'));
  list.items ||= [];

  for (const item of config.items) {
    const tmp = quelle(item);
    const from = resolve(tmp, item.from);
    if (relative(tmp, from).startsWith('..') || !existsSync(from)) throw new Error(`Ordner fehlt in der Quelle: ${item.from}`);
    const target = join(root, 'demos', item.id);
    const skip = (item.exclude || []).map((x) => join(from, x));
    rmSync(target, { recursive: true, force: true });
    // Symlinks werden nicht übernommen (sie könnten aus dem Demo-Ordner herauszeigen)
    cpSync(from, target, { recursive: true, filter: (src) => !lstatSync(src).isSymbolicLink() && !skip.some((x) => src === x || src.startsWith(x + sep)) });
    if (item.ohneBeispiele) ohneBeispiele(target, item.ohneBeispiele);
    // Ganze Blöcke entfernen: von der Marke "von" bis einschließlich der nächsten Marke "bis"
    for (const { datei, von, bis } of item.ausschneiden || []) {
      const path = join(target, datei);
      const text = readFileSync(path, 'utf8');
      const start = text.indexOf(von);
      const end = start < 0 ? -1 : text.indexOf(bis, start + von.length);
      if (end < 0) throw new Error(`Block nicht gefunden in ${item.id}/${datei}: ${von}`);
      writeFileSync(path, text.slice(0, start) + text.slice(end + bis.length));
    }
    for (const { datei, von, zu } of item.ersetzen || []) {
      const path = join(target, datei);
      const text = readFileSync(path, 'utf8');
      if (!text.includes(von)) throw new Error(`Textstelle nicht gefunden in ${item.id}/${datei}: ${von}`);
      writeFileSync(path, text.split(von).join(zu));
    }
    // Neue Demo: versteckt anlegen, sichtbar erst nach Texten im Admin
    if (!list.items.some((d) => d.id === item.id)) {
      list.items.push({ id: item.id, visible: false, title: '[TODO: Titel]', description: '[TODO: Kurztext]', type: 'game', difficulty: null, image: { src: null, alt: '', caption: '[Platzhalter: Vorschaubild]' }, path: `/demos/${item.id}/`, controls: '[TODO: Steuerung]' });
      console.log(`Neu in demos.json (versteckt): ${item.id}`);
    }
    console.log(`Übernommen: ${item.from} → demos/${item.id}/`);
  }
  writeFileSync(listPath, JSON.stringify(list, null, 2) + '\n');
} finally {
  for (const dir of quellen.values()) rmSync(dir, { recursive: true, force: true });
}
