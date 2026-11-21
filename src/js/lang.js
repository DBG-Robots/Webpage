// Sprache (Deutsch/Englisch). Ohne gespeicherte Wahl gilt die Browsersprache: Deutsch bleibt Deutsch, alles andere zeigt Englisch.
// Die Wahl liegt nur lokal im Browser (localStorage, kein Cookie). Beim Wechsel lädt die Seite neu.
const KEY = 'lang';

const stored = () => {
  try { const v = localStorage.getItem(KEY); return v === 'de' || v === 'en' ? v : null; } catch { return null; }
};

export const lang = stored() || ((navigator.language || 'de').toLowerCase().startsWith('de') ? 'de' : 'en');
// Für Datums- und Zahlenformate (Intl)
export const locale = lang === 'en' ? 'en-GB' : 'de-DE';

document.documentElement.lang = lang;

function setLang(next) {
  if (next === lang) return;
  try { localStorage.setItem(KEY, next); } catch { /* Speicher gesperrt: Wahl gilt nur bis zum Neuladen */ }
  location.reload();
}

// Schieber wie beim Farbschema: der Knopf zeigt die aktuelle Sprache (DE links, EN rechts), die andere steht als Beschriftung daneben
export function createLangSwitch(t) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'theme-switch lang-switch';
  btn.setAttribute('role', 'switch');
  btn.setAttribute('aria-checked', String(lang === 'en'));
  btn.setAttribute('aria-label', lang === 'de' ? t.langToEn : t.langToDe);
  const thumb = Object.assign(document.createElement('span'), { className: 'thumb', textContent: lang.toUpperCase() });
  const other = Object.assign(document.createElement('span'), { className: 'other', textContent: lang === 'de' ? 'EN' : 'DE' });
  other.setAttribute('aria-hidden', 'true');
  btn.append(thumb, other);
  btn.addEventListener('click', () => setLang(lang === 'de' ? 'en' : 'de'));
  return btn;
}
