#!/usr/bin/env node
// Übersetzt fehlende oder veraltete englische Felder mit Gemini (Google AI Studio, kostenloser Tarif) oder DeepL.
// Deutsche Quelle: content/de/, src/i18n/de.json, site-config.json (nur Menü und Beschriftungen).
// Ergebnis: content/en/ und src/i18n/en.json, gleicher Aufbau, nur übersetzte Felder (siehe docs/SPRACHEN.md).
//
//   node scripts/uebersetzen.mjs            übersetzen (braucht GEMINI_API_KEY oder DEEPL_API_KEY)
//   node scripts/uebersetzen.mjs --dry      nur zeigen, was übersetzt würde (kein Schlüssel, kein Netz)
//   node scripts/uebersetzen.mjs --pruefen  prüft, ob alles übersetzt ist; sonst Ausgang 1 mit ausführlicher Anleitung (Test, Git-Hook)
//   node scripts/uebersetzen.mjs --bestaetigt  Englisch von Hand an geändertes Deutsch angepasst: Stand übernehmen
//   Optionen: --root <Ordner>  --bericht <Datei.md>  --max <Zeichen>  --anbieter gemini|deepl
//   Umgebung: GEMINI_API_KEY, GEMINI_MODEL, DEEPL_API_KEY, DEEPL_MAX_CHARS (Zeichen pro Lauf, Standard 50000)
//             Nur für Tests: GEMINI_API_URL, DEEPL_API_URL, GEMINI_PAUSE_MS, UEBERSETZEN_WARTEN_MS
//
// Kontext: Jede Anfrage trägt Ort der Stelle auf der Seite, Dateiname, Tonfall und das Glossar aus docs/glossar-de-en.json.
// Jede Übersetzung wird geprüft (Platzhalter, Links, Absätze, Namen); was nicht passt, wird nicht übernommen.
// Von Hand übersetzte Felder werden nie überschrieben. Das Merkmal dafür steht in content/en/_stand.json.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, appendFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const ROOT = resolve(opt('--root', join(dirname(fileURLToPath(import.meta.url)), '..')));
const DRY = args.includes('--dry');
const CHECK = args.includes('--pruefen');        // nur prüfen: Ausgang 1, wenn eine englische Fassung fehlt (Test, Git-Hook)
const CONFIRM = args.includes('--bestaetigt');   // Englisch von Hand angepasst: Stand der Prüfsummen übernehmen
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

// ---------- Anbieter ----------
// Gemini (kostenlos nutzbar, versteht Kontext und Glossar als Anweisung) oder DeepL. Gewählt wird nach vorhandenem Schlüssel
// (Gemini zuerst), oder mit --anbieter gemini|deepl bzw. UEBERSETZER=gemini|deepl.
const GKEY = process.env.GEMINI_API_KEY || '';
const PROVIDER = opt('--anbieter', process.env.UEBERSETZER || (GKEY ? 'gemini' : KEY ? 'deepl' : ''));
const HAS_KEY = PROVIDER === 'gemini' ? !!GKEY : PROVIDER === 'deepl' ? !!KEY : false;
const GAPI = (process.env.GEMINI_API_URL || 'https://generativelanguage.googleapis.com').replace(/\/$/, '');
// Modell-IDs ändern sich bei Google. Das erste Modell, das die API kennt, wird benutzt; GEMINI_MODEL kommt zuerst.
const MODELS = [process.env.GEMINI_MODEL, 'gemini-3.5-flash-lite', 'gemini-2.5-flash-lite'].filter(Boolean);
const WAIT = Number(process.env.UEBERSETZEN_WARTEN_MS ?? 1500);          // Wartezeit zwischen Wiederholungen (ms)
const PAUSE = Number(process.env.GEMINI_PAUSE_MS ?? 4000);                // Pause zwischen zwei Anfragen (Free-Tier-Takt)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
class LimitError extends Error {}                                          // Kontingent oder Takt erschöpft: Rest beim nächsten Lauf

const placeholders = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join();
const urls = (s) => (String(s).match(/https?:\/\/[^\s)\]]+/g) || []);

// ----- DeepL -----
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
    if (res.status === 456) throw new LimitError('DeepL: Kontingent für diesen Monat aufgebraucht (456).');
    if ((res.status === 429 || res.status >= 500) && attempt < 4) { await sleep(WAIT * attempt); continue; }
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

async function deeplChunk(chunk, file, ctx) {
  const body = { text: chunk.map((t) => wrap(t.text)), source_lang: 'DE', target_lang: 'EN-GB', context: CONTEXT + ' Datei: ' + file + '.', tag_handling: 'xml', ignore_tags: ['x'], preserve_formatting: true };
  if (ctx.glossaryId) body.glossary_id = ctx.glossaryId;
  const res = await deepl('/v2/translate', { body });
  return chunk.map((_, k) => (typeof res.translations?.[k]?.text === 'string' ? unwrap(res.translations[k].text) : undefined));
}

