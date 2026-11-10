// Interne Kontrollseite: liest die Farben live aus den CSS-Variablen und misst die Kontraste.
import { loadConfig, loadTexts, text } from './data.js';

const allTexts = await loadTexts();
const texts = allTexts.styleguide;
const config = await loadConfig();
const root = document.documentElement;
const SWATCHES = ['--primary', '--primary-strong', '--primary-soft', '--on-primary', '--accent', '--band', '--ink', '--bg', '--card', '--line', '--muted', '--link', '--surface-dark', '--on-surface-dark', '--muted-on-surface-dark'];
const PAIRS = [ // [Text, Grund, Beschreibung]
  ['--ink', '--bg', texts.pairs.inkBg], ['--muted', '--bg', texts.pairs.mutedBg],
  ['--link', '--bg', texts.pairs.linkBg], ['--link', '--card', texts.pairs.linkCard],
  ['--on-primary', '--primary', texts.pairs.onPrimary],
  ['--on-surface-dark', '--surface-dark', texts.pairs.footer], ['--muted-on-surface-dark', '--surface-dark', texts.pairs.footerMuted],
  ['--link', '--primary-soft', texts.pairs.linkSoft], ['--muted', '--card', texts.pairs.mutedCard],
  ['--on-accent', '--accent', texts.pairs.onAccent], ['--ink', '--band', texts.pairs.inkBand],
];
const PRESETS = config.presets;

const probe = document.createElement('span');
probe.style.display = 'none';
document.body.append(probe);

// Variable -> [r, g, b] (0-255), auch für color-mix-Ergebnisse
function rgbOf(name) {
  probe.style.color = `var(${name})`;
  const c = getComputedStyle(probe).color;
  const nums = c.match(/-?[\d.]+/g).map(Number);
  return c.startsWith('color(') ? nums.slice(0, 3).map((v) => v * 255) : nums.slice(0, 3);
}
const lum = ([r, g, b]) => [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
  .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const hex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

function render() {
  const sw = document.getElementById('swatches');
  sw.replaceChildren(...SWATCHES.map((name) => {
    const box = document.createElement('div');
    box.className = 'card';
    box.style.padding = '8px';
    box.innerHTML = `<div style="height:48px;border-radius:6px;border:1px solid var(--line);background:var(${name})"></div><div class="mono" style="font-size:.8125rem;margin-top:8px">${name}<br>${hex(rgbOf(name))}</div>`;
    return box;
  }));
  const list = document.getElementById('contrast');
  list.replaceChildren(...PAIRS.map(([fg, bg, label]) => {
    const r = ratio(rgbOf(fg), rgbOf(bg));
    const ok = r >= 4.5;
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px 16px;padding:8px 0;border-bottom:1px solid var(--line)';
    row.innerHTML = `<span style="flex:1 1 12rem">${label}</span><span class="mono" style="flex:2 1 16rem;font-size:.875rem;overflow-wrap:anywhere">${fg} / ${bg}</span><span class="mono" style="flex:0 0 5rem">${r.toFixed(2)}:1</span><span data-result="${ok ? 'pass' : 'fail'}" style="flex:0 0 10rem">${ok ? texts.pass : texts.fail}</span>`;
    return row;
  }));
}

const presets = document.getElementById('presets');
presets.setAttribute('aria-label', text(allTexts, 'styleguide.presetLabel'));
presets.replaceChildren(...PRESETS.map((name) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'btn btn-ghost'; b.textContent = name; b.dataset.preset = name;
  b.addEventListener('click', () => { root.dataset.preset = name; render(); });
  return b;
}));

// Neu messen, wenn Theme oder Preset wechseln (z. B. über den Schalter im Header)
new MutationObserver(render).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-preset', 'data-vivid'] });
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', render);
document.fonts.ready.then(render);
render();
