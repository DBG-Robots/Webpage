// Textseiten aus Daten: /mitmachen/, /kontakt/, /impressum/, /datenschutz/ und /seite/?id= (neue Seiten aus dem Baukasten).
// Daten: content/de/seiten/<name>.json = { heading, intro, blocks[] }.
import { loadConfig, loadTexts, loadJSON } from './data.js';
import { el } from './dom.js';
import { renderBlocks } from './blocks.js';

async function render() {
  const root = document.getElementById('page');
  try {
    const dynamic = !root.dataset.page;
    const id = dynamic ? new URLSearchParams(location.search).get('id') : root.dataset.page;
    const [config, t] = await Promise.all([loadConfig(), loadTexts()]);
    const data = /^[a-z0-9-]+$/.test(id || '') ? await loadJSON(`/content/de/seiten/${id}.json`).catch(() => null) : null;
    if (!data) {
      root.replaceChildren(el('h1', {}, [t.notFound.title]), el('p', {}, [t.notFound.text]), el('p', {}, [el('a', { class: 'btn', href: config.routes.home }, [t.notFound.back])]));
    } else {
      if (dynamic) document.title = `${data.heading} – ${config.teamName}`;
      root.replaceChildren(
        el('h1', {}, [data.heading]),
        data.intro ? el('p', { class: 'intro' }, [data.intro]) : null,
        el('div', { class: 'blocks' }, await renderBlocks(data.blocks, { config, t })),
      );
    }
    root.removeAttribute('aria-busy');
  } catch (err) {
    console.error(err);
    const t = await loadTexts().catch(() => ({}));
    root.replaceChildren(el('p', {}, [t.loadError || '']));
  }
}

render();
