// Seitenbaukasten: baut Bausteine aus Daten (Text, Überschrift, Bild, Galerie, Button, Zitat, Trennlinie, Fakten, Kontakt,
// Treppe, Schritte, Fragen, Wegweiser).
// Neue Seiten und Blogbeiträge bestehen nur aus einer Liste solcher Bausteine in JSON.
import { loadJSON } from './data.js';
import { el } from './dom.js';
import { media } from './ui.js';
import { stairs, stagePlan } from './path.js';

// Links aus dem Admin: nur http(s), mailto, tel und Pfade auf der eigenen Seite (kein javascript: o. Ä.)
const safeHref = (href) => (/^(https?:|mailto:|tel:|\/(?![\/\\])|#|\?)/i.test(String(href || '').trim()) ? String(href).trim() : null);

// Links im Fließtext: [Wort](https://…). Ohne innerHTML gebaut, unsichere Ziele bleiben als Text stehen.
const withLinks = (s) => {
  const out = [];
  let last = 0;
  for (const m of s.matchAll(/\[([^\]\n]+)\]\(([^)\s]+)\)/g)) {
    out.push(s.slice(last, m.index));
    const href = safeHref(m[2]);
    out.push(href ? el('a', { href }, [m[1]]) : m[0]);
    last = m.index + m[0].length;
  }
  out.push(s.slice(last));
  return out.filter((x) => x !== '');
};
const paragraphs = (text) => String(text).split(/\n{2,}/).map((p) => el('p', {}, withLinks(p)));

const BLOCKS = {
  heading: (b) => [el('h2', {}, [b.text])],
  text: (b) => paragraphs(b.text),
  image: (b, ctx) => [withCaption(media(b, '16 / 9', ctx.t), b)],
  gallery: (b, ctx) => [el('ul', { class: 'gallery' }, (b.items || []).map((g) => el('li', {}, [withCaption(media(g, '4 / 3', ctx.t), g)])))],
  button: (b) => (safeHref(b.href) ? [el('p', {}, [el('a', { class: 'btn', href: safeHref(b.href) }, [b.label])])] : []),
  quote: (b) => [el('blockquote', {}, [el('p', {}, [b.text]), b.by ? el('footer', { class: 'mono' }, [b.by]) : null].filter(Boolean))],
  divider: () => [el('hr', {})],
  facts: async (b, ctx) => {
    // Quelle "join": gleiche Daten wie der Startseiten-Abschnitt Mitmachen (eine Quelle, keine Doppelpflege)
    const items = b.source === 'join'
      ? await loadJSON('/content/de/startseite.json').then((s) => [[ctx.t.home.contactPerson, s.join.contactPerson], [ctx.t.home.course, s.join.course]])
      : (b.items || []).map((i) => [i.label, i.value]);
    return [el('dl', { class: 'facts plate' }, items.map(([k, v]) => el('div', {}, [el('dt', {}, [k]), el('dd', { class: 'mono' }, [v])])))];
  },
  // Treppe mit denselben Daten wie auf der Startseite (eine Quelle, keine Doppelpflege)
  path: async (b, ctx) => {
    const s = await loadJSON('/content/de/startseite.json').catch(() => ({}));
    return s.path?.steps?.length ? [el('div', { class: 'wide' }, [stairs(s.path, ctx.t, 'block-path')])] : [];
  },
  // Stufenplan: dieselben Stufen wie die Treppe, senkrecht mit allen Details
  stages: async (b, ctx) => {
    const s = await loadJSON('/content/de/startseite.json').catch(() => ({}));
    return s.path?.steps?.length ? [el('div', { class: 'wide' }, [stagePlan(s.path, ctx.t)])] : [];
  },
  // Schritte einer echten Reihenfolge, nummeriert an einer Linie
  steps: (b) => {
    const items = (b.items || []).filter((s) => s.title);
    return items.length ? [el('ol', { class: 'process-steps wide' }, items.map((s, i) => el('li', {}, [
      el('span', { class: 'process-no mono', 'aria-hidden': 'true' }, [String(i + 1)]),
      el('strong', {}, [s.title]),
      s.text ? el('p', {}, [s.text]) : null,
    ].filter(Boolean))))] : [];
  },
  // Fragen und Antworten zum Aufklappen (natives details/summary, ohne Skript bedienbar)
  faq: (b) => [el('div', { class: 'faq' }, (b.items || []).filter((x) => x.q).map((x) => el('details', {}, [
    el('summary', {}, [x.q]),
    el('div', {}, x.a ? paragraphs(x.a) : []),
  ])))],
  // Wegweiser: große Link-Kacheln (z. B. Sponsoring, Mitmachen, Baudokumentation)
  links: (b) => [el('ul', { class: 'signposts wide' }, (b.items || []).filter((x) => x.label && safeHref(x.href)).map((x) => el('li', {}, [
    el('a', { href: safeHref(x.href) }, [el('strong', {}, [x.label]), x.text ? el('span', {}, [x.text]) : null].filter(Boolean)),
  ])))],
  contact: (b, ctx) => {
    const s = ctx.t.sponsorPage;
    const mail = ctx.config.contactEmail;
    const out = [mail
      ? el('p', {}, [el('a', { class: 'btn', href: `mailto:${mail}` }, [mail])])
      : el('p', { class: 'mono' }, [s.emailMissing])];
    if (mail) out.push(el('p', { class: 'hint' }, [s.privacyHint + ' ', el('a', { href: s.privacyHref }, [s.privacyLink])]));
    if (ctx.config.social?.length) out.push(el('ul', { class: 'social' }, ctx.config.social.map((x) => el('li', {}, [el('a', { href: x.href }, [x.label])]))));
    return [el('div', { class: 'contact-plate plate' }, out)];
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
