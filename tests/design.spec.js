import { test, expect } from '@playwright/test';

const bodyBg = (page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
async function openMenu(page) {
  const toggle = page.locator('.nav-toggle');
  if (await toggle.isVisible()) await toggle.click();
}
const pick = async (page, mode) => { await openMenu(page); await page.locator(`.theme-switch [data-mode="${mode}"]`).click(); };

test('Dunkel folgt der Systemeinstellung', async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: 'dark' });
  const page = await ctx.newPage();
  await page.goto('/');
  expect(await bodyBg(page)).toBe('rgb(15, 20, 25)');
  await ctx.close();
});

test('Schalter: Hell/Dunkel/System, Wahl bleibt nach dem Neuladen', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const light = await bodyBg(page);
  await pick(page, 'dark');
  expect(await bodyBg(page)).toBe('rgb(15, 20, 25)');
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
  expect(await bodyBg(page)).toBe('rgb(15, 20, 25)');
  await pick(page, 'system');
  expect(await bodyBg(page)).toBe(light);
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBeNull();
});

test('Explizit Hell gewinnt gegen ein dunkles System', async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: 'dark' });
  const page = await ctx.newPage();
  await page.goto('/');
  await pick(page, 'light');
  expect(await bodyBg(page)).toBe('rgb(246, 247, 248)');
  await ctx.close();
});

test('Selbst gehostete Schriften laden, ohne externe Anfragen', async ({ page }) => {
  const external = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://localhost')) external.push(r.url()); });
  await page.goto('/styleguide/');
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')));
  expect(loaded).toEqual(expect.arrayContaining(['Bricolage Grotesque', 'Instrument Sans']));
  expect(external).toEqual([]);
});

for (const preset of ['cyan', 'orange', 'gelb']) {
  for (const theme of ['light', 'dark']) {
    test(`Styleguide: alle Kontraste bestehen AA (${preset}, ${theme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto('/styleguide/');
      await page.locator(`#presets [data-preset="${preset}"]`).click();
      const results = await page.locator('#contrast [data-result]').evaluateAll((tds) => tds.map((td) => `${td.parentElement.children[0].textContent}: ${td.dataset.result}`));
      expect(results.length).toBeGreaterThan(5);
      expect(results.filter((r) => !r.endsWith('pass'))).toEqual([]);
    });
  }
}

test('404 zeigt ein Platzhalterbild mit Beschriftung', async ({ page }) => {
  await page.goto('/gibt-es-nicht/');
  await expect(page.locator('.ph figcaption')).not.toBeEmpty();
});
