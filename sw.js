// ऑफ़लाइन चलने के लिए ऐप की फ़ाइलें फ़ोन में रखता है। नया वर्शन आने पर CACHE बदलें।
const CACHE = 'dd-v0.4.0';
const FILES = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/store.js', 'js/money.js', 'js/ledger.js', 'js/voice.js', 'js/demo.js', 'js/names.js', 'js/shop.js', 'js/brand.js', 'js/orders.js', 'manifest.webmanifest',
  'fonts/Mukta-400.woff', 'fonts/Mukta-600.woff', 'fonts/Mukta-700.woff', 'fonts/Baloo2-700.woff', 'fonts/Baloo2-800.woff', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match('index.html'))));
});
