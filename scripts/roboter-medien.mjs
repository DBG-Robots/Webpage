#!/usr/bin/env node
// Holt die Bilder und Animationen aus dem neuesten Release der Roboter-Repos und ersetzt damit
// die Dateien gleichen Namens unter assets/img/projekte/<id>/cad/. Läuft vor jedem Veröffentlichen.
// Schlägt der Download fehl, bleibt der Stand aus dem Repo erhalten.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, writeFileSync, copyFileSync, chmodSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ROBOTER = [
  { id: 'hufbot', repo: 'DBG-Robots/HufBot', datei: 'HufBot-Media.zip' },
  { id: 'luemmelbot', repo: 'DBG-Robots/LuemmelBot', datei: 'LuemmelBot-Media.zip' },
];

for (const { id, repo, datei } of ROBOTER) {
  const ziel = join(ROOT, 'assets', 'img', 'projekte', id, 'cad');
  const tmp = mkdtempSync(join(tmpdir(), 'medien-'));
  try {
    const antwort = await fetch(`https://github.com/${repo}/releases/latest/download/${datei}`);
    if (!antwort.ok) throw new Error(`HTTP ${antwort.status}`);
    writeFileSync(join(tmp, datei), Buffer.from(await antwort.arrayBuffer()));
    execFileSync('unzip', ['-qo', join(tmp, datei), '-d', join(tmp, 'inhalt')]);
    const namen = readdirSync(ziel).filter((n) => existsSync(join(tmp, 'inhalt', n)));
    for (const n of namen) {
      copyFileSync(join(tmp, 'inhalt', n), join(ziel, n));
      chmodSync(join(ziel, n), 0o644); // die Zip-Datei bringt eigene Rechte mit
    }
    console.log(`${id}: ${namen.length} von ${readdirSync(ziel).length} Dateien aktualisiert`);
  } catch (err) {
    console.warn(`::warning::${id}: Bilder nicht aktualisiert (${err.message})`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
