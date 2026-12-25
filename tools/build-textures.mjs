// Builds the lunar textures from NASA CGI Moon Kit sources (see LICENSES.md).
// Usage: node build-textures.mjs <dir with NASA tifs> <output dir>
// Requires `npm i sharp` somewhere node can resolve it. The site never runs this.
import { createRequire } from 'node:module';
import path from 'node:path';
const sharp = createRequire(path.join(process.cwd(), 'x.js'))('sharp');
const [src, out] = process.argv.slice(2);
const COLOR = path.join(src, 'lroc_color_16bit_srgb_4k.tif');
const HEIGHT = path.join(src, 'ldem_16_uint.tif');
const HMIN = 1500, HMAX = 41500; // half-metres + 20000 offset; covers the whole Moon

async function color(w, name, q) {
  await sharp(COLOR).resize(w, w / 2, { kernel: 'lanczos3' }).toColourspace('srgb')
    .jpeg({ quality: q, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(path.join(out, name));
}
// R,G = surface normal (east, north) with 2x relief, B = height. Blue is used for ray-marched shadows.
async function relief(w, name, q) {
  const h = w / 2;
  const { data, info } = await sharp(HEIGHT).resize(w, h, { kernel: 'lanczos3', fit: 'fill' })
    .toColourspace('grey16').raw({ depth: 'ushort' }).toBuffer({ resolveWithObject: true });
  const px = new Uint16Array(data.buffer, data.byteOffset, data.byteLength / 2), c = info.channels;
  const H = (x, y) => px[(Math.min(h - 1, Math.max(0, y)) * w + ((x + w) % w)) * c] * 0.5;
  const cell = (2 * Math.PI * 1737400) / w, o = Buffer.alloc(w * h * 3);
  let lo = 1e9, hi = 0;
  for (let y = 0; y < h; y++) {
    const cos = Math.max(0.04, Math.cos((0.5 - (y + 0.5) / h) * Math.PI));
    for (let x = 0; x < w; x++) {
      const v = H(x, y) * 2; lo = Math.min(lo, v); hi = Math.max(hi, v);
      const e = -2 * (H(x + 1, y) - H(x - 1, y)) / (2 * cell * cos);
      const n = -2 * (H(x, y - 1) - H(x, y + 1)) / (2 * cell);
      const l = Math.hypot(e, n, 1), i = (y * w + x) * 3;
      o[i] = 127.5 + 127.5 * e / l; o[i + 1] = 127.5 + 127.5 * n / l;
      o[i + 2] = Math.min(255, Math.max(0, 255 * (v - HMIN) / (HMAX - HMIN)));
    }
  }
  console.log(name, 'height range', lo, hi);
  await sharp(o, { raw: { width: w, height: h, channels: 3 } })
    .jpeg({ quality: q, chromaSubsampling: '4:4:4' }).toFile(path.join(out, name));
}
await Promise.all([
  color(4096, 'moon-color-4k.jpg', 82), color(2048, 'moon-color-2k.jpg', 84), color(512, 'moon-color-512.jpg', 82),
  relief(4096, 'moon-relief-4k.jpg', 84), relief(2048, 'moon-relief-2k.jpg', 86),
]);
