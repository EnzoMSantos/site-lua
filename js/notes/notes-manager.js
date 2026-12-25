import * as storage from '../core/storage.js';
import { $, openLayer } from '../core/dom.js';
import { reducedMotion } from '../core/device.js';
import { CATEGORIES, HIDDEN_LETTER, NOTES } from './notes-data.js';

const NS = 'http://www.w3.org/2000/svg';
const keyOf = (n) => `${n.category}/${n.title}`;

export function createNotes({ onMoment }) {
  const grid = $('envelopes'), layer = $('letter-layer'), letter = $('letter');
  let close = null, current = null, timer = 0, fresh = false;

  const unlocked = (n) => !n.unlock || ((!n.unlock.sections || storage.get('visited').length >= n.unlock.sections) && (!n.unlock.found || storage.get('found').includes(n.unlock.found)));
  const lettersIn = (id) => NOTES.filter((n) => n.category === id && n.message && unlocked(n));

  function envelopeArt() {
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 150 100'); svg.setAttribute('aria-hidden', 'true');
    const add = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); svg.append(e); };
    add('rect', { x: 0, y: 0, width: 150, height: 100, rx: 4, fill: '#a9a2b9' }); add('path', { d: 'M0 96 60 46h30l60 50a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4Z', fill: '#bbb4c8' });
    add('path', { d: 'M0 4a4 4 0 0 1 4-4h142a4 4 0 0 1 4 4L80 58q-5 4-10 0Z', fill: '#d0cad9' }); add('path', { d: 'M0 4 70 58q5 4 10 0L150 4', fill: 'none', stroke: '#8d86a0', 'stroke-width': 0.8 });
    add('circle', { class: 'seal', cx: 75, cy: 57, r: 11 }); add('path', { d: 'M78.4 61.6a5.6 5.6 0 1 1-3.4-10.2 4.6 4.6 0 0 0 3.4 10.2Z', fill: '#f4eee4' });
    return svg;
  }
  function render() {
    grid.textContent = ''; const tilts = [-1.6, 1.2, 0.8, -1.1, 1.5, -0.6]; let i = 0;
    const make = (name, seal, read, open) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'envelope'; b.style.setProperty('--seal', seal); b.style.setProperty('--tilt', `${tilts[i++ % 6]}deg`); b.classList.toggle('is-read', read); b.append(envelopeArt(), name); b.addEventListener('click', open); grid.append(b); return b; };
    for (const c of CATEGORIES) { const list = lettersIn(c.id); if (list.length) make(c.name, c.seal, list.every((n) => storage.get('opened').includes(keyOf(n))), () => openFrom(c)); }
    if (storage.get('hiddenLetter')) { const read = storage.get('opened').includes('hidden'), b = make(HIDDEN_LETTER.category, HIDDEN_LETTER.seal, read, () => open({ ...HIDDEN_LETTER, key: 'hidden' }, HIDDEN_LETTER.category, HIDDEN_LETTER.seal)); if (fresh) { b.classList.add('is-new'); fresh = false; } }
  }
  /** Unread letters come first. After that they go around again. */
  function openFrom(c, turning = false) {
    const list = lettersIn(c.id), opened = storage.get('opened'), at = current ? list.findIndex((n) => keyOf(n) === current.key) : -1;
    const note = list.find((n) => !opened.includes(keyOf(n))) ?? list[(at + 1) % list.length];
    open({ ...note, key: keyOf(note) }, c.name, c.seal, c, turning);
  }
  function open(note, categoryName, seal, category = null, turning = false) {
    current = note; $('letter-category').textContent = categoryName; $('letter-title').textContent = note.title;
    const body = $('letter-body'); body.textContent = '';
    note.message.split(/\n\s*\n/).forEach((text, i) => { const p = document.createElement('p'); p.textContent = text; p.className = 'word'; p.style.animationDelay = `${(turning ? 0.5 : 5.1) + i * 0.9}s`; body.append(p); });
    letter.scrollTop = 0; storage.mark('opened', note.key); onMoment('letter');
    const more = $('letter-next'); more.hidden = !category || lettersIn(category.id).length < 2; more.onclick = () => openFrom(category, true);
    layer.style.setProperty('--seal', seal); clearTimeout(timer); layer.classList.remove('is-opening', 'is-open', 'is-turning', 'is-closing');
    if (!close) close = openLayer(layer, null, shut);
    void layer.offsetWidth;
    if (turning || reducedMotion()) { layer.classList.add('is-open', 'is-turning'); letter.focus({ preventScroll: true }); }
    else { layer.classList.add('is-opening'); timer = setTimeout(() => letter.focus({ preventScroll: true }), 5000); }
  }
  function shut() {
    if (!close) return; clearTimeout(timer); layer.classList.add('is-closing'); const done = close; close = null; current = null;
    setTimeout(() => { done(); layer.classList.remove('is-opening', 'is-open', 'is-turning', 'is-closing'); render(); }, reducedMotion() ? 0 : 600);
  }
  $('letter-close').addEventListener('click', shut);
  layer.addEventListener('click', (e) => { if (e.target === layer || e.target.id === 'letter-scene') shut(); });
  return { render, reveal() { fresh = true; if (!close) render(); } };
}
