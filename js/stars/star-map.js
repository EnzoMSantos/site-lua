import { Body, GeoVector, Illumination, SiderealTime } from '../../vendor/astronomy.min.js';
import { now } from '../config.js';
import { attachGestures } from '../core/gestures.js';
import { $ } from '../core/dom.js';
import { drawMoon2D, loadMoon2D, toLonLat } from '../moon/moon-2d.js';
import { moonState } from '../moon/lunar-calculator.js';
import { CONSTELLATION_INFO, CONSTELLATION_NAMES, DEEP_SKY, PLANET_INFO, STAR_INFO } from './sky-info.js';
import { Discovery, toVector } from './constellation-discovery.js';

const RAD = Math.PI / 180, MIN_FOV = 12, MAX_FOV = 115;
const COLORS = ['#a9c1ff', '#d2dcff', '#f7f4ff', '#fff0d6', '#ffd8a8', '#ffc08e'];
const colorIndex = (bv) => (bv < -0.1 ? 0 : bv < 0.15 ? 1 : bv < 0.5 ? 2 : bv < 0.95 ? 3 : bv < 1.4 ? 4 : 5);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function sprite(color, soft) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (soft) { r.addColorStop(0, color); r.addColorStop(1, 'transparent'); }
  else { r.addColorStop(0, '#fff'); r.addColorStop(0.13, '#fff'); r.addColorStop(0.24, color); r.addColorStop(0.36, `${color}38`); r.addColorStop(1, `${color}00`); }
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c;
}

