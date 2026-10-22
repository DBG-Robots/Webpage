// Team: Mitglieder aus content/de/team.json. Nur Einträge mit consent: true erscheinen (Einverständnis, bei Minderjährigen der Eltern).
// Gruppen nach Bereichen (team.json: areas, Mitglied: area). Ohne Mitglieder: freie Blätter als Platzhalter.
import { loadTexts, loadJSON } from './data.js';
import { el } from './dom.js';
import { media, fill, pageHead } from './ui.js';

// Kleines Zeichnungsblatt: Foto, darunter Schriftfeld mit Name, Rolle und „seit [Jahr]“
const memberSheet = (m, t) => el('li', { class: 'sheet member' }, [
  el('div', { class: 'sheet-fig' }, [media(m.image, '1 / 1', t)]),
  el('div', { class: 'titleblock' }, [
    el('h3', { class: 'tb-name' }, [m.name]),
    m.role || m.since ? el('p', { class: 'tb-line mono' }, [
      m.role ? el('span', {}, [m.role]) : null,
      m.since ? el('span', {}, [fill(t.team.since, { year: m.since })]) : null,
    ].filter(Boolean)) : null,
  ].filter(Boolean)),
]);

function groups(c, members, t) {
  const areas = c.areas || [];
  const known = new Set(areas.map((a) => a.id));
  const list = [...areas.map((a) => [a.title, members.filter((m) => m.area === a.id)]), [c.otherHeading, members.filter((m) => !known.has(m.area))]];
  return list.filter(([, ms]) => ms.length).map(([title, ms], i) => el('section', { class: 'team-group', 'aria-labelledby': `group-${i}` }, [
    el('h2', { id: `group-${i}` }, [title]),
    el('ul', { class: 'members' }, ms.map((m) => memberSheet(m, t))),
  ]));
}

// Leerzustand: drei freie Blätter (gestrichelt), damit man sieht, was hier hinkommt
const freeSheets = (c, t) => el('ul', { class: 'members-free', 'aria-hidden': 'true' }, [1, 2, 3].map(() => el('li', { class: 'sheet free-sheet' }, [
  el('div', { class: 'sheet-fig' }, [media({ caption: c.free }, '1 / 1', t)]),
])));

async function render() {
  const root = document.getElementById('page');
  try {
    const [t, c] = await Promise.all([loadTexts(), loadJSON('/content/de/team.json')]);
    const members = (c.members || []).filter((m) => m.visible !== false && m.consent === true);
    const body = members.length ? groups(c, members, t) : [el('p', { class: 'empty' }, [c.empty]), freeSheets(c, t)];
    if (c.join?.href) {
      body.push(el('div', { class: 'team-join' }, [el('p', {}, [c.join.text]), el('a', { class: 'btn', href: c.join.href }, [c.join.label])]));
    }
    root.replaceChildren(pageHead({ heading: c.heading, intro: c.intro }), el('div', { class: 'wrap page-body' }, body));
    root.removeAttribute('aria-busy');
  } catch (err) {
    console.error(err);
    const t = await loadTexts().catch(() => ({}));
    root.replaceChildren(el('p', { class: 'wrap' }, [t.loadError || '']));
  }
}

render();
