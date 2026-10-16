// Sicherung aller Inhalte als ZIP: node scripts/backup.mjs [Zieldatei]
// Enthält site-config.json, content/, src/i18n/, assets/img, assets/docs. Ohne Abhängigkeiten (ZIP ohne Kompression).
// Wiederherstellen: ZIP im Projektordner entpacken (überschreibt die Inhalte), Seite prüfen.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const INCLUDE = ['site-config.json', 'content', 'src/i18n', 'assets/img', 'assets/docs'];

const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xFFFFFFFF; for (const b of buf) c = table[(c ^ b) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };

function walk(path, out = []) {
  const st = statSync(path);
  if (st.isDirectory()) readdirSync(path).sort().forEach((n) => walk(join(path, n), out));
  else if (!path.endsWith('.gitkeep')) out.push(path);
  return out;
}

export function buildZip(files) {
  const date = new Date();
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const dosDate = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const parts = []; const central = []; let offset = 0;
  for (const { name, data } of files) {
    const nameBuf = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(0, 8);
    local.writeUInt16LE(dosTime, 10); local.writeUInt16LE(dosDate, 12); local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(nameBuf.length, 26);
    parts.push(local, nameBuf, data);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(dosTime, 12); cen.writeUInt16LE(dosDate, 14); cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(data.length, 20); cen.writeUInt32LE(data.length, 24); cen.writeUInt16LE(nameBuf.length, 28); cen.writeUInt32LE(offset, 42);
    central.push(cen, nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const cenBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cenBuf.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cenBuf, end]);
}

export function collect() {
  const paths = INCLUDE.flatMap((p) => { try { return walk(join(root, p)); } catch { return []; } });
  return paths.map((p) => ({ name: relative(root, p).split(sep).join('/'), data: readFileSync(p) }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const stamp = new Date().toISOString().slice(0, 10);
  const target = process.argv[2] || join(root, `backup-${stamp}.zip`);
  const files = collect();
  writeFileSync(target, buildZip(files));
  console.log(`${files.length} Dateien gesichert: ${target}`);
}
