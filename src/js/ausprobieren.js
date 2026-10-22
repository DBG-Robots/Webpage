// Ausprobieren: Übersicht (/ausprobieren/) und Rahmenseite (/ausprobieren/demo/?id=...).
// Daten: demos/demos.json ({ items }), content/de/ausprobieren-seite.json (Beschriftungen), site-config.json (routes).
import { loadConfig, loadTexts, loadJSON, items } from './data.js';
import { el } from './dom.js';
import { route, media, pageHead } from './ui.js';

const label = (map, key) => map[key] || key;
const body = (children) => el('div', { class: 'wrap page-body' }, children);
const LEVELS = { easy: 1, medium: 2, hard: 3 };

// Schwierigkeit als drei Punkte (nur Optik), daneben immer als Text: nicht nur Farbe zur Unterscheidung (CLAUDE.md 6)
function difficulty(c, key) {
  if (!key) return null;
  const n = LEVELS[key] || 0;
  return el('p', { class: 'diff' }, [
    el('span', { class: 'pips', 'aria-hidden': 'true' }, [1, 2, 3].map((i) => el('i', { class: i <= n ? 'on' : '' }))),
    el('span', { class: 'mono' }, [`${c.difficulty.label}: ${label(c.difficulty, key)}`]),
  ]);
}

function card(c, config, d, t) {
  // Demo als Steckmodul: Pinleiste oben, Typ als Beschriftung, Schwierigkeit als Punkte
  return el('a', { class: 'card demo module', href: route(config, 'demo', d.id) }, [
    el('span', { class: 'module-type mono' }, [label(c.types, d.type)]),
    media(d.image, '4 / 3', t),
    el('h2', {}, [d.title]),
    d.description ? el('p', {}, [d.description]) : null,
    difficulty(c, d.difficulty),
    el('span', { class: 'more' }, [c.more]),
  ].filter(Boolean));
}

function overview(c, config, list, t) {
  const demos = list.filter((d) => d.visible);
  const types = [...new Set(demos.map((d) => d.type))];
  const grid = el('div', { class: 'cards' });
  const draw = (type) => grid.replaceChildren(...demos.filter((d) => !type || d.type === type).map((d) => card(c, config, d, t)));
  draw(null);
  const head = pageHead({ heading: c.heading, intro: c.intro });
  const out = [];
  // Ohne Demos: freie Steckplätze zeigen, was hier hinkommt
  if (!demos.length) return [head, body([el('p', { class: 'empty' }, [c.empty]), el('ul', { class: 'slots', 'aria-hidden': 'true' }, [1, 2, 3].map(() => el('li', { class: 'slot' }, [el('span', { class: 'mono' }, [c.slot])])))])];
  if (types.length > 1) {
    const bar = el('div', { class: 'filter', role: 'group', 'aria-label': c.filterLabel });
    const buttons = [[null, c.filterAll], ...types.map((x) => [x, label(c.types, x)])].map(([type, text]) => {
      const b = el('button', { type: 'button', class: 'chip', 'aria-pressed': String(type === null) }, [text]);
      b.addEventListener('click', () => { buttons.forEach((o) => o.setAttribute('aria-pressed', String(o === b))); draw(type); });
      return b;
    });
    bar.append(...buttons);
    out.push(bar);
  }
  return [head, body([...out, grid])];
}

// Vollbild: Fullscreen-API, wo sie für das Element erlaubt ist; sonst (iPhone-Safari) CSS-Vollbild mit Schließen-Knopf.
function stage(c, demo) {
  const frame = el('iframe', { src: /^\/demos\/[a-z0-9-]+\/$/.test(demo.path) ? demo.path : 'about:blank', title: `${c.iframeTitle}: ${demo.title}`, loading: 'lazy', allow: 'fullscreen' });
  const wrap = el('div', { class: 'stage' }, [frame]);
  const open = el('button', { type: 'button', class: 'btn btn-ghost' }, [c.fullscreen]);
  const close = el('button', { type: 'button', class: 'btn stage-close', hidden: '' }, [c.closeFullscreen]);
  wrap.append(close);
  const css = (on) => { wrap.classList.toggle('is-full', on); close.hidden = !on; document.documentElement.classList.toggle('stage-open', on); if (on) close.focus(); else open.focus(); };
  open.addEventListener('click', async () => {
    if (wrap.requestFullscreen && document.fullscreenEnabled) {
      try { await wrap.requestFullscreen(); return; } catch { /* Fallback */ }
    }
    css(true);
  });
  close.addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : css(false)));
  document.addEventListener('fullscreenchange', () => { close.hidden = !document.fullscreenElement; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && wrap.classList.contains('is-full')) css(false); });
  return { wrap, open };
}

function detail(c, config, list, t) {
  const d = c.detail;
  const id = new URLSearchParams(location.search).get('id');
  const demo = list.find((x) => x.visible && x.id === id);
  const crumbs = el('nav', { class: 'crumbs mono', 'aria-label': d.breadcrumb }, [el('a', { href: config.routes.ausprobieren }, [d.breadcrumb])]);
  if (!demo) return [pageHead({ heading: d.notFound, before: [crumbs] }), body([el('p', {}, [el('a', { class: 'btn', href: config.routes.ausprobieren }, [d.backToList])])])];
  document.title = `${demo.title} – ${config.teamName}`;
  crumbs.append(' / ', el('span', { 'aria-current': 'page' }, [demo.title]));
  const { wrap, open } = stage(d, demo);
  return [
    pageHead({ heading: demo.title, intro: demo.description, before: [crumbs] }),
    body([
      el('p', { class: 'actions' }, [el('a', { class: 'btn btn-ghost', href: config.routes.ausprobieren }, [`← ${d.backToList}`]), open]),
      wrap,
      el('section', { class: 'block', 'aria-labelledby': 'controls-h' }, [el('h2', { id: 'controls-h' }, [d.controls]), el('p', {}, [demo.controls || d.controlsEmpty])]),
      el('p', {}, [el('a', { href: demo.path }, [d.directLink])]),
    ]),
  ];
}

async function render() {
  const root = document.getElementById('page');
  try {
    const [config, t, c, list] = await Promise.all([loadConfig(), loadTexts(), loadJSON('/content/de/ausprobieren-seite.json'), loadJSON('/demos/demos.json').then(items)]);
    root.replaceChildren(...(root.dataset.view === 'detail' ? detail(c, config, list, t) : overview(c, config, list, t)));
    root.removeAttribute('aria-busy');
  } catch (err) {
    console.error(err);
    const t = await loadTexts().catch(() => ({}));
    root.replaceChildren(el('p', { class: 'wrap' }, [t.loadError || '']));
  }
}

render();
