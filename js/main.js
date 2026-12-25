import { now } from './config.js';
import * as storage from './core/storage.js';
import { detectQuality, formatDate, formatTime, isSouthern, onMotionPreference, reducedMotion } from './core/device.js';
import { $, openLayer } from './core/dom.js';
import { createNavigation } from './core/navigation.js';
import { FrameLoop } from './core/performance.js';
import { PHRASES } from './notes/notes-data.js';
import { moonState, riseSet } from './moon/lunar-calculator.js';
import { connectMoon } from './moon/moon-interaction.js';
import { createJournal } from './journal/lunar-calendar.js';
import { createSoundsView } from './audio/sounds-view.js';
import { environmentGradients } from './audio/environments.js';
import { createNotes } from './notes/notes-manager.js';
import { createDiscoveries } from './easter-eggs/discoveries.js';

const body = document.body, loop = new FrameLoop();
let moon = null, starMap = null, section = 'home', state = moonState(now());
const getMoon = () => moon;

// ---- Preferences ------------------------------------------------------------------------------
function applyMotion() { const still = reducedMotion(); body.classList.toggle('reduce-motion', still); loop.still = still; moon?.setStill(still); loop.wake(300); }
applyMotion(); onMotionPreference(applyMotion);

// ---- The Moon, in 3D or in software ---------------------------------------------------------------
async function startMoon() {
  const configure = (m) => { moon = m; m.flip = isSouthern(); m.setHour(now()); m.setStill(reducedMotion()); m.setMoment(state, true); m.setLayout(section === 'stars' ? 'home' : section); m.resize(); sounds?.sync(); };
  const useFallback = async () => {
    const { MoonFallback } = await import('./moon/moon-fallback.js');
    $('scene').hidden = true; configure(new MoonFallback($('moon-fallback'))); loop.run(section === 'stars' ? starMap : null);
    try { await moon.load(); } catch { /* the sky and the information remain */ }
    body.classList.remove('is-loading');
  };
  try {
    const { MoonEngine } = await import('./moon/moon-engine.js');
    const engine = new MoonEngine($('scene'), { loop, chooseQuality: detectQuality });
    engine.flash = () => sounds.audio.lightning();
    // If the GPU drops the context (iOS does this under memory pressure), the page background shows until it returns.
    engine.onLost = () => $('scene').classList.remove('is-ready'); engine.onRestored = () => $('scene').classList.add('is-ready');
    configure(engine); $('scene').classList.add('is-ready'); if (section !== 'stars') loop.run(engine);
    try { await engine.load(); engine.loop.wake(2000); body.classList.remove('is-loading'); }
    catch { engine.renderer.dispose(); await useFallback(); }
  } catch (error) { console.info('Moonlight: using the 2D Moon.', error?.message ?? ''); await useFallback(); }
}

// ---- Home -------------------------------------------------------------------------------------------
let phraseIndex = Math.floor(Math.random() * 3), phraseSet = '';
function partOfDay(h) { return h < 5 || h >= 23 ? 'late' : h < 11 ? 'morning' : h < 16 ? 'day' : h < 19 ? 'sunset' : 'night'; }
// A line from the Moon itself replaces the phrase for a while. null brings the usual phrases back.
let speaking = false, lineTimer = 0;
function say(line) {
  speaking = line !== null; clearTimeout(lineTimer);
  if (speaking) { $('home-phrase').textContent = line; $('home-phrase').style.opacity = 1; } else { phraseSet ||= 'none'; showPhrase(true); }
}
function showPhrase(next = false) {
  if (speaking) return;
  const set = partOfDay(now().getHours()); if (!next && set === phraseSet) return;
  const list = PHRASES[set] ?? [], el = $('home-phrase'); if (!list.length) return;
  const first = !phraseSet; phraseSet = set; if (next) phraseIndex++;
  const write = () => { el.textContent = list[phraseIndex % list.length]; el.style.opacity = 1; };
  if (first) write(); else { el.style.opacity = 0; lineTimer = setTimeout(write, 1250); }
}
function refreshHome() {
  const t = now(); state = moonState(t); const place = storage.get('place');
  $('home-date').textContent = formatDate(t, { weekday: 'short', month: 'short', day: 'numeric' }); $('home-date').dateTime = t.toISOString().slice(0, 10);
  $('home-time').textContent = formatTime(t); $('home-phase').textContent = state.name;
  const parts = [`${Math.round(state.illumination * 100)}% iluminada`];
  if (place) { const r = riseSet(t, place); if (r.rise) parts.push(`nasce às ${formatTime(r.rise)}`); if (r.set) parts.push(`se põe às ${formatTime(r.set)}`); }
  $('home-meta').textContent = parts.join(', '); showPhrase();
  moon?.setHour(t); if (section !== 'journal') moon?.setMoment(state);
}
function onView({ turned, zoom }) { body.classList.toggle('is-close', zoom > 1.3); body.classList.toggle('is-turned', turned); $('reset-view').hidden = !turned; }
connectMoon($('moon-stage'), getMoon, onView, (x, y) => discoveries.poke(x, y));
$('reset-view').addEventListener('click', () => { moon?.face(); onView({ turned: false, zoom: 1 }); });

