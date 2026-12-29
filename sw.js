/* Panorama of the Bible. The build id below changes with every release. */
const V = '29257857ac', CACHE = 'panorama-' + V, PRE = ["./", "manifest.webmanifest", "assets/app.css?v=29257857ac", "assets/data.js?v=29257857ac", "assets/js/app.js?v=29257857ac", "assets/js/timeline.js?v=29257857ac", "assets/js/splash.js?v=29257857ac", "assets/js/tldata.js", "assets/js/tldates.js", "assets/js/flap.js", "assets/vendor/three.module.min.js", "assets/fonts/archivo.woff2", "assets/fonts/archivo-italic.woff2", "assets/hero.webp", "assets/hero-wide.webp", "assets/hero-dark.webp", "assets/hero-wide-dark.webp", "assets/icon-192.png", "content/s00.html?v=29257857ac", "content/s01.html?v=29257857ac", "content/s02.html?v=29257857ac", "content/s03.html?v=29257857ac", "content/s04.html?v=29257857ac", "content/s05.html?v=29257857ac", "content/s06.html?v=29257857ac", "content/s07.html?v=29257857ac", "content/s08.html?v=29257857ac", "content/s09.html?v=29257857ac", "content/s10.html?v=29257857ac", "content/s11.html?v=29257857ac", "content/s12.html?v=29257857ac"];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => Promise.all(PRE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))); });
/* other apps share this address, so only this app's own older caches are removed */
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('panorama-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range')) return;
  const save = res => { if (res.ok && res.status === 200) { const c = res.clone(); e.waitUntil(caches.open(CACHE).then(k => k.put(r, c)).catch(() => {})); } return res; };
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); e.waitUntil(caches.open(CACHE).then(k => k.put('./', c)).catch(() => {})); } return res; }).catch(() => caches.open(CACHE).then(c => c.match('./')).then(m => m || Response.error()))); return;
  }
  e.respondWith(caches.open(CACHE).then(c => c.match(r)).then(m => m || fetch(r).then(save)));
});
