import { IDLE_FPS } from '../config.js';

/**
 * One animation loop shared by whichever scene is visible. It runs at full rate while something is
 * happening, drops to a low idle rate afterwards, and stops completely when the page is hidden.
 */
export class FrameLoop {
  constructor() {
    this.client = null; this.last = 0; this.busyUntil = 0; this.raf = 0; this.still = false; this.dirty = true;
    this.slow = 0; this.samples = 0;
    this.tick = this.tick.bind(this);
    document.addEventListener('visibilitychange', () => (document.hidden ? this.stop() : this.wake()));
    addEventListener('pageshow', () => this.wake());
  }
  /** client: { frame(dt, now), onSlow?() } or null */
  run(client) { this.client = client; this.samples = this.slow = 0; client ? this.wake() : this.stop(); }
  /** Requests smooth frames for the given time. */
  wake(ms = 1200) {
    this.busyUntil = Math.max(this.busyUntil, performance.now() + ms); this.dirty = true;
    if (!this.raf && this.client && !document.hidden) { this.last = 0; this.raf = requestAnimationFrame(this.tick); }
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  tick(now) {
    this.raf = 0;
    const busy = performance.now() < this.busyUntil;
    // With reduced motion nothing moves by itself, so the loop can end until the next interaction.
    if (!busy && this.still && !this.dirty) return;
    this.raf = requestAnimationFrame(this.tick);
    const elapsed = now - this.last;
    if (!busy && this.last && elapsed < 1000 / IDLE_FPS - 4) return;
    const dt = this.last ? Math.min(0.1, elapsed / 1000) : 1 / 60;
    if (busy && this.last) this.measure(elapsed);
    this.last = now; if (!busy) this.dirty = false;
    this.client.frame(dt, now / 1000);
  }
  measure(ms) {
    if (ms > 250) return; // tab switch or a texture upload
    this.samples++; if (ms > 25) this.slow++;
    if (this.samples >= 90) { if (this.slow > 45) this.client.onSlow?.(); this.samples = this.slow = 0; }
  }
}
