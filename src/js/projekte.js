// Projekte: Übersicht (/projekte/) und Detailseite (/projekte/projekt/?id=...).
// Daten: content/de/projekte.json (Projekte), content/de/projekte-seite.json (Beschriftungen), site-config.json (routes).
import { loadConfig, loadTexts, loadJSON, items } from './data.js';
import { el } from './dom.js';
import { route, media, sheet, titleblock, datasheet, fill } from './ui.js';

const textOrNull = (v) => (v ? el('p', {}, [v]) : null);
// Code-Link: der Admin speichert ihn als Text, ältere Daten als { href }. Nur http(s) zulassen.
const codeHref = (code) => {
  const h = String((typeof code === 'string' ? code : code?.href) || '').trim();
  return /^https?:\/\//i.test(h) ? h : null;
};

function overview(c, config, list, t) {
  const items = list.filter((p) => p.visible);
  const cards = items.map((p, i) => sheet({
    href: route(config, 'project', p.id), n: i + 1, m: items.length, image: p.image,
    title: p.title, titleTag: 'h2', teaser: p.teaser, more: c.more, data: p.sheet, t, cls: 'project',
  }));
  return [
    el('h1', {}, [c.heading]),
    el('p', { class: 'intro' }, [c.intro]),
    items.length ? el('div', { class: 'cards' }, cards) : el('p', { class: 'empty' }, [c.empty]),
  ];
}

const sectionOf = (id, title, children) => el('section', { class: 'block', 'aria-labelledby': `${id}-h` }, [el('h2', { id: `${id}-h` }, [title]), ...children]);

function gallery(d, p) {
  const shots = (p.gallery || []).filter((g) => g.src);
  if (!shots.length) return null;
  const list = el('ul', { class: 'gallery' }, shots.map((g, i) => el('li', {}, [
    el('figure', {}, [
      el('img', { src: g.src, alt: g.alt || '', loading: 'lazy' }),
      el('figcaption', { class: 'mono' }, [`${d.figure} ${i + 2}${g.caption ? ': ' + g.caption : ''}`]),
    ]),
  ])));
  return sectionOf('gallery', d.gallery, [list]);
}

function parts(d, docs) {
  if (!docs.parts?.length) return el('p', { class: 'empty' }, [d.partsEmpty]);
  const rows = docs.parts.map((x) => el('tr', {}, [el('td', {}, [x.name]), el('td', { class: 'mono' }, [String(x.amount ?? '')]), el('td', {}, [x.note || ''])]));
  return el('table', { class: 'parts' }, [
    el('thead', {}, [el('tr', {}, [el('th', { scope: 'col' }, [d.partName]), el('th', { scope: 'col' }, [d.partAmount]), el('th', { scope: 'col' }, [d.partNote])])]),
    el('tbody', {}, rows),
  ]);
}

function docsSection(d, docs) {
  // Schalter im Admin: ohne Vorlage nur Einleitung und Links (z. B. eine fertige Anleitung auf GitHub)
  if (docs.template === false) {
    const links = (docs.files || []).filter((f) => f.href);
    return sectionOf('docs', d.docsHeading, [
      textOrNull(docs.intro),
      links.length ? el('ul', { class: 'files' }, links.map((f) => el('li', {}, [el('a', { href: f.href }, [f.label || f.href])]))) : el('p', { class: 'empty' }, [d.filesEmpty]),
    ].filter(Boolean));
  }
  const steps = docs.steps?.length
    ? el('ol', { class: 'steps' }, docs.steps.map((s) => el('li', {}, [el('strong', {}, [s.title]), s.text ? el('p', {}, [s.text]) : null].filter(Boolean))))
    : el('p', { class: 'empty' }, [d.stepsEmpty]);
  const files = docs.files?.length
    ? el('ul', { class: 'files' }, docs.files.map((f) => el('li', {}, [el('a', { href: f.href }, [f.label])])))
    : el('p', { class: 'empty' }, [d.filesEmpty]);
  return sectionOf('docs', d.docsHeading, [
    el('p', { class: 'lead' }, [d.docsLead]),
    textOrNull(docs.intro),
    el('h3', {}, [d.parts]), parts(d, docs),
    el('h3', {}, [d.steps]), steps,
    el('h3', {}, [d.files]), files,
  ].filter(Boolean));
}

// Kopf der Detailseite als großes Zeichnungsblatt: Foto links, Datenblatt rechts, Schriftfeld unten
function headSheet(p, n, m, t) {
  const data = datasheet(p, t);
  return el('section', { class: `sheet detail-sheet${data ? ' has-data' : ''}`, 'aria-label': p.title }, [
    el('span', { class: 'sheet-no mono' }, [fill(t.sheet.sheetOf, { n, m })]),
    el('div', { class: 'detail-body' }, [
      el('div', { class: 'sheet-fig' }, [media(p.image, '4 / 3', t), el('span', { class: 'fig-no mono' }, [fill(t.sheet.figure, { n: 1 })])]),
      data,
    ].filter(Boolean)),
    titleblock({ title: p.title, titleTag: 'p', data: p.sheet, t }),
  ]);
}

function detail(c, config, list, t) {
  const d = c.detail;
  const id = new URLSearchParams(location.search).get('id');
  const visible = list.filter((x) => x.visible);
  const p = visible.find((x) => x.id === id);
  const crumbs = el('nav', { class: 'crumbs mono', 'aria-label': d.breadcrumb }, [el('a', { href: '/projekte/' }, [d.breadcrumb])]);
  if (!p) {
    return [crumbs, el('h1', {}, [d.notFound]), el('p', {}, [el('a', { class: 'btn', href: '/projekte/' }, [d.backToList])])];
  }
  document.title = `${p.title} – ${config.teamName}`;
  crumbs.append(' / ', el('span', { 'aria-current': 'page' }, [p.title]));
  const docs = p.docs || {};
  return [
    crumbs,
    el('h1', {}, [p.title]),
    el('p', { class: 'intro' }, [p.teaser]),
    headSheet(p, visible.indexOf(p) + 1, visible.length, t),
    el('div', { class: 'detail-grid' }, [
      sectionOf('goal', d.goal, [textOrNull(p.goal)].filter(Boolean)),
      sectionOf('build', d.build, [textOrNull(p.build)].filter(Boolean)),
    ]),
    gallery(d, p),
    docsSection(d, docs),
    codeHref(p.code) ? sectionOf('code', d.code, [el('p', {}, [el('a', { class: 'btn', href: codeHref(p.code) }, [d.codeLink])])]) : null,
  ].filter(Boolean);
}

async function render() {
  const root = document.getElementById('page');
  try {
    const [config, t, c, list] = await Promise.all([loadConfig(), loadTexts(), loadJSON('/content/de/projekte-seite.json'), loadJSON('/content/de/projekte.json').then(items)]);
    root.replaceChildren(...(root.dataset.view === 'detail' ? detail(c, config, list, t) : overview(c, config, list, t)));
    root.removeAttribute('aria-busy');
  } catch (err) {
    console.error(err);
    const t = await loadTexts().catch(() => ({}));
    root.replaceChildren(el('p', {}, [t.loadError || '']));
  }
}

render();
