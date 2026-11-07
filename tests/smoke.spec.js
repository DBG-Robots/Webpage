import { test, expect } from '@playwright/test';
import config from '../site-config.json' with { type: 'json' };

const visibleNav = config.navigation.filter((n) => n.visible);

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
  const toggle = page.locator('.nav-toggle');
  if (await toggle.isVisible()) await toggle.click();
  const labels = await page.locator('.nav-list a').allTextContents();
  expect(labels).toEqual(visibleNav.map((n) => n.label));
});

test('Tastaturfokus ist sichtbar', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  const outline = await page.locator('.skip-link').evaluate((n) => getComputedStyle(n).outlineStyle);
  expect(outline).not.toBe('none');
});
