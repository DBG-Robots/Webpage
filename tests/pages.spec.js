import { test, expect } from '@playwright/test';
import config from '../site-config.json' with { type: 'json' };

const route = (page, pattern, json) => page.route(pattern, (r) => r.fulfill({ json }));
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test('Textseiten: Mitmachen, Kontakt, Impressum, Datenschutz haben genau eine h1 und Inhalt aus Daten', async ({ page }) => {
  for (const [path, h1] of [['/mitmachen/', 'Mitmachen'], ['/kontakt/', 'Kontakt'], ['/impressum/', 'Impressum'], ['/datenschutz/', 'Datenschutz']]) {
    await page.goto(path);
    await page.waitForSelector('.blocks');
    await expect(page.locator('h1')).toHaveText(h1);
    await expect(page.locator('h1')).toHaveCount(1);
  }
});

test('Mitmachen: Ansprechperson und Kurszeit kommen aus der Startseiten-Quelle', async ({ page }) => {
  await page.goto('/mitmachen/');
  await page.waitForSelector('.facts');
  await expect(page.locator('.facts dd')).toHaveText(['Herr Roth', 'Freitags in der 8. und 9. Stunde (ab 13:55 Uhr), Raum N102']);
});

test('Kontakt: ohne E-Mail Platzhalter, mit E-Mail mailto und Datenschutzhinweis', async ({ page }) => {
  await page.goto('/kontakt/');
  await page.waitForSelector('.blocks');
  await route(page, '**/site-config.json', { ...config, contactEmail: null, social: [] });
  await page.reload();
  await page.waitForSelector('.blocks');
  await expect(page.locator('.blocks a[href^="mailto:"]')).toHaveCount(0);
  await expect(page.locator('.blocks')).toContainText('[TODO: Kontakt-E-Mail]');
  await route(page, '**/site-config.json', { ...config, contactEmail: 'team@example.org', social: [{ label: 'Test-Netz', href: 'https://example.org/t' }] });
  await page.reload();
  await page.waitForSelector('.blocks a.btn');
  await expect(page.locator('.blocks a.btn')).toHaveAttribute('href', 'mailto:team@example.org');
  await expect(page.locator('.social a')).toHaveAttribute('href', 'https://example.org/t');
});

test('Datenschutz und Impressum sind ausgefüllt (kein TODO), Footer verlinkt beide', async ({ page }) => {
  await page.goto('/datenschutz/');
  await page.waitForSelector('.blocks');
  await expect(page.locator('.blocks h2').first()).toHaveText('Verantwortlich');
  await expect(page.locator('.blocks')).toContainText('Wir setzen und verwenden keine Cookies');
  await expect(page.locator('.blocks')).not.toContainText('TODO');
  await page.goto('/impressum/');
  await page.waitForSelector('.blocks');
  await expect(page.locator('.blocks')).toContainText('Albrecht-Dürer-Straße 9-11');
  await expect(page.locator('.blocks')).not.toContainText('TODO');
  await expect(page.locator('site-footer a[href="/impressum/"]')).toBeVisible();
  await expect(page.locator('site-footer a[href="/datenschutz/"]')).toBeVisible();
});

test('Baukasten: neue Seite aus Bausteinen, unbekannte Seite zeigt Hinweis', async ({ page }) => {
  await route(page, '**/content/de/seiten/neu.json', { heading: 'Neue Seite', intro: null, blocks: [
    { type: 'heading', text: 'Kopf' }, { type: 'text', text: 'Eins\n\nZwei' }, { type: 'quote', text: 'Zitat', by: 'Jemand' },
    { type: 'divider' }, { type: 'button', label: 'Los', href: '/x/' }, { type: 'image', src: null, caption: '[Foto: Test]' },
    { type: 'gallery', items: [{ src: null, caption: '[Foto: A]' }] }, { type: 'text', text: 'verborgen', visible: false }] });
  await page.goto('/seite/?id=neu');
  await page.waitForSelector('.blocks');
  await expect(page).toHaveTitle('Neue Seite – DBG-Robots');
  await expect(page.locator('.blocks p')).toHaveCount(4);
  await expect(page.locator('.blocks blockquote')).toHaveCount(1);
  await expect(page.locator('.blocks hr')).toHaveCount(1);
  await expect(page.locator('.blocks .ph')).toHaveCount(2);
  await expect(page.locator('.blocks')).not.toContainText('verborgen');
  await page.goto('/seite/?id=../x');
  await page.waitForSelector('#page a.btn');
  await expect(page.locator('#page h1')).toHaveText('Seite nicht gefunden');
});

