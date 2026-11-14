// Revision der Seite für den Footer („Rev. 214 · Stand 14.11.2026“): Zahl der Commits auf dem aktuellen Stand
// und Datum des letzten Commits, beides aus Git. Nichts davon wird von Hand gepflegt.
// Aufruf: node scripts/version.mjs  → schreibt version.json (nicht im Repo, siehe .gitignore).
// Der Upload auf den Schulserver muss das vorher ausführen, sonst fehlt die Zeile im Footer (sie bleibt dann einfach leer).
// Der lokale Server (scripts/serve.mjs) liefert /version.json direkt aus Git, ohne Datei.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');

export function version() {
  try {
    const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
    // Flache Kopie (GitHub Action ohne fetch-depth: 0): die Zahl wäre falsch, dann lieber keine
    if (git('rev-parse', '--is-shallow-repository') === 'true') return null;
    return { rev: Number(git('rev-list', '--count', 'HEAD')), date: git('log', '-1', '--format=%cs') };
  } catch {
    return null;
  }
}

if (process.argv[1] === import.meta.filename) {
  const v = version();
  if (!v) { console.error('Kein Git-Verlauf gefunden, version.json nicht geschrieben.'); process.exit(1); }
  writeFileSync(resolve(root, 'version.json'), `${JSON.stringify(v)}\n`);
  console.log(`version.json: Rev. ${v.rev}, Stand ${v.date}`);
}
