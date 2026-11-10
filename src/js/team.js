// Team: Mitglieder aus content/de/team.json. Nur Einträge mit consent: true erscheinen (Einverständnis, bei Minderjährigen der Eltern).
// Gruppen nach Bereichen (team.json: areas, Mitglied: area). Ohne Mitglieder: freie Blätter als Platzhalter.
import { loadConfig, loadTexts, loadJSON } from './data.js';
import { el } from './dom.js';
import { media, fill, pageHead, route } from './ui.js';

// Mitglieder stehen als Kennung in team.json (members), die Daten pro Person in content/de/team/<kennung>.json.
// Ein Eintrag, der selbst ein Objekt ist, wird unverändert benutzt. Fehlt die Datei, wird die Person übersprungen.
const loadMembers = async (c) => (await Promise.all((c.members || []).map(async (m) => {
  if (typeof m !== 'string') return m;
  try { return { id: m, ...(await loadJSON(`/content/de/team/${encodeURIComponent(m)}.json`)) }; } catch { return null; }
}))).filter(Boolean);
const shown = (members) => members.filter((m) => m.visible !== false && m.consent === true);
// Ein Steckbrief wird nur verlinkt, wenn die Person etwas dazu geschrieben hat
const sectionsOf = (m) => (m.sections || []).filter((x) => x.heading && (x.text || x.image?.src));
const hasProfile = (m) => Boolean(m.id && (m.bio || m.built || sectionsOf(m).length));

// Kleines Zeichnungsblatt: Foto, darunter Schriftfeld mit Name, Rolle und „seit [Jahr]“
const memberSheet = (m, t, config) => el('li', { class: 'sheet member' }, [
  el('div', { class: 'sheet-fig' }, [media(m.image, '1 / 1', t)]),
  el('div', { class: 'titleblock' }, [
    el('h3', { class: 'tb-name' }, [hasProfile(m) ? el('a', { href: route(config, 'member', m.id) }, [m.name]) : m.name]),
    m.role || m.since ? el('p', { class: 'tb-line mono' }, [
      m.role ? el('span', {}, [m.role]) : null,
      m.since ? el('span', {}, [fill(t.team.since, { year: m.since })]) : null,
    ].filter(Boolean)) : null,
  ].filter(Boolean)),
]);

function groups(c, members, t, config) {
  const areas = c.areas || [];
  const known = new Set(areas.map((a) => a.id));
  const list = [...areas.map((a) => [a.title, members.filter((m) => m.area === a.id)]), [c.otherHeading, members.filter((m) => !known.has(m.area))]];
  return list.filter(([, ms]) => ms.length).map(([title, ms], i) => el('section', { class: 'team-group', 'aria-labelledby': `group-${i}` }, [
    el('h2', { id: `group-${i}` }, [title]),
    el('ul', { class: 'members' }, ms.map((m) => memberSheet(m, t, config))),
  ]));
}

// Leerzustand: drei freie Blätter (gestrichelt), damit man sieht, was hier hinkommt
const freeSheets = (c, t) => el('ul', { class: 'members-free', 'aria-hidden': 'true' }, [1, 2, 3].map(() => el('li', { class: 'sheet free-sheet' }, [
  el('div', { class: 'sheet-fig' }, [media({ caption: c.free }, '1 / 1', t)]),
])));

// Steckbrief einer Person: /team/mitglied/?id=kennung
function profile(c, config, members, t) {
  const d = t.team.profile;
  const id = new URLSearchParams(location.search).get('id');
  const m = shown(members).find((x) => x.id === id);
  const crumbs = el('nav', { class: 'crumbs mono', 'aria-label': d.breadcrumb }, [el('a', { href: '/team/' }, [d.breadcrumb])]);
  if (!m) return [el('div', { class: 'wrap page-body' }, [crumbs, el('h1', {}, [d.notFound]), el('p', {}, [el('a', { class: 'btn', href: '/team/' }, [d.back])])])];
  document.title = `${m.name} – ${config.teamName}`;
  crumbs.append(' / ', el('span', { 'aria-current': 'page' }, [m.name]));
  const facts = [m.role, m.since ? fill(t.team.since, { year: m.since }) : null].filter(Boolean);
  const part = (key, heading, body) => (body ? el('section', { 'aria-labelledby': `p-${key}` }, [el('h2', { id: `p-${key}` }, [heading]), ...String(body).split(/\n{2,}/).map((para) => el('p', {}, [para]))]) : null);
  return [el('div', { class: 'wrap page-body' }, [
    crumbs,
    el('div', { class: 'profile' }, [
      el('div', { class: 'profile-photo' }, [media(m.image, '1 / 1', t)]),
      el('div', { class: 'profile-text' }, [
        el('h1', {}, [m.name]),
        facts.length ? el('p', { class: 'profile-facts' }, [facts.join(' · ')]) : null,
        part('about', d.about, m.bio),
        part('built', d.built, m.built),
        ...sectionsOf(m).map((x, i) => {
          const s = part(`s${i}`, x.heading, x.text) || el('section', { 'aria-labelledby': `p-s${i}` }, [el('h2', { id: `p-s${i}` }, [x.heading])]);
          if (x.image?.src) s.append(el('figure', { class: 'profile-fig' }, [el('img', { src: x.image.src, alt: x.image.alt || '', loading: 'lazy' }), x.image.caption ? el('figcaption', {}, [x.image.caption]) : null].filter(Boolean)));
          return s;
        }),
        el('p', {}, [el('a', { class: 'btn btn-ghost', href: '/team/' }, [d.back])]),
      ].filter(Boolean)),
    ]),
  ])];
}

async function render() {
  const root = document.getElementById('page');
  try {
    const [config, t, c] = await Promise.all([loadConfig(), loadTexts(), loadJSON('/content/de/team.json')]);
    const all = await loadMembers(c);
    if (root.dataset.view === 'detail') {
      root.replaceChildren(...profile(c, config, all, t));
    } else {
      const members = shown(all);
      const body = members.length ? groups(c, members, t, config) : [el('p', { class: 'empty' }, [c.empty]), freeSheets(c, t)];
      if (c.join?.href) {
        body.push(el('div', { class: 'team-join' }, [el('p', {}, [c.join.text]), el('a', { class: 'btn', href: c.join.href }, [c.join.label])]));
      }
      root.replaceChildren(pageHead({ heading: c.heading, intro: c.intro }), el('div', { class: 'wrap page-body' }, body));
    }
    root.removeAttribute('aria-busy');
  } catch (err) {
    console.error(err);
    const t = await loadTexts().catch(() => ({}));
    root.replaceChildren(el('p', { class: 'wrap' }, [t.loadError || '']));
  }
}

render();
