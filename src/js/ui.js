// Gemeinsame Bausteine mehrerer Seiten (Startseite, Projekte).
import { el } from './dom.js';
import { locale } from './lang.js';

// Pfad-Vorlage aus site-config.json (routes), {id} wird ersetzt
export const route = (config, name, id) => config.routes[name].replace('{id}', encodeURIComponent(id));

// Bild aus Daten, ohne Datei ein Platzhalter (im Admin austauschbar)
export function media(img, ratio, t) {
  if (img?.src) {
    return el('figure', { class: 'media', style: `--ph-ratio: ${ratio}` }, [el('img', { src: img.src, alt: img.alt || '', loading: 'lazy' })]);
  }
  return el('figure', { class: 'ph', style: `--ph-ratio: ${ratio}` }, [el('figcaption', {}, [img?.caption || t.home.placeholderCaption])]);
}

// Platzhalter in Beschriftungen ersetzen: fill('Stufe {n} von {m}', { n: 1, m: 5 })
export const fill = (tpl, vars) => String(tpl ?? '').replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

// Name eines Roboters, darunter Rev., Jahr, Status in einer Zeile (leere Felder fehlen)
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

// Roboter: Foto, Name mit Jahr und Status, Kurztext. href macht den ganzen Block zum Link.
export function sheet({ href, image, ratio = '4 / 3', title, titleTag, teaser, more, extra, data, t, cls = '' }) {
  return el(href ? 'a' : 'article', { class: `sheet ${cls}`.trim(), href }, [
    el('div', { class: 'sheet-fig' }, [media(image, ratio, t)]),
    titleblock({ title, titleTag, data, t }),
    teaser ? el('p', { class: 'sheet-teaser' }, [teaser]) : null,
    extra || null,
    more ? el('span', { class: 'more' }, [more]) : null,
  ].filter(Boolean));
}

// Datenblatt eines Roboters: als dunkles Terminal (Standard) oder als normale Liste (Admin-Schalter "terminal").
// Die Balken-Zeichen sieht nur, wer schaut. Screenreader bekommen dieselben Angaben als Liste.
export function datasheet(p, t) {
  const s = t.sheet;
  const specs = (p.specs || []).filter((x) => x.label);
  const val = (v) => (v === null || v === undefined || v === '' ? s.unknown : String(v));
  const { works, open } = buildState(p);
  const opKey = p.progress?.operational;
  const opRow = opKey ? [s.operational, s.operationalWords?.[opKey] || opKey] : null;
  if (!specs.length && !works.length && !open.length && !opRow) return null;
  const status = p.sheet?.status ? s.statusWords?.[p.sheet.status] || p.sheet.status : null;
  const rows = [...specs.map((x) => [x.label, val(x.value)]), ...(status ? [[s.status, status]] : [])];
  // Pro Liste steht die Beschriftung nur in der ersten Zeile
  const marked = (label, mark, list) => list.map((v, i) => [i ? '' : label, `${mark} ${v}`]);
  const stateRows = [
    ...marked(s.works, '✓', works),
    ...marked(s.open, '✗', open),
    ...(opRow ? [opRow] : []),
    ...((works.length || open.length) && p.progress.updated ? [[s.updated, formatDay(p.progress.updated)]] : []),
  ];

  if (p.terminal === false) {
    const pair = ([k, v]) => el('div', {}, [el('dt', {}, [k]), el('dd', { class: 'mono' }, [v])]);
    return el('div', { class: 'specs-list' }, [
      el('dl', {}, rows.map(pair)),
      stateRows.length ? el('h3', {}, [s.progress]) : null,
      works.length || open.length ? statusList(p, t) : null,
      opRow ? el('dl', {}, [pair(opRow)]) : null,
    ].filter(Boolean));
  }

  const width = Math.max(...[...rows, ...stateRows].map(([k]) => k.length)) + 2;
  const line = (k, v, cls = '') => el('div', { class: `tl ${cls}`.trim() }, [el('span', { class: 'k' }, [k]), el('span', { class: 'v' }, [v])]);
  const lines = [
    line('>', p.title, 'prompt'),
    ...rows.map(([k, v]) => line(k, v)),
    ...(stateRows.length ? [line(s.progress, '', 'head'), ...stateRows.map(([k, v]) => line(k, v))] : []),
    el('div', { class: 'tl prompt' }, [el('span', { class: 'k' }, ['>']), el('span', { class: 'cur' })]),
  ];
  const group = (k, values) => el('div', {}, [el('dt', {}, [k]), ...values.map((v) => el('dd', {}, [v]))]);
  const sr = el('dl', { class: 'sr-only' }, [
    ...rows.map(([k, v]) => group(k, [v])),
    ...(works.length ? [group(s.works, works)] : []),
    ...(open.length ? [group(s.open, open)] : []),
    ...(opRow ? [group(opRow[0], [opRow[1]])] : []),
  ]);
  const box = el('div', { class: 'terminal', role: 'group', 'aria-label': s.datasheet }, [
    el('div', { class: 'term-lines', 'aria-hidden': 'true', style: `--k: ${width}ch` }, lines), sr,
  ]);
  typeOut(box);
  return box;
}

