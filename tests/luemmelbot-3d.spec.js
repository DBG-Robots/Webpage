import { test, expect } from '@playwright/test';
test.setTimeout(120000);
test('3D-Ansicht lädt und lässt sich ziehen', async ({ page, baseURL }) => {
  const fremd = []; const fehler = [];
  page.on('request', (r) => { if (!r.url().startsWith('data:') && !r.url().startsWith('blob:') && new URL(r.url()).origin !== new URL(baseURL).origin) fremd.push(r.url()); });
  page.on('pageerror', (e) => fehler.push(String(e)));
  await page.goto('/assets/3d/luemmelbot-sichtfeld.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  const c = page.locator('canvas').first(); await expect(c).toBeVisible();
  const before = await c.screenshot();
  const b = await c.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 200, b.y + b.height / 2 + 40, { steps: 10 }); await page.mouse.up();
  await page.waitForTimeout(500);
  const after = await c.screenshot();
  expect(Buffer.compare(before, after)).not.toBe(0);
  expect(fremd).toEqual([]); expect(fehler).toEqual([]);
});
