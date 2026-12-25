// A small software renderer for the Moon: calendar thumbnails and the fallback when WebGL is missing.
import { TEXTURES } from '../config.js';

let texture = null;
export async function loadMoon2D() {
  if (texture) return;
  const img = new Image(); img.src = TEXTURES.tiny; await img.decode();
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0);
  texture = { w: c.width, h: c.height, d: ctx.getImageData(0, 0, c.width, c.height).data };
}

/** Draws a shaded lunar sphere seen from longitude/latitude (radians) with the Sun at `sun`. */
export function drawMoon2D(canvas, { sun, lon, lat, flipped, dark = 0.1 }) {
  const n = canvas.width, ctx = canvas.getContext('2d'), out = ctx.createImageData(n, n), r = n / 2 - 0.5;
  const s = flipped ? -1 : 1, cl = Math.cos(lat), sl = Math.sin(lat), co = Math.cos(lon), so = Math.sin(lon);
  const f = [cl * co, sl, -cl * so], right = [-so * s, 0, -co * s], up = [-sl * co * s, cl * s, sl * so * s];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5 - n / 2) / r, y = -(j + 0.5 - n / 2) / r, rr = x * x + y * y;
    if (rr > 1.06) continue;
    const k = rr > 0.998 ? Math.sqrt(0.998 / rr) : 1, X = x * k, Y = y * k, z = Math.sqrt(1 - X * X - Y * Y);
    const px = right[0] * X + up[0] * Y + f[0] * z, py = up[1] * Y + f[1] * z, pz = right[2] * X + up[2] * Y + f[2] * z;
    const mu0 = px * sun[0] + py * sun[1] + pz * sun[2];
    const light = mu0 > 0 ? Math.min(1, (1.25 * mu0) / (mu0 + z + 0.02) + 0.3 * mu0) * Math.min(1, mu0 * 9) : 0;
    let tone = 150;
    if (texture) {
      const u = Math.floor((0.5 + Math.atan2(-pz, px) / (2 * Math.PI)) * texture.w) % texture.w;
      const v = Math.min(texture.h - 1, Math.floor((0.5 - Math.asin(Math.max(-1, Math.min(1, py))) / Math.PI) * texture.h));
      tone = texture.d[(v * texture.w + u) * 4];
    }
    const a = Math.min(255, Math.max(0, (tone - 40) * 1.55)) * (dark + (1.02 - dark) * light), o = (j * n + i) * 4;
    out.data[o] = a + 7; out.data[o + 1] = a * 0.985 + 9; out.data[o + 2] = a * 0.985 + 18;
    out.data[o + 3] = 255 * Math.max(0, Math.min(1, (1 - Math.sqrt(rr)) * r + 0.5));
  }
  ctx.putImageData(out, 0, 0);
}
export const toLonLat = (v) => ({ lon: Math.atan2(-v[2], v[0]), lat: Math.asin(v[1]) });
