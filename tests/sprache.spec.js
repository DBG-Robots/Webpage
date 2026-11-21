// Sprachschalter: Browsersprache als Standard, Wahl bleibt lokal gespeichert, fehlende englische Felder bleiben Deutsch.
import { test, expect } from '@playwright/test';

const nav = (page) => page.locator('site-header .nav-list li:not(.nav-home) a'); // Liste in der Navigationsreihenfolge (Computer)

test('Deutscher Browser: Seite auf Deutsch, DE im Schalter aktiv', async ({ page }) => {
  await page.goto('/');
  await expect(nav(page).first()).toHaveText('Team');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page.locator('.lang-switch')).toHaveAttribute('aria-checked', 'false');
  await expect(page.locator('.lang-switch .thumb')).toHaveText('DE');
  await expect(page.getByRole('link', { name: 'Projekte', exact: true }).first()).toBeVisible();
});

test.describe('Englischer Browser', () => {
  test.use({ locale: 'en-GB' });

  test('Seite startet auf Englisch, Inhalte und Datenfelder sind übersetzt', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('#path .step');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('link', { name: 'Projects', exact: true }).first()).toBeVisible();
    await expect(page.locator('#path h2')).toHaveText('Your path with us');
    await expect(page.locator('#path .step h3').nth(3)).toHaveText('Workshop team');
    await expect(page.locator('#path .step').nth(3).locator('.branch').first()).toHaveText('Hardware & electronics');
    await expect(page.locator('#path .competition').first()).toContainText('Step 2');
    await expect(page.locator('.lang-switch')).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('.lang-switch .thumb')).toHaveText('EN');
  });

  test('Fehlt die englische Datei, bleibt der deutsche Text stehen', async ({ page }) => {
    await page.route('**/content/en/**', (r) => r.fulfill({ status: 404, body: '' }));
    await page.route('**/src/i18n/en.json', (r) => r.fulfill({ status: 404, body: '' }));
    await page.goto('/');
    await page.waitForSelector('#path .step');
    await expect(page.locator('#path h2')).toHaveText('Dein Weg bei uns');
    await expect(nav(page).first()).toHaveText('Team');
  });

  test('Projekte und Mitmachen: Kurztexte englisch', async ({ page }) => {
    await page.goto('/projekte/');
    await expect(page.locator('h1')).toHaveText('Projects');
    await page.goto('/mitmachen/');
    await expect(page.locator('.faq details').first().locator('summary')).toHaveText('Do I need prior knowledge?');
  });
});

test('Schalter wechselt die Sprache und merkt sie sich', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#path .step');
  await page.locator('.lang-switch').click();
  await expect(page.locator('#path h2')).toHaveText('Your path with us');
  expect(await page.evaluate(() => localStorage.getItem('lang'))).toBe('en');
  await page.goto('/projekte/');
  await expect(page.locator('h1')).toHaveText('Projects');
  await page.locator('.lang-switch').click();
  await expect(page.locator('h1')).toHaveText('Projekte');
});

test('merge: Listen mit id über die id, sonst über die Position, leer und null bleiben Deutsch', async ({ page }) => {
  await page.goto('/');
  const r = await page.evaluate(async () => {
    const { merge } = await import('/src/js/data.js');
    return {
      byId: merge({ l: [{ id: 'a', t: 'Eins' }, { id: 'b', t: 'Zwei' }] }, { l: [{ id: 'b', t: 'Two' }] }),
      byPos: merge({ l: ['x', 'y', 'z'] }, { l: [null, 'Y'] }),
      empty: merge({ a: 'A', b: 'B' }, { a: '', b: 'B2', c: 'neu' }),
      type: merge({ n: 1 }, { n: 'eins' }),
    };
  });
  expect(r.byId.l).toEqual([{ id: 'a', t: 'Eins' }, { id: 'b', t: 'Two' }]);
  expect(r.byPos.l).toEqual(['x', 'Y', 'z']);
  expect(r.empty).toEqual({ a: 'A', b: 'B2' });
  expect(r.type).toEqual({ n: 1 });
});

test('Sprach- und Farbschema-Schalter sitzen gleich hoch und sind gleich groß', async ({ page }) => {
  await page.goto('/');
  const a = await page.locator('.lang-switch').boundingBox();
  const b = await page.locator('site-header .theme-switch:not(.lang-switch)').boundingBox();
  expect(Math.abs(a.y - b.y)).toBeLessThan(1);
  expect(Math.abs(a.height - b.height)).toBeLessThan(1);
  expect(Math.abs(a.width - b.width)).toBeLessThan(1);
});

test('Sprachwechsel blendet aus und in der neuen Sprache wieder ein, ohne leere Seite', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#path .step');
  await page.locator('.lang-switch').click();
  await expect(page.locator('html')).toHaveClass(/lang-leaving/);
  await expect(page.locator('#path h2')).toHaveText('Your path with us');
  await expect(page.locator('html')).not.toHaveClass(/lang-fade|lang-leaving/);
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).opacity)).toBe('1'); // Einblenden dauert 0,2 s
  expect(await page.evaluate(() => sessionStorage.getItem('langfade'))).toBeNull();
});

test('Sprachwechsel ohne Animationen lädt sofort neu', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.waitForSelector('#path .step');
  await page.locator('.lang-switch').click();
  await expect(page.locator('#path h2')).toHaveText('Your path with us');
  await expect(page.locator('html')).not.toHaveClass(/lang-fade|lang-leaving/);
});
