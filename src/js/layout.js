// Header und Footer als Web Components (Light DOM). Alle Inhalte kommen aus site-config.json und de.json.
import { loadConfig, loadTexts, text } from './data.js';
import { applyConfig, createThemeSwitch } from './theme.js';

const el = (tag, attrs = {}, children = []) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
};

const visibleLinks = (items) => items.filter((i) => i.visible);

function navLinks(items) {
  return visibleLinks(items).map((item) => {
    const a = el('a', { href: item.href }, [item.label]);
    if (location.pathname.startsWith(item.href)) a.setAttribute('aria-current', 'page');
    return el('li', {}, [a]);
  });
}

class SiteHeader extends HTMLElement {
  async connectedCallback() {
    const [config, t] = await Promise.all([loadConfig(), loadTexts()]);
    const list = el('ul', { class: 'nav-list', id: 'nav-list' }, [...navLinks(config.navigation), el('li', {}, [createThemeSwitch(t)])]);
    const toggle = el('button', { class: 'nav-toggle', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'nav-list' }, [t.menuOpen]);
    toggle.addEventListener('click', () => {
      const open = list.dataset.open !== 'true';
      list.dataset.open = String(open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.textContent = open ? t.menuClose : t.menuOpen;
    });
    this.replaceChildren(el('div', { class: 'header-inner' }, [
      el('a', { class: 'wordmark', href: '/' }, [config.teamName]),
      toggle,
      el('nav', { 'aria-label': t.navLabel }, [list]),
      ...(config.sponsorButton.visible ? [el('a', { class: 'btn', href: config.sponsorButton.href }, [t.sponsorButton])] : []),
    ]));
  }
}

class SiteFooter extends HTMLElement {
  async connectedCallback() {
    const [config, t] = await Promise.all([loadConfig(), loadTexts()]);
    const children = [el('p', {}, [config.teamName]), el('p', { class: 'footer-note' }, [t.footerSchool])];
    if (config.contactEmail) children.push(el('a', { href: `mailto:${config.contactEmail}` }, [config.contactEmail]));
    children.push(el('ul', {}, navLinks(config.footerLinks)));
    this.replaceChildren(el('div', { class: 'footer-inner' }, children));
  }
}

customElements.define('site-header', SiteHeader);
customElements.define('site-footer', SiteFooter);

loadConfig().then(applyConfig).catch(() => {});

// Texte einsetzen: <p data-i18n="home.hero"></p>
loadTexts().then((t) => {
  document.querySelectorAll('[data-i18n]').forEach((node) => { node.textContent = text(t, node.dataset.i18n); });
}).catch(() => {});
