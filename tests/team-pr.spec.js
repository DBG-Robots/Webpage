// Prüf-Logik für Steckbrief-PRs (ohne Netzwerk) und die Team-Daten.
import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Playwright wandelt Testdateien in CommonJS um; das Skript ist ein ES-Modul und wird deshalb echt dynamisch geladen.
const load = new Function('p', 'return import(p)');
const checkPr = async (args) => (await load(pathToFileURL(`${process.cwd()}/scripts/check-team-pr.mjs`).href)).checkPr(args);

const owners = { maintainers: ['Boss'], editors: ['Redakteur'], projectEditors: ['Ben', 'Projekt'], blogEditors: ['Ben', 'Autor'], members: { Anna: 'anna', Ben: ['ben', 'ben2'] } };
const base = { name: 'Anna', area: 'software', consent: true, visible: true, bio: '' };
const run = (author, files, head = base) => checkPr({ author, files, owners, read: async (p, side) => JSON.stringify(side === 'base' ? base : head) });
const mod = (filename) => ({ filename, status: 'modified' });

test('Maintainer dürfen alles', async () => {
  expect(await run('boss', [mod('site-config.json')])).toEqual([]);
});
test('Redaktion darf Inhalte, Bilder, Einstellungen und UI-Texte, aber keinen Code', async () => {
  const ok = ['content/de/blog/x.json', 'content/de/team/anna.json', 'assets/img/blog/a.webp', 'site-config.json', 'src/i18n/de.json', 'demos/demos.json'];
  expect(await run('redakteur', ok.map(mod))).toEqual([]);
  const bad = ['.github/team-owners.json', '.github/workflows/team-pr-check.yml', 'scripts/check-team-pr.mjs', 'src/js/team.js', 'src/css/tokens.css', 'admin/config.yml', 'index.html', 'tests/x.spec.js', 'PROGRESS.md', 'content/../scripts/x.mjs'];
  expect(await run('REDAKTEUR', bad.map(mod))).toHaveLength(bad.length);
  expect(await run('redakteur', [{ filename: 'scripts/a.mjs', status: 'renamed', previous_filename: 'content/de/a.json' }])).toHaveLength(1);
});
test('Projekt-Zugriff: Projekte und Bilder zusätzlich zum eigenen Steckbrief, sonst nichts', async () => {
  expect(await run('ben', [mod('content/de/projekte.json'), mod('content/de/team/ben.json'), { filename: 'assets/img/projekte/lb-1.webp', status: 'added' }])).toEqual([]);
  expect(await run('projekt', [mod('content/de/projekte.json')])).toEqual([]);
  expect(await run('ben', [mod('content/de/projekte-seite.json'), mod('content/de/sponsoren.json'), mod('assets/img/projekte/x/y.webp'), mod('assets/img/projekte/a.svg')])).toHaveLength(4);
  expect(await run('projekt', [mod('content/de/team/anna.json')])).toHaveLength(1);
  expect(await run('anna', [mod('content/de/projekte.json')])).toHaveLength(1);
});
test('Blog-Zugriff: Beiträge, Termine und Blog-Bilder zusätzlich, sonst nichts', async () => {
  const ok = [mod('content/de/blog.json'), mod('content/en/blog.json'), { filename: 'assets/img/blog/a.webp', status: 'added' }, { filename: 'assets/img/blog/erster-beitrag/b.jpg', status: 'added' }];
  expect(await run('autor', ok)).toEqual([]);
  expect(await run('ben', [...ok, mod('content/de/projekte.json'), mod('content/de/team/ben.json')])).toEqual([]);
  const bad = ['content/de/blog-seite.json', 'content/de/projekte.json', 'content/en/_stand.json', 'content/de/team/anna.json', 'assets/img/blog/a.svg', 'assets/img/blog/../site/a.webp', 'assets/img/site/a.webp'];
  expect(await run('autor', bad.map(mod))).toHaveLength(bad.length);
  expect(await run('projekt', [mod('content/de/blog.json')])).toHaveLength(1);
  expect(await run('anna', [mod('content/de/blog.json')])).toHaveLength(1);
  const real = JSON.parse(readFileSync('.github/team-owners.json', 'utf8'));
  expect(await checkPr({ author: 'ez-cyver', owners: real, files: [mod('content/de/blog.json')], read: async () => '{}' })).toEqual([]);
});
test('Englische Fassung: eigener Steckbrief und Projekte, geschützte Felder bleiben tabu', async () => {
  const en = (author, filename, head, status = 'modified') => checkPr({ author, owners, files: [{ filename, status }], read: async (p, side) => {
    if (side === 'base' && status === 'added') throw new Error('nicht gefunden');
    return JSON.stringify(side === 'base' ? { bio: 'a' } : head);
  } });
  expect(await en('anna', 'content/en/team/anna.json', { bio: 'b' })).toEqual([]);
  expect(await en('anna', 'content/en/team/anna.json', { bio: 'b' }, 'added')).toEqual([]);
  for (const key of ['area', 'consent', 'visible']) {
    for (const status of ['modified', 'added']) {
      const problems = await en('anna', 'content/en/team/anna.json', { bio: 'b', [key]: true }, status);
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain(`„${key}“`);
    }
  }
  expect((await en('anna', 'content/en/team/ben.json', {}))[0]).toContain('nicht dein Steckbrief');
  expect((await en('anna', 'content/en/team/anna.json', {}, 'removed'))[0]).toContain('nur die Redaktion');
  expect(await run('projekt', [mod('content/en/projekte.json')])).toEqual([]);
  expect(await run('anna', [mod('content/en/projekte.json')])).toHaveLength(1);
});
test('Mitglied darf eigenen Steckbrief und eigene Fotos ändern', async () => {
  expect(await run('anna', [mod('content/de/team/anna.json'), { filename: 'assets/img/team/anna-1.webp', status: 'added' }, { filename: 'assets/img/team/anna.png', status: 'added' }], { ...base, bio: 'Hallo' })).toEqual([]);
  expect(await run('BEN', [mod('content/de/team/ben2.json')])).toEqual([]);
});
test('Unbekannter Account, fremde Dateien und Umbenennen werden abgelehnt', async () => {
  expect((await run('fremd', [mod('content/de/team/anna.json')]))[0]).toContain('team-owners.json');
  expect((await run('anna', [mod('content/de/team/ben.json')]))[0]).toContain('nicht dein Steckbrief');
  expect((await run('anna', [mod('site-config.json')]))[0]).toContain('nicht ändern');
  expect((await run('anna', [mod('.github/team-owners.json')]))).toHaveLength(1);
  expect((await run('anna', [mod('scripts/check-team-pr.mjs')]))).toHaveLength(1);
  expect((await run('anna', [{ filename: 'content/de/team/anna.json', status: 'renamed', previous_filename: 'content/de/team/x.json' }]))[0]).toContain('Umbenennen');
  expect((await run('anna', [{ filename: 'content/de/team/anna.json', status: 'removed' }]))[0]).toContain('nur die Redaktion');
  expect((await run('anna', [{ filename: 'content/de/team/neu.json', status: 'added' }]))[0]).toContain('nicht dein Steckbrief');
});
test('Fremde Fotos und falsche Dateinamen werden abgelehnt', async () => {
  expect((await run('anna', [{ filename: 'assets/img/team/ben-1.webp', status: 'added' }]))[0]).toContain('Kennung');
  expect((await run('anna', [{ filename: 'assets/img/team/foto.webp', status: 'added' }]))[0]).toContain('Kennung');
  expect((await run('anna', [{ filename: 'assets/img/team/anna-1.svg', status: 'added' }]))[0]).toContain('nicht ändern');
  expect((await run('anna', [{ filename: 'assets/img/team/../site/anna-1.webp', status: 'added' }]))).toHaveLength(1);
});
test('Bereich, Einverständnis und Sichtbarkeit sind geschützt', async () => {
  for (const [key, value] of [['consent', false], ['visible', false], ['area', 'leitung']]) {
    const problems = await run('anna', [mod('content/de/team/anna.json')], { ...base, [key]: value });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(`„${key}“`);
  }
});
test('Kaputtes JSON wird abgelehnt', async () => {
  const bad = await checkPr({ author: 'anna', owners, files: [mod('content/de/team/anna.json')], read: async (p, side) => (side === 'base' ? JSON.stringify(base) : '{kaputt') });
  expect(bad[0]).toContain('kein gültiges JSON');
});

