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
const tmp = mkdtempSync(join(tmpdir(), 'demos-'));
try {
  if (existsSync(repo) && statSync(repo).isDirectory()) {
    // Lokales Repo: nur committeter Stand des Branches (Arbeitskopie bleibt unberührt)
    const tar = execFileSync('git', ['-C', repo, 'archive', '--format=tar', branch]);
    execFileSync('tar', ['-x', '-C', tmp], { input: tar });
  } else {
    execFileSync('git', ['clone', '--quiet', '--depth', '1', '--branch', branch, repo, tmp], { stdio: 'inherit' });
    rmSync(join(tmp, '.git'), { recursive: true, force: true });
  }

  const listPath = join(root, 'demos/demos.json');
  const list = JSON.parse(readFileSync(listPath, 'utf8'));
  list.items ||= [];

  for (const item of config.items) {
    const from = resolve(tmp, item.from);
    if (relative(tmp, from).startsWith('..') || !existsSync(from)) throw new Error(`Ordner fehlt in der Quelle: ${item.from}`);
    const target = join(root, 'demos', item.id);
    const skip = (item.exclude || []).map((x) => join(from, x));
    rmSync(target, { recursive: true, force: true });
    // Symlinks werden nicht übernommen (sie könnten aus dem Demo-Ordner herauszeigen)
    cpSync(from, target, { recursive: true, filter: (src) => !lstatSync(src).isSymbolicLink() && !skip.some((x) => src === x || src.startsWith(x + sep)) });
    // Neue Demo: versteckt anlegen, sichtbar erst nach Texten im Admin
    if (!list.items.some((d) => d.id === item.id)) {
      list.items.push({ id: item.id, visible: false, title: '[TODO: Titel]', description: '[TODO: Kurztext]', type: 'game', difficulty: null, image: { src: null, alt: '', caption: '[Platzhalter: Vorschaubild]' }, path: `/demos/${item.id}/`, controls: '[TODO: Steuerung]' });
      console.log(`Neu in demos.json (versteckt): ${item.id}`);
    }
    console.log(`Übernommen: ${item.from} → demos/${item.id}/`);
  }
  writeFileSync(listPath, JSON.stringify(list, null, 2) + '\n');
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
