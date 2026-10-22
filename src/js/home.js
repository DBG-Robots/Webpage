// Startseite: baut alle Abschnitte aus Daten. Reihenfolge und Sichtbarkeit: site-config.json (homeSections).
// Texte: content/de/startseite.json und src/i18n/de.json. Projekte, Beiträge, Termine, Sponsoren: eigene JSON-Dateien.
import { loadConfig, loadTexts, loadJSON, items } from './data.js';
import { el } from './dom.js';
import { route, media, sheet, fill } from './ui.js';

const dateFmt = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
const optional = (path, fallback) => loadJSON(path).catch(() => fallback);

const link = (cls, item) => el('a', { class: cls, href: item.href }, [item.label]);
const section = (id, cls, children) => el('section', { id, class: `section ${cls}`, 'aria-labelledby': `${id}-h` }, children);
const heading = (id, textValue) => el('h2', { id: `${id}-h` }, [textValue]);
const wrap = (children, cls = '') => el('div', { class: `wrap ${cls}`.trim() }, children);

function hero({ c, t }) {
  const h = c.hero;
  const figure = el('div', { class: 'hero-media' }, [media(h.image, '4 / 3', t)]);
  if (h.image?.figure) figure.append(el('div', { class: 'dim' }, [el('span', {}, [h.image.figure])]));
  return el('section', { id: 'hero', class: 'section hero on-dark' }, [wrap([
    el('div', { class: 'hero-text' }, [
      el('h1', {}, [h.text]),
      el('p', { class: 'actions' }, [link('btn', h.primary), link('btn btn-ghost', h.secondary)]),
    ]),
    figure,
  ], 'hero-grid')]);
}

function about({ c, config, t }) {
  const stats = el('dl', { class: 'datasheet', 'aria-label': t.home.statsHeading }, config.stats.map((s) => {
    const dd = el('dd', { class: 'mono' }, [s.value === null || s.value === undefined ? t.home.todoValue : String(s.value)]);
    if (Number.isFinite(Number(s.value)) && s.value !== null) dd.dataset.count = String(s.value);
    return el('div', {}, [el('dt', {}, [s.label]), el('span', { class: 'leader', 'aria-hidden': 'true' }), dd]);
  }));
  return section('about', 'about', [wrap([
    el('div', { class: 'about-text' }, [heading('about', c.about.heading), el('p', {}, [c.about.text])]),
    stats,
  ], 'about-grid')]);
}

// Die Treppe: Stufen von links (Einstieg) nach rechts (Oberstufe), darunter Wettbewerbe als Klammern über ihren Stufen.
// Auf dem Handy stehen die Stufen untereinander, die Klammern am rechten Rand (CSS, gleiche Daten).
function path({ c, t }) {
  const d = c.path;
  if (!d?.steps?.length) return null;
  const count = d.steps.length;
  const steps = el('ol', { class: 'stairs' }, d.steps.map((s, i) => el('li', { class: 'step', style: `--i: ${i + 1}; --rise: ${(i + 1) / count}` }, [
    s.label ? el('span', { class: 'step-no mono' }, [s.label]) : null,
    el('h3', {}, [s.title]),
    s.text ? el('p', {}, [s.text]) : null,
    s.branches?.length ? el('ul', { class: 'branches' }, s.branches.map((b) => el('li', { class: 'branch' }, [b]))) : null,
  ].filter(Boolean))));
  const grid = el('div', { class: 'path-grid', style: `--steps: ${count}` }, [steps]);
  const comps = (d.competitions || []).filter((x) => x.name && x.from && x.to);
  if (comps.length) {
    grid.append(el('ul', { class: 'competitions', 'aria-label': t.home.competitions }, comps.map((x) => {
      const from = Math.max(1, Math.min(x.from, count));
      const to = Math.max(from, Math.min(x.to, count));
      return el('li', { class: 'competition', style: `--from: ${from}; --end: ${to + 1}` }, [
        el('strong', {}, [x.name]),
        x.leagues?.length ? el('span', { class: 'leagues' }, [x.leagues.join(', ')]) : null,
        el('span', { class: 'range mono' }, [fill(t.home.range, { from, to })]),
      ].filter(Boolean));
    })));
  }
  const head = el('div', { class: 'path-head' }, [heading('path', d.heading)]);
  if (d.intro) head.append(el('p', {}, [d.intro]));
  const children = [head, grid];
  if (d.moreLink?.href) children.push(el('p', {}, [link('more', d.moreLink)]));
  return section('path', 'path', [wrap(children)]);
}

