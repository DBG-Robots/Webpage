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

test('Kennzahlen kommen aus den Einstellungen, keine Sticker ohne Eintrag', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#about');
  await expect(page.locator('.datasheet dd')).toHaveText(['19', '4', '20', '2']);
  await expect(page.locator('#hero h1')).toHaveText('Robotik-Wahlfach am Dietrich-Bonhoeffer-Gymnasium');
  await expect(page.locator('.sticker')).toHaveCount(0);
});

test('Leerzustand: keine Beiträge, kein Termin, keine Sponsorenlogos', async ({ page }) => {
  await withBlog(page, { posts: [], events: [] });
  await page.goto('/');
  await page.waitForSelector('#news');
  await expect(page.locator('#news .empty')).toBeVisible();
  await expect(page.locator('.event')).toHaveCount(0);
  await expect(page.locator('.logos img')).toHaveCount(0);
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
  await expect(page.locator('.logos li:not(.slot)')).toHaveCount(1);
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

const withHome = async (page, patch) => {
  const res = await page.request.get('/content/de/startseite.json');
  const data = await res.json();
  await page.route('**/content/de/startseite.json', (route) => route.fulfill({ json: { ...data, ...patch(data) } }));
};

test('Treppe: fünf Stufen, Stufe 4 verzweigt, Wettbewerbe mit Ligen', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#path');
  await expect(page.locator('#path .step')).toHaveCount(5);
  await expect(page.locator('#path .step').nth(3).locator('.branch')).toHaveCount(3);
  await expect(page.locator('#path .competition')).toHaveCount(2);
  await expect(page.locator('#path .competition').nth(1)).toContainText('RMRC');
  await expect(page.locator('#path .competition').first()).toContainText('Stufe 1–2');
  await expect(page.locator('#path a.more')).toHaveCount(0); // Mitmachen hat Hero-Button und Abschnitt unten, kein dritter Link
});

test('Treppe ohne Wettbewerbe und mit langen Titeln läuft nicht über', async ({ page }) => {
  const long = 'Robotikwerkstattarbeitsgruppe'.repeat(3);
  await withHome(page, (d) => ({ path: { ...d.path, competitions: [], steps: d.path.steps.map((s) => ({ ...s, title: long })) } }));
  await page.goto('/');
  await page.waitForSelector('#path');
  await expect(page.locator('#path .competitions')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
});

test('Projekte als Zeichnungsblätter, Hero führt zu Mitmachen', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#projects');
  await expect(page.locator('#projects .sheet-no').first()).toHaveText(/^Blatt 1 \/ \d+$/);
  await expect(page.locator('#projects .titleblock').first()).toContainText('Jahr'); // Rev. erscheint nur, wenn eingetragen (projekte.spec.js)
  await expect(page.locator('#projects .terminal')).toHaveCount(0);
  await expect(page.locator('#hero a.btn-ghost')).toHaveAttribute('href', '/mitmachen/');
});

test('Treppe: Klick auf eine Stufe öffnet Details, zweiter Klick und Escape schließen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // die Stufe rückt nach vorne; ohne Animation klickt der Test nicht ins Gleiten
  await page.goto('/');
  await page.waitForSelector('#path');
  const step = page.locator('#path .step').nth(2);
  const btn = step.locator('.step-toggle');
  await expect(btn).toHaveAttribute('aria-expanded', 'false');
  await step.locator('h3').click();
  await expect(btn).toHaveAttribute('aria-expanded', 'true');
  const panel = page.locator('#path-panel');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('Teil des großen Teams');
  await expect(panel).toContainText('RoboCup (RMRC, SML)');
  await panel.locator('dd').first().click();
  await expect(panel).toBeVisible();
  await btn.click();
  await expect(panel).toBeHidden();
  await btn.focus();
  await page.keyboard.press('Enter');
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(btn).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
});

test('Treppe: Stufen ohne Details haben keinen Button', async ({ page }) => {
  await withHome(page, (d) => ({ path: { ...d.path, steps: d.path.steps.map((s) => ({ ...s, details: { who: '', doing: '', learn: '' } })) } }));
  await page.goto('/');
  await page.waitForSelector('#path');
  await expect(page.locator('#path .step-toggle')).toHaveCount(0);
});

