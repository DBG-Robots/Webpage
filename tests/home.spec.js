import { test, expect } from '@playwright/test';
import config from '../site-config.json' with { type: 'json' };

const iso = (days) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
const withConfig = (page, patch) => page.route('**/site-config.json', (route) => route.fulfill({ json: { ...config, ...patch } }));
const withBlog = (page, blog) => page.route('**/content/de/blog.json', (route) => route.fulfill({ json: blog }));

test('Abschnitte erscheinen in der Reihenfolge aus site-config.json, genau eine H1', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#hero');
  const ids = await page.locator('#home > section').evaluateAll((s) => s.map((n) => n.id));
  const expected = config.homeSections.filter((s) => s.visible).map((s) => s.id);
  expect(ids).toEqual(expected);
  await expect(page.locator('h1')).toHaveCount(1);
});

test('Ausgeblendete und umsortierte Abschnitte folgen der Config', async ({ page }) => {
  const sections = [{ id: 'join', visible: true }, { id: 'hero', visible: true }, { id: 'news', visible: false }, { id: 'about', visible: true }];
  await withConfig(page, { homeSections: sections });
  await page.goto('/');
  await page.waitForSelector('#hero');
  const ids = await page.locator('#home > section').evaluateAll((s) => s.map((n) => n.id));
  expect(ids).toEqual(['join', 'hero', 'about']);
});

test('Texte und Zahlen sind Platzhalter, nichts Erfundenes', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#about');
  await expect(page.locator('.datasheet dd')).toHaveText(['[TODO]', '[TODO]', '[TODO]']);
  await expect(page.locator('#hero h1')).toHaveText('Robotik-Wahlfach am Dietrich-Bonhoeffer-Gymnasium');
  await expect(page.locator('.sticker')).toHaveCount(0);
});

test('Leerzustand: keine Beiträge, kein Termin, keine Sponsorenlogos', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#news');
  await expect(page.locator('#news .empty')).toBeVisible();
  await expect(page.locator('.event')).toHaveCount(0);
  await expect(page.locator('.logos')).toHaveCount(0);
});

test('Termine: nur kommende, der nächste zuerst; Beiträge: neueste drei', async ({ page }) => {
  await withBlog(page, {
    posts: ['a', 'b', 'c', 'd'].map((id, i) => ({ id, title: `Beitrag ${id}`, date: iso(-10 + i) })),
    events: [{ id: 'alt', title: 'Vergangen', date: iso(-3) }, { id: 'spaet', title: 'Später', date: iso(30) }, { id: 'bald', title: 'Bald', date: iso(5), time: '15:00', place: 'Raum 1' }],
  });
  await page.goto('/');
  await page.waitForSelector('#news');
  await expect(page.locator('.event')).toContainText('Bald');
  await expect(page.locator('.event')).not.toContainText('Vergangen');
  await expect(page.locator('.posts li')).toHaveCount(3);
  await expect(page.locator('.posts li').first()).toContainText('Beitrag d');
  await expect(page.locator('.posts li a').first()).toHaveAttribute('href', '/blog/beitrag/?id=d');
  await expect(page.locator('#news .empty')).toHaveCount(0);
});

test('Nur vergangene Termine: Block bleibt ausgeblendet', async ({ page }) => {
  await withBlog(page, { posts: [], events: [{ id: 'alt', title: 'Vergangen', date: iso(-1) }] });
  await page.goto('/');
  await page.waitForSelector('#news');
  await expect(page.locator('.event')).toHaveCount(0);
});

test('Sponsorenlogos erscheinen, wenn Daten vorhanden sind', async ({ page }) => {
  await page.route('**/content/de/sponsoren.json', (route) => route.fulfill({ json: [{ name: 'Test-Sponsor', logo: '/assets/img/gibt-es-nicht.svg', href: 'https://example.org', visible: true }, { name: 'Versteckt', logo: '/x.svg', visible: false }] }));
  await page.goto('/');
  await page.waitForSelector('#sponsors');
  await expect(page.locator('.logos li')).toHaveCount(1);
  await expect(page.locator('.logos img')).toHaveAttribute('alt', 'Test-Sponsor');
});

test('Kennzahlen zählen auf den Endwert', async ({ page }) => {
  await withConfig(page, { stats: [{ id: 'm', label: 'Mitglieder', value: 12 }] });
  await page.goto('/');
  await page.locator('.datasheet').scrollIntoViewIfNeeded();
  await expect(page.locator('.datasheet dd')).toHaveText('12');
});

test('Verspieltheits-Schalter: Animationen aus zeigt Zahlen sofort', async ({ page }) => {
  await withConfig(page, { stats: [{ id: 'm', label: 'Mitglieder', value: 7 }], playful: { animations: false, stickers: true, easterEggs: false } });
  await page.goto('/');
  await page.waitForSelector('.datasheet');
  await expect(page.locator('.datasheet dd')).toHaveText('7');
});

test('Hell und Dunkel: Hero-Text bleibt lesbar', async ({ browser }) => {
  for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ colorScheme: scheme });
    const page = await ctx.newPage();
    await page.goto('/');
    await page.waitForSelector('#hero');
    const colors = await page.locator('#hero h1').evaluate((n) => [getComputedStyle(n).color, getComputedStyle(n.closest('.hero')).backgroundColor]);
    expect(colors[0]).not.toBe(colors[1]);
    await ctx.close();
  }
});
