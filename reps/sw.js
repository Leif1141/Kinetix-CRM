// Offline cache for Daily reps. Bump VERSION when any file here changes.
const VERSION = 'reps-v16';
const MODEL_CACHE = 'reps-models-1';
const SHELL = ['./', 'stt.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-512-maskable.png', 'table/index.html', 'table/data.js', 'table/data.de.js', 'fonts/InstrumentSerif-italic.woff2', 'fonts/InstrumentSerif-normal.woff2', 'fonts/SchibstedGrotesk-normal.woff2', 'fonts/SplineSansMono-normal.woff2', 'fonts/BigShouldersDisplay-0.woff2', 'fonts/Onest-1.woff2'];
// The camera and speech models are large and never change. They are fetched the first time a drill needs them
// and then served from their own cache, which survives app updates.
const MODELS = ['vision_bundle.mjs', 'wasm/vision_wasm_internal.js', 'wasm/vision_wasm_internal.wasm', 'face_landmarker.task', 'pose_landmarker_lite.task', 'hand_landmarker.task'];
const isModel = url => MODELS.some(m => url.pathname.endsWith('/' + m)) || url.pathname.includes('/models/');

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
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
  // The cached copy answers at once, so the app opens without waiting for the network. The network copy is
  // fetched behind it and stored for the next start. A new release also arrives through a new VERSION.
  const page = !url.pathname.includes('/table/') && (req.mode === 'navigate' || url.pathname.endsWith('/index.html'));
  const net = fetch(req).then(store(VERSION));
  e.respondWith((page ? caches.match('./') : caches.match(req, { ignoreSearch: true })).then(hit => hit || net).catch(() => caches.match('./')));
  e.waitUntil(net.catch(() => {}));
});