test('Team: ohne Einträge Leerzustand, nur Mitglieder mit Einverständnis erscheinen', async ({ page }) => {
  // Erwartete Zahl aus den echten Daten: nur Einträge mit Einverständnis und nicht ausgeblendet
  const ids = (await (await page.request.get('/content/de/team.json')).json()).members;
  const people = await Promise.all(ids.map(async (id) => { const r = await page.request.get(`/content/de/team/${id}.json`); return r.ok() ? r.json() : null; }));
  const shown = people.filter((p) => p && p.consent === true && p.visible !== false).length;
  await page.goto('/team/');
  await page.waitForSelector('.members');
  await expect(page.locator('.members > li')).toHaveCount(shown);
  await expect(page.locator('.team-join a.btn')).toHaveAttribute('href', '/mitmachen/');
  await route(page, '**/content/de/team.json', { heading: 'Team', intro: 'x', empty: 'leer', members: [] });
  await page.reload();
  await page.waitForSelector('.empty');
  await expect(page.locator('.members')).toHaveCount(0);
  await expect(page.locator('.members-free .free-sheet')).toHaveCount(3);
  await route(page, '**/content/de/team.json', { heading: 'Team', intro: 'x', empty: 'leer', members: [
    { name: 'Test A', role: 'Rolle', since: '2024', consent: true, image: { src: null, caption: '[Foto]' } }, { name: 'Test D', consent: true }, { name: 'Test B', consent: false }, { name: 'Test C' }] });
  await page.reload();
  await page.waitForSelector('.members');
  await expect(page.locator('.members > li')).toHaveCount(2);
  await expect(page.locator('.members .tb-name')).toHaveText(['Test A', 'Test D']);
  await expect(page.locator('.members > li').first()).toContainText('seit 2024');
  await expect(page.locator('.members > li').nth(1)).not.toContainText('seit');
});

test('Blog: Leerzustände, Beiträge nach Datum, nur kommende Termine, Beitragsseite', async ({ page }) => {
  await route(page, '**/content/de/blog.json', { posts: [], events: [] });
  await page.goto('/blog/');
  await page.waitForSelector('.blog-grid');
  await expect(page.locator('.posts')).toHaveCount(0);
  await expect(page.locator('.blog-grid .empty')).toHaveCount(2);
  const data = { posts: [
    { id: 'alt', date: '2026-01-01', title: 'Alt', teaser: 't', visible: true, blocks: [{ type: 'text', text: 'Inhalt alt' }] },
    { id: 'neu', date: '2026-06-01', title: 'Neu', visible: true, blocks: [] },
    { id: 'weg', date: '2026-07-01', title: 'Weg', visible: false, blocks: [] }],
  events: [{ date: '2000-01-01', title: 'Vorbei' }, { date: '2999-01-01', title: 'Kommt' }] };
  await page.unroute('**/content/de/blog.json');
  await route(page, '**/content/de/blog.json', data);
  await page.reload();
  await page.waitForSelector('.posts');
  await expect(page.locator('.posts h2')).toHaveText(['Neu', 'Alt']);
  await expect(page.locator('.ladder .rung')).toHaveCount(1);
  await expect(page.locator('.ladder')).toContainText('Kommt');
  await page.goto('/blog/beitrag/?id=alt');
  await page.waitForSelector('.blocks');
  await expect(page.locator('h1')).toHaveText('Alt');
  await expect(page.locator('.blocks')).toContainText('Inhalt alt');
  await page.goto('/blog/beitrag/?id=weg');
  await page.waitForSelector('#page a.btn');
  await expect(page.locator('#page a.btn')).toHaveAttribute('href', '/blog/');
  expect(await noOverflow(page)).toBe(true);
});

