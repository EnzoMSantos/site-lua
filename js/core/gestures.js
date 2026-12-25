/**
 * Pointer-event gestures for one element: drag with inertia velocity, pinch, wheel, tap, double tap.
 * The element needs `touch-action: none`, so only this surface stops the page from scrolling.
 */
export function attachGestures(el, on) {
  const points = new Map();
  let moved = 0, startTime = 0, lastTap = null, vx = 0, vy = 0, lastMove = 0, spread = 0, multi = false;
  const pinchState = () => { const [a, b] = [...points.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (points.size === 1) { moved = 0; multi = false; vx = vy = 0; startTime = e.timeStamp; on.start?.(); }
    if (points.size === 2) { multi = true; spread = pinchState().d; }
  });
  el.addEventListener('pointermove', (e) => {
    const p = points.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (points.size === 1) {
      const dt = Math.max(1, e.timeStamp - lastMove); lastMove = e.timeStamp;
      const k = Math.min(1, dt / 40);
      vx += ((dx / dt) * 1000 - vx) * k; vy += ((dy / dt) * 1000 - vy) * k;
      if (moved > 5) on.drag?.(dx, dy);
    } else if (points.size === 2) {
      const s = pinchState();
      if (spread > 0 && s.d > 0) on.pinch?.(s.d / spread, s.x, s.y);
      spread = s.d;
    }
  });
  const end = (e) => {
    if (!points.delete(e.pointerId)) return;
    if (points.size === 1) { vx = vy = 0; lastMove = e.timeStamp; return; }
    if (points.size) return;
    if (e.type === 'pointerup' && !multi && moved < 9 && e.timeStamp - startTime < 450) {
      const double = lastTap && e.timeStamp - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30;
      if (double) { lastTap = null; on.doubleTap?.(e.clientX, e.clientY); }
      else { lastTap = { t: e.timeStamp, x: e.clientX, y: e.clientY }; on.tap?.(e.clientX, e.clientY); }
      on.end?.(0, 0);
    } else on.end?.(e.timeStamp - lastMove > 70 || multi ? 0 : vx, e.timeStamp - lastMove > 70 || multi ? 0 : vy);
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('wheel', (e) => { e.preventDefault(); on.pinch?.(Math.exp(-e.deltaY * (e.deltaMode ? 0.03 : 0.0016)), e.clientX, e.clientY); }, { passive: false });
  // Safari's own page zoom and long-press menu would fight these gestures.
  for (const type of ['gesturestart', 'gesturechange', 'contextmenu']) el.addEventListener(type, (e) => e.preventDefault());
  el.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  el.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [30, 0], ArrowRight: [-30, 0], ArrowUp: [0, 30], ArrowDown: [0, -30] }[e.key];
    if (step) { e.preventDefault(); on.drag?.(...step); on.end?.(0, 0); }
    const r = el.getBoundingClientRect();
    if (e.key === '+' || e.key === '=') on.pinch?.(1.15, r.width / 2, r.height / 2);
    if (e.key === '-') on.pinch?.(1 / 1.15, r.width / 2, r.height / 2);
    if (e.key === 'Escape' || e.key === 'Home') on.doubleTap?.(r.width / 2, r.height / 2);
  });
}
