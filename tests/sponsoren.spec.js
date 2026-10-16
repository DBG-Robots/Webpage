import { test, expect } from '@playwright/test';
import config from '../site-config.json' with { type: 'json' };

const withConfig = (page, patch) => page.route('**/site-config.json', (route) => route.fulfill({ json: { ...config, ...patch } }));

test('Seite zeigt Warum, Angebot, Ablauf und Kontakt, ohne Pakete und Preise', async ({ page }) => {
  await page.goto('/sponsoren/');
  await page.waitForSelector('.sponsor-grid');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('.block')).toHaveCount(3);
  await expect(page.locator('.contact-card')).toBeVisible();
  const body = (await page.locator('main').innerText()).toLowerCase();
  for (const word of ['paket', 'preis', '€', 'euro']) expect(body).not.toContain(word);
});

test('Ohne Kontakt-E-Mail: Platzhalter statt totem Link', async ({ page }) => {
  await page.goto('/sponsoren/');
  await page.waitForSelector('.contact-card');
  await expect(page.locator('.contact-card .mail')).toHaveText('[TODO: Kontakt-E-Mail]');
  await expect(page.locator('.contact-card a[href^="mailto:"]')).toHaveCount(0);
});

test('Mit Kontakt-E-Mail: mailto-Button und Datenschutzlink', async ({ page }) => {
  await withConfig(page, { contactEmail: 'team@example.org' });
  await page.goto('/sponsoren/');
  await page.waitForSelector('.contact-card');
  await expect(page.locator('.contact-card a.btn')).toHaveAttribute('href', 'mailto:team@example.org');
  await expect(page.locator('.contact-card a[href="/datenschutz/"]')).toBeVisible();
});

test('Logo-Wall: Leerzustand und Einträge aus den Daten', async ({ page }) => {
  await page.goto('/sponsoren/');
  await page.waitForSelector('.wall-section');
  await expect(page.locator('.wall-section .empty')).toBeVisible();
  await page.route('**/content/de/sponsoren.json', (route) => route.fulfill({ json: [{ name: 'Test-Sponsor', logo: '/assets/img/x.svg', href: 'https://example.org', visible: true }, { name: 'Versteckt', logo: '/y.svg', visible: false }] }));
  await page.reload();
  await page.waitForSelector('.wall');
  await expect(page.locator('.wall li')).toHaveCount(1);
  await expect(page.locator('.wall img')).toHaveAttribute('alt', 'Test-Sponsor');
});

test('Navigation markiert Sponsoren als aktuelle Seite', async ({ page }) => {
  await page.goto('/sponsoren/');
  const toggle = page.locator('.nav-toggle');
  if (await toggle.isVisible()) await toggle.click();
  await expect(page.locator('.nav-list a[aria-current="page"]')).toHaveText('Sponsoren');
});
