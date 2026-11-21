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
const go = (root, extra = [], env = {}) => run('node', [SCRIPT, '--root', root, ...extra], { env: { ...process.env, GEMINI_API_KEY: '', DEEPL_API_KEY: '', UEBERSETZEN_WARTEN_MS: '1', GEMINI_PAUSE_MS: '0', ...env } });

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
  expect(stdout).toContain('Kein Schlüssel gesetzt');
  expect(existsSync(join(root, 'src/i18n/en.json'))).toBe(false);
});

test('Das echte Repo: Trockenlauf läuft durch und findet nur lange Texte', async () => {
  const { stdout } = await run('node', [SCRIPT, '--dry']);
  expect(stdout).toContain('Zu übersetzen:');
  expect(stdout).not.toContain('impressum');
  expect(stdout).not.toContain('datenschutz');
});

// ---------- Gemini ----------
function geminiMock({ unknown = [], status = 0, drop = false, fence = false } = {}) {
  const seen = { calls: [] };
  const server = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const send = (obj, code = 200) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
      const m = req.url.match(/^\/v1beta\/models\/([^:]+):generateContent$/);
      if (!m || req.method !== 'POST') return send({}, 404);
      if (req.headers['x-goog-api-key'] !== 'g-key') return send({}, 403);
      seen.calls.push({ model: m[1], body: raw ? JSON.parse(raw) : {} });
      if (unknown.includes(m[1])) return send({ error: 'unknown model' }, 404);
      if (status) return send({ error: 'limit' }, status);
      const input = JSON.parse(seen.calls.at(-1).body.contents[0].parts[0].text);
      const out = input.texte.map((t) => ({ id: t.id, en: drop ? t.de.replace(/\{\w+\}/g, '') : 'EN: ' + t.de }));
      const text = JSON.stringify(out);
      send({ candidates: [{ content: { parts: [{ text: fence ? '```json\n' + text + '\n```' : text }] } }] });
    });
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ server, seen, url: 'http://127.0.0.1:' + server.address().port })));
}
const genv = (m, extra = {}) => ({ GEMINI_API_KEY: 'g-key', GEMINI_API_URL: m.url, ...extra });

test('Gemini: Übersetzung mit Kontext, Glossar und Wo-Angabe, Ergebnis wie bei DeepL', async () => {
  const root = fixture();
  const m = await geminiMock();
  let stdout;
  try { ({ stdout } = await go(root, [], genv(m))); } finally { m.server.close(); }
  expect(stdout).toContain('Anbieter: gemini');
  const en = read(root, 'content/en/blog.json');
  expect(en.posts.find((p) => p.id === 'a').title).toBe('EN: Erster Beitrag');
  expect(en.posts.find((p) => p.id === 'a').blocks[0].text).toBe('EN: Wir bauen & testen <viel>.');
  expect(read(root, 'src/i18n/en.json')).toEqual({ stepOf: 'EN: Stufe {n} von {m}' });
  expect(existsSync(join(root, 'content/en/seiten/impressum.json'))).toBe(false);
  const call = m.seen.calls[0];
  expect(call.model).toBe('gemini-3.5-flash-lite');
  expect(call.body.generationConfig.responseMimeType).toBe('application/json');
  const sys = call.body.systemInstruction.parts[0].text;
  expect(sys).toContain('LümmelBot');      // bleibt
  expect(sys).toContain('"Stufe" = "Step"'); // feste Übersetzung
  expect(sys).toContain('{n}');
  const input = JSON.parse(call.body.contents[0].parts[0].text);
  expect(input.datei).toBeTruthy();
  expect(input.texte[0].wo).toBeTruthy();
});

test('Gemini: unbekannte Modell-ID fällt auf das nächste Modell zurück, JSON in Codeblock wird gelesen', async () => {
  const root = fixture();
  const m = await geminiMock({ unknown: ['gemini-3.5-flash-lite'], fence: true });
  try { await go(root, [], genv(m)); } finally { m.server.close(); }
  const models = m.seen.calls.map((c) => c.model);
  expect(models.slice(0, 2)).toEqual(['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite']);
  expect(models.slice(2).every((x) => x === 'gemini-2.5-flash-lite')).toBe(true); // das funktionierende Modell wird beibehalten
  expect(read(root, 'content/en/blog.json').posts.find((p) => p.id === 'a').title).toBe('EN: Erster Beitrag');
});

