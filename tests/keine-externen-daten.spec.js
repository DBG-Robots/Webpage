// Datenschutz-Test: Die öffentliche Seite darf keine Daten an fremde Server schicken.
// Grund: Datenschutzerklärung (content/de/seiten/datenschutz.json) sagt „keine externen Skripte, keine Schriften
// von Drittanbietern, kein Tracking“. Dieser Test sorgt dafür, dass das auch stimmt, selbst wenn eine Demo
// (npm run demos) oder ein neuer Baustein ungewollt etwas nachlädt.
// Nicht geprüft: /admin/ (nur Redaktion, nutzt bewusst GitHub, Cloudflare und Google Fonts, siehe tests/admin.spec.js).
import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const demos = read('demos/demos.json').items.filter((d) => existsSync(join('demos', d.id)));
const projects = read('content/de/projekte.json').items.map((p) => p.id);
const pages = existsSync('content/de/seiten') ? readdirSync('content/de/seiten').map((f) => f.replace('.json', '')) : [];

const paths = [
  '/', '/gibt-es-nicht/', '/sponsoren/', '/projekte/', '/mitmachen/', '/austausch/', '/kontakt/', '/impressum/',
  '/datenschutz/', '/team/', '/blog/', '/ausprobieren/', '/styleguide/',
  ...projects.map((id) => `/projekte/projekt/?id=${id}`),
  ...pages.map((id) => `/seite/?id=${id}`),
  ...demos.map((d) => `/ausprobieren/demo/?id=${d.id}`),
  ...demos.map((d) => d.path),
];

for (const path of [...new Set(paths)]) {
  test(`${path}: keine Anfrage an fremde Server`, async ({ page, baseURL }) => {
    const own = new URL(baseURL).origin;
    const fremd = [];
    page.on('request', (r) => {
      const url = r.url();
      if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('about:')) return;
      if (BESTENLISTE.test(url) && path.includes('pacman')) return;
      if (new URL(url).origin !== own) fremd.push(`${r.method()} ${url}`);
    });
    page.on('websocket', (ws) => fremd.push(`WebSocket ${ws.url()}`));
    await page.goto(path, { waitUntil: 'networkidle' });
    // Demos laden manchmal erst nach dem Start nach (Bestenliste, Karten): kurz warten und etwas anstoßen
    await page.waitForTimeout(1500);
    await page.keyboard.press('Space');
    await page.waitForTimeout(500);
    expect(fremd, `Fremde Anfragen auf ${path}`).toEqual([]);
  });
}

// Zusätzlich der Quelltext: findet auch Aufrufe, die erst nach einer Aktion passieren (z. B. Punktestand abschicken).
// Erlaubt sind nur Adressen, die nichts laden (XML-Namensraum) oder in der Liste unten stehen und begründet sind.
// Einzige Ausnahme für Anfragen: die Bestenliste der Pacman-Demo (Entscheidung Projektleitung, 29.11.2026).
// Achtung: Die Datenschutzerklärung erwähnt sie noch nicht, das muss vor der Veröffentlichung ergänzt werden.
const BESTENLISTE = /^https:\/\/minigame-leaderboard\.ortnermerlin\.workers\.dev\/scores(\?mode=[a-z-]+)?$/;

const ERLAUBT = [
  BESTENLISTE,
  /^https?:\/\/www\.w3\.org\//, // XML-/SVG-Namensräume, laden nichts
  /^https:\/\/github\.com\/cprosche\/mulberry32$/, // nur Quellenangabe im Kommentar (lidar-sim), wird nicht geladen
];
const AUSGESCHLOSSEN = new Set(['playwright.config.js', 'node_modules', 'admin', 'tests', 'docs', 'scripts', '.github', '.git', 'test-results', '.playwright-mcp', 'playwright-report', 'tools']);

function dateien(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (AUSGESCHLOSSEN.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) dateien(p, out);
    else if (/\.(js|mjs|css|html)$/.test(name)) out.push(p);
  }
  return out;
}

test('Quelltext der öffentlichen Seite enthält keine fremden Adressen', () => {
  const funde = [];
  for (const datei of dateien('.')) {
    const text = readFileSync(datei, 'utf8');
    for (const m of text.matchAll(/https?:\/\/[a-z0-9][^\s'"`)<>\\]*/gi)) {
      if (ERLAUBT.some((re) => re.test(m[0]))) continue;
      funde.push(`${relative('.', datei)}: ${m[0]}`);
    }
  }
  expect(funde, 'Fremde Adressen im Code. Wenn bewusst und mit Datenschutz-Text abgedeckt, in ERLAUBT eintragen.').toEqual([]);
});
