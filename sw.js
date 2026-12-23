/* Kettlebell 2027: saves the whole app for offline use. VERSION is written by stamp.js. */
const VERSION = '2026-12-23-a285d83a';
const CACHE = 'kb27-' + VERSION;
const FILES = ['./', 'engine.js', 'figure.js', 'app.js', 'fonts.css', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'maskable-192.png', 'badge-96.png', 'maskable-512.png',
  ...[400, 500, 600, 700].map(w => `fonts/barlow-latin-${w}-normal.woff2`), ...[600, 700, 800].map(w => `fonts/barlow-condensed-latin-${w}-normal.woff2`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('kb27-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data && e.data.t === 'skipWaiting') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') return e.respondWith(caches.match('./', { cacheName: CACHE }).then(m => m || fetch(r)));
  e.respondWith(caches.match(r, { ignoreSearch: true, cacheName: CACHE }).then(m => m || fetch(r)));
});

/* Reminders. The app leaves a note of what is planned; everything is worked out on this phone. */
const pad = n => String(n).padStart(2, '0'), ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
function remindWhat(s, d) {
  if (!s || !s.on || d.getHours() < 8 || d.getHours() >= 21) return null;
  const t = ymd(d), p = (s.plan || []).find(x => x.d === t);
  if (p) return s.sent === t ? null : { title: p.t + ' day', body: 'About 20 minutes with the bell. Ready when you are.', set: { sent: t } };
  const gap = s.last ? Math.round((new Date(t + 'T12:00') - new Date(s.last + 'T12:00')) / 864e5) : 0;
  const away = (s.plan || []).length && s.plan[0].d <= ymd(new Date(d.getTime() + 7 * 864e5));   // no nudge during a week off
  return gap > 4 && away && s.nudged !== s.last && s.sent !== t ? { title: 'Your bell is waiting', body: `It's been ${gap} days. One session gets you moving again.`, set: { nudged: s.last } } : null;
}
async function remind(d = new Date()) {
  const c = await caches.open('kb27remind'), r = await c.match('./remind-state'), s = r && await r.json(), m = remindWhat(s, d); if (!m) return;
  if ((await self.clients.matchAll({ type: 'window' })).some(w => w.visibilityState === 'visible')) return;
  await self.registration.showNotification(m.title, { body: m.body, icon: 'icon-192.png', badge: 'badge-96.png', tag: 'kb27-remind' });
  await c.put('./remind-state', new Response(JSON.stringify({ ...s, ...m.set })));
}
self.addEventListener('periodicsync', e => { if (e.tag === 'kb27-remind') e.waitUntil(remind()); });
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => ws.length ? ws[0].focus() : self.clients.openWindow('./'))); });