test('Gemini: GEMINI_MODEL hat Vorrang', async () => {
  const root = fixture();
  const m = await geminiMock();
  try { await go(root, [], genv(m, { GEMINI_MODEL: 'mein-modell' })); } finally { m.server.close(); }
  expect(m.seen.calls[0].model).toBe('mein-modell');
});

test('Gemini: Antwort mit verlorenem Platzhalter oder fehlendem Namen wird nicht übernommen', async () => {
  const root = fixture();
  const m = await geminiMock({ drop: true });
  let stdout;
  try { ({ stdout } = await go(root, [], genv(m))); } finally { m.server.close(); }
  expect(stdout).toContain('Fehlgeschlagen');
  expect(stdout).toContain('Platzhalter');
  expect(existsSync(join(root, 'src/i18n/en.json'))).toBe(false);
});

test('Gemini: Limit (429) bricht sauber ab, Lauf bleibt grün, Rest kommt später dran', async () => {
  const root = fixture();
  const m = await geminiMock({ status: 429 });
  let stdout;
  try { ({ stdout } = await go(root, [], genv(m))); } finally { m.server.close(); }
  expect(stdout).toContain('Abgebrochen');
  expect(stdout).toContain('Nicht übersetzt');
  expect(existsSync(join(root, 'src/i18n/en.json'))).toBe(false);
});

test('Gemini hat Vorrang vor DeepL, --anbieter erzwingt DeepL', async () => {
  const root = fixture();
  const g = await geminiMock(); const d = await mock();
  let out1, out2;
  try {
    ({ stdout: out1 } = await go(root, ['--dry'], { ...genv(g), DEEPL_API_KEY: 'test-key', DEEPL_API_URL: d.url }));
    ({ stdout: out2 } = await go(root, [], { ...genv(g), DEEPL_API_KEY: 'test-key', DEEPL_API_URL: d.url, UEBERSETZER: 'deepl' }));
  } finally { g.server.close(); d.server.close(); }
  expect(out1).toContain('Zu übersetzen');
  expect(out2).toContain('Anbieter: deepl');
  expect(g.seen.calls.length).toBe(0);
});

test('--pruefen: fehlende Übersetzung gibt Ausgang 1 und die ausführliche Anleitung', async () => {
  const root = fixture();
  let err;
  try { await go(root, ['--pruefen']); } catch (e) { err = e; }
  expect(err?.code).toBe(1);
  const out = err.stdout;
  expect(out).toContain('ÜBERSETZUNG FEHLT');
  expect(out).toContain('posts.#a.title');
  for (const step of ['Run workflow', 'npm run uebersetzen', 'content/en/', 'uebersetzen:pruefen', 'uebersetzen:bestaetigt', '--no-verify', 'Upload']) expect(out).toContain(step);
});

test('--pruefen: nach dem Übersetzen Ausgang 0; geändertes Deutsch bei Handübersetzung meldet, --bestaetigt übernimmt den Stand', async () => {
  const root = fixture();
  const m = await mock();
  try { await go(root, [], { DEEPL_API_KEY: 'test-key', DEEPL_API_URL: m.url }); } finally { m.server.close(); }
  expect((await go(root, ['--pruefen'])).stdout).toContain('Alles übersetzt');
  const de = read(root, 'content/de/blog.json');
  de.posts[1].title = 'Zweiter Beitrag, ganz neu';     // Englisch "Second post" ist von Hand geschrieben
  writeFileSync(join(root, 'content/de/blog.json'), JSON.stringify(de));
  let err;
  try { await go(root, ['--pruefen']); } catch (e) { err = e; }
  expect(err?.code).toBe(1);
  expect(err.stdout).toContain('Deutsch wurde geändert');
  await go(root, ['--bestaetigt']);
  expect((await go(root, ['--pruefen'])).stdout).toContain('Alles übersetzt');
});
