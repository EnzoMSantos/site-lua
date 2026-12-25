import { SECTIONS } from '../config.js';

/** Hash-based sections: refreshes and deep links work on any static host and under any subpath. */
export function createNavigation(onChange) {
  const views = Object.fromEntries(SECTIONS.map((n) => [n, document.getElementById(`view-${n}`)]));
  const links = [...document.querySelectorAll('[data-go]')];
  let current = null;
  const show = () => {
    const wanted = location.hash.slice(1);
    const next = SECTIONS.includes(wanted) ? wanted : 'home';
    if (next === current) return;
    const previous = current; current = next;
    views[next].hidden = false;
    void views[next].offsetWidth; // commit the un-hidden state so the fade runs
    for (const [name, el] of Object.entries(views)) {
      el.classList.toggle('is-active', name === next);
      el.inert = name !== next;
    }
    if (previous) setTimeout(() => { if (current !== previous) views[previous].hidden = true; }, 600);
    links.forEach((a) => (a.dataset.go === next ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    document.body.dataset.view = next;
    onChange(next, previous);
  };
  addEventListener('hashchange', show);
  return { start: show, get current() { return current; } };
}