// ----- Gemini -----
let modelIdx = 0;
async function gemini(system, user) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${GAPI}/v1beta/models/${MODELS[modelIdx]}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': GKEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
      }),
    });
    if (res.status === 404 && modelIdx < MODELS.length - 1) { console.warn(`Modell ${MODELS[modelIdx]} unbekannt, versuche ${MODELS[modelIdx + 1]}`); modelIdx++; attempt--; continue; }
    if (res.status === 429) { if (attempt < 3) { await sleep(WAIT * attempt * 4); continue; } throw new LimitError('Gemini: Limit erreicht (429), der Rest kommt beim nächsten Lauf.'); }
    if (res.status >= 500 && attempt < 4) { await sleep(WAIT * attempt); continue; }
    if (!res.ok) throw new Error(`Gemini ${MODELS[modelIdx]}: ${res.status} ${(await res.text()).slice(0, 300)}`);
    const j = await res.json();
    const text = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
    if (!text) throw new Error('Gemini: leere Antwort (' + (j.promptFeedback?.blockReason || j.candidates?.[0]?.finishReason || 'unbekannt') + ')');
    return text;
  }
}

const systemPrompt = (glossar) => [
  'You translate texts of the website of a school robotics team (DBG-Robots, robotics elective at the Dietrich-Bonhoeffer-Gymnasium) from German to British English.',
  'Use British spelling (behaviour, colour, organise, tyre, centre). Tone: relaxed, direct, honest, a little nerdy; short sentences; the German informal "du" becomes "you"; no marketing speak. Write the way a student team would.',
  'Each text comes with "wo" (where it appears on the site, e.g. a button, a heading, an image description) and the file it belongs to. Use that for context. The texts are parts of one site, so keep terms consistent.',
  'Rules:',
  '- Keep placeholders such as {n}, {from}, {date} exactly as they are.',
  '- Keep URLs, Markdown links ([text](url)), line breaks and characters like & < > unchanged. Translate the link text but not the URL.',
  '- Do not translate names of robots, leagues, events or companies. Never invent facts and do not add or drop sentences.',
  '- Keep a leading "[TODO" marker if there is one.',
  '- Image descriptions (alt) stay plain descriptions, captions stay short.',
  (glossar.bleibt || []).length ? 'Terms that stay unchanged: ' + glossar.bleibt.join(', ') + '.' : '',
  Object.keys(glossar.uebersetzen || {}).length ? 'Fixed translations: ' + Object.entries(glossar.uebersetzen).map(([a, b]) => `"${a}" = "${b}"`).join('; ') + '.' : '',
  'Answer only with JSON: an array of objects {"id": <number from the input>, "en": "<translation>"}, one per input text, same ids.',
].filter(Boolean).join('\n');

async function geminiChunk(chunk, file, ctx) {
  const input = { datei: file, texte: chunk.map((t, i) => ({ id: i, wo: t.key.split('|')[1], de: t.text })) };
  const raw = (await gemini(ctx.system, JSON.stringify(input))).trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  let arr;
  try { arr = JSON.parse(raw); } catch { throw new Error('Gemini: Antwort ist kein JSON: ' + raw.slice(0, 120)); }
  if (!Array.isArray(arr)) throw new Error('Gemini: Antwort ist keine Liste');
  return chunk.map((_, i) => { const hit = arr.find((x) => x && x.id === i); return typeof hit?.en === 'string' ? hit.en : undefined; });
}

// Prüfung jeder Übersetzung: Platzhalter, Links, Absätze, Namen aus dem Glossar. Was nicht stimmt, wird nicht übernommen.
function validate(t, out, glossar) {
  if (typeof out !== 'string' || !out.trim()) return 'leere Antwort';
  if (placeholders(t.text) !== placeholders(out)) return 'Platzhalter fehlen oder sind neu';
  if (PROVIDER === 'gemini') {
    for (const u of urls(t.text)) if (!out.includes(u.replace(/[.,;:!?]+$/, ''))) return 'Link fehlt: ' + u;
    if ((t.text.match(/\n\n/g) || []).length !== (out.match(/\n\n/g) || []).length) return 'Absätze stimmen nicht';
    for (const name of glossar.bleibt || []) if (t.text.includes(name) && !out.includes(name)) return 'Name nicht erhalten: ' + name;
    if (t.text.split(/\s+/).length > 3 && out.trim() === t.text.trim()) return 'nicht übersetzt';
    if (out.length > t.text.length * 3 + 40) return 'Antwort viel zu lang';
  }
  return '';
}

