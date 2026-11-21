import { test, expect } from '@playwright/test';
import config from '../site-config.json' with { type: 'json' };

const visibleNav = config.navigation.filter((n) => n.visible);
const deskNav = visibleNav.filter((n) => n.href !== '/'); // Startseite steht nur im Handy-Menü, am Computer genügt das Logo
// Handy: nach Wichtigkeit (priority, 1 zuerst), Seiten ohne Angabe danach in Navigationsreihenfolge
const byPriority = [...deskNav].sort((a, b) => (a.priority || Infinity) - (b.priority || Infinity));

for (const path of ['/', '/gibt-es-nicht/', '/styleguide/', '/sponsoren/', '/projekte/', '/projekte/projekt/?id=projekt-1', '/mitmachen/', '/austausch/', '/kontakt/', '/impressum/', '/datenschutz/', '/team/', '/blog/', '/blog/beitrag/?id=x', '/seite/?id=x', '/ausprobieren/', '/ausprobieren/demo/?id=x']) {
  test(`${path}: lädt ohne Konsolenfehler, ohne horizontales Scrollen`, async ({ page }) => {
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(path);
    await expect(page.locator('site-header .wordmark')).toHaveText(config.teamName);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBe(false);
    expect(errors).toEqual([]);
  });
}

test('Navigation stammt aus site-config.json', async ({ page }) => {
  await page.goto('/');
  const labels = await page.locator('.nav-list a').allTextContents();
  expect(labels).toEqual(visibleNav.map((n) => n.label));
});

test('Navigation: Handy zeigt die wichtigen Seiten und den Menü-Knopf, Desktop alle Seiten', async ({ page }) => {
  await page.goto('/');
  const vw = page.viewportSize().width;
  const inView = async (loc) => { for (const a of await loc.all()) { await expect(a).toBeVisible(); const b = await a.boundingBox(); expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(vw); } };
  const primary = byPriority;
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  // Schalter stehen in der Kopfzeile, nicht in der Liste
  await expect(page.locator('.nav-list .lang-switch, .nav-list .theme-switch')).toHaveCount(0);
  await expect(page.locator('.header-controls .lang-switch')).toBeVisible();
  if (vw >= 1280) {
    await expect(page.locator('.nav-toggle')).toBeHidden();
    await expect(page.locator('.nav-list a')).toHaveCount(visibleNav.length);
    await inView(page.locator('.nav-list li:not(.nav-home) a'));
    return;
  }
  const toggle = page.locator('.nav-toggle');
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toHaveAttribute('aria-label', 'Menü');
  // So viele wichtige Seiten wie Platz ist, in der Reihenfolge der Navigation, der Rest steht im Menü
  const shown = await page.locator('.nav-quick li:not([hidden]) a').allTextContents();
  expect(shown.length).toBeGreaterThanOrEqual(1);
  expect(shown).toEqual(primary.slice(0, shown.length).map((n) => n.label));
  if (vw >= 768) expect(shown.length).toBeGreaterThanOrEqual(primary.length - 1);  // Tablet: fast alle Seiten
  else expect(shown.length).toBeLessThan(primary.length);
  await inView(page.locator('.nav-quick li:not([hidden]) a'));
  const barBox = await page.locator('.nav-bar').boundingBox();
  const lastQuick = await page.locator('.nav-quick li:not([hidden])').last().boundingBox();
  expect(lastQuick.x + lastQuick.width).toBeLessThanOrEqual((await toggle.boundingBox()).x + 1); // Knopf wird nicht verdrängt
  expect(barBox.height).toBeLessThan(70);                    // eine Zeile
  await expect(page.locator('.nav-list')).toBeHidden();
  const box = await page.locator('.nav-quick li:not([hidden]) a').first().boundingBox();
  expect(box.y).toBeLessThan(140);
  // Aufklappen: alle Seiten untereinander
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.nav-list a')).toHaveText(visibleNav.map((n) => n.label)); // aufgeklappt in der normalen Reihenfolge, nicht nach Wichtigkeit
  await inView(page.locator('.nav-list a'));
  const ys = await page.locator('.nav-list a').evaluateAll((l) => l.map((a) => Math.round(a.getBoundingClientRect().top)));
  expect(ys).toEqual([...ys].sort((a, b) => a - b));
  expect(new Set(ys).size).toBe(ys.length); // jede Seite in einer eigenen Zeile
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  // Escape schließt und gibt den Fokus an den Knopf zurück
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
  await expect(page.locator('.nav-list')).toBeHidden();
  // Ein Link in der Liste führt zur Seite
  await toggle.click();
  await page.locator('.nav-list a', { hasText: deskNav[0].label }).click();
  await expect(page).toHaveURL(new RegExp(deskNav[0].href.replace(/\//g, '\\/')));
});

test('Tastaturfokus ist sichtbar', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  const outline = await page.locator('.skip-link').evaluate((n) => getComputedStyle(n).outlineStyle);
  expect(outline).not.toBe('none');
});

for (const width of [360, 390, 412]) {
  test(`Handy ${width}px: die drei wichtigsten Seiten und der Menü-Knopf passen in die Leiste`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await page.waitForSelector('.nav-quick li:not([hidden])');
    const shown = await page.locator('.nav-quick li:not([hidden]) a').allTextContents();
    expect(shown.slice(0, 3)).toEqual(byPriority.slice(0, 3).map((n) => n.label));
    const toggle = await page.locator('.nav-toggle').boundingBox();
    expect(toggle.x + toggle.width).toBeLessThanOrEqual(width);
    const last = await page.locator('.nav-quick li:not([hidden])').last().boundingBox();
    expect(last.x + last.width).toBeLessThanOrEqual(toggle.x + 1);
  });
}

test('Aufgeklapptes Menü: Zeilen eng genug, alles ohne Scrollen sichtbar', async ({ page }) => {
  test.skip(page.viewportSize().width >= 1280, 'Menü-Knopf nur auf Handy und Tablet');
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/');
  await page.locator('.nav-toggle').click();
  const rows = await page.locator('.nav-list li').evaluateAll((l) => l.map((x) => x.getBoundingClientRect().height));
  for (const h of rows) expect(h).toBeLessThan(46);
  const bottom = await page.locator('.nav-list li').last().evaluate((x) => x.getBoundingClientRect().bottom);
  expect(bottom).toBeLessThan(800);
});
