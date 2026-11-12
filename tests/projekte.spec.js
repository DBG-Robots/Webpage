import { test, expect } from '@playwright/test';
import projectData from '../content/de/projekte.json' with { type: 'json' };
const projects = projectData.items;

const visible = projects.filter((p) => p.visible);
const withProjects = (page, list) => page.route('**/content/de/projekte.json', (route) => route.fulfill({ json: list }));

test('Übersicht: Karten aus den Daten, Links nach routes', async ({ page }) => {
  await page.goto('/projekte/');
  await page.waitForSelector('.cards');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('.sheet.project')).toHaveCount(visible.length);
  await expect(page.locator('.sheet.project').first()).toHaveAttribute('href', `/projekte/projekt/?id=${visible[0].id}`);
});

test('Übersicht: ausgeblendete Projekte fehlen, ohne Projekte ein Leerzustand', async ({ page }) => {
  await withProjects(page, projects.map((p) => ({ ...p, visible: false })));
  await page.goto('/projekte/');
  await page.waitForSelector('.empty');
  await expect(page.locator('.sheet.project')).toHaveCount(0);
});

test('Detail: Ziel, Aufbau und Baudokumentation-Vorlage mit Platzhaltern', async ({ page }) => {
  // ein Roboter ohne Galerie und Code-Link (echte Daten ändern sich, daher nicht fest der erste)
  const bare = visible.find((p) => !p.gallery?.length && !p.code);
  test.skip(!bare, 'kein sichtbarer Roboter ohne Galerie und Code-Link in den Daten');
  await page.goto(`/projekte/projekt/?id=${bare.id}`);
  await page.waitForSelector('#docs-h');
  await expect(page.locator('h1')).toHaveText(bare.title);
  for (const id of ['goal-h', 'build-h', 'docs-h']) await expect(page.locator(`#${id}`)).toBeVisible();
  await expect(page.locator('.block .empty')).toHaveCount(3);
  await expect(page.locator('#gallery-h')).toHaveCount(0);
  await expect(page.locator('#code-h')).toHaveCount(0);
});

