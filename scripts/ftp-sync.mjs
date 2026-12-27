// Lädt einen Ordner per FTP hoch, aber nur Dateien, deren Prüfsumme sich seit dem letzten Mal geändert hat.
// Die Prüfsummen liegen als .deploy-manifest.json auf dem Server und werden erst nach einem erfolgreichen Upload erneuert.
// Aufruf: node scripts/ftp-sync.mjs <ordner> [--dry]
// Zugang aus den Umgebungsvariablen FTP_HOST, FTP_USER, FTP_PASSWORD, FTP_ORDNER.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, mkdirSync, copyFileSync, chmodSync, existsSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';

const quelle = process.argv[2];
const trocken = process.argv.includes('--dry');
if (!quelle) throw new Error('Ordner fehlt');
const { FTP_HOST, FTP_USER, FTP_PASSWORD, FTP_ORDNER } = process.env;
const MANIFEST = '.deploy-manifest.json';

function dateien(ordner, prefix = '') {
  return readdirSync(ordner, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? dateien(join(ordner, e.name), prefix + e.name + '/') : [prefix + e.name]);
}

const neu = {};
for (const f of dateien(quelle)) {
  // die Dateirechte zählen mit: ändern sie sich, wird neu hochgeladen
  neu[f] = createHash('sha256').update('644').update(readFileSync(join(quelle, f))).digest('hex');
}

const arbeit = mkdtempSync(join(tmpdir(), 'ftp-'));
const q = s => '"' + s.replace(/(["\\])/g, '\\$1') + '"';
function lftp(befehle, streng = true) {
  const skript = [
    'set ftp:ssl-force true',
    // das Zertifikat der Schule passt nicht zum Hostnamen, die Verbindung bleibt trotzdem verschlüsselt
    'set ssl:verify-certificate no',
    'set net:max-retries 3',
    'set cmd:fail-exit ' + (streng ? 'yes' : 'no'),
    `open -u ${q(FTP_USER)},${q(FTP_PASSWORD)} ${FTP_HOST}`,
    `cd ${q(FTP_ORDNER)}`,
    ...befehle,
    'bye',
  ].join('\n');
  // Skript mit dem Passwort nur kurz auf die Platte, nur für den Besitzer lesbar
  const datei = join(arbeit, 'skript.lftp');
  writeFileSync(datei, skript, { mode: 0o600 });
  try {
    execFileSync('lftp', ['-f', datei], { stdio: 'inherit' });
  } catch (e) {
    if (streng) throw e; // beim Holen des Manifests ist "fehlt noch" kein Fehler
  } finally {
    rmSync(datei, { force: true });
  }
}

// altes Manifest holen, fehlt es (erster Lauf), wird alles hochgeladen
let alt = {};
if (!trocken) {
  const ziel = join(arbeit, 'alt.json');
  lftp([`get ${MANIFEST} -o ${q(ziel)}`], false);
  if (existsSync(ziel)) alt = JSON.parse(readFileSync(ziel, 'utf8'));
}

const geaendert = Object.keys(neu).filter(f => alt[f] !== neu[f]);
const entfernt = Object.keys(alt).filter(f => !(f in neu));
console.log(`${Object.keys(neu).length} Dateien, ${geaendert.length} neu oder geändert, ${entfernt.length} entfernt`);
if (trocken) { console.log(geaendert.join('\n')); process.exit(0); }

const stage = join(arbeit, 'stage');
for (const f of geaendert) {
  mkdirSync(dirname(join(stage, f)), { recursive: true });
  copyFileSync(join(quelle, f), join(stage, f));
  chmodSync(join(stage, f), 0o644); // sonst liefert der Webserver 403
}
const befehle = [];
if (geaendert.length) befehle.push(`mirror -R --parallel=4 ${q(stage)} .`);
for (const f of entfernt) befehle.push(`rm -f ${q(f)}`);
writeFileSync(join(arbeit, MANIFEST), JSON.stringify(neu));
befehle.push(`put ${q(join(arbeit, MANIFEST))} -o ${MANIFEST}`);
lftp(befehle);
console.log('Upload fertig');
