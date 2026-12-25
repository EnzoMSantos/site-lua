// Stands in for MoonEngine when WebGL is unavailable. Same surface, drawn in software and only on demand.
import { drawMoon2D, loadMoon2D, toLonLat } from './moon-2d.js';

export class MoonFallback {
  constructor(canvas) {
    this.canvas = canvas; canvas.hidden = false; this.target = { yaw: 0, pitch: 0, zoom: 1 };
    this.layout = 'home'; this.scroll = 0; this.flip = false; this.state = null; this.env = { glow: 0 }; this.pending = 0;
  }
  async load() { await loadMoon2D(); this.draw(); }
  sulk(on) { this.sulking = on; this.target = { yaw: on ? Math.PI : 0, pitch: 0, zoom: 1 }; this.draw(); }
  get isTurned() { const t = this.target; return !this.sulking && (Math.abs(t.yaw) > 0.12 || Math.abs(t.pitch) > 0.12 || Math.abs(t.zoom - 1) > 0.12); }
  setMoment(state) { this.state = state; this.draw(); }
  setLayout(name) { this.layout = name; this.sulking = false; this.target = { yaw: 0, pitch: 0, zoom: 1 }; this.draw(); }
  setScroll(px) { this.scroll = px; this.position(); }
  rotateBy(dx, dy) { const s = (this.flip ? -1 : 1) / (this.size / 2); this.target.yaw += dx * s; this.target.pitch = Math.max(-1.3, Math.min(1.3, this.target.pitch + dy * s)); this.draw(); }
  zoomBy(f) { this.target.zoom = Math.max(0.75, Math.min(2.2, this.target.zoom * f)); this.position(); }
  face() { this.target = { yaw: 0, pitch: 0, zoom: 1 }; this.draw(); }
  grab() {} fling() {} setHour() {} setStill() {} setEnvironment() {}
  resize() { this.draw(); }
  position() {
    const w = innerWidth, h = innerHeight, j = this.layout === 'journal', space = Math.max(150, Math.min(260, h * 0.28));
    const p = j ? { x: w / 2, y: space * 0.54 - this.scroll, d: space * 0.74 } : this.layout === 'notes' ? { x: w * 0.83, y: h * 0.1 - this.scroll, d: 56 } : this.layout === 'same' ? { x: w / 2, y: h * 0.39, d: Math.min(w * 1.1, h * 0.72) } : { x: w / 2, y: h * 0.39, d: Math.min(w * 0.78, h * 0.43, 500) };
    this.size = p.d; const d = p.d * this.target.zoom;
    Object.assign(this.canvas.style, { width: `${d}px`, height: `${d}px`, left: `${p.x - d / 2}px`, top: `${p.y - d / 2}px`, opacity: ['sounds', 'stars'].includes(this.layout) ? 0 : 1 });
  }
  draw() {
    if (this.pending) return;
    this.pending = requestAnimationFrame(() => {
      this.pending = 0; this.position(); if (!this.state) return;
      const n = Math.round(Math.min(420, this.size * 1.25)); if (this.canvas.width !== n) this.canvas.width = this.canvas.height = n;
      const e = toLonLat(this.state.earth);
      drawMoon2D(this.canvas, { sun: this.state.sun, lon: e.lon - this.target.yaw, lat: Math.max(-1.45, Math.min(1.45, e.lat + this.target.pitch)), flipped: this.flip });
    });
  }
}