test('Blog: lange Wörter in Titel, Teaser, Termin und Baustein laufen nicht über', async ({ page }) => {
  const w = 'Wortohnebruchstelle'.repeat(5);
  const data = { posts: [{ id: 'lang', date: '2026-01-01', title: w, teaser: w, visible: true,
    blocks: [{ type: 'heading', text: w }, { type: 'text', text: w }] }],
  events: [{ date: '2999-01-01', title: w }] };
  await page.goto('/blog/');
  await route(page, '**/content/de/blog.json', data);
  await page.reload();
  await page.waitForSelector('.posts');
  expect(await noOverflow(page)).toBe(true);
  await page.goto('/blog/beitrag/?id=lang');
  await page.waitForSelector('.blocks');
  expect(await noOverflow(page)).toBe(true);
});

test('Mitmachen: Band, Treppe, Schritte, Fakten als Typenschild, Elternfragen aufklappbar', async ({ page }) => {
  await page.goto('/mitmachen/');
  await page.waitForSelector('.blocks');
  await expect(page.locator('.blocks .plan-stage')).toHaveCount(5);
  await expect(page.locator('.blocks .step')).toHaveCount(0);
  await expect(page.locator('.page-grid h1')).toHaveText('Mitmachen');
  await expect(page.locator('.blocks .plan-stage').nth(2)).toContainText('RoboCup (RMRC, SML)');
  await expect(page.locator('.blocks .process-steps li')).toHaveCount(3);
  await expect(page.locator('.blocks .facts.plate')).toBeVisible();
  const first = page.locator('.faq details').first();
  await expect(page.locator('.faq details')).toHaveCount(9);
  await expect(first.locator('div')).toBeHidden();
  await first.locator('summary').click();
  await expect(first.locator('div')).toContainText('ohne Vorwissen');
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
});

test('Kontakt: Typenschild und Wegweiser mit drei Zielen', async ({ page }) => {
  await page.goto('/kontakt/');
  await page.waitForSelector('.blocks');
  await expect(page.locator('.contact-plate')).toBeVisible();
  await expect(page.locator('.signposts a')).toHaveCount(3);
  await expect(page.locator('.signposts a').first()).toHaveAttribute('href', '/sponsoren/');
});

test('Textseiten: ohne "head" schlichter Kopf, Bausteine ohne Daten erzeugen nichts', async ({ page }) => {
  await route(page, '**/content/de/seiten/impressum.json', { heading: 'Impressum', blocks: [{ type: 'steps', items: [] }, { type: 'links', items: [{ label: 'ohne Ziel' }] }, { type: 'faq', items: [] }] });
  await page.goto('/impressum/');
  await page.waitForSelector('.blocks');
  await expect(page.locator('.page-band')).toHaveCount(0);
  await expect(page.locator('.process-steps')).toHaveCount(0);
  await expect(page.locator('.signposts a')).toHaveCount(0);
});

test('Blog: Termine mit großem Datum', async ({ page }) => {
  await route(page, '**/content/de/blog.json', { posts: [], events: [{ date: '2999-03-07', title: 'Wettbewerb' }] });
  await page.goto('/blog/');
  await page.waitForSelector('.ladder');
  await expect(page.locator('.page-head h1')).toBeVisible();
  await expect(page.locator('.page-band')).toHaveCount(0);
  await expect(page.locator('.big-date .day')).toHaveText('7');
});

test('Baukasten: unsichere Links aus Daten werden nicht gerendert', async ({ page }) => {
  await route(page, '**/content/de/seiten/impressum.json', { heading: 'Impressum', blocks: [
    { type: 'button', label: 'Böse', href: 'javascript:alert(1)' },
    { type: 'links', items: [{ label: 'Gut', href: '/kontakt/' }, { label: 'Böse', href: ' JavaScript:alert(1)' }, { label: 'Fremd', href: '//example.org' }, { label: 'Fremd2', href: '/\\example.org' }] }] });
  await page.goto('/impressum/');
  await page.waitForSelector('.blocks');
  await expect(page.locator('.blocks a.btn')).toHaveCount(0);
  await expect(page.locator('.signposts a')).toHaveCount(1);
});

