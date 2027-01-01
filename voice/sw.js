// Offline cache for Voice. Bump VERSION when any file here changes.
const VERSION = 'voice-v17';
const SHELL = ['./', 'index.html', 'stt.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('voice-') && k !== VERSION && k !== 'voice-lib').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// The app's own files go out with isolation headers. With them the browser lets the speech model use several
// processor cores, which makes transcription about three times faster.
function iso(res) {
  if (!res || !res.status) return res;
  const h = new Headers(res.headers);
  h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'require-corp'); h.set('Cross-Origin-Resource-Policy', 'same-origin');
  return new Response(res.status === 204 || res.status === 304 ? null : res.body, { status: res.status, statusText: res.statusText, headers: h });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // The transcription library: fetched once, then served from the cache so it works offline.
  if (url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(caches.open('voice-lib').then(c => c.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }))));
    return;
  }
  // Calendar files go straight to the network so the phone's Calendar handles them.
  if (url.origin !== location.origin || url.pathname.endsWith('.ics')) return;
  // Sound files asked for in pieces (the audio player does that) go straight to the network.
  if (req.headers.has('range')) return;
  // Network first so updates arrive, cache when offline.
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('index.html'))).then(iso));
});
