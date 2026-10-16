// Team: Mitglieder aus content/de/team.json. Nur Einträge mit consent: true erscheinen (Einverständnis, bei Minderjährigen der Eltern).
import { loadTexts, loadJSON } from './data.js';
import { el } from './dom.js';
import { media } from './ui.js';

async function render() {
  const root = document.getElementById('page');
  try {
    const [t, c] = await Promise.all([loadTexts(), loadJSON('/content/de/team.json')]);
    const members = c.members.filter((m) => m.visible !== false && m.consent === true);
    root.replaceChildren(
      el('h1', {}, [c.heading]),
      el('p', { class: 'intro' }, [c.intro]),
      members.length
        ? el('ul', { class: 'members' }, members.map((m) => el('li', { class: 'card' }, [
          media(m.image, '1 / 1', t),
          el('h2', {}, [m.name]),
          m.role ? el('p', { class: 'mono' }, [m.role]) : null,
        ].filter(Boolean))))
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
