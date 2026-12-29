/* Panorama of the Bible. The build id below changes with every release. */
const V = 'c63b3de6b2', CACHE = 'panorama-' + V, PRE = ["./", "manifest.webmanifest", "assets/app.css?v=c63b3de6b2", "assets/data.js?v=c63b3de6b2", "assets/js/app.js?v=c63b3de6b2", "assets/js/timeline.js?v=c63b3de6b2", "assets/js/splash.js?v=c63b3de6b2", "assets/js/tldata.js", "assets/js/tldates.js", "assets/js/flap.js", "assets/vendor/three.module.min.js", "assets/fonts/archivo.woff2", "assets/fonts/archivo-italic.woff2", "assets/hero.webp", "assets/hero-wide.webp", "assets/hero-dark.webp", "assets/hero-wide-dark.webp", "assets/icon-192.png", "content/s00.html?v=c63b3de6b2", "content/s01.html?v=c63b3de6b2", "content/s02.html?v=c63b3de6b2", "content/s03.html?v=c63b3de6b2", "content/s04.html?v=c63b3de6b2", "content/s05.html?v=c63b3de6b2", "content/s06.html?v=c63b3de6b2", "content/s07.html?v=c63b3de6b2", "content/s08.html?v=c63b3de6b2", "content/s09.html?v=c63b3de6b2", "content/s10.html?v=c63b3de6b2", "content/s11.html?v=c63b3de6b2", "content/s12.html?v=c63b3de6b2"];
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
