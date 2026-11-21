#!/usr/bin/env node
// Übersetzt fehlende oder veraltete englische Felder mit DeepL (API Free reicht, 500.000 Zeichen im Monat).
// Deutsche Quelle: content/de/, src/i18n/de.json, site-config.json (nur Menü und Beschriftungen).
// Ergebnis: content/en/ und src/i18n/en.json, gleicher Aufbau, nur übersetzte Felder (siehe docs/SPRACHEN.md).
//
//   node scripts/uebersetzen.mjs            übersetzen (braucht DEEPL_API_KEY)
//   node scripts/uebersetzen.mjs --dry      nur zeigen, was übersetzt würde (kein Schlüssel, kein Netz)
//   Optionen: --root <Ordner>  --bericht <Datei.md>  --max <Zeichen>
//   Umgebung: DEEPL_API_KEY, DEEPL_MAX_CHARS (Standard 50000 pro Lauf), DEEPL_API_URL (nur für Tests)
//
// Kontext: DeepL bekommt pro Datei einen Kontexttext (nicht berechnet) und ein Glossar aus docs/glossar-de-en.json.
// Von Hand übersetzte Felder werden nie überschrieben. Das Merkmal dafür steht in content/en/_stand.json.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, appendFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const ROOT = resolve(opt('--root', join(dirname(fileURLToPath(import.meta.url)), '..')));
const DRY = args.includes('--dry');
const REPORT = opt('--bericht', '');
const KEY = process.env.DEEPL_API_KEY || '';
const API = (process.env.DEEPL_API_URL || (KEY.endsWith(':fx') ? 'https://api-free.deepl.com' : 'https://api.deepl.com')).replace(/\/$/, '');
const MAX = Number(opt('--max', process.env.DEEPL_MAX_CHARS || 50000));

// ---------- Was wird übersetzt? ----------
const SKIP_FILES = new Set(['meta.json', 'impressum.json', 'datenschutz.json', 'sponsoren.json']); // Rechtstexte nur von Hand, Namen bleiben
const SKIP_KEYS = new Set(['id', 'src', 'href', 'projectId', 'group', 'author', 'type', 'source', 'area', 'status', 'operational', 'head', 'preset', 'vivid',
  'accentColor', 'teamName', 'contactEmail', 'name', 'logo', 'logoLight', 'logoDark', 'favicon', 'footerLogo', 'ogImage', 'members', 'leagues', 'key', 'file',
  'since', 'year', 'date', 'updated', 'version', 'percent', 'from', 'to', 'consent', 'visible', 'styleguide', 'privacyHref', 'todoText', 'todoValue', 'emailMissing']);
// site-config.json: nur Beschriftungen von Menü, Footer-Links, Kennzahlen
const CONFIG_OK = /^(navigation|footerLinks|stats)\.\d+\.label$|^slogan$/;

const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const readOpt = (p) => (existsSync(join(ROOT, p)) ? read(p) : null);
const sha = (s) => createHash('sha1').update(s).digest('hex').slice(0, 12);

function listSources() {
  const out = [];
  if (existsSync(join(ROOT, 'src/i18n/de.json'))) out.push({ de: 'src/i18n/de.json', en: 'src/i18n/en.json' });
  if (existsSync(join(ROOT, 'site-config.json'))) out.push({ de: 'site-config.json', en: 'content/en/site-config.json', config: true });
  const walk = (dir) => {
    if (!existsSync(join(ROOT, dir))) return;
    for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = dir + '/' + e.name;
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.json') && !SKIP_FILES.has(e.name)) out.push({ de: p, en: p.replace('content/de/', 'content/en/') });
    }
  };
  walk('content/de');
  return out;
}

