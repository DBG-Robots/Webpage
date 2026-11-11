// Theme (System/Hell/Dunkel), Preset und Verspieltheits-Schalter. Die Wahl liegt nur lokal im Browser (localStorage, kein Cookie).
const KEY = 'theme';
const root = document.documentElement;

const stored = () => {
  try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'system'; } catch { return 'system'; }
};

function setTheme(mode) {
  if (mode === 'system') root.removeAttribute('data-theme'); else root.dataset.theme = mode;
  try { mode === 'system' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, mode); } catch { /* Speicher gesperrt: Wahl gilt nur bis zum Neuladen */ }
}

// Preset, eigene Farbe und Schalter aus site-config.json auf <html> setzen
export function applyConfig(config) {
  root.dataset.preset = config.preset || 'cyan';
  if (config.preset === 'custom' && config.customColor) root.style.setProperty('--primary', config.customColor);
  if (config.brand?.favicon) {
    const icon = document.querySelector('link[rel~="icon"]') || document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'icon' }));
    icon.href = config.brand.favicon;
    // SVG-Favicon: Standard-Akzent (Cyan) durch die aktuelle Primärfarbe ersetzen, damit der Tab zur Seite passt
    if (/\.svg(\?.*)?$/i.test(config.brand.favicon)) {
      fetch(config.brand.favicon).then((r) => r.text()).then((svg) => {
        const primary = getComputedStyle(root).getPropertyValue('--primary').trim();
        if (/^#[0-9a-f]{3,8}$/i.test(primary)) icon.href = `data:image/svg+xml,${encodeURIComponent(svg.replace(/#14C8E0/gi, primary))}`;
      }).catch(() => {});
    }
  }
  // Farbkraft im hellen Modus (kraeftig ist der Standard aus tokens.css) und optionale Zweitfarbe
  if (config.vivid === 'normal' || config.vivid === 'dezent') root.dataset.vivid = config.vivid; else root.removeAttribute('data-vivid');
  if (/^#[0-9a-f]{3,8}$/i.test(config.accentColor || '')) root.style.setProperty('--accent', config.accentColor); else root.style.removeProperty('--accent');
  applyColors(config.colors);
  const playful = config.playful || {};
  root.dataset.animations = playful.animations ? 'on' : 'off';
  root.dataset.stickers = playful.stickers ? 'on' : 'off';
  root.dataset.easter = playful.easterEggs ? 'on' : 'off';
}

// Schieber Hell/Dunkel. Ohne gespeicherte Wahl zeigt er die Systemeinstellung; ein Klick speichert Hell oder Dunkel.
const SUN = '<svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const MOON = '<svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';

// Eigene Grundfarben (Admin: „Grundfarben“). Leere Felder behalten den Standard aus tokens.css.
const VARS = { bg: '--bg', card: '--card', line: '--line', ink: '--ink', muted: '--muted', surface: '--surface-dark' };
const decl = (set = {}) => Object.entries(VARS).filter(([k]) => /^#[0-9a-f]{3,8}$/i.test(set[k] || '')).map(([k, v]) => `${v}:${set[k]};`).join('');
function applyColors(colors = {}) {
  const light = decl(colors.light), dark = decl(colors.dark);
  let css = '';
  if (light) css += `:root[data-theme="light"],:root:not([data-theme]){${light}}`;
  if (dark) css += `@media (prefers-color-scheme:dark){:root:not([data-theme]){${dark}}}:root[data-theme="dark"]{${dark}}`;
  let tag = document.getElementById('custom-colors');
  if (!css) { tag?.remove(); return; }
  if (!tag) { tag = document.createElement('style'); tag.id = 'custom-colors'; document.head.appendChild(tag); }
  tag.textContent = css;
}

export function createThemeSwitch(t) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'theme-switch';
  btn.setAttribute('role', 'switch');
  btn.setAttribute('aria-label', t.themeDark);
  btn.innerHTML = `<span class="thumb">${SUN}${MOON}</span>`;
  const isDark = () => {
    const mode = stored();
    return mode === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : mode === 'dark';
  };
  const sync = () => btn.setAttribute('aria-checked', String(isDark()));
  btn.addEventListener('click', () => { setTheme(isDark() ? 'light' : 'dark'); sync(); });
  sync();
  return btn;
}