async function translateAll(tasks, ctx) {
  const byFile = new Map();
  for (const t of tasks) byFile.set(t.src.de, [...(byFile.get(t.src.de) || []), t]);
  const done = [], notDone = [];
  let stopped = null;
  for (const [file, list] of byFile) {
    for (let i = 0; i < list.length;) {
      let n = 0, size = 0;
      const maxN = PROVIDER === 'gemini' ? 20 : 40, maxSize = PROVIDER === 'gemini' ? 12000 : 30000;
      while (i + n < list.length && n < maxN && size + list[i + n].text.length < maxSize) { size += list[i + n].text.length; n++; }
      n = Math.max(n, 1);
      const chunk = list.slice(i, i + n);
      i += n;
      if (stopped) { notDone.push(...chunk); continue; }
      try {
        if (PROVIDER === 'gemini' && done.length + notDone.length > 0) await sleep(PAUSE);
        const outs = await (PROVIDER === 'gemini' ? geminiChunk : deeplChunk)(chunk, file, ctx);
        chunk.forEach((t, k) => {
          const problem = validate(t, outs[k], ctx.glossar);
          if (problem) done.push({ ...t, error: problem }); else done.push({ ...t, result: outs[k] });
        });
      } catch (e) {
        if (e instanceof LimitError) { stopped = e.message; notDone.push(...chunk); } else throw e;
      }
    }
  }
  return { done, notDone, stopped };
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

  if (CONFIRM) {
    for (const t of stale) standNew[t.key] = { h: sha(t.text), m: false };
    saveStand(standNew);
    lines.push('', `Stand übernommen für ${stale.length} Felder (Englisch gilt als aktuell).`);
    finish(lines);
    return;
  }
  if (CHECK) {
    if (baseline) saveStand(standNew);
    if (todo.length || stale.length) { console.log(hilfe(todo, stale)); process.exitCode = 1; } else console.log('Alles übersetzt.');
    return;
  }
  if (DRY || !todo.length || !HAS_KEY) {
    if (!todo.length) lines.push('', 'Nichts zu übersetzen.');
    else if (DRY) lines.push('', '## Würde übersetzt', ...todo.slice(0, 200).map((t) => `- \`${t.key}\` (${t.reason}): ${t.text.slice(0, 90)}`));
    else lines.push('', 'Kein Schlüssel gesetzt (GEMINI_API_KEY oder DEEPL_API_KEY), es wird nichts übersetzt.');
    if (baseline && !DRY) saveStand(standNew);
    finish(lines);
    return;
  }
  lines.push(`Anbieter: ${PROVIDER}`);

  // Budget: Zeichen pro Lauf. Bei DeepL zusätzlich das Restkontingent (die Abfrage kostet nichts).
  let budget = MAX;
  if (PROVIDER === 'deepl') {
    try {
      const u = await deepl('/v2/usage', { method: 'GET' });
      if (u?.character_limit) budget = Math.min(budget, u.character_limit - u.character_count);
      lines.push(`DeepL-Kontingent: ${u.character_count} von ${u.character_limit} Zeichen benutzt.`);
    } catch (e) { lines.push('Kontingent nicht abfragbar: ' + e.message); }
  }
  const take = [], skipped = [];
  let used = 0;
  for (const t of todo) { if (used + t.text.length <= budget) { take.push(t); used += t.text.length; } else skipped.push(t); }

  const glossar = readOpt('docs/glossar-de-en.json') || {};
  const ctx = PROVIDER === 'gemini' ? { glossar, system: systemPrompt(glossar) } : { glossar, glossaryId: await ensureGlossary(glossar) };
  const { done: results, notDone, stopped } = await translateAll(take, ctx);

  const failed = results.filter((r) => r.error);
  const changed = new Set();
  for (const r of results.filter((x) => !x.error)) {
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

  lines.push('', `Übersetzt: ${results.length - failed.length} Felder in ${changed.size} Dateien.`);
  if (stopped) lines.push('', `## Abgebrochen: ${stopped}`);
  const rest = [...skipped, ...notDone];
  if (rest.length) lines.push('', `## Nicht übersetzt (Zeichen-Grenze oder Limit erreicht): ${rest.length} Felder, sie kommen im nächsten Lauf dran`);
  if (failed.length) lines.push('', '## Fehlgeschlagen (Prüfung nicht bestanden, kommt beim nächsten Lauf wieder dran)', ...failed.map((t) => `- \`${t.key}\`: ${t.error}`));
  lines.push('', '## Neue Übersetzungen (bitte gegenlesen)');
  for (const r of results.filter((x) => !x.error)) lines.push(`- \`${r.key}\`\n  - DE: ${r.text.slice(0, 160).replace(/\n/g, ' ')}\n  - EN: ${r.result.slice(0, 160).replace(/\n/g, ' ')}`);
  finish(lines);
}

// Ausführliche Anleitung, wenn eine Übersetzung fehlt (Test, Git-Hook, docs/SPRACHEN.md)
function hilfe(todo, stale) {
  const list = (a) => a.slice(0, 40).map((t) => `  - ${t.key.replace('|', '  →  ')}`).concat(a.length > 40 ? [`  … und ${a.length - 40} weitere`] : []);
  const out = ['', '================================================================================', 'ÜBERSETZUNG FEHLT, DER TEST BLEIBT ROT', '================================================================================', ''];
  out.push('Die Seite ist zweisprachig. Zu jedem deutschen Text braucht es eine englische Fassung in content/en/ (bzw. src/i18n/en.json).', 'Fehlt sie, schlägt der Test "tests/uebersetzung-vollstaendig.spec.js" fehl. Weil der Upload auf den Schulserver nur bei grünen Tests läuft', '(CLAUDE.md 8.3, Nr. 8), geht deine Änderung erst live, wenn die Übersetzung da ist. Das ist Absicht, kein Fehler.', '');
  if (todo.length) out.push(`Englische Fassung fehlt (${todo.length} Felder), Datei  →  Feld:`, ...list(todo), '');
  if (stale.length) out.push(`Deutsch wurde geändert, die von Hand geschriebene englische Fassung ist vielleicht veraltet (${stale.length} Felder):`, ...list(stale), '');
  out.push(
    'SO BEHEBST DU ES (such dir einen Weg aus):', '',
    'Weg 1, automatisch (am einfachsten, nichts lokal nötig):',
    '  1. Auf GitHub: Actions > "Englisch übersetzen" > Run workflow (läuft sonst auch von selbst nach dem Push auf main).',
    '  2. Nach etwa zwei Minuten gibt es einen Pull Request "Englische Übersetzung (Entwurf)" mit einer Liste Deutsch/Englisch.',
    '  3. Durchlesen. Wo etwas nicht passt, die englische Datei im PR direkt ändern. Dann zusammenführen (Merge).',
    '  4. Lokal: git pull. Der Test ist jetzt grün, der Upload läuft.',
    '', 'Weg 2, lokal (du hast einen Gemini- oder DeepL-Schlüssel):',
    '  1. GEMINI_API_KEY=dein-schluessel npm run uebersetzen   (Windows: erst  set GEMINI_API_KEY=dein-schluessel )',
    '  2. Mit git diff content/en src/i18n/en.json ansehen, was geschrieben wurde, und gegenlesen.',
    '  3. Committen und pushen. Den Schlüssel NIE committen und nicht in Dateien schreiben.',
    '', 'Weg 3, von Hand (du kannst gut Englisch):',
    '  1. Die englische Datei mit demselben Pfad wie die deutsche öffnen: content/de/blog.json  →  content/en/blog.json,',
    '     src/i18n/de.json  →  src/i18n/en.json, site-config.json  →  content/en/site-config.json. Gibt es sie nicht, neu anlegen.',
    '  2. Dieselben Schlüssel wie im Deutschen verwenden und nur den Text ersetzen. Listen mit "id" (Projekte, Beiträge, Menü) brauchen',
    '     in der englischen Datei dieselbe "id". Listen ohne "id" werden über die Position verbunden, nicht übersetzte Plätze bleiben null.',
    '  3. Bleibt ein Text in beiden Sprachen gleich (Namen, "Software"), trotzdem eintragen. Sonst gilt er als nicht übersetzt.',
    '  4. Markdown-Links, {n}-Platzhalter und Absätze unverändert übernehmen.',
    '', 'DANACH: Prüfen  →  npm run uebersetzen:pruefen   (oder: npx playwright test tests/uebersetzung-vollstaendig.spec.js)',
    '', 'Wenn nur "Deutsch geändert" gemeldet wird: Englisch an den neuen deutschen Text anpassen (oder prüfen, dass es noch stimmt)',
    'und dann  npm run uebersetzen:bestaetigt  ausführen. Das übernimmt den neuen Stand, sonst bleibt der Hinweis stehen.',
    '', 'BITTE NICHT:',
    '  - den Test löschen, überspringen (test.skip) oder abschwächen. Das ist laut Teambeschluss ohne Rücksprache verboten.',
    '  - das Deutsche leeren, um den Test zu umgehen, oder deutschen Text als "Englisch" eintragen.',
    '  - mit  git push --no-verify  oder an den Tests vorbei veröffentlichen.',
    '', 'Hilfe: docs/SPRACHEN.md. Im Zweifel einen Maintainer fragen (Merlin2LmmL).', '================================================================================', '');
  return out.join('\n');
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
