// Header und Footer als Web Components (Light DOM). Alle Inhalte kommen aus site-config.json und de.json.
import { loadConfig, loadTexts, loadJSON, text } from './data.js';
import { fill } from './ui.js';
import { applyConfig, createThemeSwitch } from './theme.js';
import { createLangSwitch } from './lang.js';
import { el } from './dom.js';

const visibleLinks = (items) => items.filter((i) => i.visible);

function navLinks(items) {
  return visibleLinks(items).map((item) => {
    const a = el('a', { href: item.href }, [item.label]);
    const here = item.href === '/' ? location.pathname === '/' : location.pathname.startsWith(item.href);
    if (here) a.setAttribute('aria-current', 'page');
    // Startseite steht nur im aufgeklappten Menü, am Computer genügt das Logo
    return el('li', item.href === '/' ? { class: 'nav-home' } : {}, [a]);
  });
}

// SVG-Logos werden direkt in die Seite gesetzt (nicht als <img>), damit sie Primärfarbe und Theme der Seite übernehmen:
// Gruppen mit class="ink" bekommen die helle Schriftfarbe der Kopfleiste, class="acc" folgt --primary (siehe base.css). Andere Formate bleiben <img>.
const isSvg = (src) => /\.svg(\?.*)?$/i.test(src);

async function inlineSvg(src, alt) {
  const res = await fetch(src);
  if (!res.ok) throw new Error(`Logo nicht ladbar: ${src}`);
  const doc = new DOMParser().parseFromString(await res.text(), 'image/svg+xml');
  const svg = doc.documentElement;
  if (svg.localName !== 'svg' || doc.querySelector('parsererror')) throw new Error('Logo ist kein gültiges SVG');
  // Nur Zeichenbefehle zulassen: keine Skripte, Event-Attribute oder fremden Adressen
  svg.querySelectorAll('script, foreignObject, image, a').forEach((n) => n.remove());
  svg.querySelectorAll('*').forEach((n) => [...n.attributes].forEach((at) => {
    if (/^on/i.test(at.name) || /^\s*javascript:/i.test(at.value)) n.removeAttribute(at.name);
  }));
  svg.querySelectorAll('title, style').forEach((n) => n.remove());
  const node = document.importNode(svg, true);
  node.classList.add('logo', 'logo-inline');
  node.removeAttribute('width'); node.removeAttribute('height');
  if (alt) { node.setAttribute('role', 'img'); node.setAttribute('aria-label', alt); } else node.setAttribute('aria-hidden', 'true');
  return node;
}

// Logo aus den Daten (hell/dunkel); ohne Logo steht die Wortmarke. Der Alt-Text ist der Teamname, wenn keiner gepflegt ist.
function brand(config) {
  const b = config.brand || {};
  const link = el('a', { class: 'wordmark', href: config.routes.home }, []);
  if (!b.logoLight && !b.logoDark) { link.append(config.teamName); return link; }
  const alt = b.logoAlt || config.teamName;
  const light = b.logoLight || b.logoDark, dark = b.logoDark || b.logoLight;
  const asImg = (src, cls, a) => el('img', { class: `logo ${cls}`, src, alt: a });
  if (isSvg(light) && light === dark) {
    // ein SVG für beide Themes: Farben kommen aus CSS-Variablen. Bis es geladen ist, steht der Teamname als Text (nur für Screenreader sichtbar).
    link.append(el('span', { class: 'sr-only' }, [alt]));
    inlineSvg(light, '').then((node) => link.append(node)).catch(() => { link.replaceChildren(asImg(dark, 'logo-dark', alt)); });
    return link;
  }
  // Die Kopfleiste ist in beiden Themes dunkel: immer die dunkle Variante
  link.append(asImg(dark, 'logo-dark', alt));
  return link;
}

// Knopf mit drei Strichen und Beschriftung (die Beschriftung verhindert, dass man ihn übersieht)
function menuToggle(t) {
  const btn = el('button', { type: 'button', class: 'nav-toggle', 'aria-expanded': 'false', 'aria-controls': 'nav-menu', 'aria-label': t.menuOpen }, [
    el('span', { class: 'burger', 'aria-hidden': 'true' }, [el('i'), el('i'), el('i')]),
    el('span', { class: 'label', 'aria-hidden': 'true' }, [t.menuOpen]),
  ]);
  btn.dataset.open = t.menuOpen;
  btn.dataset.close = t.menuClose;
  return btn;
}

function fitQuick(nav) {
  const bar = nav.querySelector('.nav-bar'), quick = nav.querySelector('.nav-quick'), toggle = nav.querySelector('.nav-toggle');
  if (!bar.offsetWidth || nav.dataset.open) return;           // Desktop (Leiste ausgeblendet) oder Menü offen
  const items = [...quick.children];
  items.forEach((li) => { li.hidden = false; });               // erst alles zeigen, damit sich messen lässt
  const gap = parseFloat(getComputedStyle(quick).columnGap) || 0;
  const room = bar.clientWidth - toggle.offsetWidth - (parseFloat(getComputedStyle(bar).columnGap) || 0);
  let used = 0, full = false;
  for (const li of items) {
    const need = used + (used ? gap : 0) + li.offsetWidth;
    if (!full && need <= room) used = need; else { full = true; li.hidden = true; }
  }
}

