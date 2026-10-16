import { test, expect } from '@playwright/test';
import projectData from '../content/de/projekte.json' with { type: 'json' };
const projects = projectData.items;

const visible = projects.filter((p) => p.visible);
const withProjects = (page, list) => page.route('**/content/de/projekte.json', (route) => route.fulfill({ json: list }));

test('Übersicht: Karten aus den Daten, Links nach routes', async ({ page }) => {
  await page.goto('/projekte/');
  await page.waitForSelector('.cards');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('.card.project')).toHaveCount(visible.length);
  await expect(page.locator('.card.project').first()).toHaveAttribute('href', `/projekte/projekt/?id=${visible[0].id}`);
});

test('Übersicht: ausgeblendete Projekte fehlen, ohne Projekte ein Leerzustand', async ({ page }) => {
  await withProjects(page, projects.map((p) => ({ ...p, visible: false })));
  await page.goto('/projekte/');
  await page.waitForSelector('.empty');
  await expect(page.locator('.card.project')).toHaveCount(0);
});

test('Detail: Ziel, Aufbau und Baudokumentation-Vorlage mit Platzhaltern', async ({ page }) => {
  await page.goto(`/projekte/projekt/?id=${visible[0].id}`);
  await page.waitForSelector('#docs-h');
  await expect(page.locator('h1')).toHaveText(visible[0].title);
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
  await expect(page.locator('.gallery figcaption')).toHaveText('Abb. 1: Seitenansicht');
  await expect(page.locator('#code-h')).toBeVisible();
  await expect(page.locator('a.btn[href="https://example.org/code"]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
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