test('Detail: Stückliste, Bauschritte, Dateien, Galerie und Code-Link aus Testdaten', async ({ page }) => {
  const p = { ...visible[0], gallery: [{ src: '/assets/img/x.svg', alt: 'Test', caption: 'Seitenansicht' }], code: { href: 'https://example.org/code' },
    docs: { intro: 'Einleitung', parts: [{ name: 'Motor', amount: 2, note: 'N20' }], steps: [{ title: 'Chassis', text: 'Verschrauben' }], files: [{ label: 'Schaltplan', href: '/assets/x.pdf' }] } };
  await withProjects(page, [p]);
  await page.goto(`/projekte/projekt/?id=${p.id}`);
  await page.waitForSelector('.parts');
  await expect(page.locator('.parts tbody tr')).toHaveCount(1);
  await expect(page.locator('.steps li')).toHaveCount(1);
  await expect(page.locator('.files a')).toHaveAttribute('href', '/assets/x.pdf');
  await expect(page.locator('.gallery figcaption')).toHaveText('Abb. 2: Seitenansicht');
  await expect(page.locator('#code-h')).toBeVisible();
  await expect(page.locator('a.btn[href="https://example.org/code"]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
});

test('Detail: Baudokumentation ohne Vorlage zeigt nur die Links', async ({ page }) => {
  const p = { ...visible[0], docs: { template: false, intro: '', parts: [], steps: [], files: [{ label: 'Anleitung', href: 'https://example.org/doku' }] } };
  await withProjects(page, [p]);
  await page.goto(`/projekte/projekt/?id=${p.id}`);
  await page.waitForSelector('#docs-h');
  await expect(page.locator('.files a')).toHaveAttribute('href', 'https://example.org/doku');
  await expect(page.locator('.parts, .steps')).toHaveCount(0);
  await expect(page.locator('.block .empty')).toHaveCount(0);
});

test('Detail: unbekannte oder versteckte ID zeigt Hinweis mit Rückweg', async ({ page }) => {
  await page.goto('/projekte/projekt/?id=gibt-es-nicht');
  await page.waitForSelector('#page a.btn');
  await expect(page.locator('#page a.btn')).toHaveAttribute('href', '/projekte/');
});

test('Projekte-Navigation markiert den aktuellen Punkt', async ({ page }) => {
  await page.goto('/projekte/projekt/?id=' + visible[0].id);
  await page.waitForSelector('#docs-h');
  await expect(page.locator('site-header [aria-current="page"]')).toHaveText('Projekte');
});

test('Lange Titel, Dateinamen und Stückliste laufen nicht über', async ({ page }) => {
  const long = 'Langerwortohneleerzeichen'.repeat(6);
  const p = { ...visible[0], title: long, docs: { parts: [{ name: long, amount: 300, note: 'x' }], steps: [], files: [{ label: long + '.pdf', href: '/x.pdf' }] } };
  await withProjects(page, [p]);
  for (const url of ['/projekte/', `/projekte/projekt/?id=${p.id}`]) {
    await page.goto(url);
    await page.waitForSelector('#page h1');
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  }
});

const full = { ...visible[0], sheet: { rev: '3', year: '2026', status: 'build' },
  specs: [{ label: 'Antrieb', value: 'Vier Räder' }, { label: 'Sensoren', value: 'Kamera' }],
  progress: { items: [{ label: 'Mechanik', percent: 70 }, { label: 'Software', percent: 20 }], updated: '2026-10-01' } };

test('Detail: Terminal-Datenblatt mit Textbalken und Liste für Screenreader', async ({ page }) => {
  await withProjects(page, [full]);
  await page.goto(`/projekte/projekt/?id=${full.id}`);
  await page.waitForSelector('.terminal');
  await expect(page.locator('.terminal [aria-hidden="true"]')).toContainText('Antrieb');
  await expect(page.locator('.terminal [aria-hidden="true"]')).toContainText('███████░░░');
  await expect(page.locator('.terminal .sr-only dt', { hasText: 'Mechanik' }).locator('+ dd')).toHaveText('70 Prozent');
  await expect(page.locator('.detail-sheet .titleblock')).toContainText('im Bau');
  await expect(page.locator('.detail-sheet .sheet-no')).toHaveText('Blatt 1 / 1');
});

test('Detail: Schalter „Datenblatt als Terminal“ aus zeigt normale Liste', async ({ page }) => {
  await withProjects(page, [{ ...full, terminal: false }]);
  await page.goto(`/projekte/projekt/?id=${full.id}`);
  await page.waitForSelector('.specs-list');
  await expect(page.locator('.terminal')).toHaveCount(0);
  await expect(page.locator('.specs-list')).toContainText('Vier Räder');
  await expect(page.locator('.specs-list')).toContainText('70 Prozent');
});

test('Detail: ohne Animationen steht der Terminal-Text sofort komplett da', async ({ page }) => {
  await page.route('**/site-config.json', async (route) => { const res = await route.fetch(); route.fulfill({ json: { ...(await res.json()), playful: { animations: false, stickers: true, easterEggs: false } } }); });
  await withProjects(page, [full]);
  await page.goto(`/projekte/projekt/?id=${full.id}`);
  await page.waitForSelector('.terminal');
  await expect(page.locator('.terminal [aria-hidden="true"]')).toContainText('Kamera', { timeout: 300 });
});

test('Detail: alte Daten ohne neue Felder und lange Werte laufen ohne Fehler und Überlauf', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const { sheet, specs, progress, terminal, ...old } = visible[0];
  await withProjects(page, [old, { ...full, id: 'lang', specs: [{ label: 'Sensoren', value: 'Sehrlangersensorname'.repeat(6) }] }]);
  await page.goto(`/projekte/projekt/?id=${old.id}`);
  await page.waitForSelector('#docs-h');
  await expect(page.locator('.terminal')).toHaveCount(0);
  await page.goto('/projekte/projekt/?id=lang');
  await page.waitForSelector('.terminal');
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  expect(errors).toEqual([]);
});
