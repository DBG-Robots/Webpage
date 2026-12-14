import { test, expect } from '@playwright/test';
// Die Szene rendert im Test-Browser ohne Grafikkarte nur wenige Bilder pro Minute: kleines Fenster, viel Zeit,
// und ohne Auto-Drehung (reduzierte Bewegung), damit nur das Ziehen das Bild ändert.
test.setTimeout(300000);
test.use({ viewport: { width: 480, height: 640 }, reducedMotion: 'reduce' });
test('3D-Modell auf der LümmelBot-Seite lädt erst per Knopf und lässt sich ziehen', async ({ page, baseURL }) => {
  const fremd = []; const fehler = []; const geladen = [];
  page.on('request', (r) => {
    const url = r.url();
    if (url.includes('/assets/3d/')) geladen.push(url);
    if (!url.startsWith('data:') && !url.startsWith('blob:') && new URL(url).origin !== new URL(baseURL).origin) fremd.push(url);
  });
  page.on('pageerror', (e) => fehler.push(String(e)));
  await page.goto('/projekte/projekt/?id=luemmelbot', { waitUntil: 'networkidle' });
  const knopf = page.locator('.model3d-frame .btn');
  await expect(knopf).toBeVisible();
  expect(geladen, 'Die Szene darf erst nach dem Klick laden').toEqual([]);
  await knopf.click();
  const frame = page.frameLocator('.model3d-frame iframe');
  const c = frame.locator('canvas').first();
  await expect(c).toBeVisible({ timeout: 120000 });
  await page.waitForTimeout(3000);
  const before = await c.screenshot({ timeout: 120000 });
  const b = await c.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 150, b.y + b.height / 2 + 30, { steps: 10 }); await page.mouse.up();
  await page.waitForTimeout(1500);
  const after = await c.screenshot({ timeout: 120000 });
  expect(Buffer.compare(before, after)).not.toBe(0);
  expect(fremd).toEqual([]); expect(fehler).toEqual([]);
});
