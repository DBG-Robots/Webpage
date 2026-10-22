// Blog: Übersicht (/blog/) und Beitrag (/blog/beitrag/?id=). Daten: content/de/blog.json { posts, events }, Beschriftungen: blog-seite.json.
// Ein Beitrag ist { id, date, title, teaser, visible, image, blocks[] }, der Text besteht aus denselben Bausteinen wie Textseiten.
import { loadConfig, loadTexts, loadJSON } from './data.js';
import { el } from './dom.js';
import { route, media, pageHead } from './ui.js';
import { renderBlocks } from './blocks.js';

const dateFmt = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
const time = (d) => el('time', { class: 'mono', datetime: d }, [dateFmt.format(new Date(d))]);
const body = (children) => el('div', { class: 'wrap page-body' }, children);
// Termin mit großem Datum: Tag groß, Monat und Jahr klein (Monatsname aus Intl, nicht aus dem Code)
const dayFmt = new Intl.DateTimeFormat('de-DE', { day: 'numeric' });
const monthFmt = new Intl.DateTimeFormat('de-DE', { month: 'short', year: 'numeric' });
const bigDate = (d) => el('time', { class: 'big-date', datetime: d }, [el('span', { class: 'day' }, [dayFmt.format(new Date(d))]), el('span', { class: 'mono' }, [monthFmt.format(new Date(d))])]);

function overview(c, config, data) {
  const posts = data.posts.filter((p) => p.visible !== false).sort((a, b) => b.date.localeCompare(a.date));
  const today = new Date().toISOString().slice(0, 10);
  const events = data.events.filter((e) => e.visible !== false && e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  return [
    pageHead({ heading: c.heading, intro: c.intro, band: c.head === 'band' }),
    body([el('div', { class: 'blog-grid' }, [
      posts.length
        ? el('ul', { class: 'posts logbook' }, posts.map((p) => el('li', {}, [time(p.date), el('div', {}, [el('h2', {}, [el('a', { href: route(config, 'post', p.id) }, [p.title])]), p.teaser ? el('p', {}, [p.teaser]) : null].filter(Boolean))])))
        : el('p', { class: 'empty' }, [c.empty]),
      el('aside', { class: 'plate events-plate', 'aria-labelledby': 'events-h' }, [
        el('h2', { id: 'events-h' }, [c.eventsHeading]),
        events.length
          ? el('ul', { class: 'events' }, events.map((e) => el('li', {}, [bigDate(e.date), el('span', {}, [e.title])])))
          : el('p', { class: 'empty' }, [c.eventsEmpty]),
      ]),
    ])]),
  ];
}

async function detail(c, config, data, t) {
  const d = c.detail;
  const id = new URLSearchParams(location.search).get('id');
  const p = data.posts.find((x) => x.visible !== false && x.id === id);
  const crumbs = el('nav', { class: 'crumbs mono', 'aria-label': d.breadcrumb }, [el('a', { href: config.routes.blog }, [d.breadcrumb])]);
  if (!p) return [pageHead({ heading: d.notFound, before: [crumbs] }), body([el('p', {}, [el('a', { class: 'btn', href: config.routes.blog }, [d.backToList])])])];
  document.title = `${p.title} – ${config.teamName}`;
  crumbs.append(' / ', el('span', { 'aria-current': 'page' }, [p.title]));
  return [
    pageHead({ heading: p.title, intro: p.teaser, before: [crumbs, time(p.date)] }),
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