function projects({ c, config, projects: list, t }) {
  const items = list.filter((p) => p.visible);
  if (!items.length) return null;
  const cards = items.map((p, i) => sheet({
    href: route(config, 'project', p.id), n: i + 1, m: items.length, image: p.image, ratio: i === 0 ? '16 / 9' : '4 / 3',
    title: p.title, teaser: p.teaser, more: c.projects.more, data: p.sheet, t, cls: `project${i === 0 ? ' featured' : ''}`,
  }));
  return section('projects', 'projects', [wrap([heading('projects', c.projects.heading), el('div', { class: 'cards' }, cards)])]);
}

function tryOut({ c }) {
  const box = el('div', { class: 'try-card' }, [
    heading('try', c.try.heading),
    el('p', {}, [c.try.text]),
    link('btn', c.try.button),
  ]);
  if (c.try.sticker) box.prepend(el('span', { class: 'sticker' }, [c.try.sticker]));
  return section('try', 'try', [wrap([box])]);
}

function news({ c, config, posts, events, t }) {
  const latest = posts.filter((p) => p.visible !== false).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const today = new Date().toISOString().slice(0, 10);
  const next = events.filter((e) => e.visible !== false && e.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
  const list = latest.length
    ? el('ul', { class: 'posts logbook' }, latest.map((p) => el('li', {}, [
      el('time', { class: 'mono', datetime: p.date }, [dateFmt.format(new Date(p.date))]),
      el('a', { href: route(config, 'post', p.id) }, [p.title]),
    ])))
    : el('p', { class: 'empty' }, [t.home.emptyNews]);
  const left = el('div', { class: 'news-list' }, [heading('news', c.news.heading), list]);
  if (latest.length) left.append(link('more', c.news.all));
  const children = [left];
  if (next) {
    children.push(el('aside', { class: 'event', 'aria-label': c.news.eventsHeading }, [
      el('h3', {}, [c.news.eventsHeading]),
      el('time', { class: 'mono', datetime: next.date }, [dateFmt.format(new Date(next.date)) + (next.time ? `, ${next.time}` : '')]),
      el('p', {}, [next.title + (next.place ? `, ${next.place}` : '')]),
    ]));
  }
  return section('news', 'news', [wrap(children, 'news-grid')]);
}

function sponsors({ c, sponsors: list }) {
  const visible = list.filter((s) => s.visible !== false);
  const children = [heading('sponsors', c.sponsors.heading), el('p', {}, [c.sponsors.text])];
  if (visible.length) {
    children.push(el('ul', { class: 'logos' }, visible.map((s) => {
      const img = el('img', { src: s.logo, alt: s.name, loading: 'lazy' });
      return el('li', {}, [s.href ? el('a', { href: s.href }, [img]) : img]);
    })));
  }
  children.push(el('p', {}, [link('btn', c.sponsors.button)]));
  return section('sponsors', 'sponsors', [wrap(children)]);
}

function join({ c, t }) {
  return section('join', 'join', [wrap([
    heading('join', c.join.heading),
    el('p', {}, [c.join.text]),
    el('dl', { class: 'facts' }, [
      el('div', {}, [el('dt', {}, [t.home.contactPerson]), el('dd', { class: 'mono' }, [c.join.contactPerson])]),
      el('div', {}, [el('dt', {}, [t.home.course]), el('dd', { class: 'mono' }, [c.join.course])]),
    ]),
    el('p', {}, [link('btn', c.join.button)]),
  ])]);
}

const RENDERERS = { hero, path, about, projects, try: tryOut, news, sponsors, join };

// Kennzahlen hochzählen, wenn Zahlen vorhanden sind (nur mit Animationen, nie bei reduzierter Bewegung)
function animateCounters(root) {
  const animate = document.documentElement.dataset.animations === 'on' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!animate || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    io.unobserve(entry.target);
    const end = Number(entry.target.dataset.count);
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min((now - t0) / 800, 1);
      entry.target.textContent = String(Math.round(end * p));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }));
  root.querySelectorAll('[data-count]').forEach((n) => io.observe(n));
}

async function render() {
  const root = document.getElementById('home');
  try {
    const [config, t, c, projectList, blog, sponsorList] = await Promise.all([
      loadConfig(), loadTexts(), loadJSON('/content/de/startseite.json'),
      optional('/content/de/projekte.json', []), optional('/content/de/blog.json', { posts: [], events: [] }), optional('/content/de/sponsoren.json', []),
    ]);
    const ctx = { config, t, c, projects: items(projectList), posts: blog.posts || [], events: blog.events || [], sponsors: items(sponsorList) };
    const sections = config.homeSections.filter((s) => s.visible && RENDERERS[s.id]).map((s) => RENDERERS[s.id](ctx)).filter(Boolean);
    root.replaceChildren(...sections);
    root.removeAttribute('aria-busy');
    animateCounters(root);
  } catch (err) {
    console.error(err);
    const t = await loadTexts().catch(() => ({}));
    root.replaceChildren(el('p', { class: 'wrap' }, [t.loadError || '']));
  }
}

render();
