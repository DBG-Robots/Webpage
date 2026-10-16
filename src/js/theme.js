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
  }
  const playful = config.playful || {};
  root.dataset.animations = playful.animations ? 'on' : 'off';
  root.dataset.stickers = playful.stickers ? 'on' : 'off';
  root.dataset.easter = playful.easterEggs ? 'on' : 'off';
}

export function createThemeSwitch(t) {
  const group = document.createElement('div');
  group.className = 'theme-switch';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', t.themeLabel);
  const modes = [['system', t.themeSystem], ['light', t.themeLight], ['dark', t.themeDark]];
  const buttons = modes.map(([mode, label]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.dataset.mode = mode;
    b.addEventListener('click', () => { setTheme(mode); sync(); });
    return b;
  });
  const sync = () => buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === stored())));
  group.append(...buttons);
  sync();
  return group;
}
