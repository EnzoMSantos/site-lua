// Synthesises every Moonlight sound layer from scratch (no samples, no recordings).
// Usage: node render-audio.mjs <layer> <output.wav>
// Each layer is periodic with length LOOP. The file stores LOOP + 2*PAD seconds of that periodic
// signal, so the player can loop [PAD, PAD+LOOP] with no seam, whatever delay the codec adds.
import fs from 'node:fs';
const SR = 44100, PAD = 0.5, TAU = Math.PI * 2;
let seed = 1;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const range = (a, b) => a + (b - a) * rnd();
const buf = (L) => new Float64Array(Math.round(L * SR));
const noise = (L) => buf(L).map(() => rnd() * 2 - 1);
// Runs a filter twice over the loop and keeps the second, steady-state pass: the result is periodic.
const cyc = (x, step) => { const y = new Float64Array(x.length); for (let p = 0; p < 2; p++) for (let i = 0; i < x.length; i++) y[i] = step(x[i], i); return y; };
const at = (f, i) => (typeof f === 'function' ? f(i) : f);
const lp = (x, f) => { let s = 0; return cyc(x, (v, i) => (s += (1 - Math.exp(-TAU * at(f, i) / SR)) * (v - s))); };
const hp = (x, f) => { const l = lp(x, f); return x.map((v, i) => v - l[i]); };
// Zero-delay state-variable filter, safe to modulate per sample.
const svf = (x, f, q, mode) => { let a = 0, b = 0; return cyc(x, (v, i) => {
  const g = Math.tan(Math.PI * Math.min(at(f, i), SR * 0.45) / SR), k = 1 / q, h = (v - (g + k) * a - b) / (1 + g * (g + k));
  const bp = g * h + a, lo = g * bp + b; a = g * h + bp; b = g * bp + lo; return mode === 'bp' ? bp * k : lo; }); };
const pink = (L) => { const x = noise(L), a = lp(x, 60), b = lp(x, 400), c = lp(x, 2600); return x.map((v, i) => a[i] * 5 + b[i] * 1.9 + c[i] * 0.8 + v * 0.18); };
// Smooth periodic modulator in 0..1 made of a few harmonics of the loop.
const mod = (L, harmonics) => { const p = harmonics.map((h) => [h, rnd() * TAU, range(0.6, 1)]), s = p.reduce((a, b) => a + b[2], 0), n = Math.round(L * SR); return (i) => 0.5 + 0.5 * p.reduce((a, [h, ph, g]) => a + g * Math.sin(TAU * h * i / n + ph), 0) / s; };
const add = (out, start, len, fn) => { const s = Math.round(start * SR), n = Math.round(len * SR), N = out.length; for (let i = 0; i < n; i++) out[(s + i) % N] += fn(i / SR); };
const pan = (p) => [Math.cos((p + 1) * Math.PI / 4), Math.sin((p + 1) * Math.PI / 4)];

