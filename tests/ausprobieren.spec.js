import { test, expect } from '@playwright/test';

const demos = { items: [
  { id: 'beispiel', visible: true, title: 'Beispiel', description: 'Kurztext', type: 'game', difficulty: 'easy', path: '/demos/beispiel/', controls: 'Klicken oder Enter.', image: { src: null } },
  { id: 'sim', visible: true, title: 'Sim', description: 'Eine Simulation', type: 'simulation', difficulty: 'hard', path: '/demos/beispiel/' },
  { id: 'weg', visible: false, title: 'Versteckt', description: 'x', type: 'game', path: '/demos/beispiel/' },
] };
const withDemos = (page, data = demos) => page.route('**/demos/demos.json', (r) => r.fulfill({ json: data }));
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test('Übersicht ohne Demos: Leerzustand', async ({ page }) => {
  await withDemos(page, { items: [] });
  await page.goto('/ausprobieren/');
  await page.waitForSelector('#page .empty');
  await expect(page.locator('.card')).toHaveCount(0);
  expect(await noOverflow(page)).toBe(true);
});

test('Übersicht: sichtbare Karten, Filter nach Typ, Links nach routes', async ({ page }) => {
  await withDemos(page);
  await page.goto('/ausprobieren/');
  await page.waitForSelector('.card.demo');
  await expect(page.locator('.card.demo')).toHaveCount(2);
  await expect(page.locator('.card.demo').first()).toHaveAttribute('href', '/ausprobieren/demo/?id=beispiel');
  await page.getByRole('button', { name: 'Simulation' }).click();
  await expect(page.locator('.card.demo')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Simulation' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Alle' }).click();
  await expect(page.locator('.card.demo')).toHaveCount(2);
  expect(await noOverflow(page)).toBe(true);
});

test('Rahmenseite: Titel, iframe mit title, Steuerung, Zurück-Link', async ({ page }) => {
  await withDemos(page);
  await page.goto('/ausprobieren/demo/?id=beispiel');
  await page.waitForSelector('.stage iframe');
  await expect(page.locator('h1')).toHaveText('Beispiel');
  await expect(page.locator('.stage iframe')).toHaveAttribute('title', /Beispiel/);
  await expect(page.locator('.stage iframe')).toHaveAttribute('src', '/demos/beispiel/');
  await expect(page.locator('#controls-h + p')).toHaveText('Klicken oder Enter.');
  await expect(page.locator('#page a.btn', { hasText: 'Alle Demos' })).toHaveAttribute('href', '/ausprobieren/');
  const inner = page.frameLocator('.stage iframe');
  await expect(inner.locator('h1')).toHaveText('Beispiel-Demo');
  await expect(inner.getByRole('link', { name: /Zur Seite/ })).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
});

test('Rahmenseite: Vollbild per CSS-Ersatz (ohne Fullscreen-API) und Schließen', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(document, 'fullscreenEnabled', { get: () => false }); });
  await withDemos(page);
  await page.goto('/ausprobieren/demo/?id=beispiel');
  await page.waitForSelector('.stage iframe');
  await page.getByRole('button', { name: 'Vollbild', exact: true }).click();
  await expect(page.locator('.stage.is-full')).toHaveCount(1);
  const box = await page.locator('.stage').boundingBox();
  const vp = page.viewportSize();
  expect(box.width).toBeGreaterThanOrEqual(vp.width - 1);
  expect(box.height).toBeGreaterThanOrEqual(vp.height - 1);
  await page.getByRole('button', { name: 'Vollbild schließen' }).click();
  await expect(page.locator('.stage.is-full')).toHaveCount(0);
  await page.getByRole('button', { name: 'Vollbild', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.stage.is-full')).toHaveCount(0);
});

test('Rahmenseite: unbekannte oder versteckte Demo gibt einen Hinweis', async ({ page }) => {
  await withDemos(page);
  for (const id of ['weg', 'gibt-es-nicht']) {
    await page.goto(`/ausprobieren/demo/?id=${id}`);
    await page.waitForSelector('#page a.btn');
    await expect(page.locator('#page a.btn')).toHaveAttribute('href', '/ausprobieren/');
    await expect(page.locator('.stage')).toHaveCount(0);
  }
});

test('Lange Wörter laufen nicht über', async ({ page }) => {
  const w = 'Wortohnebruchstelle'.repeat(5);
  await withDemos(page, { items: [{ id: 'l', visible: true, title: w, description: w, type: 'game', path: '/demos/beispiel/', controls: w }] });
  await page.goto('/ausprobieren/');
  await page.waitForSelector('.card.demo');
  expect(await noOverflow(page)).toBe(true);
  await page.goto('/ausprobieren/demo/?id=l');
  await page.waitForSelector('.stage');
  expect(await noOverflow(page)).toBe(true);
});

test('Beispiel-Demo übernimmt das dunkle Theme und ist einzeln aufrufbar', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  await page.goto('/demos/beispiel/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('link', { name: /Zur Seite/ })).toHaveAttribute('href', '/ausprobieren/');
});

test('Rahmenseite: das Demo-Fenster füllt die Bühne (keine Kollision mit anderen Klassen)', async ({ page }) => {
  await withDemos(page);
  await page.goto('/ausprobieren/demo/?id=beispiel');
  await page.waitForSelector('.stage iframe');
  const [frame, stage] = await page.evaluate(() => [document.querySelector('.stage iframe').getBoundingClientRect().width, document.querySelector('.stage').getBoundingClientRect().width]);
  expect(frame).toBeGreaterThan(stage * 0.95);
});
