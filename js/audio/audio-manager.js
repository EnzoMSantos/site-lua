import { LAYERS, SOUNDSCAPES } from './soundscapes.js';

const PAD = 0.5, CROSS = 2.4, END_FADE = 25;

/**
 * Web Audio mixer. The context is created inside the first tap, as iOS requires. Volume runs through
 * a GainNode because iOS ignores HTMLMediaElement.volume.
 */
export class AudioManager {
  constructor({ onChange }) {
    this.onChange = onChange; this.ctx = null; this.buffers = new Map(); this.current = null; this.wanted = false;
    this.index = 0; this.volume = 0.65; this.timer = null; this.token = 0; this.degraded = false;
    // Safari 16.4+: behave like a media player, so the silent switch does not mute the sounds.
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* optional */ }
    const revive = () => { if (this.wanted && !document.hidden) this.resume(); };
    document.addEventListener('visibilitychange', () => { revive(); this.checkTimer(); });
    addEventListener('pageshow', revive);
    addEventListener('pointerdown', revive, { passive: true });
  }
  get supported() { return Boolean(window.AudioContext || window.webkitAudioContext); }
  get playing() { return this.wanted; }
  get remaining() { return this.timer ? Math.max(0, this.timer.end - Date.now()) : 0; }

  ensure() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
    this.master = this.ctx.createGain(); this.fade = this.ctx.createGain();
    const limiter = this.ctx.createDynamicsCompressor(); limiter.threshold.value = -8; limiter.ratio.value = 6; limiter.attack.value = 0.01; limiter.release.value = 0.3;
    this.fade.gain.value = 0;
    this.fade.connect(this.master).connect(limiter).connect(this.ctx.destination); this.master.gain.value = this.curve();
    this.ctx.onstatechange = () => { if (this.wanted && this.ctx.state === 'interrupted') this.resume(); };
  }
  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); }
  curve() { return this.volume ** 1.8 * 1.5; }
  setVolume(v) { this.volume = v; if (this.ctx) this.master.gain.setTargetAtTime(this.curve(), this.ctx.currentTime, 0.06); }

  async load(name) {
    if (this.buffers.has(name)) return this.buffers.get(name);
    const job = (async () => {
      const response = await fetch(LAYERS[name].file);
      if (!response.ok) throw new Error(`Audio ${response.status}`);
      const data = await response.arrayBuffer();
      return new Promise((resolve, reject) => { const p = this.ctx.decodeAudioData(data, resolve, reject); p?.catch?.(reject); });
    })();
    this.buffers.set(name, job);
    job.catch(() => this.buffers.delete(name));
    return job;
  }
  /** Stand-in when a file cannot load: soft filtered noise, so the place is never simply silent. */
  synth(name) {
    const { tone } = LAYERS[name]; if (!tone) return null;
    const n = this.ctx.sampleRate * 8, buffer = this.ctx.createBuffer(2, n, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buffer.getChannelData(c), k = 1 - Math.exp((-2 * Math.PI * tone) / this.ctx.sampleRate); let s = 0, peak = 0;
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { s += k * (Math.random() * 2 - 1 - s); d[i] = s; }
      const fade = 4000; for (let i = 0; i < fade; i++) { const t = i / fade; d[n - fade + i] = d[n - fade + i] * Math.sqrt(1 - t) + d[i] * Math.sqrt(t); }
      for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] *= 0.35 / peak;
    }
    return { buffer, start: 4000 / this.ctx.sampleRate, length: 8 - 4000 / this.ctx.sampleRate };
  }

  async play(index = this.index) {
    this.index = index; const scene = SOUNDSCAPES[index];
    if (!scene.mix || !this.supported) { this.pause(); return; }
    this.ensure(); this.resume(); this.wanted = true; this.onChange();
    const token = ++this.token, now = this.ctx.currentTime;
    if (!this.timer) { this.fade.gain.cancelScheduledValues(now); this.fade.gain.setTargetAtTime(1, now, 0.5); }
    if (this.current?.index === index) { this.current.gain.gain.cancelScheduledValues(now); this.current.gain.gain.setTargetAtTime(1, now, 0.6); return; }
    const names = Object.keys(scene.mix);
    const results = await Promise.allSettled(names.map((n) => this.load(n)));
    if (token !== this.token || !this.wanted) return;
    this.degraded = results.some((r) => r.status === 'rejected');
    const gain = this.ctx.createGain(), start = this.ctx.currentTime + 0.05; gain.gain.value = 0; gain.connect(this.fade);
    const next = { index, gain, start, sources: [], offsets: {} };
    names.forEach((name, i) => {
      const ok = results[i].status === 'fulfilled', part = ok ? { buffer: results[i].value, start: PAD, length: LAYERS[name].loop } : this.synth(name);
      if (!part) return;
      const source = this.ctx.createBufferSource(), level = this.ctx.createGain();
      source.buffer = part.buffer; source.loop = true; source.loopStart = part.start; source.loopEnd = Math.min(part.buffer.duration, part.start + part.length);
      level.gain.value = scene.mix[name] * (ok ? 1 : 0.35); source.connect(level).connect(gain);
      const offset = name === 'thunder' ? 0 : Math.random() * part.length * 0.9; next.offsets[name] = offset;
      source.start(start, part.start + offset); next.sources.push(source);
    });
    this.retire(this.current); this.current = next;
    gain.gain.setTargetAtTime(1, start, CROSS / 3); this.onChange();
  }
  retire(old) {
    if (!old) return; const now = this.ctx.currentTime;
    old.gain.gain.cancelScheduledValues(now); old.gain.gain.setTargetAtTime(0, now, CROSS / 3);
    old.sources.forEach((s) => s.stop(now + CROSS * 2.2)); old.sources[0] && (old.sources[0].onended = () => old.gain.disconnect());
  }
  pause() {
    this.wanted = false; this.token++; this.cancelTimer(false);
    if (this.ctx) {
      const now = this.ctx.currentTime; this.fade.gain.cancelScheduledValues(now); this.fade.gain.setTargetAtTime(0, now, 0.35);
      const token = this.token; setTimeout(() => { if (token !== this.token) return; this.halt(); }, 2200);
    }
    this.onChange();
  }
  /** Stops everything and suspends the context so the phone's audio hardware can sleep. */
  halt() { this.current?.sources.forEach((s) => { try { s.stop(); } catch { /* already stopped */ } }); this.current?.gain.disconnect(); this.current = null; this.ctx?.suspend().catch(() => {}); }

  // The fade is scheduled on the audio clock, so it stays smooth even when the browser throttles page timers.
  setTimer(minutes) {
    if (this.timer?.minutes === minutes) { this.cancelTimer(true); this.onChange(); return; }
    this.cancelTimer(true); const seconds = minutes * 60, now = this.ctx?.currentTime ?? 0;
    this.timer = { minutes, end: Date.now() + seconds * 1000, total: seconds * 1000, id: setTimeout(() => this.checkTimer(), seconds * 1000 + 200) };
    if (this.ctx) { const g = this.fade.gain; g.setTargetAtTime(1, now, 0.3); g.setValueAtTime(1, now + seconds - END_FADE); g.linearRampToValueAtTime(0, now + seconds); }
    this.onChange();
  }
  cancelTimer(restore) {
    if (!this.timer) return; clearTimeout(this.timer.id); this.timer = null;
    if (restore && this.ctx) { const now = this.ctx.currentTime, g = this.fade.gain; g.cancelScheduledValues(now); g.setTargetAtTime(1, now, 0.4); }
  }
  checkTimer() { if (this.timer && Date.now() >= this.timer.end) this.pause(); }

  /** Faint lightning a moment before each thunder roll (rolls sit at 9 s and 44 s of the loop). */
  lightning() {
    const c = this.current; if (!this.wanted || !c || !('thunder' in c.offsets)) return 0;
    const t = (this.ctx.currentTime - c.start) % LAYERS.thunder.loop; let v = 0;
    for (const at of [6.4, 41.8]) { const s = t - at; if (s > 0 && s < 1.6) v = Math.max(v, Math.exp(-s * 3.4) * (0.6 + 0.4 * Math.cos(s * 21))); }
    return Math.max(0, v);
  }
}
