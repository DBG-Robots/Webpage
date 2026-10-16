// Blog: Übersicht (/blog/) und Beitrag (/blog/beitrag/?id=). Daten: content/de/blog.json { posts, events }, Beschriftungen: blog-seite.json.
// Ein Beitrag ist { id, date, title, teaser, visible, image, blocks[] }, der Text besteht aus denselben Bausteinen wie Textseiten.
import { loadConfig, loadTexts, loadJSON } from './data.js';
import { el } from './dom.js';
import { route, media } from './ui.js';
import { renderBlocks } from './blocks.js';

const dateFmt = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
const time = (d) => el('time', { class: 'mono', datetime: d }, [dateFmt.format(new Date(d))]);

function overview(c, config, data) {
  const posts = data.posts.filter((p) => p.visible !== false).sort((a, b) => b.date.localeCompare(a.date));
  const today = new Date().toISOString().slice(0, 10);
  const events = data.events.filter((e) => e.visible !== false && e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  return [
    el('h1', {}, [c.heading]),
    c.intro ? el('p', { class: 'intro' }, [c.intro]) : null,
    el('div', { class: 'blog-grid' }, [
      posts.length
        ? el('ul', { class: 'posts' }, posts.map((p) => el('li', {}, [time(p.date), el('h2', {}, [el('a', { href: route(config, 'post', p.id) }, [p.title])]), p.teaser ? el('p', {}, [p.teaser]) : null].filter(Boolean))))
        : el('p', { class: 'empty' }, [c.empty]),
      el('aside', { 'aria-labelledby': 'events-h' }, [
        el('h2', { id: 'events-h' }, [c.eventsHeading]),
        events.length
          ? el('ul', { class: 'events' }, events.map((e) => el('li', {}, [time(e.date), el('span', {}, [e.title])])))
          : el('p', { class: 'empty' }, [c.eventsEmpty]),
      ]),
    ]),
  ].filter(Boolean);
}

async function detail(c, config, data, t) {
  const d = c.detail;
  const id = new URLSearchParams(location.search).get('id');
  const p = data.posts.find((x) => x.visible !== false && x.id === id);
  const crumbs = el('nav', { class: 'crumbs mono', 'aria-label': d.breadcrumb }, [el('a', { href: config.routes.blog }, [d.breadcrumb])]);
  if (!p) return [crumbs, el('h1', {}, [d.notFound]), el('p', {}, [el('a', { class: 'btn', href: config.routes.blog }, [d.backToList])])];
  document.title = `${p.title} – ${config.teamName}`;
  crumbs.append(' / ', el('span', { 'aria-current': 'page' }, [p.title]));
  return [
    crumbs,
    time(p.date),
    el('h1', {}, [p.title]),
    p.teaser ? el('p', { class: 'intro' }, [p.teaser]) : null,
    p.image?.src ? media(p.image, '16 / 9', t) : null,
    el('div', { class: 'blocks' }, await renderBlocks(p.blocks, { config, t })),
  ].filter(Boolean);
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
    root.replaceChildren(el('p', {}, [t.loadError || '']));
  }
}

render();
