// Lädt JSON-Daten. Alle Seiten holen Inhalte nur über diese Funktion (Daten zuerst, CLAUDE.md 5.1).
import { lang } from './lang.js';

const cache = new Map();

// Englische Datei zu einer deutschen (nur die übersetzten Felder, siehe docs/SPRACHEN.md)
const enPath = (p) => (p.startsWith('/content/de/') ? p.replace('/content/de/', '/content/en/')
  : p === '/src/i18n/de.json' ? '/src/i18n/en.json'
  : p === '/site-config.json' ? '/content/en/site-config.json' : null);

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

// Englisch über Deutsch legen: Was in der englischen Datei fehlt (oder null / leer ist), bleibt Deutsch.
// Listen mit "id" werden über die id verbunden (Umsortieren im Admin ist ungefährlich), alle anderen über die Position.
export function merge(base, over) {
  if (over === null || over === undefined || over === '') return base;
  if (Array.isArray(base)) {
    if (!Array.isArray(over)) return base;
    return base.map((b, i) => merge(b, b && b.id !== undefined ? over.find((o) => o && o.id === b.id) : over[i]));
  }
  if (isObj(base)) {
    if (!isObj(over)) return base;
    const out = { ...base };
    for (const k of Object.keys(over)) if (k in base) out[k] = merge(base[k], over[k]);
    return out;
  }
  return typeof over === typeof base ? over : base;
}

const optionalJSON = (path) => fetch(path).then((r) => (r.ok ? r.json() : null)).catch(() => null);

export function loadJSON(path) {
  if (!cache.has(path)) {
    const main = fetch(path).then((res) => {
      if (!res.ok) throw new Error(`${path}: ${res.status}`);
      return res.json();
    });
    const en = lang === 'en' && enPath(path);
    cache.set(path, en ? Promise.all([main, optionalJSON(en)]).then(([de, over]) => merge(de, over)) : main);
  }
  return cache.get(path);
}

// Listen liegen als { "items": [...] } (das CMS braucht ein Objekt als Wurzel); alte Listenform bleibt lesbar.
export const items = (d) => (Array.isArray(d) ? d : d?.items || []);

export const loadConfig = () => loadJSON('/site-config.json');
export const loadTexts = () => loadJSON('/src/i18n/de.json');

// "home.hero" -> texts.home.hero
export const text = (texts, key) => key.split('.').reduce((o, k) => o?.[k], texts) ?? '';
