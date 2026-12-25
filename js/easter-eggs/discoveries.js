import * as storage from '../core/storage.js';
import { $, revealWords } from '../core/dom.js';
import { COOKIE, MOMENTS, MOOD, MOON_LETTERS } from '../notes/notes-data.js';

/** Quiet full-screen line of text. Resolves when it is dismissed with a tap. */
function whisper(text, note = '', delay = 0) {
  const el = $('whisper'); $('whisper-note').textContent = ''; el.hidden = false;
  const end = revealWords($('whisper-text'), text, delay, 0.24); if (note) revealWords($('whisper-note'), note, end + 0.8, 0.06);
  return new Promise((resolve) => {
    const opened = performance.now();
    const done = (e) => { if (e.type === 'keydown' && !['Escape', 'Enter', ' '].includes(e.key)) return; if (performance.now() - opened < 900) return; e.preventDefault(); el.removeEventListener('click', done); removeEventListener('keydown', done); el.hidden = true; resolve(); };
    el.addEventListener('click', done); addEventListener('keydown', done);
  });
}

export function createDiscoveries({ getMoon, onHiddenLetter, say }) {
  // Hidden letter: unlocked by curiosity, never by time or repetition.
  function check() {
    if (storage.get('hiddenLetter')) return;
    const moments = storage.get('moments');
    if (storage.get('visited').length >= 5 && moments.includes('letter') && (moments.includes('sky') || moments.includes('journal'))) { storage.set('hiddenLetter', true); onHiddenLetter(); }
  }
  const moment = (name) => { if (storage.mark('moments', name)) check(); };
  const visit = (section) => { if (storage.mark('visited', section)) check(); };

  // The Same Moon: press and hold the tiny moon.
  const seal = $('moon-seal'); let hold = 0, active = false;
  async function sameMoon() {
    if (active) return; active = true; release(); storage.mark('found', 'sameMoon');
    document.body.classList.add('is-same-moon'); getMoon()?.setLayout('same');
    $('views').inert = $('nav').inert = true;
    await whisper(MOMENTS.sameMoon, '', 3.4);
    document.body.classList.remove('is-same-moon'); $('views').inert = $('nav').inert = false; getMoon()?.setLayout('home'); active = false;
  }
  const press = () => { clearTimeout(hold); seal.classList.add('is-held'); hold = setTimeout(sameMoon, 2300); };
  const release = () => { clearTimeout(hold); seal.classList.remove('is-held'); };
  seal.addEventListener('pointerdown', (e) => { try { seal.setPointerCapture(e.pointerId); } catch { /* optional */ } press(); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) seal.addEventListener(type, release);
  seal.addEventListener('contextmenu', (e) => e.preventDefault()); seal.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  seal.addEventListener('keydown', (e) => { if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) press(); }); seal.addEventListener('keyup', release); seal.addEventListener('blur', release);

  // Credits: a few taps on the moon.
  let taps = 0;
  $('credits-moon').addEventListener('click', () => { if (++taps === 5) { storage.mark('found', 'credits'); revealWords($('credits-secret'), MOMENTS.credits); setTimeout(() => $('credits-secret').scrollIntoView({ block: 'center', behavior: 'smooth' }), 60); } });

  // The Moon loses its patience when poked too often, turns away, then forgives.
  let pokes = 0, calm = 0;
  function poke(x, y) {
    const m = getMoon(), h = innerHeight, d = Math.min(innerWidth * 0.78, h * 0.5); if (!m || m.sulking || m.target.zoom > 1.3 || Math.hypot(x - innerWidth / 2, y - h * 0.38) > d / 2) return;
    clearTimeout(calm); const line = MOOD.pokes[++pokes]; if (line) say(line);
    if (pokes < Math.max(...Object.keys(MOOD.pokes).map(Number))) { calm = setTimeout(() => { if (pokes >= 3) say(null); pokes = 0; }, 3500); return; }
    pokes = 0; storage.mark('found', 'mood'); m.sulk(true);
    setTimeout(() => { if (m.sulking) m.sulk(false); say(MOOD.sorry); setTimeout(() => say(null), 5000); }, 6500);
  }

  // "This site uses no cookies." It does keep one, though.
  const cookie = $('cookie'), bites = [...cookie.querySelectorAll('.bite')]; let eaten = -1;
  function drawCookie() { bites.forEach((b, i) => b.classList.toggle('is-bitten', i < eaten)); cookie.classList.toggle('is-gone', eaten >= COOKIE.length - 1); }
  $('cookie-line').addEventListener('click', () => { if (!cookie.hidden && eaten < COOKIE.length - 1) return; eaten = 0; cookie.hidden = false; drawCookie(); revealWords($('cookie-text'), COOKIE[0]); storage.mark('found', 'cookie'); setTimeout(() => cookie.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60); });
  cookie.addEventListener('click', () => { if (eaten >= COOKIE.length - 1) return; eaten++; drawCookie(); revealWords($('cookie-text'), COOKIE[eaten]); });

  // Moon-letters: Elder Futhark strokes drawn as SVG, so no runic font is needed.
  const RUNES = { A: 'M2 0V20M2 1 9 6M2 7l7 5', M: 'M1 20V0l9 9M10 20V0L1 9', E: 'M1 20V0l4.5 5L10 0v20', S: 'M8.500 0 2 6l6.500 6L2 19', L: 'M2 20V0l7 6', U: 'M1 20V0l8 6v14' };
  const runes = $('moon-letters'); let shift = 0, strokes = '';
  for (const c of 'A MESMA LUA') { if (c !== ' ') strokes += `<path d="${RUNES[c]}" transform="translate(${shift} 1)"/>`; shift += c === ' ' ? 9 : 17; }
  runes.innerHTML = `<svg viewBox="-3 0 ${shift} 22" aria-hidden="true">${strokes}</svg>`;
  runes.addEventListener('click', () => { storage.mark('found', 'moonLetters'); revealWords($('moon-letters-text'), MOON_LETTERS, 0.2, 0.09); });
  function moonLetters(full) { runes.hidden = !full; $('moon-letters-text').textContent = ''; }

  return {
    moment, visit, check, poke, moonLetters,
    constellation: (name, again) => whisper(MOMENTS.constellation, `${name}. Uma pequena maravilha, não uma constelação de verdade.`, again ? 0.2 : 5.2),
  };
}
