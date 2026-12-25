import { attachGestures } from '../core/gestures.js';

/** Connects touch, mouse, wheel and keyboard on the home stage to the Moon. `getMoon` returns the engine or the 2D fallback. */
export function connectMoon(stage, getMoon, onView, onPoke) {
  const free = () => { const m = getMoon(); return m && !m.sulking ? m : null; };
  const report = () => { const m = getMoon(); if (m) onView({ turned: m.isTurned, zoom: m.target.zoom }); };
  attachGestures(stage, {
    start: () => { const m = getMoon(); if (m) { m.dragging = true; m.grab(); } },
    drag: (dx, dy) => { free()?.rotateBy(dx, dy); report(); },
    pinch: (f) => { free()?.zoomBy(f); report(); },
    end: (vx, vy) => { const m = getMoon(); if (!m) return; m.dragging = false; m.fling(vx, vy); report(); },
    tap: (x, y) => onPoke(x, y),
    doubleTap: (x, y) => { free()?.face(); report(); onPoke(x, y); },
  });
  addEventListener('blur', () => { const m = getMoon(); if (m) m.dragging = false; });

  // Tilt parallax only where the browser delivers it without asking. iOS wants a permission prompt, so it is skipped there.
  if ('DeviceOrientationEvent' in window && typeof DeviceOrientationEvent.requestPermission !== 'function') {
    let zero = null;
    addEventListener('deviceorientation', (e) => {
      if (e.gamma == null || e.beta == null) return;
      zero ??= { g: e.gamma, b: e.beta };
      zero.g += (e.gamma - zero.g) * 0.01; zero.b += (e.beta - zero.b) * 0.01;
      const lim = (v) => Math.max(-1, Math.min(1, v / 22));
      getMoon()?.tilt?.(lim(e.gamma - zero.g), lim(e.beta - zero.b));
    });
  }
}
