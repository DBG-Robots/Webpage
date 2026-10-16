// Admin: Konfiguration passt zu den Datendateien, Meta-Skript, Sicherung, Seite lädt ohne Fremdserver.
import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import YAML from 'yaml';

const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const config = YAML.parse(readFileSync('admin/config.yml', 'utf8'));

// Jeder Schlüssel in den Daten braucht ein Feld im Admin, sonst würde Speichern ihn löschen.
function missing(data, fields, path = '') {
  const out = [];
  if (Array.isArray(data)) return data.flatMap((d) => missing(d, fields, path));
  if (!data || typeof data !== 'object') return out;
  for (const [k, v] of Object.entries(data)) {
    const f = fields.find((x) => x.name === k);
    if (!f) { out.push(`${path}${k}`); continue; }
    if (f.types) {
      for (const item of [].concat(v)) {
        const t = f.types.find((x) => x.name === item?.type);
        if (!t) out.push(`${path}${k}:${item?.type}`);
        else out.push(...missing(Object.fromEntries(Object.entries(item).filter(([n]) => n !== 'type')), t.fields, `${path}${k}.`));
      }
    } else if (f.fields) out.push(...missing(v, f.fields, `${path}${k}.`));
  }
  return out;
}

test('config.yml: jede Datei hat Felder für alle ihre Schlüssel', () => {
  const problems = [];
  for (const col of config.collections) {
    for (const f of col.files || []) problems.push(...missing(read(f.file), f.fields, `${f.file}: `));
    if (col.folder) for (const n of readdirSync(col.folder)) problems.push(...missing(read(join(col.folder, n)), col.fields, `${n}: `));
  }
  expect(problems).toEqual([]);
});

test('config.yml: Pflichtfunktionen sind abgedeckt', () => {
  const names = (p) => JSON.stringify(config).includes(p);
  for (const need of ['preset', 'customColor', 'navigation', 'homeSections', 'playful', 'contactEmail', 'consent', 'blocks']) expect(names(`"name":"${need}"`)).toBe(true);
  expect(config.publish_mode).toBe('editorial_workflow');
  expect(config.media_folder).toBe('assets/img');
});

test('Meta-Skript: HTML stimmt mit meta.json überein', () => {
  execFileSync('node', ['scripts/meta-sync.mjs', '--check']);
});

test('Sicherung: ZIP wird erzeugt und ist gültig', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bk-'));
  const target = join(dir, 'b.zip');
  execFileSync('node', ['scripts/backup.mjs', target]);
  const buf = readFileSync(target);
  expect(buf.readUInt32LE(0)).toBe(0x04034b50);
  expect(buf.includes(Buffer.from('site-config.json'))).toBe(true);
  expect(buf.includes(Buffer.from('content/de/startseite.json'))).toBe(true);
  writeFileSync(join(dir, 'x'), '');
});

// Bekannt: Sveltia lädt für die Editor-Oberfläche Schriften von Google Fonts und fragt githubstatus.com ab (nur im Admin, nie für Besucher).
// Dokumentiert in PROGRESS.md und docs/ANLEITUNG-REDAKTION.md; die Datenschutzerklärung der Schule muss es nennen (CLAUDE.md 9).
const ADMIN_EXTERN = ['fonts.googleapis.com', 'fonts.gstatic.com', 'githubstatus.com', 'github.com'];
test('/admin/ ist noindex und kontaktiert nur bekannte Fremdserver', async ({ page }) => {
  const external = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://localhost') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) external.push(r.url()); });
  const res = await page.goto('/admin/');
  expect(res.status()).toBe(200);
  await expect(page.locator('meta[name=robots]').first()).toHaveAttribute('content', 'noindex');
  await page.waitForTimeout(800);
  expect(external.filter((u) => !ADMIN_EXTERN.some((h) => new URL(u).hostname.endsWith(h)))).toEqual([]);
});

test('Öffentliche Seiten laden nichts aus dem Admin', async ({ page }) => {
  const urls = [];
  page.on('request', (r) => urls.push(r.url()));
  await page.goto('/');
  await page.waitForTimeout(500);
  expect(urls.filter((u) => u.includes('/admin/'))).toEqual([]);
});
