// Team: Mitglieder aus content/de/team.json. Nur Einträge mit consent: true erscheinen (Einverständnis, bei Minderjährigen der Eltern).
import { loadTexts, loadJSON } from './data.js';
import { el } from './dom.js';
import { media, fill } from './ui.js';

async function render() {
  const root = document.getElementById('page');
  try {
    const [t, c] = await Promise.all([loadTexts(), loadJSON('/content/de/team.json')]);
    const members = c.members.filter((m) => m.visible !== false && m.consent === true);
    root.replaceChildren(
      el('h1', {}, [c.heading]),
      el('p', { class: 'intro' }, [c.intro]),
      members.length
        // Kleine Zeichnungsblätter: Foto, darunter Schriftfeld mit Name, Rolle und „seit [Jahr]“
        ? el('ul', { class: 'members' }, members.map((m) => el('li', { class: 'sheet member' }, [
          el('div', { class: 'sheet-fig' }, [media(m.image, '1 / 1', t)]),
          el('div', { class: 'titleblock' }, [
            el('h2', { class: 'tb-name' }, [m.name]),
            m.role || m.since ? el('p', { class: 'tb-line mono' }, [
              m.role ? el('span', {}, [m.role]) : null,
              m.since ? el('span', {}, [fill(t.team.since, { year: m.since })]) : null,
            ].filter(Boolean)) : null,
          ].filter(Boolean)),
        ])))
        : el('p', { class: 'empty' }, [c.empty]),
    );
    root.removeAttribute('aria-busy');
  } catch (err) {
    console.error(err);
    const t = await loadTexts().catch(() => ({}));
    root.replaceChildren(el('p', {}, [t.loadError || '']));
  }
}

render();
