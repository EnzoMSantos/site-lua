export const $ = (id) => document.getElementById(id);

/** Fills an element with words that fade in one after another. Text is never parsed as HTML. */
export function revealWords(el, text, delay = 0, step = 0.13) {
  el.textContent = '';
  let t = delay;
  for (const part of text.split(/(\s+)/)) {
    if (!part.trim()) { el.append(part); continue; }
    const span = document.createElement('span');
    span.className = 'word'; span.textContent = part; span.style.animationDelay = `${t.toFixed(2)}s`;
    el.append(span); t += step;
  }
  return t;
}

/** Shows a modal layer: focuses it, makes the page behind inert, restores focus on close. */
export function openLayer(layer, focusTarget, onEscape) {
  const before = document.activeElement;
  const behind = [$('views'), $('nav')];
  layer.hidden = false;
  behind.forEach((el) => (el.inert = true));
  focusTarget?.focus({ preventScroll: true });
  const key = (e) => { if (e.key === 'Escape') onEscape(); };
  addEventListener('keydown', key);
  return () => {
    layer.hidden = true;
    behind.forEach((el) => (el.inert = false));
    removeEventListener('keydown', key);
    before?.focus?.({ preventScroll: true });
  };
}
