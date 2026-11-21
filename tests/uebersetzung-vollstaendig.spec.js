// Stellt sicher, dass die englische Seite vollständig ist: kein deutsches Feld ohne englische Fassung, keine verwaisten englischen Felder,
// keine Platzhalter-Reste und kein deutscher Fließtext auf den englischen Seiten.
// Schlägt dieser Test nach einer deutschen Änderung fehl, fehlt die englische Fassung: Übersetzungs-PR der Action zusammenführen
// (docs/SPRACHEN.md) oder das Feld in content/en/ von Hand ergänzen. Impressum und Datenschutz sind ausgenommen.
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const SKIP = new Set(['meta.json', 'impressum.json', 'datenschutz.json']);
const rd = (p) => JSON.parse(readFileSync(p, 'utf8'));

function pairs() {
  const out = [['src/i18n/de.json', 'src/i18n/en.json'], ['site-config.json', 'content/en/site-config.json']];
  const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.json') && !SKIP.has(e.name)) out.push([p, p.replace('content/de', 'content/en')]); } };
  walk('content/de');
  return out;
}

// Pfade aller englischen Felder, die es im Deutschen nicht gibt (Tippfehler im Schlüssel, gelöschte Felder)
function orphans(de, en, path = '') {
  if (en === null || en === undefined) return [];
  if (Array.isArray(en)) {
    if (!Array.isArray(de)) return [path];
    return en.flatMap((e, i) => {
      if (e === null) return [];
      const d = e && typeof e === 'object' && e.id !== undefined ? de.find((x) => x && x.id === e.id) : de[i];
      return d === undefined ? [path + '[' + (e?.id ?? i) + ']'] : orphans(d, e, path + '[' + (e?.id ?? i) + ']');
    });
  }
  if (en && typeof en === 'object') {
    if (!de || typeof de !== 'object' || Array.isArray(de)) return [path];
    return Object.keys(en).flatMap((k) => (k in de ? orphans(de[k], en[k], path + '.' + k) : [path + '.' + k]));
  }
  return typeof de === typeof en ? [] : [path];
}

test('Jedes deutsche Feld hat eine englische Fassung (Trockenlauf der Übersetzung findet nichts)', () => {
  const out = execFileSync('node', ['scripts/uebersetzen.mjs', '--dry'], { env: { ...process.env, DEEPL_API_KEY: '' } }).toString();
  expect(out, out.slice(0, 1500)).toContain('Zu übersetzen: 0 Felder');
  expect(out).not.toContain('Deutsch geändert');
});

test('Jede englische Datei hat ihr deutsches Gegenstück und keine verwaisten Felder', () => {
  const problems = [];
  for (const [de, en] of pairs()) {
    if (!existsSync(en)) continue;
    if (!existsSync(de)) { problems.push(en + ': keine deutsche Datei'); continue; }
    problems.push(...orphans(rd(de), rd(en)).map((p) => en + ': ' + p));
  }
  expect(problems).toEqual([]);
});

test('Englische Texte: keine Platzhalter-Reste, keine Maschinen-Markierung, Platzhalter {n} stimmen', () => {
  const bad = [];
  const walk = (en, de, file, path = '') => {
    if (typeof en === 'string') {
      if (/\[EN\]/.test(en) || (/\bTODO\b/.test(en) && !/\bTODO\b/.test(String(de)))) bad.push(file + path + ': Rest "' + en.slice(0, 40) + '"');
      const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join();
      if (typeof de === 'string' && ph(de) !== ph(en)) bad.push(file + path + ': Platzhalter passen nicht');
    } else if (Array.isArray(en)) en.forEach((e, i) => e && walk(e, e.id !== undefined ? de?.find?.((x) => x?.id === e.id) : de?.[i], file, path + '[' + i + ']'));
    else if (en && typeof en === 'object') Object.keys(en).forEach((k) => walk(en[k], de?.[k], file, path + '.' + k));
  };
  for (const [de, en] of pairs()) if (existsSync(en)) walk(rd(en), rd(de), en);
  expect(bad).toEqual([]);
});

test.describe('Englische Seiten zeigen keinen deutschen Fließtext', () => {
  test.use({ locale: 'en-GB' });
  // Wörter, die in englischem Text nicht vorkommen. Namen (LümmelBot, Messe Nürnberg) und Impressum/Datenschutz sind ausgenommen.
  const GERMAN = /\b(und|der|die|das|nicht|für|wir|ist|mit|auf|ein|eine|auch|noch|dass|wird|oder|zum|zur|dein|deine|bei|uns)\b/i;
  const pages = ['/', '/team/', '/team/mitglied/?id=merlin', '/projekte/', '/projekte/projekt/?id=luemmelbot', '/projekte/projekt/?id=studica-roboter', '/blog/', '/blog/beitrag/?id=consumenta-2026', '/blog/beitrag/?id=consumenta-2024', '/mitmachen/', '/sponsoren/', '/austausch/', '/kontakt/', '/404.html'];
  for (const url of pages) {
    test(url, async ({ page }) => {
      await page.goto(url);
      await page.waitForLoadState('networkidle');
      const text = await page.locator('body').innerText();
      const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
      // Zeilen mit Eigennamen im Deutschen (GitHub-Namen, Dateinamen) lassen wir zu, die Seiten sind sonst komplett englisch
      const german = lines.filter((l) => GERMAN.test(l) && !/^(Unsere Anleitung|Studica:|Verein der Freunde)/.test(l) && !/\[TODO/.test(l));
      expect(german, 'Deutsche Zeilen auf ' + url).toEqual([]);
    });
  }
});
