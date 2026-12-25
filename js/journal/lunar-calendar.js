import { now } from '../config.js';
import * as storage from '../core/storage.js';
import { formatDate, formatTime } from '../core/device.js';
import { $ } from '../core/dom.js';
import { moonGeometry, moonState, nextPrincipal, PHASES, phaseIndex, riseSet } from '../moon/lunar-calculator.js';
import { drawMoon2D, loadMoon2D, toLonLat } from '../moon/moon-2d.js';

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const firstWeekday = (() => { try { const l = new Intl.Locale(navigator.language); return ((l.getWeekInfo?.() ?? l.weekInfo)?.firstDay ?? 7) % 7; } catch { return 0; } })();

/** Monthly calendar. Every thumbnail is a rendered Moon for that evening, not one of eight pictures. */
export function createJournal({ onSelect, isSouthern, onMoment }) {
  let month, selected, built = false;
  // Today shows the Moon as it is now. Other days are shown at nine in the evening.
  const momentFor = (d) => (sameDay(d, now()) ? now() : new Date(d.getFullYear(), d.getMonth(), d.getDate(), 21));

  const weekdays = $('weekdays');
  for (let i = 0; i < 7; i++) { const s = document.createElement('span'); s.textContent = formatDate(new Date(2023, 0, 1 + firstWeekday + i), { weekday: 'narrow' }); weekdays.append(s); }

  function renderMonth() {
    const days = $('days'), today = now(), y = month.getFullYear(), m = month.getMonth(), count = new Date(y, m + 1, 0).getDate(), lead = (new Date(y, m, 1).getDay() - firstWeekday + 7) % 7;
    $('month-label').textContent = formatDate(month, { month: 'long', year: 'numeric' }); days.textContent = '';
    for (let i = 0; i < lead; i++) { const pad = document.createElement('span'); pad.className = 'day is-outside'; days.append(pad); }
    const flipped = isSouthern();
    for (let d = 1; d <= count; d++) {
      const date = new Date(y, m, d), at = momentFor(date), geo = moonGeometry(at), b = document.createElement('button'), c = document.createElement('canvas');
      b.type = 'button'; b.className = 'day'; c.width = c.height = 58;
      drawMoon2D(c, { sun: geo.sun, ...toLonLat(geo.earth), flipped, dark: 0.13 });
      b.append(c, String(d)); b.setAttribute('aria-label', `${formatDate(date, { month: 'long', day: 'numeric' })}, ${PHASES[phaseIndex(date)].name}`);
      if (sameDay(date, today)) b.setAttribute('aria-current', 'date');
      b.setAttribute('aria-pressed', String(sameDay(date, selected))); b.addEventListener('click', () => { select(date); onMoment('journal'); });
      days.append(b);
    }
  }
  function changeMonth(step) {
    const days = $('days'); days.classList.add('is-changing'); month = new Date(month.getFullYear(), month.getMonth() + step, 1);
    setTimeout(() => { renderMonth(); days.classList.remove('is-changing'); renderToday(); }, 280);
  }
  function renderToday() { const t = now(); $('journal-today').hidden = sameDay(selected, t) && month.getMonth() === t.getMonth() && month.getFullYear() === t.getFullYear(); }

  function select(date) {
    selected = date; const at = momentFor(date), s = moonState(at), place = storage.get('place');
    $('journal-date').textContent = formatDate(date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    $('journal-phase').textContent = s.name; $('journal-illum').textContent = `${Math.round(s.illumination * 100)}%`; $('journal-age').textContent = s.age == null ? 'Desconhecida' : `${s.age.toFixed(1).replace('.', ',')} dias`; $('journal-text').textContent = s.text;
    const today = sameDay(date, now()), past = !today && at < now(), next = nextPrincipal(at);
    const following = next ? `${next.date < now() ? `A ${next.name} seguinte foi` : `A próxima ${next.name} é`} em ${formatDate(next.date, { month: 'long', day: 'numeric' })}. ` : '';
    $('journal-next').textContent = following + (today ? 'Aqui, a Lua como está agora.' : `Aqui, a Lua como ${past ? 'estava' : 'estará'} às nove da noite.`);
    $('journal-rise-wrap').hidden = $('journal-set-wrap').hidden = !place;
    if (place) { const r = riseSet(date, place); $('journal-rise').textContent = r.rise ? formatTime(r.rise) : 'Hoje não'; $('journal-set').textContent = r.set ? formatTime(r.set) : 'Hoje não'; }
    [...$('days').children].filter((d) => d.tagName === 'BUTTON').forEach((b, i) => b.setAttribute('aria-pressed', String(sameDay(new Date(month.getFullYear(), month.getMonth(), i + 1), selected))));
    renderToday(); onSelect(s);
  }
  $('month-prev').addEventListener('click', () => changeMonth(-1)); $('month-next').addEventListener('click', () => changeMonth(1));
  $('journal-today').addEventListener('click', () => { const t = now(); month = new Date(t.getFullYear(), t.getMonth(), 1); selected = t; renderMonth(); select(t); });

  return {
    async open() {
      const t = now(); selected ??= t; month ??= new Date(t.getFullYear(), t.getMonth(), 1);
      select(selected);
      if (!built) { built = true; try { await loadMoon2D(); } catch { /* thumbnails fall back to a plain tone */ } }
      renderMonth(); renderToday();
    },
    refresh() { if (built) { renderMonth(); select(selected); } },
  };
}
