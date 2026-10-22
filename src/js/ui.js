// Gemeinsame Bausteine mehrerer Seiten (Startseite, Projekte).
import { el } from './dom.js';

// Pfad-Vorlage aus site-config.json (routes), {id} wird ersetzt
export const route = (config, name, id) => config.routes[name].replace('{id}', encodeURIComponent(id));

// Bild aus Daten, ohne Datei ein Platzhalter (im Admin austauschbar)
export function media(img, ratio, t) {
  if (img?.src) {
    return el('figure', { class: 'media', style: `--ph-ratio: ${ratio}` }, [el('img', { src: img.src, alt: img.alt || '', loading: 'lazy' })]);
  }
  return el('figure', { class: 'ph', style: `--ph-ratio: ${ratio}` }, [el('figcaption', {}, [img?.caption || t.home.placeholderCaption])]);
}

// Platzhalter in Beschriftungen ersetzen: fill('Blatt {n} / {m}', { n: 1, m: 3 })
export const fill = (tpl, vars) => String(tpl ?? '').replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

// Schriftfeld eines Zeichnungsblatts: Name, dann Rev., Jahr, Status (leere Felder fehlen)
export function titleblock({ title, titleTag = 'h3', data, t }) {
  const s = t.sheet;
  const meta = [
    data?.rev ? [s.rev, data.rev, ''] : null,
    data?.year ? [s.year, data.year, ''] : null,
    data?.status ? [s.status, s.statusWords?.[data.status] || data.status, 'stamp'] : null,
  ].filter(Boolean);
  const children = [el(titleTag, { class: 'tb-name' }, [title])];
  if (meta.length) {
    children.push(el('dl', { class: 'tb-meta' }, meta.map(([k, v, cls]) => el('div', {}, [el('dt', { class: 'mono' }, [k]), el('dd', { class: `mono ${cls}`.trim() }, [v])]))));
  }
  return el('div', { class: 'titleblock' }, children);
}

// Roboter als Zeichnungsblatt: Blatt-Nummer, Foto als „Abb.“, Kurztext, Schriftfeld. href macht das ganze Blatt zum Link.
export function sheet({ href, n, m, image, ratio = '4 / 3', title, titleTag, teaser, more, data, t, cls = '' }) {
  const s = t.sheet;
  return el(href ? 'a' : 'article', { class: `sheet ${cls}`.trim(), href }, [
    el('span', { class: 'sheet-no mono' }, [fill(s.sheetOf, { n, m })]),
    el('div', { class: 'sheet-fig' }, [media(image, ratio, t), el('span', { class: 'fig-no mono' }, [fill(s.figure, { n: 1 })])]),
    teaser ? el('p', { class: 'sheet-teaser' }, [teaser]) : null,
    more ? el('span', { class: 'more' }, [more]) : null,
    titleblock({ title, titleTag, data, t }),
  ].filter(Boolean));
}
