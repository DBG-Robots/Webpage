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
export function sheet({ href, n, m, image, ratio = '4 / 3', title, titleTag, teaser, more, extra, data, t, cls = '' }) {
  const s = t.sheet;
  return el(href ? 'a' : 'article', { class: `sheet ${cls}`.trim(), href }, [
    el('span', { class: 'sheet-no mono' }, [fill(s.sheetOf, { n, m })]),
    el('div', { class: 'sheet-fig' }, [media(image, ratio, t), el('span', { class: 'fig-no mono' }, [fill(s.figure, { n: 1 })])]),
    teaser ? el('p', { class: 'sheet-teaser' }, [teaser]) : null,
    extra || null,
    more ? el('span', { class: 'more' }, [more]) : null,
    titleblock({ title, titleTag, data, t }),
  ].filter(Boolean));
}

// Datenblatt eines Roboters: als dunkles Terminal (Standard) oder als normale Liste (Admin-Schalter "terminal").
// Die Balken-Zeichen sieht nur, wer schaut. Screenreader bekommen dieselben Angaben als Liste.
export function datasheet(p, t) {
  const s = t.sheet;
  const specs = (p.specs || []).filter((x) => x.label);
  const prog = (p.progress?.items || []).filter((x) => x.label);
  const val = (v) => (v === null || v === undefined || v === '' ? s.unknown : String(v));
  const pct = (n) => (Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : null);
  const pctText = (n) => (pct(n) === null ? s.unknown : fill(s.percent, { n: pct(n) }));
  const opKey = p.progress?.operational;
  const opRow = opKey ? [s.operational, s.operationalWords?.[opKey] || opKey] : null;
  if (!specs.length && !prog.length && !opRow) return null;
  const status = p.sheet?.status ? s.statusWords?.[p.sheet.status] || p.sheet.status : null;
  const rows = [...specs.map((x) => [x.label, val(x.value)]), ...(status ? [[s.status, status]] : [])];
  const progRows = prog.map((x) => [x.label, pctText(x.percent), pct(x.percent)]);
  const updated = prog.length ? [s.updated, val(p.progress.updated)] : null;

  if (p.terminal === false) {
    const pair = ([k, v]) => el('div', {}, [el('dt', {}, [k]), el('dd', { class: 'mono' }, [v])]);
    return el('div', { class: 'specs-list' }, [
      el('dl', {}, rows.map(pair)),
      prog.length || opRow ? el('h3', {}, [s.progress]) : null,
      prog.length || opRow ? el('dl', {}, [...progRows.map(pair), ...(opRow ? [pair(opRow)] : []), ...(updated ? [pair(updated)] : [])]) : null,
    ].filter(Boolean));
  }

  const bar = (n) => { const f = n === null ? 0 : Math.round(n / 10); return '█'.repeat(f) + '░'.repeat(10 - f); };
  const width = Math.max(...[...rows, ...progRows, ...(opRow ? [opRow] : []), ...(updated ? [updated] : [])].map(([k]) => k.length)) + 2;
  const line = (k, v, cls = '') => el('div', { class: `tl ${cls}`.trim() }, [el('span', { class: 'k' }, [k]), el('span', { class: 'v' }, [v])]);
  const lines = [
    line('>', p.title, 'prompt'),
    ...rows.map(([k, v]) => line(k, v)),
    ...(prog.length || opRow ? [line(s.progress, '', 'head'), ...progRows.map(([k, , n]) => line(k, `${bar(n)} ${n === null ? s.unknown : fill(s.percentShort, { n })}`)), ...(opRow ? [line(...opRow)] : []), ...(updated ? [line(...updated)] : [])] : []),
    el('div', { class: 'tl prompt' }, [el('span', { class: 'k' }, ['>']), el('span', { class: 'cur' })]),
  ];
  const sr = el('dl', { class: 'sr-only' }, [...rows, ...progRows, ...(opRow ? [opRow] : []), ...(updated ? [updated] : [])].map(([k, v]) => el('div', {}, [el('dt', {}, [k]), el('dd', {}, [v])])));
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

// Baustand als schmale Balken (Sponsoren-Seite). Prozentwert steht immer auch als Text daneben.
export function progressBars(p, t) {
  const s = t.sheet;
  const items = (p.progress?.items || []).filter((x) => x.label);
  if (!items.length) return null;
  const rows = items.map((x) => {
    const n = Number.isFinite(x.percent) ? Math.max(0, Math.min(100, x.percent)) : null;
    return el('div', {}, [
      el('dt', {}, [x.label]),
      el('dd', {}, [
        el('span', { class: 'bar', 'aria-hidden': 'true' }, [el('i', { style: `width: ${n ?? 0}%` })]),
        el('span', { class: 'mono' }, [n === null ? s.unknown : fill(s.percentShort, { n })]),
      ]),
    ]);
  });
  return el('div', { class: 'bars' }, [
    el('p', { class: 'bars-head mono' }, [`${s.progress}, ${s.updated} ${p.progress.updated || s.unknown}`]),
    el('dl', {}, rows),
  ]);
}

// Seitenkopf für Unterseiten (Daten: "head"): "plain" schlicht, "band" dunkles Band, "grid" hell mit Raster
const HEADS = { band: 'page-head section on-dark page-band', grid: 'page-head section page-grid' };
export function pageHead({ heading, intro, variant = 'plain', before = [] }) {
  const inner = el('div', { class: 'wrap' }, [...before, el('h1', {}, [heading]), intro ? el('p', { class: 'intro' }, [intro]) : null].filter(Boolean));
  return el('header', { class: HEADS[variant] || 'page-head' }, [inner]);
}
