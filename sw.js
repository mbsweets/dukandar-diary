// ऑफ़लाइन चलने के लिए ऐप की फ़ाइलें फ़ोन में रखता है। नया वर्शन आने पर CACHE बदलें।
const CACHE = 'dd-v1.9.0';
const FILES = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/native.js', 'js/store.js', 'js/money.js', 'js/ledger.js', 'js/voice.js', 'js/extimport.js', 'js/demo.js', 'js/names.js', 'js/shop.js', 'js/brand.js', 'js/orders.js', 'js/remind.js', 'js/qr.js', 'pay.html', 'js/dist.js', 'js/pstock.js', 'js/report.js', 'js/cloud.js', 'js/logogen.js', 'js/days.js', 'js/gst.js', 'js/milk.js', 'js/insight.js', 'js/plan.js', 'js/print.js', 'js/pro.js', 'js/mbimport.js', 'js/dposter.js', 'js/onboard.js', 'js/billscan.js', 'manifest.webmanifest',
  'fonts/Mukta-400.woff', 'fonts/Mukta-600.woff', 'fonts/Mukta-700.woff', 'fonts/Baloo2-700.woff', 'fonts/Baloo2-800.woff', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/logo.svg', 'icons/favicon-48.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match('index.html'))));
});

// ---------- सूचनाएँ: ऐप बंद हो तब भी (फ़ोन जब जाँचे) ----------
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('dukandar-diary'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const kvGet = (db, k) => new Promise((res) => { try { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result ? q.result.v : null); q.onerror = () => res(null); } catch (e) { res(null); } });
const kvPut = (db, k, v) => new Promise((res) => { try { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put({ k, v }); t.oncomplete = res; t.onerror = res; } catch (e) { res(); } });
async function remindCheck() {
  const db = await idb(), plan = (await kvGet(db, 'plan')) || [], shown = (await kvGet(db, 'shown')) || [], now = Date.now();
  const due = plan.filter((r) => r.at <= now && now - r.at < 6 * 3600e3 && !shown.includes(r.id));
  for (const r of due) await self.registration.showNotification(r.title, { body: r.body, tag: r.id, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: r.url } });
  if (due.length) await kvPut(db, 'shown', [...shown, ...due.map((r) => r.id)].slice(-300));
}
// अपने सर्वर से घंटी: संदेश इसी फ़ोन की याद से (सर्वर के पास सिर्फ़ id और समय होता है)
self.addEventListener('push', (e) => e.waitUntil((async () => {
  let d = null; try { d = e.data ? e.data.json() : null; } catch (x) { d = null; }
  const db = await idb(), plan = (await kvGet(db, 'plan')) || [], shown = (await kvGet(db, 'shown')) || [];
  if (!d || !d.i) {
    await remindCheck();
    if (((await kvGet(db, 'shown')) || []).length !== shown.length) return;
    d = { i: 'dd-' + new Date().toISOString().slice(0, 10), t: 'दुकानदार डायरी', b: 'आपकी याद का समय — देखें', u: '#/notify' };
  }
  if (d.o) {   // ऑनलाइन ऑर्डर: हटाने तक रहे, ज़ोर से कंपन, खुले ऐप को तुरंत बताओ
    await self.registration.showNotification(d.t || 'नया ऑर्डर', { body: d.b || '', tag: 'dd-order', renotify: true, requireInteraction: true, vibrate: [500, 200, 500, 200, 800], icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: d.u || '#/inbox' } });
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    cs.forEach((c) => c.postMessage({ type: 'dd-order' }));
    return;
  }
  const r = plan.find((x) => x.id === d.i), n = r ? { id: r.id, title: r.title, body: r.body, url: r.url } : { id: d.i, title: d.t || 'दुकानदार डायरी', body: d.b || '', url: d.u || '#/notify' };
  await self.registration.showNotification(n.title, { body: n.body, tag: n.id, silent: shown.includes(n.id), icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: n.url } });
  if (!shown.includes(n.id)) await kvPut(db, 'shown', [...shown, n.id].slice(-300));
})()));
self.addEventListener('periodicsync', (e) => { if (e.tag === 'dd-remind') e.waitUntil(remindCheck()); });
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '#/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const c = cs[0];
    if (c) { c.postMessage({ type: 'dd-go', url }); return c.focus(); }
    return self.clients.openWindow('./index.html' + url);
  }));
});
