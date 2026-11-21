// Übersetzungs-Skript (scripts/uebersetzen.mjs) gegen einen lokalen DeepL-Nachbau, ohne Schlüssel und ohne Netz.
import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, cpSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const SCRIPT = join(process.cwd(), 'scripts/uebersetzen.mjs');

function mock({ usage = { character_count: 100, character_limit: 500000 }, drop = false } = {}) {
  const seen = { translate: [], glossaries: [] };
  const server = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const send = (obj, code = 200) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
      if (req.headers.authorization !== 'DeepL-Auth-Key test-key') return send({}, 403);
      const body = raw ? JSON.parse(raw) : {};
      if (req.url === '/v2/usage') return send(usage);
      if (req.url === '/v2/glossaries' && req.method === 'GET') return send({ glossaries: [{ glossary_id: 'alt', name: 'dbg-robots-de-en' }] });
      if (req.url === '/v2/glossaries' && req.method === 'POST') { seen.glossaries.push(body); return send({ glossary_id: 'g1' }); }
      if (req.url.startsWith('/v2/glossaries/') && req.method === 'DELETE') { seen.deleted = req.url; res.writeHead(204); return res.end(); }
      if (req.url === '/v2/translate') {
        seen.translate.push(body);
        // schlecht: Platzhalter {n} geht verloren
        return send({ translations: body.text.map((t) => ({ text: drop ? t.replace(/<x>\{\w+\}<\/x>/g, '') : 'EN: ' + t })) });
      }
      send({}, 404);
    });
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ server, seen, url: 'http://127.0.0.1:' + server.address().port })));
}

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'uebers-'));
  const w = (p, o) => { mkdirSync(join(root, p, '..'), { recursive: true }); writeFileSync(join(root, p), JSON.stringify(o, null, 2)); };
  w('src/i18n/de.json', { stepOf: 'Stufe {n} von {m}', styleguide: { title: 'Intern' } });
  w('content/de/blog.json', { posts: [
    { id: 'a', title: 'Erster Beitrag', image: { src: '/x.webp', alt: 'Ein Roboter', caption: '' }, blocks: [{ type: 'text', text: 'Wir bauen & testen <viel>.' }, { type: 'facts', items: [{ label: 'Ort', value: 'Köln' }] }] },
    { id: 'b', title: 'Zweiter Beitrag', blocks: [{ type: 'text', text: 'Zweiter Text.' }] },
  ] });
  w('content/de/seiten/impressum.json', { heading: 'Impressum', blocks: [{ type: 'text', text: 'Rechtstext darf nicht automatisch übersetzt werden.' }] });
  w('content/de/projekte.json', { items: [{ id: 'p', title: 'LümmelBot', goal: '[TODO: Text vom Team]', teaser: 'Unser Roboter.' }] });
  w('content/en/blog.json', { posts: [{ id: 'b', title: 'Second post' }] }); // Reihenfolge anders als Deutsch, Eintrag b schon übersetzt
  w('docs/glossar-de-en.json', { bleibt: ['LümmelBot'], uebersetzen: { Stufe: 'Step' } });
  return root;
}
const read = (root, p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const go = (root, extra = [], env = {}) => run('node', [SCRIPT, '--root', root, ...extra], { env: { ...process.env, ...env } });

test('--dry: zeigt Felder und Zeichen, schreibt nichts, braucht keinen Schlüssel', async () => {
  const root = fixture();
  const { stdout } = await go(root, ['--dry'], { DEEPL_API_KEY: '' });
  expect(stdout).toContain('Zu übersetzen:');
  expect(stdout).toContain('posts.#a.title');
  expect(stdout).not.toContain('impressum');
  expect(stdout).not.toContain('posts.#b.title'); // schon übersetzt
  expect(stdout).not.toContain('[TODO');
  expect(stdout).not.toContain('styleguide');
  expect(existsSync(join(root, 'content/en/_stand.json'))).toBe(false);
});

test('Übersetzen: Glossar, Kontext, Platzhalter, Listen über die id, Sonderzeichen', async () => {
  const root = fixture();
  const m = await mock();
  try {
    await go(root, [], { DEEPL_API_KEY: 'test-key', DEEPL_API_URL: m.url });
  } finally { m.server.close(); }
  const en = read(root, 'content/en/blog.json');
  const a = en.posts.find((p) => p.id === 'a');
  expect(a.title).toBe('EN: Erster Beitrag');
  expect(a.image).toEqual({ alt: 'EN: Ein Roboter' });
  expect(a.blocks[0].text).toBe('EN: Wir bauen & testen <viel>.'); // &, < und > kommen unverändert zurück
  expect(a.blocks[1].items[0].label).toBe('EN: Ort');
  expect(en.posts.find((p) => p.id === 'b').title).toBe('Second post'); // vorhandene Übersetzung bleibt
  expect(en.posts.find((p) => p.id === 'b').blocks[0].text).toBe('EN: Zweiter Text.');
  expect(read(root, 'src/i18n/en.json')).toEqual({ stepOf: 'EN: Stufe {n} von {m}' }); // Platzhalter bleiben
  expect(existsSync(join(root, 'content/en/seiten/impressum.json'))).toBe(false);
  expect(read(root, 'content/en/projekte.json')).toEqual({ items: [{ id: 'p', title: 'EN: LümmelBot', teaser: 'EN: Unser Roboter.' }] }); // [TODO] bleibt unübersetzt
  const req = m.seen.translate[0];
  expect(req.source_lang).toBe('DE');
  expect(req.target_lang).toBe('EN-GB');
  expect(req.context).toContain('Datei:');
  expect(req.glossary_id).toBe('g1');
  expect(req.tag_handling).toBe('xml');
  expect(m.seen.deleted).toContain('/v2/glossaries/alt');
  expect(m.seen.glossaries[0].entries).toContain('LümmelBot\tLümmelBot');
  expect(m.seen.glossaries[0].entries).toContain('Stufe\tStep');
});

test('Zweiter Lauf übersetzt nichts neu, geändertes Deutsch nur bei maschineller Übersetzung', async () => {
  const root = fixture();
  const m = await mock();
  try {
    await go(root, [], { DEEPL_API_KEY: 'test-key', DEEPL_API_URL: m.url });
    const n1 = m.seen.translate.length;
    await go(root, [], { DEEPL_API_KEY: 'test-key', DEEPL_API_URL: m.url });
    expect(m.seen.translate.length).toBe(n1);
    // Deutsch ändern: Titel von a (maschinell) und von b (von Hand geschrieben, nur gemeldet)
    const de = read(root, 'content/de/blog.json');
    de.posts[0].title = 'Erster Beitrag, neu gefasst';
    de.posts[1].title = 'Zweiter Beitrag, neu gefasst';
    writeFileSync(join(root, 'content/de/blog.json'), JSON.stringify(de));
    const { stdout } = await go(root, ['--bericht', join(root, 'bericht.md')], { DEEPL_API_KEY: 'test-key', DEEPL_API_URL: m.url });
    expect(read(root, 'content/en/blog.json').posts.find((p) => p.id === 'a').title).toBe('EN: Erster Beitrag, neu gefasst');
    expect(read(root, 'content/en/blog.json').posts.find((p) => p.id === 'b').title).toBe('Second post');
    expect(stdout).toContain('von Hand geschrieben');
    expect(readFileSync(join(root, 'bericht.md'), 'utf8')).toContain('Neue Übersetzungen');
  } finally { m.server.close(); }
});

test('Zeichen-Grenze und Kontingent: nur so viel wie erlaubt, der Rest bleibt für später', async () => {
  const root = fixture();
  const m = await mock({ usage: { character_count: 499990, character_limit: 500000 } });
  try {
    const { stdout } = await go(root, [], { DEEPL_API_KEY: 'test-key', DEEPL_API_URL: m.url });
    expect(stdout).toContain('Nicht übersetzt');
    expect(m.seen.translate.length).toBeLessThanOrEqual(1);
  } finally { m.server.close(); }
});

test('Verlorene Platzhalter: Feld wird nicht übernommen und gemeldet', async () => {
  const root = fixture();
  const m = await mock({ drop: true });
  try {
    const { stdout } = await go(root, [], { DEEPL_API_KEY: 'test-key', DEEPL_API_URL: m.url });
    expect(stdout).toContain('Fehlgeschlagen');
    expect(existsSync(join(root, 'src/i18n/en.json'))).toBe(false);
  } finally { m.server.close(); }
});

test('Ohne Schlüssel passiert nichts (Action bleibt grün)', async () => {
  const root = fixture();
  const { stdout } = await go(root, [], { DEEPL_API_KEY: '' });
  expect(stdout).toContain('Kein DEEPL_API_KEY');
  expect(existsSync(join(root, 'src/i18n/en.json'))).toBe(false);
});

test('Das echte Repo: Trockenlauf läuft durch und findet nur lange Texte', async () => {
  const { stdout } = await run('node', [SCRIPT, '--dry']);
  expect(stdout).toContain('Zu übersetzen:');
  expect(stdout).not.toContain('impressum');
  expect(stdout).not.toContain('datenschutz');
});