test('Treppe: andere Stufe öffnen schließt die erste, Fokus-Rahmen sichtbar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.waitForSelector('#path');
  const steps = page.locator('#path .step');
  await steps.nth(2).locator('h3').click();
  await steps.nth(4).locator('h3').click();
  await expect(steps.nth(4).locator('.step-toggle')).toHaveAttribute('aria-expanded', 'true');
  await expect(steps.nth(2).locator('.step-toggle')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#path-panel')).toContainText('Oberstufe');
  await steps.nth(0).locator('.step-toggle').focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  const outline = await steps.nth(0).locator('.step-toggle').evaluate((n) => getComputedStyle(n).outlineStyle);
  expect(outline).toBe('solid');
});

// Wischbereiche: Bedienleiste nur, wenn der Inhalt überläuft (Handy), am Computer unsichtbar
test('Treppe und Roboter: auf dem Handy zum Wischen mit Hinweis, Zähler und Knöpfen', async ({ page }, info) => {
  await page.goto('/');
  await page.waitForSelector('#path .swipe');
  const bar = page.locator('#path .swipe-bar');
  const wide = (info.project.use.viewport?.width || 0) >= 896;
  if (wide) {
    await expect(bar).toBeHidden();
    await expect(page.locator('#projects .swipe-bar')).toBeHidden();
    return;
  }
  await expect(bar).toBeVisible();
  await expect(bar).toContainText('Wischen');
  const count = page.locator('#path .swipe-count');
  await expect(count).toHaveText('Stufe 1 von 5');
  await expect(bar.getByRole('button', { name: 'Vorherige' })).toBeDisabled();
  await bar.getByRole('button', { name: 'Nächste' }).click();
  await expect(count).toHaveText('Stufe 2 von 5');
  // Details erscheinen unter dem Wischbereich, nicht in der Stufe
  await page.locator('#path .step').nth(0).locator('.step-toggle').click();
  await expect(page.locator('#path .step #path-panel')).toHaveCount(0);
  await expect(page.locator('#path-panel')).toBeVisible();
  // Tastatur: Bereich ist fokussierbar und hat einen Namen
  await expect(page.locator('#path .swipe-track')).toHaveAttribute('tabindex', '0');
  await expect(page.locator('#path .swipe-track')).toHaveAttribute('aria-label', /Stufen/);
  if ((info.project.use.viewport?.width || 0) < 768) {
    await expect(page.locator('#projects .swipe-count')).toHaveText(/^Roboter 1 von \d+$/);
    await expect(page.locator('#projects .sheet-teaser').first()).toBeHidden();
  }
  await expect(page.locator('#projects .projects-all a')).toHaveAttribute('href', '/projekte/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
});

test('Über uns: Kurzfassung mit aufklappbarem ganzen Text, ohne Kurzfassung wie bisher', async ({ page }) => {
  await withHome(page, (d) => ({ about: { heading: 'Über uns', short: 'Kurz.', text: 'Ganz lang.' } }));
  await page.goto('/');
  await page.waitForSelector('#about');
  await expect(page.locator('#about .about-short')).toHaveText('Kurz.');
  await expect(page.locator('#about details p')).toBeHidden();
  await page.locator('#about summary').click();
  await expect(page.locator('#about details p')).toHaveText('Ganz lang.');
  await withHome(page, (d) => ({ about: { heading: 'Über uns', short: '', text: 'Ganz lang.' } }));
  await page.reload();
  await page.waitForSelector('#about');
  await expect(page.locator('#about details')).toHaveCount(0);
  await expect(page.locator('#about .about-text p')).toHaveText('Ganz lang.');
});

test('Startseite: Unterstützen nur einmal oben (Header-Button verborgen, solange der Hero da ist)', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#hero .actions .btn');
  await expect(page.locator('site-header .btn')).toBeHidden();
  await expect(page.locator('#hero .actions .btn').first()).toBeVisible();
  await page.goto('/team/');
  await expect(page.locator('site-header .btn')).toBeVisible();
});

