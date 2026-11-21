// Blog: Übersicht (/blog/) und Beitrag (/blog/beitrag/?id=). Daten: content/de/blog.json { posts, events }, Beschriftungen: blog-seite.json.
// Ein Beitrag ist { id, date, author, title, teaser, visible, image, blocks[] } (author = Kennung eines Steckbriefs), der Text besteht aus denselben Bausteinen wie Textseiten.
import { loadConfig, loadTexts, loadJSON } from './data.js';
import { locale } from './lang.js';
import { el } from './dom.js';
import { route, media, pageHead } from './ui.js';
import { renderBlocks } from './blocks.js';

const dateFmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' });
const time = (d) => el('time', { class: 'mono', datetime: d }, [dateFmt.format(new Date(d))]);
const body = (children) => el('div', { class: 'wrap page-body' }, children);
// Termin mit großem Datum: Tag groß, Monat und Jahr klein (Monatsname aus Intl, nicht aus dem Code)
const dayFmt = new Intl.DateTimeFormat(locale, { day: 'numeric' });
const monthFmt = new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric' });
const weekdayFmt = new Intl.DateTimeFormat(locale, { weekday: 'short' });
const monthHeadFmt = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' });
const relFmt = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
const bigDate = (d, small = monthFmt) => el('time', { class: 'big-date', datetime: d }, [el('span', { class: 'day' }, [dayFmt.format(new Date(d))]), el('span', { class: 'mono' }, [small.format(new Date(d))])]);

// Termin-Leiter: zwei Holme, jedes Datum eine Sprosse, jeder Monat eine dicke Sprosse. Der nächste Termin ist hervorgehoben.
function ladder(c, events, today) {
  const months = new Map();
  for (const e of events) {
    const key = e.date.slice(0, 7);
    if (!months.has(key)) months.set(key, []);
    months.get(key).push(e);
  }
  const days = (d) => Math.round((new Date(d) - new Date(today)) / 864e5);
  return el('ol', { class: 'ladder' }, [...months].map(([key, list], m) => el('li', { class: 'ladder-month' }, [
    el('h3', { class: 'mono' }, [monthHeadFmt.format(new Date(`${key}-01`))]),
    el('ol', {}, list.map((e, i) => el('li', { class: `rung${m === 0 && i === 0 ? ' is-next' : ''}` }, [
      bigDate(e.date, weekdayFmt),
      el('div', { class: 'rung-body' }, [
        m === 0 && i === 0 && c.nextLabel ? el('span', { class: 'rung-next mono' }, [c.nextLabel]) : null,
        el('strong', {}, [e.title]),
        e.time || e.place ? el('span', { class: 'rung-meta' }, [[e.time, e.place].filter(Boolean).join(', ')]) : null,
        el('span', { class: 'rung-soon mono' }, [relFmt.format(days(e.date), 'day')]),
      ].filter(Boolean)),
    ]))),
  ])));
}

function overview(c, config, data) {
  const posts = data.posts.filter((p) => p.visible !== false).sort((a, b) => b.date.localeCompare(a.date));
  const today = new Date().toISOString().slice(0, 10);
  const events = data.events.filter((e) => e.visible !== false && e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  return [
    pageHead({ heading: c.heading, intro: c.intro, variant: c.head }),
    body([el('div', { class: 'blog-grid' }, [
      posts.length
        ? el('ul', { class: 'posts logbook' }, posts.map((p) => el('li', {}, [time(p.date), el('div', {}, [el('h2', {}, [el('a', { href: route(config, 'post', p.id) }, [p.title])]), p.teaser ? el('p', {}, [p.teaser]) : null].filter(Boolean))])))
        : el('p', { class: 'empty' }, [c.empty]),
      el('aside', { class: 'events-plate', 'aria-labelledby': 'events-h' }, [
        el('h2', { id: 'events-h' }, [c.eventsHeading]),
        events.length ? ladder(c, events, today) : el('p', { class: 'empty' }, [c.eventsEmpty]),
      ]),
    ])]),
  ];
}

// Autor:in eines Beitrags: Kennung eines Team-Steckbriefs (content/de/team/<kennung>.json).
// Name und Link erscheinen nur, wenn der Steckbrief sichtbar ist und das Einverständnis vorliegt.
async function byline(id, d, config) {
  if (!id) return null;
  const m = await loadJSON(`/content/de/team/${encodeURIComponent(id)}.json`).catch(() => null);
  if (!m?.name || m.consent !== true || m.visible === false) return null;
  return el('p', { class: 'byline' }, [`${d.byLabel || ''} `, el('a', { href: route(config, 'member', id) }, [m.name])]);
}

async function detail(c, config, data, t) {
  const d = c.detail;
  const id = new URLSearchParams(location.search).get('id');
  const p = data.posts.find((x) => x.visible !== false && x.id === id);
  const crumbs = el('nav', { class: 'crumbs mono', 'aria-label': d.breadcrumb }, [el('a', { href: config.routes.blog }, [d.breadcrumb])]);
  if (!p) return [pageHead({ heading: d.notFound, before: [crumbs] }), body([el('p', {}, [el('a', { class: 'btn', href: config.routes.blog }, [d.backToList])])])];
  document.title = `${p.title} – ${config.teamName}`;
  crumbs.append(' / ', el('span', { 'aria-current': 'page' }, [p.title]));
  const head = pageHead({ heading: p.title, intro: p.teaser, before: [crumbs, time(p.date)] });
  const by = await byline(p.author, d, config);
  if (by) head.firstChild.append(by);
  return [
    head,
    body([
      p.image?.src ? media(p.image, '16 / 9', t) : null,
      el('div', { class: 'blocks' }, await renderBlocks(p.blocks, { config, t })),
    ].filter(Boolean)),
  ];
}

async function render() {
  const root = document.getElementById('page');
  try {
    const [config, t, c, data] = await Promise.all([loadConfig(), loadTexts(), loadJSON('/content/de/blog-seite.json'), loadJSON('/content/de/blog.json')]);
    root.replaceChildren(...(root.dataset.view === 'detail' ? await detail(c, config, data, t) : overview(c, config, data)));
    root.removeAttribute('aria-busy');
  } catch (err) {
    console.error(err);
    const t = await loadTexts().catch(() => ({}));
    root.replaceChildren(el('p', { class: 'wrap' }, [t.loadError || '']));
  }
}

render();
