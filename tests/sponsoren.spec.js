import { test, expect } from '@playwright/test';
import config from '../site-config.json' with { type: 'json' };
import projectData from '../content/de/projekte.json' with { type: 'json' };

const withConfig = (page, patch) => page.route('**/site-config.json', (route) => route.fulfill({ json: { ...config, ...patch } }));

test('Seite zeigt Warum, Angebot, Ablauf und Kontakt, ohne Pakete und Preise', async ({ page }) => {
  await page.goto('/sponsoren/');
  await page.waitForSelector('.sponsor-grid');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('.block')).toHaveCount(3);
  await expect(page.locator('.contact-card')).toBeVisible();
  const body = (await page.locator('main').innerText()).toLowerCase();
  for (const word of ['paket', 'preis', '€', 'euro']) expect(body).not.toContain(word);
});

test('Ohne Kontakt-E-Mail: Platzhalter statt totem Link', async ({ page }) => {
  await withConfig(page, { contactEmail: '' });
  await page.goto('/sponsoren/');
  await page.waitForSelector('.contact-card');
  await expect(page.locator('.contact-card .mail')).toHaveText('[TODO: Kontakt-E-Mail]');
  await expect(page.locator('.contact-card a[href^="mailto:"]')).toHaveCount(0);
});

test('Mit Kontakt-E-Mail: mailto-Button und Datenschutzlink', async ({ page }) => {
  await withConfig(page, { contactEmail: 'team@example.org' });
  await page.goto('/sponsoren/');
  await page.waitForSelector('.contact-card');
  await expect(page.locator('.contact-card a.btn')).toHaveAttribute('href', 'mailto:team@example.org');
  await expect(page.locator('.contact-card a[href="/datenschutz/"]')).toBeVisible();
});

test('Logo-Wall: Leerzustand und Einträge aus den Daten', async ({ page }) => {
  await page.goto('/sponsoren/');
  await page.waitForSelector('.wall-section');
  await expect(page.locator('.wall-section .empty')).toBeVisible();
  await page.route('**/content/de/sponsoren.json', (route) => route.fulfill({ json: [{ name: 'Test-Sponsor', logo: '/assets/img/x.svg', href: 'https://example.org', visible: true }, { name: 'Versteckt', logo: '/y.svg', visible: false }] }));
  await page.reload();
  await page.waitForSelector('.wall');
  await expect(page.locator('.wall li:not(.free)')).toHaveCount(1);
  await expect(page.locator('.wall img')).toHaveAttribute('alt', 'Test-Sponsor');
});

test('Förderer und Partner: eigene Wand unter den Sponsoren, Name statt fehlendem Logo, nicht auf der Startseite', async ({ page }) => {
  await page.route('**/content/de/sponsoren.json', (route) => route.fulfill({ json: [
    { name: 'Sponsor A', logo: '/assets/img/sponsoren/th-ohm.svg', visible: true },
    { name: 'Partner B', logo: '/assets/img/sponsoren/eduart-robotik.svg', group: 'supporter', visible: true },
    { name: 'Verein C', logo: '', group: 'supporter', visible: true },
    { name: 'Versteckt', group: 'supporter', visible: false },
  ] }));
  await page.goto('/sponsoren/');
  await page.waitForSelector('#supporters');
  await expect(page.locator('.wall-section .wall li:not(.free)')).toHaveCount(1);
  await expect(page.locator('#supporters .wall li')).toHaveCount(2);
  await expect(page.locator('#supporters .wall img')).toHaveAttribute('alt', 'Partner B');
  await expect(page.locator('#supporters .wall .name')).toHaveText('Verein C');
  const box = await page.locator('.wall-section').boundingBox();
  expect((await page.locator('#supporters').boundingBox()).y).toBeGreaterThan(box.y);
  await page.goto('/');
  await page.waitForSelector('#sponsors');
  await expect(page.locator('#sponsors .logos img')).toHaveCount(1);
});

test('Ohne Förderer und Partner fällt der Abschnitt weg', async ({ page }) => {
  await page.route('**/content/de/sponsoren.json', (route) => route.fulfill({ json: [] }));
  await page.goto('/sponsoren/');
  await page.waitForSelector('.wall-section');
  await expect(page.locator('#supporters')).toHaveCount(0);
});

test('Navigation markiert Sponsoren als aktuelle Seite', async ({ page }) => {
  await page.goto('/sponsoren/');
  await expect(page.locator('.nav-list a[aria-current="page"]')).toHaveText('Sponsoren');
});

test('Aufbau: Band mit Kontakt, wichtigste Roboter mit Baustand, freier Logo-Platz', async ({ page }) => {
  await page.goto('/sponsoren/');
  await page.waitForSelector('.sp-band');
  await expect(page.locator('.sp-band .contact-card')).toBeVisible();
  const top = projectData.items.filter((p) => p.visible && p.featured);
  await expect(page.locator('.sp-robots .sheet')).toHaveCount(Math.min(top.length, 4));
  await expect(page.locator('.sp-robots .build-state')).toHaveCount(top.filter((p) => p.progress?.works?.length || p.progress?.open?.length).length);
  await expect(page.locator('#sp-path')).toHaveCount(0);
  await expect(page.locator('video.sp-photo')).toBeVisible();
  await expect(page.locator('.process-steps li')).toHaveCount(3);
  await expect(page.locator('.wall .free a')).toHaveAttribute('href', /^(#contact|mailto:)/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
});

test('Baustand zeigt, was geht und was fehlt, freier Platz führt zur E-Mail', async ({ page }) => {
  await withConfig(page, { contactEmail: 'team@example.org' });
  await page.route('**/content/de/projekte.json', (route) => route.fulfill({ json: { items: [{ id: 'x', visible: true, title: 'Testroboter', image: {}, progress: { works: ['Er fährt'], open: ['LiDAR einbauen'], updated: '2026-10-01' } }] } }));
  await page.goto('/sponsoren/');
  await page.waitForSelector('.build-state');
  await expect(page.locator('.build-state .works li')).toHaveText('Er fährt');
  await expect(page.locator('.build-state .open li')).toHaveText('LiDAR einbauen');
  await expect(page.locator('.state-date')).toContainText('1. Oktober 2026');
  await expect(page.locator('.wall .free a')).toHaveAttribute('href', 'mailto:team@example.org');
});

test('Höchstens vier Roboter, auch wenn mehr als wichtig markiert sind', async ({ page }) => {
  const many = Array.from({ length: 6 }, (_, i) => ({ id: 'r' + i, visible: true, featured: true, title: 'Roboter ' + i, image: {} }));
  await page.route('**/content/de/projekte.json', (route) => route.fulfill({ json: { items: many } }));
  await page.goto('/sponsoren/');
  await expect(page.locator('.sp-robots .sheet')).toHaveCount(4);
  await page.goto('/');
  await expect(page.locator('#projects .sheet')).toHaveCount(4);
});

test('Video startet nicht von selbst bei reduzierter Bewegung, lässt sich aber abspielen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/sponsoren/');
  const video = page.locator('video.sp-photo');
  await expect(video).not.toHaveAttribute('autoplay', /.*/);
  await expect(page.locator('.sp-play')).toHaveText('Video abspielen');
});

test('Ohne Video erscheint das Foto', async ({ page }) => {
  await page.route('**/content/de/sponsoren-seite.json', async (route) => {
    const data = await (await route.fetch()).json();
    await route.fulfill({ json: { ...data, video: {} } });
  });
  await page.goto('/sponsoren/');
  await expect(page.locator('img.sp-photo')).toBeVisible();
  await expect(page.locator('video')).toHaveCount(0);
});
