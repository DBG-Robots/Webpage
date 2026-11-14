// Wischbereich (Treppe, Projekte auf dem Handy). Der Inhalt (track) scrollt waagerecht und rastet ein (CSS: .swipe-track).
// Die Bedienleiste (Hinweis, Zähler, Knöpfe ← →) erscheint nur, wenn der Inhalt wirklich überläuft. Deshalb braucht es
// hier keine Breitenabfrage: Am Computer passt alles nebeneinander und die Leiste bleibt verborgen.
// Texte: src/i18n/de.json (swipe). counter enthält {n} und {m}, z. B. "Stufe {n} von {m}".
import { el } from './dom.js';
import { fill } from './ui.js';

export function swipe(track, { label, counter, items, t }) {
  const s = t.swipe;
  const list = () => [...track.querySelectorAll(items)];
  const count = el('span', { class: 'swipe-count mono', 'aria-live': 'polite' }, []);
  const prev = el('button', { type: 'button', class: 'swipe-btn', 'aria-label': s.prev }, ['←']);
  const next = el('button', { type: 'button', class: 'swipe-btn', 'aria-label': s.next }, ['→']);
  const view = el('div', { class: 'swipe-view' }, [track]);
  // Bedienleiste unter dem Inhalt: direkt an der Stelle, an der der Daumen ist
  const box = el('div', { class: 'swipe' }, [
    view,
    el('div', { class: 'swipe-bar' }, [el('span', { class: 'swipe-hint mono', 'aria-hidden': 'true' }, [s.hint]), count, el('span', { class: 'swipe-btns' }, [prev, next])]),
  ]);
  track.classList.add('swipe-track');
  track.setAttribute('tabindex', '0');
  track.setAttribute('role', 'region');
  track.setAttribute('aria-label', label);

  // Vorderes Element: dessen linke Kante am nächsten an der Einrast-Position liegt (am Ende also das letzte)
  const index = () => {
    const all = list();
    if (!all.length) return 0;
    const at = track.scrollLeft;
    let best = 0;
    all.forEach((n, i) => { if (Math.abs(n.offsetLeft - all[0].offsetLeft - at) < Math.abs(all[best].offsetLeft - all[0].offsetLeft - at)) best = i; });
    return best;
  };
  let current = 0;
  const update = () => {
    const all = list();
    const max = track.scrollWidth - track.clientWidth;
    const scrollable = max > 2;
    box.dataset.scrollable = String(scrollable);
    const atEnd = track.scrollLeft >= max - 2;
    box.dataset.end = String(atEnd);
    box.dataset.start = String(track.scrollLeft <= 2);
    const i = index();
    // Wechsel des vorderen Elements melden (z. B. Treppe: offenes Infofeld folgt der Stufe)
    if (i !== current) { current = i; track.dispatchEvent(new CustomEvent('swipechange', { detail: { index: i } })); }
    const label = fill(counter, { n: i + 1, m: all.length });
    if (count.textContent !== label) count.textContent = label; // nur bei Änderung, sonst sagt der Screenreader beim Wischen zu viel an
    prev.disabled = track.scrollLeft <= 2;
    next.disabled = atEnd;
  };
  // Element nach vorne holen (nur der Bereich scrollt, nicht die Seite)
  const to = (target) => {
    const all = list();
    if (!target || !all.length) return;
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollTo({ left: target.offsetLeft - all[0].offsetLeft, behavior: smooth ? 'smooth' : 'auto' });
  };
  const go = (dir) => { const all = list(); to(all[Math.min(all.length - 1, Math.max(0, index() + dir))]); };
  box.swipeTo = to;
  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  track.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(update).observe(track);
  requestAnimationFrame(update);
  return box;
}
