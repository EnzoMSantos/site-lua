import * as storage from '../core/storage.js';
import { $ } from '../core/dom.js';
import { AudioManager } from './audio-manager.js';
import { SOUNDSCAPES } from './soundscapes.js';

/** The Night Sounds screen. `scene.setEnvironment(i)` changes the picture behind it. */
export function createSoundsView({ scene, onMoment }) {
  const view = $('view-sounds'), play = $('sound-play'), dots = $('sound-dots'), volume = $('volume'), timers = [...document.querySelectorAll('[data-minutes]')], ring = $('timer-ring');
  let index = Math.min(SOUNDSCAPES.length - 1, Math.max(0, storage.get('sound') | 0)), ticking = 0, swap = 0;
  const audio = new AudioManager({ onChange: render });

  SOUNDSCAPES.forEach((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', s.name); b.addEventListener('click', () => select(i)); dots.append(b); });

  function select(i, instant = false) {
    const next = (i + SOUNDSCAPES.length) % SOUNDSCAPES.length; if (next === index && !instant) return;
    const wasPlaying = audio.playing; index = next; audio.index = next; storage.set('sound', next); scene.setEnvironment(next);
    clearTimeout(swap); const title = document.querySelector('.sound-title');
    const write = () => { $('sound-name').textContent = SOUNDSCAPES[index].name; $('sound-text').textContent = SOUNDSCAPES[index].text; title.classList.remove('is-changing'); };
    if (instant) write(); else { title.classList.add('is-changing'); swap = setTimeout(write, 380); }
    if (wasPlaying) audio.play(next);
    render();
  }
  function render() {
    const silent = !SOUNDSCAPES[index].mix, on = audio.playing, left = audio.remaining;
    view.classList.toggle('is-silent', silent || !audio.supported);
    play.disabled = silent || !audio.supported; volume.disabled = play.disabled;
    play.setAttribute('aria-pressed', String(on)); play.setAttribute('aria-label', on ? 'Pausar' : 'Tocar');
    [...dots.children].forEach((d, i) => d.setAttribute('aria-pressed', String(i === index)));
    timers.forEach((b) => { b.setAttribute('aria-pressed', String(audio.timer?.minutes === +b.dataset.minutes)); b.disabled = silent; });
    $('timer-label').textContent = audio.timer ? `Silêncio em ${Math.max(1, Math.ceil(left / 60000))} min` : 'Desligar em';
    ring.classList.toggle('is-on', Boolean(audio.timer)); ring.style.strokeDashoffset = audio.timer ? 1 - left / audio.timer.total : 1;
    $('sound-status').textContent = !audio.supported ? 'Este navegador não toca os sons, mas a vista é sua.' : on && audio.degraded ? 'Tocando uma versão mais simples, porque o som completo não carregou.' : '';
    scene.setGlow(on ? 1 : 0);
    clearInterval(ticking); if (audio.timer) ticking = setInterval(() => { audio.checkTimer(); render(); }, 5000);
  }
  function setVolume(v) { volume.value = v; volume.style.setProperty('--fill', `${v}%`); audio.setVolume(v / 100); }

  play.addEventListener('click', () => { if (audio.playing) audio.pause(); else { audio.play(index); onMoment('sound'); } });
  $('sound-prev').addEventListener('click', () => select(index - 1)); $('sound-next').addEventListener('click', () => select(index + 1));
  volume.addEventListener('input', () => setVolume(+volume.value)); volume.addEventListener('change', () => storage.set('volume', +volume.value));
  // Choosing a timer also starts the sound: that is what someone reaching for it at night wants.
  timers.forEach((b) => b.addEventListener('click', () => { if (!audio.playing) { audio.play(index); onMoment('sound'); } audio.setTimer(+b.dataset.minutes); }));

  const stage = $('sound-stage'); let from = null;
  stage.addEventListener('pointerdown', (e) => { from = { x: e.clientX, y: e.clientY }; try { stage.setPointerCapture(e.pointerId); } catch { /* optional */ } });
  stage.addEventListener('pointerup', (e) => { if (from && Math.abs(e.clientX - from.x) > 46 && Math.abs(e.clientX - from.x) > Math.abs(e.clientY - from.y) * 1.4) select(index + (e.clientX < from.x ? 1 : -1)); from = null; });
  stage.addEventListener('pointercancel', () => { from = null; });

  setVolume(Math.min(100, Math.max(0, +storage.get('volume')))); select(index, true);
  return { audio, select, get index() { return index; } };
}
