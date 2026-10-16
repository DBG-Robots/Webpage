// Seitenbaukasten: baut Bausteine aus Daten (Text, Überschrift, Bild, Galerie, Button, Zitat, Trennlinie, Fakten, Kontakt).
// Neue Seiten und Blogbeiträge bestehen nur aus einer Liste solcher Bausteine in JSON.
import { loadJSON } from './data.js';
import { el } from './dom.js';
import { media } from './ui.js';

const paragraphs = (text) => String(text).split(/\n{2,}/).map((p) => el('p', {}, [p]));

const BLOCKS = {
  heading: (b) => [el('h2', {}, [b.text])],
  text: (b) => paragraphs(b.text),
  image: (b, ctx) => [withCaption(media(b, '16 / 9', ctx.t), b)],
  gallery: (b, ctx) => [el('ul', { class: 'gallery' }, (b.items || []).map((g) => el('li', {}, [withCaption(media(g, '4 / 3', ctx.t), g)])))],
  button: (b) => [el('p', {}, [el('a', { class: 'btn', href: b.href }, [b.label])])],
  quote: (b) => [el('blockquote', {}, [el('p', {}, [b.text]), b.by ? el('footer', { class: 'mono' }, [b.by]) : null].filter(Boolean))],
  divider: () => [el('hr', {})],
  facts: async (b, ctx) => {
    // Quelle "join": gleiche Daten wie der Startseiten-Abschnitt Mitmachen (eine Quelle, keine Doppelpflege)
    const items = b.source === 'join'
      ? await loadJSON('/content/de/startseite.json').then((s) => [[ctx.t.home.contactPerson, s.join.contactPerson], [ctx.t.home.course, s.join.course]])
      : (b.items || []).map((i) => [i.label, i.value]);
    return [el('dl', { class: 'facts' }, items.map(([k, v]) => el('div', {}, [el('dt', {}, [k]), el('dd', { class: 'mono' }, [v])])))];
  },
  contact: (b, ctx) => {
    const s = ctx.t.sponsorPage;
    const mail = ctx.config.contactEmail;
    const out = [mail
      ? el('p', {}, [el('a', { class: 'btn', href: `mailto:${mail}` }, [mail])])
      : el('p', { class: 'mono' }, [s.emailMissing])];
    if (mail) out.push(el('p', { class: 'hint' }, [s.privacyHint + ' ', el('a', { href: s.privacyHref }, [s.privacyLink])]));
    if (ctx.config.social?.length) out.push(el('ul', { class: 'social' }, ctx.config.social.map((x) => el('li', {}, [el('a', { href: x.href }, [x.label])]))));
    return out;
  },
};

function withCaption(figure, data) {
  if (data.src && data.caption) figure.append(el('figcaption', { class: 'mono' }, [data.caption]));
  return figure;
}

export async function renderBlocks(blocks, ctx) {
  const parts = await Promise.all((blocks || []).filter((b) => b.visible !== false && BLOCKS[b.type]).map((b) => BLOCKS[b.type](b, ctx)));
  return parts.flat();
}
