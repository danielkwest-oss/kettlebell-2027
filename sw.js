/* Kettlebell 2027: saves the whole app for offline use. VERSION is written by stamp.js. */
const VERSION = '2026-12-23-9fe164ba';
const CACHE = 'kb27-' + VERSION;
const FILES = ['./', 'engine.js', 'figure.js', 'app.js', 'fonts.css', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'maskable-192.png', 'maskable-512.png',
  ...[400, 500, 600, 700].map(w => `fonts/barlow-latin-${w}-normal.woff2`), ...[600, 700, 800].map(w => `fonts/barlow-condensed-latin-${w}-normal.woff2`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('kb27-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data && e.data.t === 'skipWaiting') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') return e.respondWith(caches.match('./', { cacheName: CACHE }).then(m => m || fetch(r)));
  e.respondWith(caches.match(r, { ignoreSearch: true, cacheName: CACHE }).then(m => m || fetch(r)));
});