test('Treppe: nach dem Schließen der Details ist die Treppe wieder im Bild', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.waitForSelector('#path');
  const step = page.locator('#path .step').nth(4);
  await step.locator('.step-toggle').click();
  const panel = page.locator('#path-panel');
  await expect(panel).toBeVisible();
  await panel.scrollIntoViewIfNeeded();
  await page.evaluate(() => scrollBy(0, 300)); // wie beim Lesen weiter nach unten
  await panel.locator('.step-close').click();
  await expect(panel).toBeHidden();
  await expect(step.locator('.step-toggle')).toBeFocused();
  const top = await page.locator('#path .stairs').evaluate((n) => n.getBoundingClientRect().top);
  const vh = await page.evaluate(() => innerHeight);
  expect(top).toBeGreaterThanOrEqual(-1);
  expect(top).toBeLessThan(vh);
});

test('Treppe (Handy): offenes Infofeld folgt beim Wechseln der Stufe per Pfeil', async ({ page }, info) => {
  test.skip((info.project.use.viewport?.width || 0) >= 896, 'nur mit Wischbereich');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.waitForSelector('#path .swipe');
  await page.locator('#path .step').nth(0).locator('.step-toggle').click();
  const panel = page.locator('#path-panel');
  await expect(panel).toContainText('LEGO-Robotik');
  await page.locator('#path .swipe-bar').getByRole('button', { name: 'Nächste' }).click();
  await expect(page.locator('#path .swipe-count')).toHaveText('Stufe 2 von 5');
  await expect(panel).toContainText('Fortgeschrittene Robotik');
  await expect(page.locator('#path .step').nth(1).locator('.step-toggle')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#path .step').nth(0).locator('.step-toggle')).toHaveAttribute('aria-expanded', 'false');
});

test('Werkbank: Laufzettel mit Aufgaben, Projekt-Link einmal pro Projekt, Erledigtes abgehakt', async ({ page }) => {
  await withHome(page, (d) => ({ workbench: { ...d.workbench, date: iso(0), items: [
    { project: 'SML-Roboter', projectId: 'sml-roboter', task: 'Motorhalterung neu drucken', done: true },
    { project: 'SML-Roboter', projectId: 'sml-roboter', task: 'Grundplatte neu designen' },
    { project: 'LümmelBot', task: 'Räder tauschen' },
  ] } }));
  await page.goto('/');
  await expect(page.locator('#workbench .ticket-list li')).toHaveCount(3);
  await expect(page.locator('#workbench .ticket-proj')).toHaveText(['SML-Roboter', 'LümmelBot']);
  await expect(page.locator('#workbench .ticket-proj a')).toHaveAttribute('href', '/projekte/projekt/?id=sml-roboter');
  await expect(page.locator('#workbench li.is-done')).toHaveCount(1);
  await expect(page.locator('#workbench li.is-done')).toContainText('erledigt');
});

test('Werkbank: veralteter Stand und leere Liste blenden den Abschnitt aus', async ({ page }) => {
  await withHome(page, (d) => ({ workbench: { ...d.workbench, date: iso(-90), hideAfterDays: 60 } }));
  await page.goto('/');
  await page.waitForSelector('#path');
  await expect(page.locator('#workbench')).toHaveCount(0);
  await page.unrouteAll();
  await withHome(page, (d) => ({ workbench: { ...d.workbench, date: iso(0), items: [] } }));
  await page.reload();
  await page.waitForSelector('#path');
  await expect(page.locator('#workbench')).toHaveCount(0);
});

test('Treppe: Markierung an Stufe 1, freie Plätze bei den Sponsoren', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.step').first().locator('.step-start')).toHaveText('Du startest hier');
  await expect(page.locator('.step-start')).toHaveCount(1);
  await expect(page.locator('#sponsors .slot').first()).toBeVisible();
  await expect(page.locator('#sponsors .slot').first()).toHaveAttribute('aria-hidden', 'true');
});

test('Footer: Logo und Revision aus Git', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('site-footer .footer-logo svg')).toBeVisible();
  await expect(page.locator('site-footer .footer-rev')).toHaveText(/^Rev\. \d+ · Stand \d{2}\.\d{2}\.\d{4}$/);
});

test('Footer: ohne version.json bleibt die Revisionszeile leer', async ({ page }) => {
  await page.route('**/version.json', (route) => route.fulfill({ status: 404, body: '' }));
  await page.goto('/');
  await expect(page.locator('site-footer .footer-logo')).toBeVisible();
  await expect(page.locator('site-footer .footer-rev')).toBeEmpty();
  await expect(page.locator('site-footer .footer-rev')).toBeHidden();
});
