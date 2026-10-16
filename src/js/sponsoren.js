// Sponsoren-Seite: baut alles aus Daten (content/de/sponsoren-seite.json, sponsoren.json, site-config.json, de.json).
import { loadConfig, loadTexts, loadJSON, items } from './data.js';
import { el } from './dom.js';

const block = (id, data) => el('section', { class: 'block', 'aria-labelledby': `${id}-h` }, [
  el('h2', { id: `${id}-h` }, [data.heading]),
  el('p', {}, [data.text]),
]);

function contactCard(c, config, t) {
  const s = t.sponsorPage;
  const card = el('aside', { class: 'contact-card', 'aria-labelledby': 'contact-h' }, [el('h2', { id: 'contact-h' }, [c.contact.heading])]);
  if (config.contactEmail) {
    card.append(
      el('p', { class: 'mono mail' }, [config.contactEmail]),
      el('p', {}, [el('a', { class: 'btn', href: `mailto:${config.contactEmail}` }, [c.contact.button])]),
      el('p', { class: 'hint' }, [s.privacyHint + ' ', el('a', { href: s.privacyHref }, [s.privacyLink])]),
    );
  } else {
    card.append(el('p', { class: 'mono mail' }, [s.emailMissing]));
  }
  return card;
}

function wall(c, list, t) {
  const visible = list.filter((s) => s.visible !== false);
  const content = visible.length
    ? el('ul', { class: 'wall' }, visible.map((s) => {
      const img = el('img', { src: s.logo, alt: s.name, loading: 'lazy' });
      return el('li', {}, [s.href ? el('a', { href: s.href }, [img]) : img]);
    }))
    : el('p', { class: 'empty' }, [t.sponsorPage.wallEmpty]);
  return el('section', { class: 'wall-section', 'aria-labelledby': 'wall-h' }, [el('h2', { id: 'wall-h' }, [c.wall.heading]), content]);
}

async function render() {
  const root = document.getElementById('page');
  try {
    const [config, t, c, sponsorList] = await Promise.all([
      loadConfig(), loadTexts(), loadJSON('/content/de/sponsoren-seite.json'), loadJSON('/content/de/sponsoren.json').then(items).catch(() => []),
    ]);
    root.replaceChildren(
      el('h1', {}, [c.heading]),
      el('p', { class: 'intro' }, [c.intro]),
      el('div', { class: 'sponsor-grid' }, [
        el('div', { class: 'texts' }, [block('why', c.why), block('offer', c.offer), block('process', c.process)]),
        contactCard(c, config, t),
      ]),
      wall(c, sponsorList, t),
    );
    root.removeAttribute('aria-busy');
  } catch (err) {
    console.error(err);
    const t = await loadTexts().catch(() => ({}));
    root.replaceChildren(el('p', {}, [t.loadError || '']));
  }
}

render();
