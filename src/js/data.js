// Lädt JSON-Daten. Alle Seiten holen Inhalte nur über diese Funktion (Daten zuerst, CLAUDE.md 5.1).
const cache = new Map();

export function loadJSON(path) {
  if (!cache.has(path)) {
    cache.set(path, fetch(path).then((res) => {
      if (!res.ok) throw new Error(`${path}: ${res.status}`);
      return res.json();
    }));
  }
  return cache.get(path);
}

// Listen liegen als { "items": [...] } (das CMS braucht ein Objekt als Wurzel); alte Listenform bleibt lesbar.
export const items = (d) => (Array.isArray(d) ? d : d?.items || []);

export const loadConfig = () => loadJSON('/site-config.json');
export const loadTexts = () => loadJSON('/src/i18n/de.json');

// "home.hero" -> texts.home.hero
export const text = (texts, key) => key.split('.').reduce((o, k) => o?.[k], texts) ?? '';
