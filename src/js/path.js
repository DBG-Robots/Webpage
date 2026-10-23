// Die Treppe (Startseite, Sponsoren-Seite). Daten: content/de/startseite.json (path), Beschriftungen: src/i18n/de.json (home).
// Stufen von links (Einstieg) nach rechts (Oberstufe), darunter Wettbewerbe als Klammern über ihren Stufen.
// Auf dem Handy stehen die Stufen untereinander, die Klammern am rechten Rand (CSS, gleiche Daten).
// Ein Klick auf eine Stufe öffnet ein Infofeld: am Computer unter der Treppe, am Handy direkt unter der Stufe.
import { el } from './dom.js';
import { fill } from './ui.js';

const wide = matchMedia('(min-width: 56rem)');
// Ein Listener für alle Treppen der Seite: offenes Infofeld beim Wechsel Handy/Computer neu platzieren
const placers = new Set();
wide.addEventListener('change', () => placers.forEach((f) => f()));

function clamp(comps, count) {
  return (comps || []).filter((x) => x.name && x.from && x.to).map((x) => {
    const from = Math.max(1, Math.min(x.from, count));
    return { ...x, from, to: Math.max(from, Math.min(x.to, count)) };
  });
}

function panelContent(step, n, comps, t) {
  const d = t.home.stepDetails;
  const rows = [[d.who, step.details?.who], [d.doing, step.details?.doing], [d.learn, step.details?.learn]];
  const comp = comps.filter((x) => n >= x.from && n <= x.to).map((x) => (x.leagues?.length ? `${x.name} (${x.leagues.join(', ')})` : x.name));
  if (comp.length) rows.push([d.competition, comp.join(', ')]);
  return [
    el('p', { class: 'step-panel-title' }, [step.label ? el('span', { class: 'mono' }, [step.label]) : null, step.title].filter(Boolean)),
    el('dl', {}, rows.filter(([, v]) => v).map(([k, v]) => el('div', {}, [el('dt', {}, [k]), el('dd', {}, [v])]))),
  ];
}

// prefix: eindeutige IDs, falls die Treppe zweimal auf einer Seite steht
export function stairs(d, t, prefix = 'path') {
  const count = d.steps.length;
  const comps = clamp(d.competitions, count);
  const hasDetails = (s) => Object.values(s.details || {}).some(Boolean);
  const panel = el('div', { class: 'step-panel', id: `${prefix}-panel`, hidden: '' });
  let open = null;

  const close = () => {
    if (!open) return;
    open.btn.setAttribute('aria-expanded', 'false');
    open.li.classList.remove('is-open');
    panel.hidden = true;
    open = null;
  };
  // Am Computer unter dem ganzen Raster, am Handy in der geöffneten Stufe
  const place = () => { if (open) (wide.matches ? grid.after(panel) : open.li.append(panel)); };
  placers.add(place);

  const items = d.steps.map((s, i) => {
    const li = el('li', { class: 'step', style: `--i: ${i + 1}; --rise: ${(i + 1) / count}` }, [
      s.label ? el('span', { class: 'step-no mono' }, [s.label]) : null,
      el('h3', {}, [s.title]),
      s.text ? el('p', {}, [s.text]) : null,
      s.branches?.length ? el('ul', { class: 'branches' }, s.branches.map((b) => el('li', { class: 'branch' }, [b]))) : null,
    ].filter(Boolean));
    if (hasDetails(s)) {
      const btn = el('button', { type: 'button', class: 'step-toggle', 'aria-expanded': 'false', 'aria-controls': panel.id }, [
        t.home.stepDetails.toggle, el('span', { class: 'sr-only' }, [`: ${s.title}`]),
      ]);
      btn.addEventListener('click', () => {
        const same = open?.li === li;
        close();
        if (same) return;
        open = { li, btn };
        btn.setAttribute('aria-expanded', 'true');
        li.classList.add('is-open');
        const shut = el('button', { type: 'button', class: 'step-close' }, [t.home.stepDetails.close]);
        shut.addEventListener('click', () => { const b = open.btn; close(); b.focus(); });
        panel.replaceChildren(...panelContent(s, i + 1, comps, t), shut);
        panel.style.setProperty('--i', i + 1);
        panel.hidden = false;
        place();
      });
      li.classList.add('has-details');
      li.append(btn);
      // Ganze Stufe klickbar, außer im Infofeld (am Handy liegt es in der Stufe)
      li.addEventListener('click', (e) => { if (e.target !== btn && !btn.contains(e.target) && !panel.contains(e.target)) btn.click(); });
    }
    return li;
  });

  const grid = el('div', { class: 'path-grid' }, [el('ol', { class: 'stairs' }, items)]);
  if (comps.length) {
    grid.append(el('ul', { class: 'competitions', 'aria-label': t.home.competitions }, comps.map((x) => el('li', { class: 'competition', style: `--from: ${x.from}; --end: ${x.to + 1}` }, [
      el('strong', {}, [x.name]),
      x.leagues?.length ? el('span', { class: 'leagues' }, [x.leagues.join(', ')]) : null,
      el('span', { class: 'range mono' }, [fill(t.home.range, { from: x.from, to: x.to })]),
    ].filter(Boolean)))));
  }
  const block = el('div', { class: 'path-block', style: `--steps: ${count}` }, [grid, panel]);
  block.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { const b = open.btn; close(); b.focus(); } });
  return block;
}

// Stufenplan (Mitmachen): dieselben Daten wie die Treppe, aber senkrecht und mit allen Details offen.
export function stagePlan(d, t) {
  const comps = clamp(d.competitions, d.steps.length);
  return el('ol', { class: 'stage-plan' }, d.steps.map((s, i) => {
    const [, dl] = panelContent(s, i + 1, comps, t);
    return el('li', { class: 'plan-stage', style: `--i: ${i + 1}` }, [
      el('div', { class: 'stage-head' }, [s.label ? el('span', { class: 'mono' }, [s.label]) : null, el('h3', {}, [s.title])].filter(Boolean)),
      el('div', { class: 'stage-body' }, [
        s.text ? el('p', { class: 'stage-text' }, [s.text]) : null,
        s.branches?.length ? el('ul', { class: 'branches' }, s.branches.map((b) => el('li', { class: 'branch' }, [b]))) : null,
        dl.children.length ? dl : null,
      ].filter(Boolean)),
    ]);
  }));
}

// Team auf einen Blick (Sponsoren): Zahl der Stufen, Arbeitsbereiche, Wettbewerbe, alles aus den Treppen-Daten abgeleitet
export function pathSummary(d, labels) {
  const comps = clamp(d.competitions, d.steps.length);
  const areas = d.steps.flatMap((s) => s.branches || []);
  const rows = [
    [labels.steps, `${d.steps.length}: ${d.steps.map((s) => s.title).join(', ')}`],
    areas.length ? [labels.areas, areas.join(', ')] : null,
    comps.length ? [labels.competitions, comps.map((x) => (x.leagues?.length ? `${x.name} (${x.leagues.join(', ')})` : x.name)).join(', ')] : null,
  ].filter(Boolean);
  return el('dl', { class: 'summary plate' }, rows.map(([k, v]) => el('div', {}, [el('dt', {}, [k]), el('dd', {}, [v])])));
}
