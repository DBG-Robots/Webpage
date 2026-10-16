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