function toggleMenu(nav) {
  const btn = nav.querySelector('.nav-toggle');
  const open = !nav.dataset.open;
  if (open) nav.dataset.open = '1'; else delete nav.dataset.open;
  btn.setAttribute('aria-expanded', String(open));
  const text = open ? btn.dataset.close : btn.dataset.open;
  btn.setAttribute('aria-label', text);
  btn.querySelector('.label').textContent = text;
}

class SiteHeader extends HTMLElement {
  async connectedCallback() {
    const [config, t] = await Promise.all([loadConfig(), loadTexts()]);
    // Ab 80rem stehen alle Seiten in der Leiste. Auf dem Handy so viele der wichtigsten, wie Platz haben, plus Knopf "Menü",
    // der die vollständige Liste senkrecht aufklappt.
    // Die Liste (Computer: eine Zeile, Handy: aufgeklappt) steht immer in der Reihenfolge der Navigation.
    // Die Direktlinks auf dem Handy stehen nach "priority" (1 zuerst), Seiten ohne Angabe danach in Navigationsreihenfolge.
    const byPriority = [...config.navigation].sort((a, b) => (a.priority || Infinity) - (b.priority || Infinity));
    const list = el('ul', { class: 'nav-list', id: 'nav-menu' }, navLinks(config.navigation));
    const quick = el('ul', { class: 'nav-quick' }, navLinks(byPriority.filter((n) => n.href !== '/')));
    const nav = el('nav', { 'aria-label': t.navLabel }, [el('div', { class: 'nav-bar' }, [quick, el('span', { class: 'nav-all-label' }, [t.menuAll]), menuToggle(t)]), list]);
    nav.querySelector('.nav-toggle').addEventListener('click', () => { toggleMenu(nav); fitQuick(nav); });
    // So viele wichtige Seiten direkt zeigen, wie neben dem Menü-Knopf Platz haben (Reihenfolge wie in der Navigation, der Rest steht im Menü)
    new ResizeObserver(() => fitQuick(nav)).observe(nav.querySelector('.nav-bar'));
    document.fonts?.ready.then(() => fitQuick(nav));
    nav.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.dataset.open) { toggleMenu(nav); nav.querySelector('.nav-toggle').focus(); } });
    this.replaceChildren(el('div', { class: 'header-inner' }, [
      brand(config),
      nav,
      el('div', { class: 'header-controls' }, [createLangSwitch(t), createThemeSwitch(t)]),
      ...(config.sponsorButton.visible ? [el('a', { class: 'btn', href: config.sponsorButton.href }, [t.sponsorButton])] : []),
    ]));
  }
}

class SiteFooter extends HTMLElement {
  async connectedCallback() {
    const [config, t] = await Promise.all([loadConfig(), loadTexts()]);
    const children = [el('p', { class: 'footer-name' }, [config.teamName]), el('p', { class: 'footer-note' }, [t.footerSchool])];
    if (config.contactEmail) children.push(el('a', { href: `mailto:${config.contactEmail}` }, [config.contactEmail]));
    children.push(el('ul', {}, navLinks(config.footerLinks)));
    const rev = el('p', { class: 'footer-rev mono' }, []);
    children.push(rev);
    const inner = el('div', { class: 'footer-inner' }, [footerLogo(config), el('div', { class: 'footer-info' }, children)]);
    this.replaceChildren(inner);
    // Revision der Seite: version.json entsteht beim Hochladen aus Git (scripts/version.mjs). Fehlt sie, bleibt die Zeile leer.
    loadJSON('/version.json').then((v) => {
      if (v?.rev && t.footerRevision) rev.textContent = fill(t.footerRevision, { n: v.rev, date: String(v.date || '').split('-').reverse().join('.') });
    }).catch(() => {});
  }
}

// Großes Logo im Footer (site-config.json: brand.footerLogo). SVG wird eingesetzt, damit es die Farben des dunklen Footers übernimmt.
function footerLogo(config) {
  const src = config.brand?.footerLogo;
  const box = el('a', { class: 'footer-logo', href: config.routes.home, 'aria-label': config.brand?.logoAlt || config.teamName }, []);
  if (!src) return el('span', {});
  if (!isSvg(src)) { box.append(el('img', { src, alt: '' })); return box; }
  inlineSvg(src, '').then((node) => box.append(node)).catch(() => box.append(el('img', { src, alt: '' })));
  return box;
}

customElements.define('site-header', SiteHeader);
customElements.define('site-footer', SiteFooter);

loadConfig().then(applyConfig).catch(() => {});

// Texte einsetzen: <p data-i18n="home.hero"></p>
loadTexts().then((t) => {
  document.querySelectorAll('[data-i18n]').forEach((node) => { node.textContent = text(t, node.dataset.i18n); });
  document.querySelectorAll('[data-i18n-src]').forEach((node) => { node.src = text(t, node.dataset.i18nSrc); });
  document.querySelectorAll('[data-i18n-alt]').forEach((node) => { node.alt = text(t, node.dataset.i18nAlt); });
}).catch(() => {});