// Bei privaten Repos darf das Token der Action den Fork nicht lesen. Der PR-Stand ist aber über das Haupt-Repo abrufbar.
test('Dateien aus Fork-PRs werden über das Haupt-Repo gelesen', async () => {
  const { makeReader } = await load(pathToFileURL(`${process.cwd()}/scripts/check-team-pr.mjs`).href);
  const calls = [];
  const read = makeReader({ repo: 'org/seite', base: 'aaa', head: 'bbb', get: async (p) => { calls.push(p); return '{}'; } });
  await read('content/de/team/anna.json', 'base');
  await read('content/de/team/anna.json', 'head');
  expect(calls).toEqual(['/repos/org/seite/contents/content/de/team/anna.json?ref=aaa', '/repos/org/seite/contents/content/de/team/anna.json?ref=bbb']);
});
test('Lesefehler wird nicht als kaputtes JSON gemeldet', async () => {
  const bad = await checkPr({ author: 'anna', owners, files: [mod('content/de/team/anna.json')], read: async () => { throw new Error('nicht gefunden'); } });
  expect(bad[0]).toContain('nicht gelesen');
  expect(bad[0]).not.toContain('JSON');
});

test('Team-Daten: jede gelistete Kennung hat eine Datei, Dateinamen passen zur Kennung', () => {
  const team = JSON.parse(readFileSync('content/de/team.json', 'utf8'));
  const files = readdirSync('content/de/team').map((f) => f.replace(/\.json$/, ''));
  for (const id of team.members) { expect(id).toMatch(/^[a-z0-9-]+$/); expect(files).toContain(id); }
});
