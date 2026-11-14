// Startseite: baut alle Abschnitte aus Daten. Reihenfolge und Sichtbarkeit: site-config.json (homeSections).
// Texte: content/de/startseite.json und src/i18n/de.json. Projekte, Beiträge, Termine, Sponsoren: eigene JSON-Dateien.
import { loadConfig, loadTexts, loadJSON, items } from './data.js';
import { el } from './dom.js';
import { route, media, sheet, fill } from './ui.js';
import { stairs } from './path.js';
import { swipe } from './swipe.js';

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

// Gerade auf der Werkbank: ein Laufzettel mit dem, woran das Team gerade baut. Ist der Stand älter als
// hideAfterDays (Admin), verschwindet der Abschnitt von selbst, damit kein veralteter Stand stehen bleibt.
function workbench({ c, config, t }) {
  const w = c.workbench;
  const list = (w?.items || []).filter((x) => x.task);
  if (!list.length) return null;
  let date = w.date ? new Date(w.date) : null;
  if (date && Number.isNaN(date.getTime())) date = null; // ungültiges Datum: ohne Stand anzeigen statt die Seite zu stören
  const maxAge = w.hideAfterDays ?? 60;
  if (date && maxAge > 0 && (Date.now() - date) / 864e5 > maxAge) return null;
  const head = el('div', { class: 'ticket-head' }, [heading('workbench', w.heading)]);
  if (date) head.append(el('time', { class: 'mono', datetime: w.date }, [fill(t.home.workbenchDate, { date: dateFmt.format(date) })]));
  // Aufeinanderfolgende Aufgaben desselben Projekts stehen unter einer Projekt-Zeile
  const groups = [];
  list.forEach((x) => {
    const last = groups.at(-1);
    if (last && last.project === (x.project || '')) last.items.push(x);
    else groups.push({ project: x.project || '', projectId: x.projectId, items: [x] });
  });
  const task = (x) => el('li', x.done ? { class: 'is-done' } : {}, [
    el('span', { class: 'ticket-box', 'aria-hidden': 'true' }),
    el('span', { class: 'ticket-task' }, [el('span', { class: 'sr-only' }, [`${x.done ? t.home.workbenchDone : t.home.workbenchOpen}: `]), x.task]),
  ]);
  const body = groups.flatMap((g) => [
    g.project ? el('p', { class: 'ticket-proj mono' }, [g.projectId ? el('a', { href: route(config, 'project', g.projectId) }, [g.project]) : g.project]) : null,
    el('ul', { class: 'ticket-list' }, g.items.map(task)),
  ].filter(Boolean));
  return section('workbench', 'workbench', [wrap([el('div', { class: 'ticket' }, [head, ...body])])]);
}

function about({ c, config, t }) {
  const stats = el('dl', { class: 'datasheet', 'aria-label': t.home.statsHeading }, config.stats.map((s) => {
    const dd = el('dd', { class: 'mono' }, [s.value === null || s.value === undefined ? t.home.todoValue : String(s.value)]);
    if (Number.isFinite(Number(s.value)) && s.value !== null) dd.dataset.count = String(s.value);
    return el('div', {}, [el('dt', {}, [s.label]), el('span', { class: 'leader', 'aria-hidden': 'true' }), dd]);
  }));
  // Mit Kurzfassung: nur sie, der ganze Text klappt auf. Ohne: der ganze Text wie bisher.
  const body = c.about.short
    ? [el('p', { class: 'about-short' }, [c.about.short]), el('details', { class: 'about-more' }, [el('summary', {}, [t.home.aboutMore]), el('p', {}, [c.about.text])])]
    : [el('p', {}, [c.about.text])];
  return section('about', 'about', [wrap([
    el('div', { class: 'about-text' }, [heading('about', c.about.heading), ...body]),
    stats,
  ], 'about-grid')]);
}

// Die Treppe (Baustein in path.js), darunter der Link nach /mitmachen/
function path({ c, t }) {
  const d = c.path;
  if (!d?.steps?.length) return null;
  const head = el('div', { class: 'path-head' }, [heading('path', d.heading)]);
  if (d.intro) head.append(el('p', {}, [d.intro]));
  const children = [head, stairs(d, t)];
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
  // Auf dem Handy zum Wischen (Kurztext dort ausgeblendet, home.css), am Computer als Raster
  const grid = el('div', { class: 'cards' }, cards);
  const children = [heading('projects', c.projects.heading), swipe(grid, { label: t.swipe.robotsLabel, counter: t.swipe.robotOf, items: '.sheet', t })];
  if (c.projects.all?.href) children.push(el('p', { class: 'projects-all' }, [link('more', c.projects.all)]));
  return section('projects', 'projects', [wrap(children)]);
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
  const visible = list.filter((s) => s.visible !== false && s.group !== 'supporter' && s.logo);
  const children = [heading('sponsors', c.sponsors.heading), el('p', {}, [c.sponsors.text])];
  // Freie Plätze: leere Montageplatten mit Bohrlöchern hinter den echten Logos (Anzahl und Text im Admin, 0 = keine)
  const slots = Array.from({ length: Math.max(0, Math.min(Number(c.sponsors.slots?.count) || 0, 6)) }, () => (
    el('li', { class: 'slot', 'aria-hidden': 'true' }, [el('span', { class: 'mono' }, [c.sponsors.slots.label || ''])])
  ));
  if (visible.length || slots.length) {
    children.push(el('ul', { class: 'logos' }, [...visible.map((s) => {
      const img = el('img', { src: s.logo, alt: s.name, loading: 'lazy' });
      return el('li', {}, [s.href ? el('a', { href: s.href }, [img]) : img]);
    }), ...slots]));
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

const RENDERERS = { hero, workbench, path, about, projects, try: tryOut, news, sponsors, join };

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