test('Team: Mitglieder nach Bereichen gruppiert, ohne Bereich unter „Weitere“', async ({ page }) => {
  await route(page, '**/content/de/team.json', { heading: 'Team', intro: 'x', empty: 'leer', areas: [{ id: 'software', title: 'Software' }, { id: 'cad', title: 'CAD' }], otherHeading: 'Weitere',
    members: [{ name: 'A', area: 'software', consent: true }, { name: 'B', consent: true }, { name: 'C', area: 'cad', consent: false }] });
  await page.goto('/team/');
  await page.waitForSelector('.team-group');
  await expect(page.locator('.team-group h2')).toHaveText(['Software', 'Weitere']);
  await expect(page.locator('.members-free')).toHaveCount(0);
});

test('Blog: Beitrag rendert Bausteine, Links im Text und die Autorenzeile mit Link zum Steckbrief', async ({ page }) => {
  const post = { id: 'p', date: '2026-01-01', author: 'merlin', title: 'T', visible: true, blocks: [
    { type: 'facts', source: 'eigene', items: [{ label: 'Ort', value: 'Nürnberg' }] },
    { type: 'text', text: 'Eine [Platine](https://example.org/x) und [böse](javascript:alert(1)).' },
    { type: 'gallery', items: [{ src: null, alt: '', caption: 'a' }, { src: null, alt: '', caption: 'b' }] }] };
  await route(page, '**/content/de/blog.json', { posts: [post], events: [] });
  await route(page, '**/content/de/team/merlin.json', { name: 'Merlin', consent: true });
  await page.goto('/blog/beitrag/?id=p');
  await page.waitForSelector('.blocks');
  await expect(page.locator('.blocks .facts')).toContainText('Nürnberg');
  await expect(page.locator('.blocks .gallery li')).toHaveCount(2);
  await expect(page.locator('.blocks p a')).toHaveCount(1);
  await expect(page.locator('.blocks p a')).toHaveAttribute('href', 'https://example.org/x');
  await expect(page.locator('.blocks p').nth(0)).toContainText('[böse](javascript:alert(1))');
  await expect(page.locator('.byline')).toHaveText('Von Merlin');
  await expect(page.locator('.byline a')).toHaveAttribute('href', '/team/mitglied/?id=merlin');
});

test('Blog: ohne Einverständnis erscheint keine Autorenzeile', async ({ page }) => {
  await route(page, '**/content/de/blog.json', { posts: [{ id: 'p', date: '2026-01-01', author: 'merlin', title: 'T', visible: true, blocks: [] }], events: [] });
  await route(page, '**/content/de/team/merlin.json', { name: 'Merlin', consent: false });
  await page.goto('/blog/beitrag/?id=p');
  await page.waitForSelector('h1');
  await expect(page.locator('h1')).toHaveText('T');
  await expect(page.locator('.byline')).toHaveCount(0);
});

test('Blog: Termin-Leiter gruppiert nach Monat, nächster Termin hervorgehoben, Navigation zeigt Neuigkeiten', async ({ page }) => {
  const iso = (days) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
  await route(page, '**/content/de/blog.json', { posts: [], events: [
    { date: iso(400), title: 'Spät' }, { date: iso(-2), title: 'Vorbei' }, { date: iso(3), title: 'Bald', time: '14 Uhr', place: 'Raum 1' }, { date: iso(4), title: 'Danach' }] });
  await page.goto('/blog/');
  await page.waitForSelector('.ladder');
  await expect(page.locator('.ladder .rung')).toHaveCount(3);
  await expect(page.locator('.ladder .rung strong')).toHaveText(['Bald', 'Danach', 'Spät']);
  await expect(page.locator('.rung.is-next')).toContainText('Nächster Termin');
  await expect(page.locator('.rung.is-next')).toContainText('in 3 Tagen');
  await expect(page.locator('.rung.is-next')).toContainText('14 Uhr, Raum 1');
  expect(await page.locator('.ladder-month').count()).toBeGreaterThanOrEqual(2);
  await expect(page.locator('.nav-list a[aria-current="page"]')).toHaveText('Neuigkeiten');
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
});

