// Optional offline support. Code is network-first, so updates arrive on the next visit. Large assets are
// served from the cache at once and refreshed in the background. All paths are relative to the repository.
const CACHE = 'moonlight-v1';
const CORE = [
  './', 'css/reset.css', 'css/variables.css', 'css/global.css', 'css/components.css', 'css/animations.css', 'css/responsive.css',
  'js/main.js', 'js/config.js', 'js/core/device.js', 'js/core/dom.js', 'js/core/gestures.js', 'js/core/navigation.js', 'js/core/performance.js', 'js/core/storage.js',
  'js/moon/lunar-calculator.js', 'js/moon/moon-2d.js', 'js/moon/moon-engine.js', 'js/moon/moon-fallback.js', 'js/moon/moon-interaction.js', 'js/moon/moon-material.js',
  'js/journal/lunar-calendar.js', 'js/audio/audio-manager.js', 'js/audio/environments.js', 'js/audio/soundscapes.js', 'js/audio/sounds-view.js',
  'js/stars/constellation-discovery.js', 'js/stars/sky-info.js', 'js/stars/star-map.js', 'js/notes/notes-data.js', 'js/notes/notes-manager.js', 'js/easter-eggs/discoveries.js',
  'vendor/three.module.min.js', 'vendor/astronomy.min.js', 'assets/data/sky.json',
  'assets/textures/moon/moon-color-512.jpg', 'assets/textures/moon/moon-color-2k.jpg', 'assets/textures/moon/moon-relief-2k.jpg',
  'assets/fonts/cormorant-garamond-latin-300-normal.woff2', 'assets/fonts/cormorant-garamond-latin-300-italic.woff2', 'assets/fonts/cormorant-garamond-latin-400-normal.woff2', 'assets/fonts/cormorant-garamond-latin-400-italic.woff2', 'assets/fonts/figtree-latin-wght-normal.woff2', 'assets/fonts/bad-script-latin-400-normal.woff2',
  'assets/icons/icon.svg',
];
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.allSettled(CORE.map((url) => cache.add(url)))));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('moonlight-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  event.respondWith(/\/(assets|vendor)\//.test(url.pathname) ? assetFirst(event) : networkFirst(request));
});
async function store(request, response) {
  if (response.status === 200) { try { await (await caches.open(CACHE)).put(request, response.clone()); } catch { /* storage full */ } }
  return response;
}
async function networkFirst(request) {
  const cached = await caches.match(request, { ignoreSearch: true });
  const network = fetch(request, { cache: 'no-cache' }).then((r) => store(request, r));
  if (!cached) return network;
  network.catch(() => {});
  const patience = new Promise((resolve) => setTimeout(resolve, 3500, cached));
  return Promise.race([network.catch(() => cached), patience]);
}
async function assetFirst(event) {
  const cached = await caches.match(event.request);
  const network = fetch(event.request, { cache: 'no-cache' }).then((r) => store(event.request, r));
  if (!cached) return network;
  event.waitUntil(network.catch(() => {}));
  return cached;
}
