// Schreibt Titel, Beschreibung und Open-Graph-Tags aus content/de/meta.json in die HTML-Köpfe.
// Aufruf: node scripts/meta-sync.mjs          (schreibt)
//         node scripts/meta-sync.mjs --check  (meldet Abweichungen, Exit-Code 1)
// Ohne Abhängigkeiten. Läuft bei Technik oder per GitHub Action (docs/ENTSCHEIDUNGEN.md).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const { pages } = JSON.parse(readFileSync(join(root, 'content/de/meta.json'), 'utf8'));
const cfg = JSON.parse(readFileSync(join(root, 'site-config.json'), 'utf8'));
const ogImage = cfg.brand?.ogImage;
const check = process.argv.includes('--check');
let diff = 0;

for (const p of pages) {
  const file = join(root, p.file);
  const html = readFileSync(file, 'utf8');
  const next = html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(p.title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(p.description)}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${esc(p.title)}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${esc(p.description)}$2`);
  let out = next;
  if (ogImage) {
    const tag = `<meta property="og:image" content="${esc(ogImage)}">`;
    out = /<meta property="og:image"/.test(out) ? out.replace(/<meta property="og:image"[^>]*>/, tag) : out.replace(/(<meta property="og:type"[^>]*>)/, `$1\n  ${tag}`);
  }
  if (out !== html) {
    diff++;
    if (check) console.log(`Abweichung: ${p.file}`);
    else writeFileSync(file, out);
  }
}
if (check && diff) process.exit(1);
console.log(check ? 'Meta-Angaben stimmen überein.' : `${diff} Datei(en) aktualisiert.`);
