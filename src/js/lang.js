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

const animated = () => document.documentElement.dataset.animations !== 'off' && !matchMedia('(prefers-reduced-motion: reduce)').matches;

// Wechsel: Seite blendet kurz aus, lädt neu und blendet in der neuen Sprache wieder ein (CSS in base.css, "lang-fade" setzt ein
// Skript im <head> schon vor dem ersten Zeichnen, sonst blitzt die leere Seite auf).
function setLang(next) {
  if (next === lang) return;
  try { localStorage.setItem(KEY, next); sessionStorage.setItem('langfade', '1'); } catch { /* Speicher gesperrt: Wahl gilt nur bis zum Neuladen */ }
  const root = document.documentElement;
  if (animated()) { root.classList.add('lang-leaving'); setTimeout(() => location.reload(), 200); } else location.reload();
}

// Nach dem Wechsel erst einblenden, wenn die Seite gerendert ist (aria-busy weg, Kopfzeile da, Schriften geladen), spätestens nach 2,5 s
if (document.documentElement.classList.contains('lang-fade')) {
  try { sessionStorage.removeItem('langfade'); } catch { /* egal */ }
  const root = document.documentElement;
  const t0 = performance.now();
  const ready = () => !document.querySelector('[aria-busy="true"]') && document.querySelector('site-header .header-inner');
  const show = () => requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('lang-fade')));
  const wait = () => ((ready() && !document.fonts?.status?.includes('loading')) || performance.now() - t0 > 2500 ? show() : requestAnimationFrame(wait));
  wait();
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