// ---- Sections ---------------------------------------------------------------------------------------
const notes = createNotes({ onMoment: (m) => discoveries.moment(m) });
const discoveries = createDiscoveries({ getMoon, say, onHiddenLetter: () => notes.reveal() });
const journal = createJournal({ isSouthern, onMoment: discoveries.moment, onSelect: (s) => { discoveries.moonLetters(s.index === 4); if (section === 'journal') moon?.setMoment(s); } });
const sounds = createSounds();
function createSounds() {
  let environment = 0, glow = 0;
  const scene = {
    setEnvironment(i) { environment = i; if (section === 'sounds') moon?.setEnvironment(i); $('view-sounds').style.background = moon && !moon.renderer ? environmentGradients[i] : ''; },
    setGlow(v) { glow = v; if (moon) { moon.env.glow = v; loop.wake(1500); } },
  };
  const view = createSoundsView({ scene, onMoment: discoveries.moment });
  view.sync = () => { scene.setEnvironment(environment); scene.setGlow(glow); };
  return view;
}

async function openStars() {
  if (!starMap) {
    const { StarMap } = await import('./stars/star-map.js');
    starMap ??= new StarMap($('star-canvas'), {
      loop, isSouthern, dpr: () => ({ high: 2, medium: 1.75, low: 1.25 })[moon?.quality ?? 'medium'], onMoment: discoveries.moment,
      onFound: (c) => { discoveries.moment('sky'); discoveries.constellation(starMap.discovery.name, c.again); },
    });
  }
  try { await starMap.load(); } catch {
    if (section === 'stars') { $('star-kind').textContent = ''; $('star-name').textContent = 'Céu nublado'; $('star-text').textContent = 'O mapa das estrelas não carregou. Confira a conexão e volte a esta página.'; $('star-meta').textContent = ''; $('star-panel').hidden = false; }
    return;
  }
  if (section === 'stars') { $('star-panel').hidden = true; starMap.open(); loop.run(starMap); }
}

const navigation = createNavigation((next, previous) => {
  section = next; discoveries.visit(next);
  if (next === 'stars') { loop.run(null); if (moon) { moon.setLayout('home'); moon.env.visible = 0; } openStars(); }
  else { moon?.setLayout(next); if (next === 'sounds') sounds.sync(); loop.run(moon?.renderer ? moon : null); }
  if (next === 'journal') { $('view-journal').scrollTop = 0; moon?.setScroll(0); journal.open(); }
  if (next === 'notes') { $('view-notes').scrollTop = 0; moon?.setScroll(0); notes.render(); }
  if (previous === 'journal') moon?.setMoment(state);
  if (previous === 'home') onView({ turned: false, zoom: 1 });
});
for (const name of ['journal', 'notes']) $(`view-${name}`).addEventListener('scroll', (e) => { if (section === name) moon?.setScroll(e.currentTarget.scrollTop); }, { passive: true });

// ---- Settings ------------------------------------------------------------------------------------------
let closeSheet = null;
const hideSheet = () => { closeSheet?.(); closeSheet = null; };
$('open-settings').addEventListener('click', () => { renderSettings(); closeSheet = openLayer($('settings'), $('settings').querySelector('button[data-close-sheet]'), hideSheet); });
document.querySelectorAll('[data-close-sheet]').forEach((el) => el.addEventListener('click', hideSheet));
const choices = [...document.querySelectorAll('[data-setting] button')];
function renderSettings() {
  choices.forEach((b) => b.setAttribute('aria-pressed', String(storage.get(b.closest('[data-setting]').dataset.setting) === b.dataset.value)));
  $('location-toggle').textContent = storage.get('place') ? 'Desativar' : 'Ativar';
}
choices.forEach((b) => b.addEventListener('click', () => {
  const key = b.closest('[data-setting]').dataset.setting; storage.set(key, b.dataset.value); renderSettings();
  if (key === 'motion') applyMotion();
  if (key === 'hemisphere') { if (moon) { moon.flip = isSouthern(); moon.draw?.(); } journal.refresh(); loop.wake(300); }
  if (key === 'quality' && moon?.renderer) moon.setQuality(detectQuality(moon.renderer.getContext()));
}));
$('location-toggle').addEventListener('click', () => {
  const status = $('location-status'), done = (text) => { status.textContent = text; renderSettings(); refreshHome(); if (moon) { moon.flip = isSouthern(); moon.draw?.(); } journal.refresh(); };
  if (storage.get('place')) { storage.set('place', null); done('Localização apagada. Ative de novo quando quiser.'); return; }
  if (!navigator.geolocation) { done('Este navegador não informa a localização. Todo o resto continua funcionando.'); return; }
  status.textContent = 'Perguntando ao navegador…';
  navigator.geolocation.getCurrentPosition(
    // About 10 km of precision is plenty for moonrise, and kinder to keep.
    (p) => { storage.set('place', { lat: +p.coords.latitude.toFixed(1), lon: +p.coords.longitude.toFixed(1) }); done('Ativado. Só uma posição arredondada fica guardada, neste aparelho.'); },
    () => done('Sem localização, e tudo bem. Todo o resto continua funcionando.'), { maximumAge: 3600000, timeout: 15000 });
});

// ---- Start ------------------------------------------------------------------------------------------------
refreshHome(); navigation.start(); startMoon();
setInterval(() => { if (!document.hidden) refreshHome(); }, 20000);
setInterval(() => { if (!document.hidden && section === 'home') showPhrase(true); }, 48000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshHome(); });
let resizing = 0;
const onResize = () => { cancelAnimationFrame(resizing); resizing = requestAnimationFrame(() => { moon?.resize(); if (section === 'stars') starMap?.resize(); }); };
addEventListener('resize', onResize); addEventListener('orientationchange', () => setTimeout(onResize, 250));

if ('serviceWorker' in navigator && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'))) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is optional */ }));
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.moonlight = { get moon() { return moon; }, get starMap() { return starMap; }, sounds, loop, storage };