/** An explorable all-sky map in Canvas 2D, so it also works where WebGL does not. Stereographic projection, J2000 catalogue. */
export class StarMap {
  constructor(canvas, { loop, isSouthern, dpr, onMoment, onFound }) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d', { alpha: false }); this.loop = loop; this.isSouthern = isSouthern; this.dprCap = dpr; this.onMoment = onMoment;
    this.fov = this.fovTarget = 74; this.vel = { x: 0, y: 0 }; this.time = 0; this.selected = null; this.focus = null;
    this.discovery = new Discovery({ onFound: (c) => { this.closePanel(); this.loop.wake(7000); onFound(c); } });
    this.project = this.project.bind(this);
    this.bodies = []; this.haze = document.createElement('canvas');
    attachGestures(canvas, {
      start: () => { this.vel.x = this.vel.y = 0; this.glide = null; },
      drag: (dx, dy) => { this.pan(dx, dy); this.loop.wake(); },
      pinch: (f) => { this.fovTarget = clamp(this.fovTarget / f, MIN_FOV, MAX_FOV); this.loop.wake(); },
      end: (vx, vy) => { this.vel.x = clamp(vx, -1500, 1500); this.vel.y = clamp(vy, -1500, 1500); this.loop.wake(2200); },
      tap: (x, y) => this.tap(x, y),
      doubleTap: () => { this.fovTarget = this.fovTarget < 45 ? 74 : 34; this.loop.wake(); },
    });
    $('star-panel-close').addEventListener('click', () => this.closePanel());
  }
  async load() {
    if (this.loading) return this.loading;
    this.loading = (async () => {
      const response = await fetch('assets/data/sky.json'); if (!response.ok) throw new Error(`Star data ${response.status}`);
      const data = await response.json(), n = data.stars.length / 4;
      this.count = n; this.vec = new Float32Array(n * 3); this.mag = new Float32Array(n); this.tone = new Uint8Array(n); this.names = data.names;
      for (let i = 0; i < n; i++) { this.vec.set(toVector(data.stars[i * 4], data.stars[i * 4 + 1]), i * 3); this.mag[i] = data.stars[i * 4 + 2]; this.tone[i] = colorIndex(data.stars[i * 4 + 3]); }
      this.constellations = data.constellations.map((c) => ({ ...c, latin: c.name, name: CONSTELLATION_NAMES[c.id] ?? c.name, v: toVector(...c.c), lines: c.l.map((l) => { const out = []; for (let i = 0; i < l.length; i += 2) out.push(toVector(l[i], l[i + 1])); return out; }), show: 0 }));
      this.byId = Object.fromEntries(this.constellations.map((c) => [c.id, c]));
      this.deep = DEEP_SKY.map(([name, ra, dec, kind, size, distance, text]) => ({ name, v: toVector(ra, dec), kind, size, distance, text }));
      this.sprites = COLORS.map((c) => sprite(c)); this.warm = sprite('#ffe2b0'); this.buildMilkyWay();
      try { await loadMoon2D(); } catch { /* plain disc */ }
      // Start with what is roughly overhead now. The time zone stands in for a location.
      const date = now(), lst = SiderealTime(date) * 15 - date.getTimezoneOffset() / 4; this.ra = (lst + 720) % 360; this.dec = this.isSouthern() ? -24 : 28;
      this.ready = true;
    })();
    this.loading.catch(() => { this.loading = null; });
    return this.loading;
  }
  /** Soft clouds of light along the real galactic plane. */
  buildMilkyWay() {
    // Galactic axes in J2000 equatorial coordinates
    const center = toVector(266.405, -28.936), pole = toVector(192.859, 27.128), side = [pole[1] * center[2] - pole[2] * center[1], pole[2] * center[0] - pole[0] * center[2], pole[0] * center[1] - pole[1] * center[0]];
    const tones = ['#8f86b8', '#6f8aa0', '#a99ac4', '#c4b2a6', '#5f6f98'].map((c) => sprite(c, true)); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.clouds = [];
    for (let i = 0; i < 210; i++) {
      const l = (rnd() ** 1.12) * 180 * (rnd() < 0.5 ? -1 : 1), b = (rnd() + rnd() + rnd() - 1.5) * (Math.abs(l) < 35 ? 13 : 8), cl = Math.cos(l * RAD) * Math.cos(b * RAD), sl = Math.sin(l * RAD) * Math.cos(b * RAD), sb = Math.sin(b * RAD), core = Math.exp(-((l / 42) ** 2));
      this.clouds.push({ v: center.map((c, k) => c * cl + side[k] * sl + pole[k] * sb), size: 5 + rnd() * 11 + core * 3, a: 0.05 + 0.075 * rnd() + core * 0.012, s: tones[core > 0.5 && rnd() < 0.6 ? 3 : (rnd() * 5) | 0] });
    }
    for (const [ra, dec, size, a] of [[80.9, -69.8, 5, 0.42], [13.2, -72.8, 2.8, 0.34], [10.7, 41.3, 1.7, 0.4], [83.8, -5.4, 1.4, 0.5], [161.3, -59.9, 2, 0.4]]) this.clouds.push({ v: toVector(ra, dec), size, a, s: tones[2] });
    // A few wide veils give depth away from the galaxy
    for (let i = 0; i < 26; i++) this.clouds.push({ v: toVector(rnd() * 360, Math.asin(rnd() * 2 - 1) / RAD), size: 16 + rnd() * 18, a: 0.09, s: tones[[0, 1, 4][(rnd() * 3) | 0]] });
  }
  updateBodies() {
    const date = now(); this.bodies = [];
    for (const [body, [name, color, text]] of Object.entries(PLANET_INFO)) {
      const v = GeoVector(Body[body], date, true), l = Math.hypot(v.x, v.y, v.z), mag = Illumination(Body[body], date).mag;
      this.bodies.push({ kind: 'Planeta', name, v: [v.x / l, v.y / l, v.z / l], mag, sprite: sprite(color), text, distance: `A ${Math.round(l * 149.6).toLocaleString('pt-BR')} milhões de km neste momento` });
    }
    const m = GeoVector(Body.Moon, date, true), ml = Math.hypot(m.x, m.y, m.z), s = GeoVector(Body.Sun, date, true), sl = Math.hypot(s.x, s.y, s.z), state = moonState(date), disc = document.createElement('canvas');
    disc.width = disc.height = 96; drawMoon2D(disc, { sun: state.sun, ...toLonLat(state.earth), flipped: this.isSouthern(), dark: 0.16 });
    this.bodies.push({ kind: 'Nossa Lua', name: state.name, v: [m.x / ml, m.y / ml, m.z / ml], disc, text: `${Math.round(state.illumination * 100)}% dela está iluminada agora. Aqui ela aparece maior do que no céu de verdade.`, distance: `A ${(Math.round((ml * 149597870.7) / 1000) * 1000).toLocaleString('pt-BR')} km daqui` });
    this.bodies.push({ kind: 'Nossa estrela', name: 'O Sol', v: [s.x / sl, s.y / sl, s.z / sl], mag: -9, sprite: sprite('#ffe3a6'), text: 'O Sol esconde as estrelas ao seu redor. Daqui a meio ano, esta parte do céu será da noite.', distance: 'A 8 minutos-luz' });
  }

  open() { if (!this.ready) return; this.updateBodies(); this.resize(); this.loop.wake(1500); }
  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, this.dprCap()); this.w = w; this.h = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr); this.haze.width = Math.ceil(w / 5); this.haze.height = Math.ceil(h / 5); this.loop.wake(200);
  }
  onSlow() { const cap = Math.max(1, this.dpr * 0.8); this.dprCap = () => cap; this.resize(); }

  setView() {
    const a = this.ra * RAD, d = this.dec * RAD, s = this.isSouthern() ? -1 : 1;
    this.f = [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
    this.r = [Math.sin(a) * s, -Math.cos(a) * s, 0]; this.u = [-Math.sin(d) * Math.cos(a) * s, -Math.sin(d) * Math.sin(a) * s, Math.cos(d) * s];
    this.scale = Math.min(this.w, this.h) / 2 / (2 * Math.tan((this.fov * RAD) / 4));
  }
  project(v, margin = 40) {
    const { f, r, u } = this, z = v[0] * f[0] + v[1] * f[1] + v[2] * f[2]; if (z < -0.35) return null;
    const k = (2 / (1 + z)) * this.scale, x = this.w / 2 + (v[0] * r[0] + v[1] * r[1]) * k, y = this.h * 0.46 - (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) * k;
    return x < -margin || y < -margin || x > this.w + margin || y > this.h + margin ? null : { x, y, z };
  }
  pan(dx, dy) {
    const s = this.isSouthern() ? -1 : 1, deg = 1 / (this.scale * RAD);
    this.ra = (this.ra + (s * dx * deg) / Math.max(0.2, Math.cos(this.dec * RAD)) + 360) % 360; this.dec = clamp(this.dec + s * dy * deg, -89, 89);
  }

  frame(dt) {
    if (!this.ready || !this.w) return;
    const still = this.loop.still; if (!still) this.time += dt;
    this.fov += (this.fovTarget - this.fov) * (1 - Math.exp(-9 * dt)); this.setView();
    if (Math.abs(this.vel.x) + Math.abs(this.vel.y) > 6) { this.pan(this.vel.x * dt, this.vel.y * dt); const k = Math.exp(-3.2 * dt); this.vel.x *= k; this.vel.y *= k; this.setView(); }
    if (this.glide) { const g = this.glide, k = 1 - Math.exp(-2.6 * dt), da = ((((g.ra - this.ra) % 360) + 540) % 360) - 180; this.ra = (this.ra + da * k + 360) % 360; this.dec += (g.dec - this.dec) * k; if (Math.abs(da) + Math.abs(g.dec - this.dec) < 0.1) this.glide = null; else this.loop.wake(100); this.setView(); }
    if (this.discovery.update(this.f, this.fov, dt, still)) this.loop.wake(200);
    this.draw(still, dt);
  }
  draw(still, dt) {
    const { ctx, w, h, fov } = this, g = this.haze.getContext('2d'), hw = this.haze.width, hh = this.haze.height;
    // Sky and clouds at one fifth of the resolution: soft by nature, and cheap.
    const bg = g.createLinearGradient(0, 0, 0, hh); bg.addColorStop(0, '#070b18'); bg.addColorStop(0.6, '#0d1427'); bg.addColorStop(1, '#152436'); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = bg; g.fillRect(0, 0, hw, hh); g.globalCompositeOperation = 'lighter';
    for (const c of this.clouds) { const s = c.size * RAD * this.scale, p = this.project(c.v, s); if (!p) continue; g.globalAlpha = c.a; g.drawImage(c.s, (p.x - s) / 5, (p.y - s) / 5, (s * 2) / 5, (s * 2) / 5); }
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true; ctx.drawImage(this.haze, 0, 0, w, h);

    // Lines appear only around the place she is looking at, like eyes adjusting to the dark.
    const reach = clamp(fov * 0.42, 16, 34); ctx.lineCap = 'round';
    for (const c of this.constellations) {
      const away = Math.acos(clamp(c.v[0] * this.f[0] + c.v[1] * this.f[1] + c.v[2] * this.f[2], -1, 1)) / RAD, chosen = this.selected === c;
      const goal = chosen ? 1 : clamp(1 - (away - reach * 0.45) / (reach * 0.8), 0, 1) * 0.62; c.show = still ? goal : c.show + (goal - c.show) * (1 - Math.exp(-3 * dt)); if (c.show < 0.015) continue;
      ctx.strokeStyle = chosen ? `rgba(232,220,201,${0.75 * c.show})` : `rgba(183,166,217,${0.5 * c.show})`; ctx.lineWidth = chosen ? 1.2 : 0.9; ctx.beginPath();
      for (const line of c.lines) { let last = null; for (const v of line) { const p = this.project(v, 900); if (p && last) { const l = Math.hypot(p.x - last.x, p.y - last.y), t = Math.min(0.3, 5 / (l || 1)); ctx.moveTo(last.x + (p.x - last.x) * t, last.y + (p.y - last.y) * t); ctx.lineTo(p.x - (p.x - last.x) * t, p.y - (p.y - last.y) * t); } last = p; } }
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'lighter';
    const limit = fov > 90 ? 4.9 : fov > 55 ? 5.5 : 6.1, zoom = clamp((74 / fov) ** 0.38, 0.8, 1.9), v = this.vec, t = this.time;
    for (let i = 0; i < this.count && this.mag[i] < limit; i++) {
      const p = this.project([v[i * 3], v[i * 3 + 1], v[i * 3 + 2]], 14); if (!p) continue; const m = this.mag[i];
      const size = Math.max(1.9, 13.5 * Math.exp(-0.36 * (m + 0.6)) + 1.5) * zoom, tw = still || m > 3.6 ? 1 : 0.86 + 0.14 * Math.sin(t * (1.1 + (i % 7) * 0.23) + i);
      ctx.globalAlpha = clamp(1.22 - m * 0.145, 0.2, 1) * tw; ctx.drawImage(this.sprites[this.tone[i]], p.x - size, p.y - size, size * 2, size * 2);
    }
    for (const b of this.bodies) { const p = this.project(b.v, 60); if (!p) continue; ctx.globalAlpha = 1; if (b.disc) continue; const s = clamp(15 - b.mag * 2.2, 8, 36) * zoom; ctx.drawImage(b.sprite, p.x - s, p.y - s, s * 2, s * 2); }
    this.discovery.draw(ctx, this.project, this.warm, t, zoom, still); ctx.globalCompositeOperation = 'source-over';
    const moon = this.bodies.find((b) => b.disc), mp = moon && this.project(moon.v, 60); if (mp) { const s = clamp(1.7 * RAD * this.scale, 11, 34); ctx.globalAlpha = 0.5; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(this.sprites[2], mp.x - s * 3.4, mp.y - s * 3.4, s * 6.8, s * 6.8); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.drawImage(moon.disc, mp.x - s, mp.y - s, s * 2, s * 2); }
    this.labels(zoom);
  }
  labels() {
    const { ctx, fov } = this, used = []; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const put = (text, x, y, font, color) => { ctx.font = font; const half = ctx.measureText(text).width / 2; if (x > 0 && x < this.w) x = clamp(x, half + 8, this.w - half - 8); if (used.some((u) => Math.abs(u.x - x) < u.half + half + 6 && Math.abs(u.y - y) < 17)) return; used.push({ x, y, half }); ctx.fillStyle = color; ctx.fillText(text, x, y); };
    ctx.globalAlpha = 1; const small = '12px Figtree, -apple-system, sans-serif', serif = 'italic 400 17px "Cormorant Garamond", Georgia, serif';
    for (const b of this.bodies) { const p = this.project(b.v); if (p && (b.mag ?? -9) < 6.5) put(b.disc ? 'Lua' : b.name, p.x, p.y + (b.disc ? clamp(1.7 * RAD * this.scale, 11, 34) + 12 : 17), small, 'rgba(232,220,201,.9)'); }
    if (this.discovery.found && this.discovery.progress === 1) { const p = this.project(this.discovery.labelAt); if (p) put(this.discovery.name, p.x, p.y, serif, 'rgba(232,220,201,.85)'); }
    for (const c of this.constellations) { if (c.show < 0.3) continue; const p = this.project(c.v); if (p) put(c.name, p.x, p.y, serif, `rgba(200,188,228,${clamp(c.show * 1.25, 0, 0.95)})`); }
    if (fov < 62) for (const d of this.deep) { const p = this.project(d.v); if (p) put(d.name, p.x, p.y + 15, small, 'rgba(170,190,205,.85)'); }
    const limit = fov < 26 ? 3.4 : fov < 48 ? 2.1 : 1;
    for (let i = 0; i < 300 && this.mag[i] < limit; i++) { const n = this.names[i]; if (!n?.[0]) continue; const p = this.project([this.vec[i * 3], this.vec[i * 3 + 1], this.vec[i * 3 + 2]]); if (p) put(n[0], p.x, p.y + 15, small, 'rgba(216,213,232,.78)'); }
  }

  tap(x, y) {
    const r = this.canvas.getBoundingClientRect(); x -= r.left; y -= r.top;
    const hidden = this.discovery.hit(x, y, this.project);
    if (hidden?.started) return; if (hidden?.secret) { this.discovery.onFound({ again: true }); return; }
    if (hidden?.wonder) { this.show({ kind: 'Uma pequena maravilha', name: hidden.wonder.title, text: hidden.wonder.text, meta: 'Não está em nenhum mapa celeste de verdade.', wonder: true }, hidden.wonder.v); return; }
    let best = null, score = 30; const consider = (v, bonus, make) => { const p = this.project(v); if (!p) return; const d = Math.hypot(p.x - x, p.y - y) - bonus; if (d < score) { score = d; best = { v, make }; } };
    for (const b of this.bodies) consider(b.v, 12, () => ({ kind: b.kind, name: b.name, text: b.text, meta: b.distance }));
    for (const d of this.deep) consider(d.v, 6, () => ({ kind: d.kind, name: d.name, text: d.text, meta: `A ${d.distance}` }));
    const visible = this.fov > 90 ? 3.2 : 5;
    for (let i = 0; i < this.count && this.mag[i] < visible; i++) { const n = this.names[i]; if (n) consider([this.vec[i * 3], this.vec[i * 3 + 1], this.vec[i * 3 + 2]], Math.max(0, 9 - this.mag[i] * 3), () => this.describeStar(i, n)); }
    if (best) { this.selected = null; this.show(best.make(), best.v); return; }
    // Otherwise the nearest constellation figure under the finger
    let figure = null, reach = 34; for (const c of this.constellations) { if (c.show < 0.12) continue; const label = this.project(c.v); if (label) { const d = Math.hypot(label.x - x, (label.y - y) * 1.6) - 26; if (d < reach) { reach = d; figure = c; } } for (const line of c.lines) for (let i = 1; i < line.length; i++) { const a = this.project(line[i - 1], 300), b = this.project(line[i], 300); if (!a || !b) continue; const lx = b.x - a.x, ly = b.y - a.y, t = clamp(((x - a.x) * lx + (y - a.y) * ly) / (lx * lx + ly * ly || 1), 0, 1), d = Math.hypot(a.x + lx * t - x, a.y + ly * t - y); if (d < reach) { reach = d; figure = c; } } }
    if (figure) { this.selected = figure; this.show({ kind: 'Constelação', name: figure.name, text: CONSTELLATION_INFO[figure.id] || `Uma das 88 constelações que, juntas, dividem o céu inteiro.`, meta: figure.latin !== figure.name ? `Em latim, ${figure.latin}` : '' }, figure.v); } else this.closePanel();
  }
  describeStar(i, [name, designation, con]) {
    const c = this.byId[con], info = STAR_INFO[name], title = name || `${designation} ${con}`, tone = ['azul e quente', 'branco-azulada', 'branca', 'amarela, um pouco como a do Sol', 'alaranjada', 'de um laranja bem avermelhado'][this.tone[i]];
    return { kind: 'Estrela', name: title, text: info?.[1] ?? `Uma estrela ${this.mag[i] < 2.5 ? 'brilhante' : 'discreta'}${c ? ` na constelação de ${c.name}` : ''}. Sua luz é ${tone}.`, meta: [info && `A ${info[0]}`, c && `Constelação: ${c.name}`, `Magnitude ${this.mag[i].toFixed(1).replace('.', ',')}`].filter(Boolean).join('. ') };
  }
  show(info, v) {
    const panel = $('star-panel'); $('star-kind').textContent = info.kind; $('star-name').textContent = info.name; $('star-text').textContent = info.text; $('star-meta').textContent = info.meta;
    panel.classList.toggle('is-wonder', Boolean(info.wonder)); panel.hidden = true; void panel.offsetWidth; panel.hidden = false;
    const p = this.project(v); if (p && p.y > this.h * 0.56) this.glide = { ra: (Math.atan2(v[1], v[0]) / RAD + 360) % 360, dec: Math.asin(v[2]) / RAD };
    this.onMoment('sky'); this.loop.wake(2500);
  }
  closePanel() { $('star-panel').hidden = true; this.selected = null; this.loop.wake(900); }
}
