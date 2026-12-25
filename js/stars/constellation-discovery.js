import { SECRET_CONSTELLATION as C, WONDERS } from '../notes/notes-data.js';
import * as storage from '../core/storage.js';

const RAD = Math.PI / 180;
export const toVector = (ra, dec) => [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)];
const angle = (a, b) => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) / RAD;
const ease = (t) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };

/** The fictional part of the sky, kept apart from the astronomical data. */
export class Discovery {
  constructor({ onFound }) {
    this.onFound = onFound; this.center = toVector(C.ra, C.dec);
    // East is on the left when north is up, so "right" in the data means a smaller right ascension.
    this.points = C.points.map(([x, y]) => toVector(C.ra - x / Math.cos((C.dec + y) * RAD), C.dec + y));
    this.labelAt = toVector(C.ra, C.dec - 6.6);
    this.wonders = WONDERS.map((w) => ({ ...w, v: toVector(w.ra, w.dec) }));
    this.found = storage.get('found').includes('constellation'); this.progress = this.found ? 1 : 0; this.dwell = 0; this.near = 0;
  }
  /** Up close, one of the lights turns out to be a wrapped sweet. */
  drawCandy(ctx, p, k) {
    if (k <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = k; ctx.translate(p.x, p.y); ctx.rotate(-0.5); ctx.scale(0.7 + 0.5 * k, 0.7 + 0.5 * k);
    ctx.fillStyle = '#d9b48f'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 7, 0); ctx.lineTo(s * 16, -6.5); ctx.lineTo(s * 13.5, 0); ctx.lineTo(s * 16, 6.5); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#e3b7c8'; ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f6ebe2'; ctx.lineWidth = 1.8; for (const x of [-3.6, 0, 3.6]) { const y = Math.sqrt(60 - x * x); ctx.beginPath(); ctx.moveTo(x + 1.5, -y + 1); ctx.quadraticCurveTo(x - 2.5, 0, x + 1.5, y - 1); ctx.stroke(); }
    ctx.restore();
  }
  update(forward, fov, dt, still) {
    this.fov = fov;
    const away = angle(forward, this.center); this.near = 1 - ease((away - 8) / 26);
    if (this.found) { this.progress = still ? 1 : Math.min(1, this.progress + dt / 6); return this.progress < 1; }
    // Lingering nearby is enough. Nobody has to know there is something to tap.
    const looking = away < Math.min(11, fov * 0.17) && fov < 80;
    this.dwell = looking ? this.dwell + dt : Math.max(0, this.dwell - dt);
    if (this.dwell > 1.7) this.reveal();
    return looking;
  }
  reveal() { if (this.found) return; this.found = true; this.progress = 0; storage.mark('found', 'constellation'); this.onFound(C); }
  hit(x, y, project) {
    for (const p of this.points) { const s = project(p); if (s && Math.hypot(s.x - x, s.y - y) < 24) { if (this.found) return { secret: true }; this.reveal(); return { started: true }; } }
    for (const w of this.wonders) { const s = project(w.v); if (s && Math.hypot(s.x - x, s.y - y) < 26) { storage.mark('found', w.id); return { wonder: w }; } }
    return null;
  }
  get name() { return C.name; }
  draw(ctx, project, glow, time, zoom, still) {
    const pts = this.points.map(project), pulse = still ? 0.5 : 0.5 + 0.5 * Math.sin(time * 1.1), k = this.progress;
    const bright = ease(k * 4);
    if (k > 0) {
      ctx.lineWidth = 1.1; ctx.strokeStyle = `rgba(232,220,201,${0.75 - 0.25 * ease(k * 3 - 2)})`; ctx.beginPath();
      C.lines.forEach(([a, b], i) => { const t = ease((k - 0.16 - i * 0.075) / 0.13), p = pts[a], q = pts[b]; if (!t || !p || !q) return; ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t); });
      ctx.stroke();
    }
    pts.forEach((p, i) => { if (!p) return; const lone = i === pts.length - 1; ctx.globalAlpha = Math.min(1, 0.42 + 0.3 * this.near * pulse * (1 - bright) + 0.55 * bright); const s = (3.4 + 1.1 * this.near * pulse + (lone ? 9 : 5) * bright) * zoom; ctx.drawImage(glow, p.x - s, p.y - s, s * 2, s * 2); });
    for (const w of this.wonders) { const p = project(w.v); if (!p) continue; const beat = still ? 0.6 : 0.5 + 0.5 * Math.sin(time * 0.8 + w.ra); ctx.globalAlpha = 0.4 + 0.4 * beat; const s = (4.5 + 1.8 * beat) * zoom; ctx.drawImage(glow, p.x - s, p.y - s, s * 2, s * 2); if (w.shape === 'candy') this.drawCandy(ctx, p, ease((this.fov - 52) / -22)); }
    ctx.globalAlpha = 1;
  }
}