// Tipp-Effekt: einmal, wenn das Terminal sichtbar wird. Nur mit Animationen an und ohne reduzierte Bewegung.
function typeOut(box) {
  const on = document.documentElement.dataset.animations === 'on' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!on || !('IntersectionObserver' in window)) return;
  const lines = [...box.querySelectorAll('.tl')];
  lines.forEach((l) => l.classList.add('pending'));
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    let i = 0;
    const next = () => {
      const l = lines[i++];
      if (!l) return;
      l.classList.remove('pending');
      const v = l.querySelector('.v');
      const full = v?.textContent || '';
      if (!full) { setTimeout(next, 30); return; }
      let k = 0;
      const tick = () => {
        k += Math.ceil(full.length / 4);
        v.textContent = full.slice(0, k);
        if (k < full.length) requestAnimationFrame(tick); else setTimeout(next, 30);
      };
      tick();
    };
    next();
  });
  io.observe(box);
}

const buildState = (p) => ({
  works: (p.progress?.works || []).filter(Boolean),
  open: (p.progress?.open || []).filter(Boolean),
});
const dayFmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' });
const formatDay = (iso) => (Number.isNaN(Date.parse(iso)) ? iso : dayFmt.format(new Date(iso)));

// Startseite und Sponsoren zeigen nur die als wichtig markierten Roboter, höchstens vier. Ohne Markierung die ersten vier.
export function featuredProjects(list) {
  const visible = list.filter((p) => p.visible);
  const marked = visible.filter((p) => p.featured);
  return (marked.length ? marked : visible).slice(0, 4);
}

// Baustand als zwei kurze Listen: was geht (Haken) und was noch fehlt (Kreuz)
export function statusList(p, t) {
  const s = t.sheet;
  const { works, open } = buildState(p);
  if (!works.length && !open.length) return null;
  const list = (cls, label, values) => (values.length
    ? el('ul', { class: cls, 'aria-label': label }, values.map((v) => el('li', {}, [v])))
    : null);
  return el('div', { class: 'build-state' }, [
    list('works', s.works, works),
    list('open', s.open, open),
    p.progress.updated ? el('p', { class: 'state-date' }, [`${s.updated} ${formatDay(p.progress.updated)}`]) : null,
  ].filter(Boolean));
}

// Seitenkopf für Unterseiten (Daten: "head"): "plain" schlicht, "band" dunkles Band, "grid" hell mit Raster
const HEADS = { band: 'page-head section on-dark page-band', grid: 'page-head section page-grid' };
export function pageHead({ heading, intro, variant = 'plain', before = [] }) {
  const inner = el('div', { class: 'wrap' }, [...before, el('h1', {}, [heading]), intro ? el('p', { class: 'intro' }, [intro]) : null].filter(Boolean));
  return el('header', { class: HEADS[variant] || 'page-head' }, [inner]);
}
