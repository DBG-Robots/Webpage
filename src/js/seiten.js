// Textseiten aus Daten: /mitmachen/, /kontakt/, /impressum/, /datenschutz/ und /seite/?id= (neue Seiten aus dem Baukasten).
// Daten: content/de/seiten/<name>.json = { heading, intro, head, blocks[] }. head: "plain", "band" oder "grid" (siehe pageHead in ui.js).
import { loadConfig, loadTexts, loadJSON } from './data.js';
import { el } from './dom.js';
import { renderBlocks } from './blocks.js';
import { pageHead } from './ui.js';

const body = (children) => el('div', { class: 'wrap page-body' }, children);

async function render() {
  const root = document.getElementById('page');
  try {
    const dynamic = !root.dataset.page;
    const id = dynamic ? new URLSearchParams(location.search).get('id') : root.dataset.page;
    const [config, t] = await Promise.all([loadConfig(), loadTexts()]);
    const data = /^[a-z0-9-]+$/.test(id || '') ? await loadJSON(`/content/de/seiten/${id}.json`).catch(() => null) : null;
    if (!data) {
      root.replaceChildren(pageHead({ heading: t.notFound.title, intro: t.notFound.text }), body([el('p', {}, [el('a', { class: 'btn', href: config.routes.home }, [t.notFound.back])])]));
    } else {
      if (dynamic) document.title = `${data.heading} – ${config.teamName}`;
      root.replaceChildren(
        pageHead({ heading: data.heading, intro: data.intro, variant: data.head }),
        body([el('div', { class: 'blocks' }, await renderBlocks(data.blocks, { config, t }))]),
      );
    }
    root.removeAttribute('aria-busy');
  } catch (err) {
    console.error(err);
    const t = await loadTexts().catch(() => ({}));
    root.replaceChildren(el('p', { class: 'wrap' }, [t.loadError || '']));
  }
}

render();