const translatable = (s) => /\p{L}{2,}/u.test(s) && !/^(\/|https?:|mailto:|#)/.test(s) && !/\[TODO/.test(s) && !/^\[(Foto|Platzhalter)/.test(s);

// Segmente eines Pfads: Schlüssel (string) oder Listenelement { i, id? }
const segKey = (s) => (typeof s === 'string' ? s : s.id !== undefined ? '#' + s.id : String(s.i));
const pathKey = (segs) => segs.map(segKey).join('.');

// Geht Deutsch und Englisch gleichzeitig durch und sammelt Felder, die übersetzt werden müssen
function collect(de, en, segs, src, tasks, held) {
  if (typeof de === 'string') {
    const dotted = pathKey(segs);
    if (!translatable(de)) return;
    if (src.config && !CONFIG_OK.test(dotted.replace(/#[^.]+/g, '0'))) return;
    const has = typeof en === 'string' && en !== '';
    tasks.push({ src, segs, text: de, has, key: src.de + '|' + dotted });
    return;
  }
  if (Array.isArray(de)) {
    de.forEach((d, i) => {
      const id = d && typeof d === 'object' ? d.id : undefined;
      const e = id !== undefined ? (Array.isArray(en) ? en.find((x) => x && x.id === id) : undefined) : (Array.isArray(en) ? en[i] : undefined);
      collect(d, e, [...segs, { i, id }], src, tasks, held);
    });
    return;
  }
  if (de && typeof de === 'object') {
    for (const [k, v] of Object.entries(de)) {
      if (SKIP_KEYS.has(k)) continue;
      collect(v, en && typeof en === 'object' ? en[k] : undefined, [...segs, k], src, tasks, held);
    }
  }
}

// Wert an den Pfad in den englischen Baum schreiben (fehlende Teile werden angelegt, Listen mit null aufgefüllt)
function setIn(en, de, segs, value) {
  let cd = de, ce = en;
  segs.forEach((s, n) => {
    const last = n === segs.length - 1;
    if (typeof s === 'string') {
      if (last) { ce[s] = value; return; }
      const nextIsList = typeof segs[n + 1] === 'object';
      if (ce[s] === undefined || ce[s] === null) ce[s] = nextIsList ? [] : {};
      cd = cd[s]; ce = ce[s];
    } else {
      let idx;
      if (s.id !== undefined) {
        idx = ce.findIndex((x) => x && x.id === s.id);
        if (idx < 0) { ce.push({ id: s.id }); idx = ce.length - 1; }
      } else {
        while (ce.length <= s.i) ce.push(null);
        idx = s.i;
      }
      if (last) { ce[idx] = value; return; }
      if (ce[idx] === null || ce[idx] === undefined) ce[idx] = typeof segs[n + 1] === 'object' ? [] : (s.id !== undefined ? { id: s.id } : {});
      cd = cd[s.i]; ce = ce[idx];
    }
  });
}

// ---------- DeepL ----------
const xmlEsc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const xmlUnesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
// {n} und {date} sind Platzhalter der Seite und dürfen nicht übersetzt werden
const wrap = (s) => xmlEsc(s).replace(/\{(\w+)\}/g, '<x>{$1}</x>');
const unwrap = (s) => xmlUnesc(s.replace(/<x>(\{\w+\})<\/x>/g, '$1'));

async function deepl(path, { method = 'POST', body } = {}) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(API + path, {
      method,
      headers: { Authorization: 'DeepL-Auth-Key ' + KEY, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 456) throw new Error('DeepL: Kontingent für diesen Monat aufgebraucht (456).');
    if ((res.status === 429 || res.status >= 500) && attempt < 4) { await new Promise((r) => setTimeout(r, 1500 * attempt)); continue; }
    if (!res.ok) throw new Error(`DeepL ${method} ${path}: ${res.status} ${(await res.text()).slice(0, 200)}`);
    return res.status === 204 ? null : res.json();
  }
}

// Glossar (Free: ein Glossar pro Konto): das eigene ersetzen
async function ensureGlossary(glossar) {
  const entries = [...(glossar.bleibt || []).map((t) => [t, t]), ...Object.entries(glossar.uebersetzen || {})].map(([a, b]) => a + '\t' + b).join('\n');
  if (!entries) return null;
  try {
    const list = await deepl('/v2/glossaries', { method: 'GET' });
    for (const g of list?.glossaries || []) if (g.name === 'dbg-robots-de-en') await deepl('/v2/glossaries/' + g.glossary_id, { method: 'DELETE' });
    const made = await deepl('/v2/glossaries', { body: { name: 'dbg-robots-de-en', source_lang: 'de', target_lang: 'en', entries, entries_format: 'tsv' } });
    return made.glossary_id;
  } catch (e) { console.warn('Glossar nicht angelegt, es geht ohne weiter: ' + e.message); return null; }
}

const CONTEXT = 'Website eines Schüler-Robotik-Teams (DBG-Robots, Robotik-Wahlfach am Dietrich-Bonhoeffer-Gymnasium). Lockerer Ton, du-Ansprache, kurze Sätze, britisches Englisch. Namen von Robotern (LümmelBot, SchrottBot, RockBot), Ligen (RMRC, SML) und Messen bleiben unübersetzt.';

async function translateAll(tasks, glossaryId) {
  const byFile = new Map();
  for (const t of tasks) byFile.set(t.src.de, [...(byFile.get(t.src.de) || []), t]);
  const done = [];
  for (const [file, list] of byFile) {
    for (let i = 0; i < list.length;) {
      let n = 0, bytes = 0;
      while (i + n < list.length && n < 40 && bytes + list[i + n].text.length * 3 < 100000) { bytes += list[i + n].text.length * 3; n++; }
      const chunk = list.slice(i, i + n);
      const body = { text: chunk.map((t) => wrap(t.text)), source_lang: 'DE', target_lang: 'EN-GB', context: CONTEXT + ' Datei: ' + file + '.', tag_handling: 'xml', ignore_tags: ['x'], preserve_formatting: true };
      if (glossaryId) body.glossary_id = glossaryId;
      const res = await deepl('/v2/translate', { body });
      chunk.forEach((t, k) => {
        const out = res.translations?.[k]?.text;
        if (typeof out === 'string' && out.trim()) done.push({ ...t, result: unwrap(out) });
        else done.push({ ...t, error: 'leere Antwort' });
      });
      i += n;
    }
  }
  return done;
}

// ---------- Ablauf ----------
async function main() {
  const stand = readOpt('content/en/_stand.json') || {};
  const standNew = { ...stand };
  const todo = [], stale = [], trees = new Map();
  let baseline = 0;

  for (const src of listSources()) {
    const de = read(src.de);
    const en = readOpt(src.en);
    trees.set(src.en, { de, en: en ?? (Array.isArray(de) ? [] : {}), src });
    const tasks = [];
    collect(de, en, [], src, tasks, null);
    for (const t of tasks) {
      const h = sha(t.text);
      const s = stand[t.key];
      if (!t.has) { todo.push({ ...t, h, reason: 'neu' }); continue; }
      if (!s) { standNew[t.key] = { h, m: false }; baseline++; continue; }       // vorhandene Übersetzung, Stand merken
      if (s.h === h) continue;
      if (s.m) todo.push({ ...t, h, reason: 'Deutsch geändert' });
      else stale.push(t);                                                           // von Hand übersetzt: nicht anfassen, nur melden
    }
  }

  const chars = todo.reduce((n, t) => n + t.text.length, 0);
  const lines = [];
  lines.push('# Übersetzung Deutsch → Englisch', '');
  lines.push(`Zu übersetzen: ${todo.length} Felder, ${chars} Zeichen (Grenze pro Lauf: ${MAX}).`);
  if (stale.length) lines.push('', '## Deutsch geändert, Englisch von Hand geschrieben (bitte prüfen)', ...stale.map((t) => `- \`${t.key}\``));

  if (DRY || !todo.length || !KEY) {
    if (!todo.length) lines.push('', 'Nichts zu übersetzen.');
    else if (DRY) lines.push('', '## Würde übersetzt', ...todo.slice(0, 200).map((t) => `- \`${t.key}\` (${t.reason}): ${t.text.slice(0, 90)}`));
    else lines.push('', 'Kein DEEPL_API_KEY gesetzt, es wird nichts übersetzt.');
    if (baseline && !DRY) saveStand(standNew);
    finish(lines);
    return;
  }

  // Kontingent prüfen (kostenlos, zählt nicht mit)
  let budget = MAX;
  try {
    const u = await deepl('/v2/usage', { method: 'GET' });
    if (u?.character_limit) budget = Math.min(budget, u.character_limit - u.character_count);
    lines.push(`DeepL-Kontingent: ${u.character_count} von ${u.character_limit} Zeichen benutzt.`);
  } catch (e) { lines.push('Kontingent nicht abfragbar: ' + e.message); }
  const take = [], skipped = [];
  let used = 0;
  for (const t of todo) { if (used + t.text.length <= budget) { take.push(t); used += t.text.length; } else skipped.push(t); }

  const glossaryId = await ensureGlossary(readOpt('docs/glossar-de-en.json') || {});
  const results = await translateAll(take, glossaryId);

  const failed = [];
  const changed = new Set();
  for (const r of results) {
    const keep = (r.text.match(/\{\w+\}/g) || []).sort().join();
    if (r.error || (r.result.match(/\{\w+\}/g) || []).sort().join() !== keep) { failed.push(r); continue; }
    const tree = trees.get(r.src.en);
    setIn(tree.en, tree.de, r.segs, r.result);
    standNew[r.key] = { h: r.h, m: true };
    changed.add(r.src.en);
  }
  for (const f of changed) {
    const p = join(ROOT, f);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, JSON.stringify(trees.get(f).en, null, 2) + '\n');
  }
  saveStand(standNew);

  lines.push('', `Übersetzt: ${results.length - failed.length} Felder in ${changed.size} Dateien, ${used} Zeichen.`);
  if (skipped.length) lines.push('', `## Nicht übersetzt (Zeichen-Grenze erreicht): ${skipped.length} Felder, sie kommen im nächsten Lauf dran`);
  if (failed.length) lines.push('', '## Fehlgeschlagen (Platzhalter fehlen oder leere Antwort)', ...failed.map((t) => `- \`${t.key}\``));
  lines.push('', '## Neue Übersetzungen (bitte gegenlesen)');
  for (const r of results.filter((x) => !x.error && !failed.includes(x))) lines.push(`- \`${r.key}\`\n  - DE: ${r.text.slice(0, 160).replace(/\n/g, ' ')}\n  - EN: ${r.result.slice(0, 160).replace(/\n/g, ' ')}`);
  finish(lines);
  if (failed.length) process.exitCode = 0;
}

function saveStand(s) {
  const sorted = Object.fromEntries(Object.entries(s).sort(([a], [b]) => a.localeCompare(b)));
  const p = join(ROOT, 'content/en/_stand.json');
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, JSON.stringify(sorted, null, 2) + '\n');
}

function finish(lines) {
  const text = lines.join('\n') + '\n';
  console.log(text);
  if (REPORT) writeFileSync(resolve(REPORT), text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
