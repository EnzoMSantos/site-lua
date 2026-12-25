// Central tuning values. Personal texts live in notes/notes-data.js.
export const SECTIONS = ['home', 'journal', 'sounds', 'stars', 'notes'];

export const TEXTURES = {
  tiny: 'assets/textures/moon/moon-color-512.jpg',
  color2k: 'assets/textures/moon/moon-color-2k.jpg',
  color4k: 'assets/textures/moon/moon-color-4k.jpg',
  relief2k: 'assets/textures/moon/moon-relief-2k.jpg',
  relief4k: 'assets/textures/moon/moon-relief-4k.jpg',
};

export const QUALITY = {
  high: { dpr: 2.25, textures: 4, shadowSteps: 12, stars: 1100, segments: 192, envScale: 0.62 },
  medium: { dpr: 1.75, textures: 2, shadowSteps: 7, stars: 750, segments: 128, envScale: 0.5 },
  low: { dpr: 1.25, textures: 2, shadowSteps: 0, stars: 420, segments: 96, envScale: 0.4 },
};

export const IDLE_FPS = 24;

// Developer aid: open index.html?at=2026-12-09T21:00 to preview another moment.
const params = new URLSearchParams(location.search);
const at = params.has('at') ? Date.parse(params.get('at')) : NaN;
const offset = Number.isNaN(at) ? 0 : at - Date.now();
export const now = () => new Date(Date.now() + offset);
