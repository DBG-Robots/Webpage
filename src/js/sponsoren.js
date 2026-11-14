// Sponsoren-Seite: baut alles aus Daten (content/de/sponsoren-seite.json, sponsoren.json, projekte.json, startseite.json (Treppe), site-config.json, de.json).
// Aufbau: dunkles Band mit Kontakt, Roboter mit Baustand, Treppe, Warum/Angebot, Ablauf, Logo-Wall, darunter Förderer und Partner.
import { loadConfig, loadTexts, loadJSON, items } from './data.js';
import { el } from './dom.js';
import { route, sheet, progressBars } from './ui.js';
import { pathSummary } from './path.js';

const optional = (path, fallback) => loadJSON(path).catch(() => fallback);
const wrap = (children, cls = '') => el('div', { class: `wrap ${cls}`.trim() }, children);
const section = (id, cls, children) => el('section', { id, class: `section ${cls}`, 'aria-labelledby': `${id}-h` }, [wrap(children)]);
const heading = (id, text) => el('h2', { id: `${id}-h` }, [text]);
const textOrNull = (v) => (v ? el('p', { class: 'lead' }, [v]) : null);

const block = (id, data) => el('section', { class: 'block', 'aria-labelledby': `${id}-h` }, [
  el('h2', { id: `${id}-h` }, [data.heading]),
  el('p', {}, [data.text]),
]);

function contactCard(c, config, t) {
  const s = t.sponsorPage;
  const card = el('aside', { class: 'contact-card', id: 'contact', 'aria-labelledby': 'contact-h' }, [el('h2', { id: 'contact-h' }, [c.contact.heading])]);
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

function band(c, config, t) {
  return el('section', { class: 'section on-dark sp-band', 'aria-labelledby': 'sp-h' }, [wrap([
    el('div', { class: 'sp-band-text' }, [el('h1', { id: 'sp-h' }, [c.heading]), el('p', { class: 'intro' }, [c.intro])]),
    contactCard(c, config, t),
  ], 'sponsor-grid')]);
}

// Woran wir bauen: Roboter als Zeichnungsblätter mit Baustand
function robots(c, config, list, t) {
  const visible = list.filter((p) => p.visible);
  if (!visible.length || !c.projects) return null;
  const cards = visible.map((p, i) => sheet({
    href: route(config, 'project', p.id), n: i + 1, m: visible.length, image: p.image,
    title: p.title, extra: progressBars(p, t), data: p.sheet, t, cls: 'project',
  }));
  return section('sp-robots', 'sp-robots', [heading('sp-robots', c.projects.heading), textOrNull(c.projects.text), el('div', { class: 'cards' }, cards)].filter(Boolean));
}

// Team auf einen Blick: Stufen, Arbeitsbereiche, Wettbewerbe aus den Treppen-Daten der Startseite (die Treppe selbst steht nur dort)
function path(c, steps) {
  if (!steps?.steps?.length || !c.path) return null;
  const more = c.path.more?.href ? el('p', {}, [el('a', { class: 'more', href: c.path.more.href }, [c.path.more.label])]) : null;
  return section('sp-path', 'sp-path', [
    el('div', { class: 'sp-path-text' }, [heading('sp-path', c.path.heading), textOrNull(c.path.text), more].filter(Boolean)),
    pathSummary(steps, c.path.labels || {}),
  ]);
}

function reasons(c) {
  return el('section', { class: 'section sp-reasons' }, [wrap([block('why', c.why), block('offer', c.offer)], 'sp-pair')]);
}

// Ablauf als echte Schrittfolge; der Satz aus CLAUDE.md 3.2 steht als Einleitung darüber
function process(c) {
  const steps = (c.process.steps || []).filter((s) => s.title);
  const box = el('section', { class: 'block', 'aria-labelledby': 'process-h' }, [
    el('h2', { id: 'process-h' }, [c.process.heading]),
    el('p', {}, [c.process.text]),
  ]);
  if (steps.length) {
    box.append(el('ol', { class: 'process-steps' }, steps.map((s, i) => el('li', {}, [
      el('span', { class: 'process-no mono', 'aria-hidden': 'true' }, [String(i + 1)]),
      el('strong', {}, [s.title]),
      s.text ? el('p', {}, [s.text]) : null,
    ].filter(Boolean)))));
  }
  return el('section', { class: 'section sp-process' }, [wrap([box])]);
}

// Ein Logo-Feld: Logo (mit Link, falls vorhanden) oder, solange kein Logo da ist, der Name als Text
function tile(s) {
  const inner = s.logo ? el('img', { src: s.logo, alt: s.name, loading: 'lazy' }) : el('span', { class: 'name' }, [s.name]);
  return el('li', {}, [s.href ? el('a', { href: s.href }, [inner]) : inner]);
}

// Gruppe „supporter“ = Förderer und Partner (eigene Wand unter den Sponsoren), alles andere = Sponsoren
const isSupporter = (s) => s.group === 'supporter';

function wall(c, config, list, t) {
  const visible = list.filter((s) => s.visible !== false && !isSupporter(s));
  const tiles = visible.map(tile);
  // Freier Platz: führt zum Kontakt (E-Mail, sonst Kontakt-Typenschild oben)
  if (c.wall.free) tiles.push(el('li', { class: 'free' }, [el('a', { href: config.contactEmail ? `mailto:${config.contactEmail}` : '#contact' }, [c.wall.free])]));
  const children = [heading('wall', c.wall.heading)];
  if (tiles.length) children.push(el('ul', { class: 'wall' }, tiles));
  if (!visible.length) children.push(el('p', { class: 'empty' }, [t.sponsorPage.wallEmpty]));
  return el('section', { class: 'section wall-section', 'aria-labelledby': 'wall-h' }, [wrap(children)]);
}

// Förderer und Partner: nur, wenn es sichtbare Einträge gibt
function supporters(c, list) {
  const visible = list.filter((s) => s.visible !== false && isSupporter(s));
  if (!visible.length || !c.supporters) return null;
  return el('section', { id: 'supporters', class: 'section supporters-section', 'aria-labelledby': 'supporters-h' }, [wrap([
    heading('supporters', c.supporters.heading),
    textOrNull(c.supporters.text),
    el('ul', { class: 'wall' }, visible.map(tile)),
  ].filter(Boolean))]);
}

async function render() {
  const root = document.getElementById('page');
  try {
    const [config, t, c, sponsorList, projectList, home] = await Promise.all([
      loadConfig(), loadTexts(), loadJSON('/content/de/sponsoren-seite.json'), optional('/content/de/sponsoren.json', []).then(items),
      optional('/content/de/projekte.json', []).then(items), optional('/content/de/startseite.json', {}),
    ]);
    root.replaceChildren(...[
      band(c, config, t),
      robots(c, config, projectList, t),
      path(c, home.path),
      reasons(c),
      process(c),
      wall(c, config, sponsorList, t),
      supporters(c, sponsorList),
    ].filter(Boolean));
    root.removeAttribute('aria-busy');
  } catch (err) {
    console.error(err);
    const t = await loadTexts().catch(() => ({}));
    root.replaceChildren(el('p', { class: 'wrap' }, [t.loadError || '']));
  }
}

render();
