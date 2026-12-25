import * as THREE from '../../vendor/three.module.min.js';
import { QUALITY, TEXTURES } from '../config.js';
import { moonFragment, moonVertex, screenVertex, skyFragment, starFragment, starVertex } from './moon-material.js';
import { environmentFragments } from '../audio/environments.js';
import { toLonLat } from './moon-2d.js';

const FOV = 20, TAN = Math.tan((FOV * Math.PI) / 360);
const HOME = { yaw: 0, pitch: 0, zoom: 1 };
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mixAngle = (a, b, t) => a + (((((b - a) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * t;

// Sky colours through the local day: hour, zenith, middle, horizon, haze, stars, moonlight strength.
const SKY = [
  [0, '#050813', '#0b1122', '#172637', '#3b3a58', 1, 1],
  [4.5, '#060a17', '#0d1427', '#1c2c3f', '#454263', 0.95, 1],
  [6.5, '#111a31', '#2d3150', '#615c7e', '#857d9f', 0.5, 0.75],
  [10, '#1b2745', '#3b4164', '#6d6a8c', '#8d87a8', 0.28, 0.62],
  [15.5, '#1b2745', '#3f4066', '#75698a', '#978ba9', 0.28, 0.62],
  [18, '#171c3a', '#3f3760', '#8a6d85', '#a58ca6', 0.5, 0.75],
  [19.6, '#0c1226', '#1e2344', '#443f62', '#67608a', 0.85, 0.92],
  [21.5, '#070b19', '#10182c', '#253d4a', '#4c4868', 1, 1],
  [24, '#050813', '#0b1122', '#172637', '#3b3a58', 1, 1],
];
const toRGB = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

export class MoonEngine {
  constructor(canvas, { loop, chooseQuality }) {
    this.canvas = canvas; this.loop = loop;
    // Throws when WebGL is unavailable. main.js then uses the 2D fallback.
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'default', stencil: false });
    this.renderer.autoClear = false;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 400);
    this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.user = { ...HOME }; this.target = { ...HOME }; this.spin = { x: 0, y: 0 };
    this.parallax = new THREE.Vector2(); this.parallaxTarget = new THREE.Vector2();
    this.layout = 'home'; this.place = null; this.scrollOffset = 0; this.flip = false; this.still = false; this.time = 0;
    this.sun = new THREE.Vector3(0.6, 0.1, 0.8).normalize(); this.sunTarget = this.sun.clone();
    this.earth = { lon: 0, lat: 0 }; this.earthTarget = { lon: 0, lat: 0 }; this.lit = 1; this.litTarget = 1;
    this.close = 0; this.closeTarget = 0; this.env = { from: -1, to: -1, mix: 1, visible: 0, target: 0, level: 0, glow: 0 };
    this.starLevel = 1; this.hush = 1; this.meteor = { t: -1, next: 14 + Math.random() * 20 }; this.scale = 1;
    this.setQuality(chooseQuality(this.renderer.getContext()));
    this.build();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.onLost?.(); });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.resize(); this.onRestored?.(); loop.wake(); });
  }

  setQuality(name) {
    this.quality = name; this.q = { ...QUALITY[name] }; this.scale = 1;
    if (this.moon) {
      this.moonMaterial.defines.SHADOW_STEPS = this.q.shadowSteps; this.moonMaterial.needsUpdate = true;
      this.moon.geometry.dispose(); this.moon.geometry = new THREE.SphereGeometry(1, this.q.segments, this.q.segments * 0.75);
      this.starMesh.geometry.setDrawRange(0, this.q.stars + 14);
      this.resize(); if (this.ready) this.refine();
    }
  }

  build() {
    const shared = (this.shared = {
      uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uMoon: { value: new THREE.Vector2(0.5, 0.6) }, uMoonR: { value: 0.2 },
      uParallax: { value: this.parallax }, uStars: { value: 1 }, uClose: { value: 0 },
    });
    this.quad = new THREE.PlaneGeometry(2, 2);
    this.skyMaterial = new THREE.ShaderMaterial({
      vertexShader: screenVertex, fragmentShader: skyFragment, depthTest: false, depthWrite: false,
      uniforms: { ...shared, uLight: { value: new THREE.Vector2(1, 0) }, uGlow: { value: 1 }, uLand: { value: 1 }, uMeteor: { value: new THREE.Vector4(0, 0, 0.1, 0.1) }, uMeteorA: { value: 0 }, uTop: { value: new THREE.Vector3() }, uMid: { value: new THREE.Vector3() }, uLow: { value: new THREE.Vector3() }, uHaze: { value: new THREE.Vector3() } },
    });
    const sky = new THREE.Mesh(this.quad, this.skyMaterial); sky.frustumCulled = false;
    this.background = new THREE.Scene(); this.background.add(sky);
    this.starMesh = this.buildStars(shared); this.background.add(this.starMesh);

    this.moonMaterial = new THREE.ShaderMaterial({
      vertexShader: moonVertex, fragmentShader: moonFragment, defines: { SHADOW_STEPS: this.q.shadowSteps },
      uniforms: { uColor: { value: null }, uRelief: { value: null }, uSun: { value: this.sun }, uEarth: { value: new THREE.Vector3(1, 0, 0) }, uAmbient: { value: new THREE.Color(0, 0, 0) }, uReliefAmount: { value: 1 }, uExposure: { value: 2.3 }, uDim: { value: 1 }, uEarthshine: { value: 0.05 } },
    });
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(1, this.q.segments, this.q.segments * 0.75), this.moonMaterial);
    this.moonScene = new THREE.Scene(); this.moonScene.add(this.moon);
    this.envMeshes = []; this.envScene = new THREE.Scene();
    this.setHour(new Date());
  }

  buildStars(shared) {
    const max = QUALITY.high.stars, total = max + 14, pos = new Float32Array(total * 3), star = new Float32Array(total * 4), tint = new Float32Array(total * 3);
    const tints = [[0.84, 0.88, 1], [0.93, 0.93, 1], [1, 0.95, 0.88], [0.9, 0.84, 1]];
    for (let k = 0; k < total; k++) {
      const mote = k < 14; let x = Math.random() * 2.6 - 1.3, y = Math.random() * 2.3 - 1.05;
      if (!mote && Math.random() < 0.4) { const t = Math.random() * 3 - 1.5, w = (Math.random() + Math.random() + Math.random() - 1.5) * 0.5; x = t * 0.78 - w * 0.62; y = t * 0.62 + w * 0.78 + 0.3; }
      const lum = Math.random() ** 5, depth = mote ? 1 : 0.15 + 0.85 * Math.random() ** 2, size = mote ? 4 + Math.random() * 4 : 0.75 + 1.5 * Math.random() * depth + 2.4 * lum;
      const c = tints[(Math.random() * 4) | 0], b = mote ? 1 : 0.32 + 0.68 * Math.max(lum, Math.random() ** 2);
      pos.set([x, y, 0], k * 3); star.set([depth, size, Math.random(), mote ? 1 : 0], k * 4); tint.set(c.map((v) => v * b), k * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aStar', new THREE.BufferAttribute(star, 4)); g.setAttribute('aTint', new THREE.BufferAttribute(tint, 3));
    g.setDrawRange(0, this.q.stars + 14);
    const m = new THREE.ShaderMaterial({ vertexShader: starVertex, fragmentShader: starFragment, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared, uPixel: { value: 1 }, uTwinkle: { value: 1 } } });
    const points = new THREE.Points(g, m); points.frustumCulled = false; return points;
  }

  async loadTexture(url, color) {
    const img = new Image(); img.src = url; await img.decode();
    const t = new THREE.Texture(img);
    t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    t.needsUpdate = true; return t;
  }
  swap(color, relief) {
    const u = this.moonMaterial.uniforms;
    for (const [slot, texture] of [[u.uColor, color], [u.uRelief, relief]]) { slot.value?.dispose(); slot.value = texture; }
  }
  /** The 2K maps show first. The 4K maps replace them in the background on capable devices. */
  async load() {
    const [color, relief] = await Promise.all([this.loadTexture(TEXTURES.color2k, true), this.loadTexture(TEXTURES.relief2k, false)]);
    this.swap(color, relief); this.ready = true; this.detail = 2; this.refine();
  }
  refine() {
    if (this.q.textures < 4 || this.detail === 4 || this.refining || this.renderer.capabilities.maxTextureSize < 4096) return;
    this.refining = true;
    setTimeout(async () => {
      try {
        const [color, relief] = await Promise.all([this.loadTexture(TEXTURES.color4k, true), this.loadTexture(TEXTURES.relief4k, false)]);
        this.swap(color, relief); this.detail = 4; this.loop.wake(300);
      } catch { /* The 2K maps are already good. */ }
      this.refining = false;
    }, 1600);
  }

  // ---- State -------------------------------------------------------------------------------
  setMoment(state, instant = false) {
    this.sunTarget.set(...state.sun); this.earthTarget = toLonLat(state.earth); this.litTarget = state.illumination;
    if (instant || this.still) { this.sun.copy(this.sunTarget); this.earth = { ...this.earthTarget }; this.lit = this.litTarget; }
    this.loop.wake(2600);
  }
  setHour(date) {
    const h = date.getHours() + date.getMinutes() / 60, i = SKY.findIndex((k) => k[0] > h), b = SKY[i], a = SKY[i - 1], t = (h - a[0]) / (b[0] - a[0]);
    const rgb = (k) => { const p = toRGB(a[k]), q = toRGB(b[k]); return p.map((v, j) => v + (q[j] - v) * t); }, num = (k) => a[k] + (b[k] - a[k]) * t;
    const u = this.skyMaterial.uniforms; u.uTop.value.set(...rgb(1)); u.uMid.value.set(...rgb(2)); u.uLow.value.set(...rgb(3)); u.uHaze.value.set(...rgb(4));
    this.starLevel = num(5); this.strength = num(6);
    // In daylight the unlit part of the Moon takes on the colour of the sky in front of it.
    const day = clamp((1 - this.strength) * 2.2, 0, 1), mid = rgb(2);
    this.moonMaterial.uniforms.uAmbient.value.setRGB(...mid.map((v) => v * day * 0.9), THREE.SRGBColorSpace);
    this.moonMaterial.uniforms.uDim.value = 0.72 + 0.28 * this.strength;
    this.calm = h < 4.5 || h >= 23.5 ? 0.45 : 1; // late night: minimal movement
    this.loop.wake(200);
  }
  setLayout(name) { this.layout = name; this.sulking = false; this.closeTarget = name === 'same' ? 1 : 0; if (name !== 'home') this.face(); this.env.target = name === 'sounds' ? 1 : 0; this.loop.wake(3000); }
  setScroll(px) { if (this.scrollOffset !== px) { this.scrollOffset = px; this.loop.wake(150); } }
  setStill(still) { this.still = still; this.loop.still = still; this.starMesh.material.uniforms.uTwinkle.value = still ? 0 : 1; this.loop.wake(300); }

  setEnvironment(index) {
    const e = this.env; if (e.to === index) return;
    e.from = e.to; e.to = index; e.mix = e.from < 0 ? 1 : 0;
    if (!this.envMeshes[index]) {
      const mesh = new THREE.Mesh(this.quad, new THREE.ShaderMaterial({
        vertexShader: screenVertex, fragmentShader: environmentFragments[index], transparent: true, depthTest: false, depthWrite: false,
        uniforms: { uTime: this.shared.uTime, uRes: this.shared.uRes, uAlpha: { value: 1 }, uLevel: { value: 0 }, uFlash: { value: 0 } },
      }));
      mesh.frustumCulled = false; this.envMeshes[index] = mesh; this.envScene.add(mesh);
    }
    this.loop.wake(2600);
  }

  // ---- Interaction (called by moon-interaction.js) -------------------------------------------
  /** Turns its back for a while, or comes around again. */
  sulk(on) { this.sulking = on; this.grab(); if (on) this.target = { yaw: Math.PI, pitch: 0, zoom: 1 }; else this.face(); this.loop.wake(5000); }
  get isTurned() { return !this.sulking && (Math.abs(this.target.yaw) > 0.12 || Math.abs(this.target.pitch) > 0.12 || Math.abs(this.target.zoom - 1) > 0.12); }
  rotateBy(dx, dy) {
    const s = this.flip ? -1 : 1, r = Math.max(60, this.radius || 150);
    this.target.yaw += (s * dx) / r; this.target.pitch = clamp(this.target.pitch + (s * dy) / r, -1.35 - this.earth.lat, 1.35 - this.earth.lat);
    this.nudge(dx, dy); this.loop.wake();
  }
  fling(vx, vy) { this.spin.x = clamp(vx, -900, 900); this.spin.y = clamp(vy, -900, 900); this.loop.wake(2600); }
  grab() { this.spin.x = this.spin.y = 0; }
  zoomBy(f) { this.target.zoom = clamp(this.target.zoom * f, 0.75, 3.4); this.loop.wake(); }
  face() { this.user.yaw = ((this.user.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; this.target = { ...HOME }; this.grab(); this.loop.wake(2600); }
  nudge(dx, dy) { this.parallaxTarget.set(clamp(this.parallaxTarget.x + dx * 0.0016, -1, 1), clamp(this.parallaxTarget.y - dy * 0.0016, -1, 1)); }
  tilt(x, y) { this.parallaxTarget.set(x, y); if (Math.abs(x - this.parallax.x) + Math.abs(y - this.parallax.y) > 0.06) this.loop.wake(120); }

  // ---- Rendering -----------------------------------------------------------------------------
  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return;
    this.w = w; this.h = h;
    this.pixelRatio = Math.max(1, Math.min(devicePixelRatio || 1, this.q.dpr) * this.scale);
    this.applySize(this.pixelRatio); this.place = null; this.loop.wake(200);
  }
  applySize(ratio) {
    if (this.activeRatio === ratio && this.sizeKey === `${this.w}x${this.h}`) return;
    this.activeRatio = ratio; this.sizeKey = `${this.w}x${this.h}`;
    this.renderer.setPixelRatio(ratio); this.renderer.setSize(this.w, this.h, false);
    this.shared.uRes.value.set(this.w * ratio, this.h * ratio);
    this.starMesh.material.uniforms.uPixel.value = ratio;
    this.camera.aspect = this.w / this.h; this.camera.updateProjectionMatrix();
  }
  onSlow() { // Adaptive resolution, then cheaper shading
    if (this.scale > 0.6) { this.scale *= 0.82; this.resize(); }
    else if (this.moonMaterial.defines.SHADOW_STEPS) { this.moonMaterial.defines.SHADOW_STEPS = 0; this.moonMaterial.needsUpdate = true; }
  }
  /** Where the Moon should sit: centre in CSS pixels and diameter. */
  targetPlace() {
    const { w, h } = this, wide = w > h && h < 500;
    if (this.layout === 'journal') { const space = clamp(h * 0.28, 150, 260); return { x: w / 2, y: space * 0.54 - this.scrollOffset, d: Math.min(space * 0.74, w * 0.5) }; }
    if (this.layout === 'notes') return { x: w * (w > 700 ? 0.72 : 0.83), y: h * 0.1 - this.scrollOffset, d: Math.min(64, w * 0.15) };
    if (this.layout === 'same') return { x: w / 2, y: h * 0.39, d: Math.min(w * 1.12, h * 0.72) };
    if (!wide && h < 520) return { x: w / 2, y: h * 0.35, d: Math.min(w * 0.72, h * 0.41) };
    return { x: w / 2, y: h * (wide ? 0.45 : 0.39), d: Math.min(w * 0.78, h * (wide ? 0.62 : 0.43), 500) };
  }

  frame(dt, now) {
    if (this.lost || !this.w) return;
    if (!this.still) this.time += dt * (this.calm ?? 1);
    const u = this.user, t = this.target, e = this.env, snap = this.still ? 1e3 : 1;
    // Inertia
    if (Math.abs(this.spin.x) + Math.abs(this.spin.y) > 4) { this.rotateBy(this.spin.x * dt, this.spin.y * dt); const k = Math.exp(-2.6 * dt); this.spin.x *= k; this.spin.y *= k; }
    const follow = this.isTurned || this.dragging ? 14 : 3.2;
    u.yaw = damp(u.yaw, t.yaw, follow * snap, dt); u.pitch = damp(u.pitch, t.pitch, follow * snap, dt); u.zoom = damp(u.zoom, t.zoom, 9 * snap, dt);
    this.parallaxTarget.multiplyScalar(Math.exp(-0.12 * dt));
    this.parallax.lerp(this.parallaxTarget, 1 - Math.exp(-3 * dt));
    this.close = damp(this.close, this.closeTarget, (this.closeTarget ? 0.75 : 1.6) * snap, dt);
    const goal = this.targetPlace();
    if (!this.place) this.place = goal;
    else { const rate = (this.layout === 'same' ? 0.8 : this.layout === 'journal' && Math.abs(goal.d - this.place.d) < 2 ? 60 : 4) * snap; for (const k of ['x', 'y', 'd']) this.place[k] = damp(this.place[k], goal[k], rate, dt); }
    // Sun and Earth directions glide to the selected date
    const blend = 1 - Math.exp(-2.6 * snap * dt);
    if (this.sun.dot(this.sunTarget) < -0.97) this.sun.x += 0.05, this.sun.z += 0.05;
    this.sun.lerp(this.sunTarget, blend).normalize();
    this.earth.lon = mixAngle(this.earth.lon, this.earthTarget.lon, blend); this.earth.lat += (this.earthTarget.lat - this.earth.lat) * blend; this.lit += (this.litTarget - this.lit) * blend;

    e.visible = damp(e.visible, e.target, 3.4 * snap, dt); if (Math.abs(e.visible - e.target) < 0.004) e.visible = e.target;
    e.mix = Math.min(1, e.mix + dt * (this.still ? 9 : 0.75)); e.level = damp(e.level, e.glow, 1.6, dt);
    const envFull = e.visible === 1 && e.to >= 0;
    // Environments are soft by nature, so they render at a reduced resolution.
    this.applySize(envFull ? Math.max(0.75, this.pixelRatio * this.q.envScale) : this.pixelRatio);
    this.renderer.clear();
    if (!envFull) this.renderSky(dt);
    if (e.visible > 0 && e.to >= 0) this.renderEnvironment(now);
  }

  renderSky(dt) {
    const { w, h, place, camera, shared, user } = this;
    // A very slow sway stands in for the Moon's own rotation, so the familiar face never drifts away.
    const sway = this.still ? 0 : 0.075 * Math.sin(this.time * 0.045), nod = this.still ? 0 : 0.03 * Math.sin(this.time * 0.031);
    const lon = this.earth.lon - user.yaw + sway, lat = clamp(this.earth.lat + user.pitch + nod, -1.45, 1.45);
    const zoomed = clamp((user.zoom - 1) / 1.4, 0, 1), cy = place.y + (h * 0.45 - place.y) * zoomed * (this.layout === 'home' ? 1 : 0);
    const d = place.d * user.zoom, dist = 1 / Math.sin(Math.atan((d / h) * TAN));
    this.radius = d / 2;
    camera.position.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon)).multiplyScalar(dist);
    camera.up.set(0, this.flip ? -1 : 1, 0); camera.lookAt(0, 0, 0);
    camera.setViewOffset(w, h, w / 2 - place.x, h / 2 - cy, w, h); camera.updateMatrixWorld();

    const light = this.sun.clone().transformDirection(camera.matrixWorldInverse), glow = this.skyMaterial.uniforms;
    glow.uLight.value.set(light.x, light.y);
    const seen = (1 + light.z) / 2; // illuminated fraction from this viewpoint
    glow.uGlow.value = this.strength * (0.1 + 0.95 * Math.pow(seen, 0.8)) * (1 + this.close * 0.15);
    glow.uLand.value = 1 - this.close;
    shared.uTime.value = this.time; shared.uMoon.value.set(place.x / w, 1 - cy / h); shared.uMoonR.value = this.radius / h; shared.uClose.value = this.close;
    const m = this.moonMaterial.uniforms;
    m.uEarth.value.set(Math.cos(this.earth.lat) * Math.cos(this.earth.lon), Math.sin(this.earth.lat), -Math.cos(this.earth.lat) * Math.sin(this.earth.lon));
    m.uEarthshine.value = 0.05 + 0.24 * (1 - this.lit) ** 2;
    // The far side never sees earthshine. Lend it a little light while the Moon sulks, so it does not vanish.
    this.sulkLight = damp(this.sulkLight ?? 0, this.sulking ? 1 : 0, 1.6, dt);
    if (this.sulkLight > 0.01) { m.uEarth.value.lerp(camera.position.clone().normalize(), this.sulkLight).normalize(); m.uEarthshine.value += (0.34 - m.uEarthshine.value) * this.sulkLight; }
    // Fewer stars behind pages of text
    this.hush = damp(this.hush, this.layout === 'journal' || this.layout === 'notes' ? 0.32 : 1, 3, dt); shared.uStars.value = this.starLevel * this.hush;
    this.updateMeteor(dt);
    this.renderer.render(this.background, this.flat);
    if (this.ready) this.renderer.render(this.moonScene, camera);
  }

  updateMeteor(dt) {
    const m = this.meteor, u = this.skyMaterial.uniforms; if (this.still) { u.uMeteorA.value = 0; return; }
    m.next -= dt;
    if (m.next < 0 && m.t < 0) { m.t = 0; m.x = 0.15 + Math.random() * 0.7; m.y = 0.74 + Math.random() * 0.2; m.dir = Math.random() < 0.5 ? -1 : 1; this.loop.wake(1300); }
    if (m.t >= 0) {
      m.t += dt / 1.1; const s = m.t, len = 0.11 * Math.sin(Math.min(1, s) * Math.PI);
      u.uMeteor.value.set(m.x + (m.dir * 0.16 * s * this.h) / this.w, m.y - 0.11 * s, -m.dir * len * 0.82, len * 0.57 + 1e-4);
      u.uMeteorA.value = 0.75 * Math.sin(Math.min(1, s) * Math.PI);
      if (s >= 1) { m.t = -1; m.next = 40 + Math.random() * 60; u.uMeteorA.value = 0; }
    }
  }

  renderEnvironment(now) {
    const e = this.env, flash = this.still ? 0 : this.flash?.() ?? 0;
    this.shared.uTime.value = this.time;
    this.envMeshes.forEach((mesh, i) => {
      if (!mesh) return;
      const from = i === e.from && e.mix < 1; mesh.visible = i === e.to || from; mesh.renderOrder = i === e.to ? 1 : 0;
      const u = mesh.material.uniforms; u.uAlpha.value = e.visible * (from ? 1 : e.mix * e.mix * (3 - 2 * e.mix)); u.uLevel.value = e.level; u.uFlash.value = flash;
    });
    this.renderer.render(this.envScene, this.flat);
    void now;
  }
}