const layers = {
  waves(L = 52) {
    const swells = []; let t = 0;
    while (t < L - 4) { swells.push({ t, a: range(0.55, 1), p: range(-0.55, 0.55), up: range(2.6, 3.8), down: range(5, 7.5) }); t += range(5.4, 8.2); }
    const envs = [buf(L), buf(L)], foam = [buf(L), buf(L)];
    for (const w of swells) pan(w.p).forEach((g, c) => {
      add(envs[c], w.t, w.up + w.down, (s) => g * w.a * (s < w.up ? (s / w.up) ** 2.4 : Math.exp(-(s - w.up) / (w.down * 0.24)) * Math.min(1, (w.up + w.down - s))));
      add(foam[c], w.t + w.up * 0.8, w.down + 2, (s) => g * w.a * Math.min(1, s / 0.9) ** 2 * Math.exp(-s / 2.1) * Math.min(1, w.down + 2 - s));
    });
    return [0, 1].map((c) => { const e = envs[c], f = foam[c], body = svf(pink(L), (i) => 190 + 1500 * Math.min(1.2, e[i]) ** 1.4, 0.6, 'lp');
      const hiss = lp(hp(noise(L), 1900), 6200), rumble = lp(lp(noise(L), 95), 130);
      return body.map((v, i) => v * (0.05 + 0.6 * e[i]) + hiss[i] * 0.2 * f[i] + rumble[i] * (0.8 + 2.4 * e[i])); });
  },
  wind(L = 43) {
    const g = mod(L, [1, 2, 3, 5]);
    return [0, 1].map(() => { const f = mod(L, [2, 3, 7]), a = svf(pink(L), (i) => 210 + 330 * f(i) * g(i), 1.5, 'bp'), b = svf(pink(L), (i) => 520 + 520 * g(i), 3.2, 'bp');
      return a.map((v, i) => v * (0.25 + 0.75 * g(i)) + b[i] * 0.22 * g(i) ** 2.2); });
  },
  air(L = 47) {
    const tones = [98, 146.83, 196, 246.94, 293.66], n = Math.round(L * SR);
    return [0, 1].map(() => { const r = lp(lp(pink(L), 170), 240), out = r.map((v) => v * 0.45);
      for (const hz of tones) for (const d of [-1, 1]) { const f = Math.round((hz + d * range(0.1, 0.5)) * L) / L, m = mod(L, [1, 2, 3]), ph = rnd() * TAU, g = 0.05 * (98 / hz) ** 0.7; for (let i = 0; i < n; i++) out[i] += Math.sin(TAU * f * i / SR + ph) * g * m(i) ** 2; }
      return out; });
  },
  rain(L = 31) {
    const m = mod(L, [1, 2, 3]), drops = [buf(L), buf(L)];
    for (let k = 0; k < L * 170; k++) { const g = pan(range(-0.9, 0.9)), f = range(1500, 5200), a = 0.05 * rnd() ** 3 + 0.004, d = range(0.0015, 0.006), t = rnd() * L; g.forEach((v, c) => add(drops[c], t, d * 6, (s) => v * a * Math.sin(TAU * f * s) * Math.exp(-s / d))); }
    // Larger taps on the glass.
    for (let k = 0; k < L * 7; k++) { const g = pan(range(-0.7, 0.7)), f = range(620, 1500), a = 0.13 * rnd() ** 2 + 0.015, d = range(0.006, 0.016), t = rnd() * L; g.forEach((v, c) => add(drops[c], t, d * 6, (s) => v * a * Math.sin(TAU * f * (1 + 0.25 * Math.exp(-s / 0.004)) * s) * Math.exp(-s / d) * Math.min(1, s / 0.0006))); }
    return [0, 1].map((c) => { const bed = lp(hp(noise(L), 700), 5200), low = svf(pink(L), 420, 0.6, 'lp'), d = lp(drops[c], 7000);
      return bed.map((v, i) => v * 0.085 * (0.75 + 0.4 * m(i)) + low[i] * 0.1 + d[i]); });
  },
  thunder(L = 71) {
    const envs = [buf(L), buf(L)];
    for (const [t, a, p] of [[9, 1, -0.4], [44, 0.65, 0.5]]) for (let k = 0; k < 7; k++) { const dt = k * range(0.5, 1.1), g = pan(p + range(-0.25, 0.25)), d = range(0.9, 2.2), amp = a * range(0.35, 1) * Math.exp(-k * 0.28); g.forEach((v, c) => add(envs[c], t + dt, 9, (s) => v * amp * Math.min(1, s / 0.35) ** 2 * Math.exp(-s / d) * Math.min(1, 9 - s))); }
    return envs.map((e) => { const n = lp(lp(noise(L), 75), 150), m = svf(pink(L), (i) => 80 + 190 * Math.min(1, e[i]), 0.7, 'lp'); return n.map((v, i) => (v * 9 + m[i] * 0.55) * e[i]); });
  },
  crickets(L = 37) {
    const out = [buf(L), buf(L)];
    for (let k = 0; k < 8; k++) { const f = range(3700, 4700), g = pan(range(-0.95, 0.95)), a = 0.16 * range(0.25, 1) ** 1.6, period = L / Math.round(L / range(0.62, 1.25)), pulses = 2 + Math.floor(rnd() * 3), rest = mod(L, [1, 2, 3]);
      for (let t = rnd() * period; t < L; t += period) { const vol = Math.max(0, rest(Math.round(t * SR)) - 0.28) * 1.4; if (vol <= 0) continue; const j = range(-0.012, 0.012); for (let p = 0; p < pulses; p++) g.forEach((v, c) => add(out[c], t + j + L + p * 0.036, 0.026, (s) => v * a * vol * Math.sin(Math.PI * s / 0.026) ** 1.5 * Math.sin(TAU * (f - 900 * s) * s))); } }
    // A soft, distant tree-cricket shimmer beneath the individual voices.
    for (let c = 0; c < 2; c++) { const f = Math.round(range(2650, 2850) * L) / L, r = Math.round(range(37, 43) * L) / L, m = mod(L, [1, 2, 4]); for (let i = 0; i < out[c].length; i++) out[c][i] += 0.011 * m(i) * (0.5 + 0.5 * Math.sin(TAU * r * i / SR)) ** 2 * Math.sin(TAU * f * i / SR); }
    return out.map((x) => lp(x, 6500));
  },
  leaves(L = 41) {
    const g = mod(L, [1, 2, 3, 5]);
    return [0, 1].map(() => { const flick = lp(noise(L), 9), f2 = lp(noise(L), 23), a = svf(noise(L), (i) => 2300 + 1500 * g(i), 0.6, 'bp'), b = hp(lp(noise(L), 7000), 3800);
      return a.map((v, i) => { const e = Math.max(0, g(i) - 0.3) ** 1.7, fl = Math.max(0.15, 0.6 + flick[i] * 26 + f2[i] * 9); return (v * 0.5 + b[i] * 0.16) * e * Math.min(1.7, fl); }); });
  },
  fire(L = 45) {
    const out = [buf(L), buf(L)];
    const crack = (t, a, p) => { const f = range(900, 4200), d = range(0.0012, 0.007), g = pan(p); g.forEach((v, c) => add(out[c], t, d * 7, (s) => v * a * (Math.sin(TAU * f * s) * 0.6 + (rnd() * 2 - 1) * 0.6) * Math.exp(-s / d) * Math.min(1, s / 0.0003))); };
    for (let k = 0; k < L * 11; k++) crack(rnd() * L, 0.03 + 0.09 * rnd() ** 3, range(-0.5, 0.5));
    for (let k = 0; k < L * 0.62; k++) { const t = rnd() * L, p = range(-0.45, 0.45), n = 3 + Math.floor(rnd() * 9); for (let j = 0; j < n; j++) crack(t + rnd() ** 2 * 0.32, range(0.1, 0.34), p); }
    for (let k = 0; k < 7; k++) { const t = rnd() * L, g = pan(range(-0.4, 0.4)), f = range(130, 210); g.forEach((v, c) => add(out[c], t, 0.25, (s) => v * 0.2 * Math.sin(TAU * f * s) * Math.exp(-s / 0.035))); }
    return out.map((x) => { const fl = lp(noise(L), 5), roar = svf(pink(L), 190, 0.7, 'lp'), hiss = svf(noise(L), 1100, 0.5, 'bp'), c = lp(x, 6000);
      return c.map((v, i) => { const e = Math.min(1.8, Math.max(0.25, 0.8 + fl[i] * 30)); return v + roar[i] * 0.3 * e + hiss[i] * 0.028 * e; }); });
  },
};
const [name, file] = process.argv.slice(2);
seed = [...name].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) | 0;
const ch = layers[name](), n = ch[0].length, total = n + 2 * PAD * SR;
let peak = 0, sum = 0; for (const c of ch) for (const v of c) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
const gain = 0.8 / peak, pcm = Buffer.alloc(44 + total * 4);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + total * 4, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22);
pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(total * 4, 40);
for (let i = 0; i < total; i++) for (let c = 0; c < 2; c++) pcm.writeInt16LE(Math.round(ch[c][(i - PAD * SR + n) % n] * gain * 32767), 44 + i * 4 + c * 2);
fs.writeFileSync(file, pcm);
console.log(name, 'loop', n / SR, 's  rms', (Math.sqrt(sum / (2 * n)) * gain).toFixed(3));
