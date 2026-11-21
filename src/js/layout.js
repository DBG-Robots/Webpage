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
    if (location.pathname.startsWith(item.href)) a.setAttribute('aria-current', 'page');
    return el('li', {}, [a]);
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

class SiteHeader extends HTMLElement {
  async connectedCallback() {
    const [config, t] = await Promise.all([loadConfig(), loadTexts()]);
    // Alle Seiten immer sichtbar (kein Menü-Knopf): unter 80rem als eigene, waagerecht wischbare Leiste (base.css)
    const list = el('ul', { class: 'nav-list', id: 'nav-list' }, [...navLinks(config.navigation), el('li', {}, [createLangSwitch(t)]), el('li', {}, [createThemeSwitch(t)])]);
    this.replaceChildren(el('div', { class: 'header-inner' }, [
      brand(config),
      el('nav', { 'aria-label': t.navLabel }, [list]),
      ...(config.sponsorButton.visible ? [el('a', { class: 'btn', href: config.sponsorButton.href }, [t.sponsorButton])] : []),
    ]));
    // Leiste beginnt immer links (Anfang der Liste sichtbar). Ist sie weggewischt, blendet links ein Verlauf ein (base.css).
    list.addEventListener('scroll', () => { list.dataset.scrolled = String(list.scrollLeft > 2); }, { passive: true });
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
