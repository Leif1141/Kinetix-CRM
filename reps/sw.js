// Offline cache for Daily reps. Bump VERSION when any file here changes.
const VERSION = 'reps-v7';
const MODEL_CACHE = 'reps-models-1';
const SHELL = ['./', 'index.html', 'stt.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
// The camera models are large and never change, so they are fetched once and then served from the cache.
const MODELS = ['vision_bundle.mjs', 'wasm/vision_wasm_internal.js', 'wasm/vision_wasm_internal.wasm', 'face_landmarker.task', 'pose_landmarker_lite.task'];
const isModel = url => MODELS.some(m => url.pathname.endsWith('/' + m)) || url.pathname.includes('/models/');

self.addEventListener('install', e => {
  caches.open(MODEL_CACHE).then(c => c.addAll(MODELS)).catch(() => {});
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('reps-') && k !== VERSION && k !== MODEL_CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const store = name => res => { if (res.ok) { const copy = res.clone(); caches.open(name).then(c => c.put(req, copy)); } return res; };
  if (isModel(url)) { e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(store(MODEL_CACHE)))); return; }
  // Network first so updates arrive; the cached copy answers when offline or when the network takes over 4 s.
  const cached = () => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('index.html'));
  const net = fetch(req).then(store(VERSION));
  const slow = new Promise(res => setTimeout(res, 4000)).then(() => cached()).then(hit => hit || net);
  e.respondWith(Promise.race([net, slow]).catch(cached));
});