// Steckbriefe: Daten pro Person in content/de/team/<kennung>.json, Kennungen in team.json
const profileData = (over = {}) => ({ name: 'Anna', role: 'Software', since: '2023', area: '', consent: true, visible: true, image: { src: null, caption: '[Foto]' }, bio: 'Erster Absatz.\n\nZweiter Absatz.', built: 'Einen Roboter.', ...over });
async function withProfiles(page, people) {
  await route(page, '**/content/de/team.json', { heading: 'Team', intro: 'x', empty: 'leer', members: Object.keys(people) });
  for (const [id, data] of Object.entries(people)) await route(page, `**/content/de/team/${id}.json`, data);
}

test('Team: nur Personen mit Text bekommen einen Link, fehlende Dateien werden übersprungen', async ({ page }) => {
  await withProfiles(page, { anna: profileData(), ben: profileData({ name: 'Ben', bio: '', built: '' }) });
  await page.goto('/team/');
  await page.waitForSelector('.members');
  await expect(page.locator('.members > li')).toHaveCount(2);
  await expect(page.locator('.members .tb-name a')).toHaveCount(1);
  await expect(page.locator('.members .tb-name a')).toHaveAttribute('href', '/team/mitglied/?id=anna');
  await route(page, '**/content/de/team.json', { heading: 'Team', intro: 'x', empty: 'leer', members: ['anna', 'gibtsnicht'] });
  await page.reload();
  await page.waitForSelector('.members');
  await expect(page.locator('.members > li')).toHaveCount(1);
});

test('Steckbrief: Name, Rolle, seit, Absätze, Zurück-Link, Titel', async ({ page }) => {
  await withProfiles(page, { anna: profileData() });
  await page.goto('/team/mitglied/?id=anna');
  await page.waitForSelector('.profile');
  await expect(page.locator('h1')).toHaveText('Anna');
  await expect(page.locator('.profile-facts')).toHaveText('Software · seit 2023');
  await expect(page.locator('.profile-text section').first().locator('p')).toHaveCount(2);
  await expect(page.locator('.profile-text h2')).toHaveText(['Über mich', 'Was ich gebaut habe']);
  await expect(page.locator('.profile-text a.btn')).toHaveAttribute('href', '/team/');
  await expect(page).toHaveTitle('Anna – DBG-Robots');
});

test('Steckbrief: ohne Einverständnis, unsichtbar oder unbekannt gibt es nur den Hinweis', async ({ page }) => {
  await withProfiles(page, { anna: profileData({ consent: false }), ben: profileData({ name: 'Ben', visible: false }) });
  for (const id of ['anna', 'ben', 'unbekannt', '']) {
    await page.goto(`/team/mitglied/?id=${id}`);
    await page.waitForSelector('#page h1');
    await expect(page.locator('#page h1')).toHaveText('Diesen Steckbrief gibt es nicht');
    await expect(page.locator('.profile')).toHaveCount(0);
  }
});

test('Steckbrief: weitere Abschnitte mit Text und Bild, Link auch ohne Über-mich-Text', async ({ page }) => {
  const sections = [{ heading: 'W-Seminar', text: 'Erster.\n\nZweiter.', image: { src: '/assets/img/site/austausch-rescue-roboter-hilft-luemmelbot.webp', alt: 'Roboter', caption: 'Mein Roboter' } }, { heading: 'Nur Bild', text: '', image: { src: '/assets/img/site/austausch-rescue-roboter-hilft-luemmelbot.webp', alt: '' } }, { heading: '', text: 'ohne Überschrift' }];
  await withProfiles(page, { anna: profileData({ bio: '', built: '', sections }) });
  await page.goto('/team/');
  await page.waitForSelector('.members');
  await expect(page.locator('.members .tb-name a')).toHaveCount(1);
  await page.goto('/team/mitglied/?id=anna');
  await page.waitForSelector('.profile');
  await expect(page.locator('.profile-text h2')).toHaveText(['W-Seminar', 'Nur Bild']);
  await expect(page.locator('.profile-text section').first().locator('p')).toHaveCount(2);
  await expect(page.locator('.profile-fig')).toHaveCount(2);
  await expect(page.locator('.profile-fig figcaption')).toHaveText('Mein Roboter');
});
