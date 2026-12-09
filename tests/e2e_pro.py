"""v1.1: ऑनलाइन दुकान + पूरी स्क्रीन वाला ऑर्डर, ग्राहक का ऑर्डर पेज, GST बिल, Excel, PIN, KOT/टेबल, दूध रजिस्टर,
💎 त्योहार की तैयारी, वादे, जन्मदिन पोस्टर, न बिकने वाला माल, बोलकर सवाल, ब्लूटूथ प्रिंट का raster।"""
import sys, json, base64
from playwright.sync_api import sync_playwright
BASE = 'http://localhost:8790/index.html'
ok = 0
def check(cond, name):
    global ok
    if not cond: print('FAIL', name); sys.exit(1)
    ok += 1; print('PASS', name)

MOCK = r"""
window.__ddFireMock = (() => {
  const user = { uid: 'U1', email: 'shop@example.com', displayName: 'T', getIdToken: async () => 'tok'.repeat(50) };
  const auth = { currentUser: localStorage.getItem('__in') ? user : null, authStateReady: async () => {} };
  const TS = (ms) => ({ ms, toMillis: () => ms });
  return { initializeApp: () => ({}), getAuth: () => auth, getFirestore: () => ({}), GoogleAuthProvider: class { setCustomParameters() {} },
    signInWithPopup: async () => { auth.currentUser = user; localStorage.setItem('__in', '1'); return { user }; }, signOut: async () => { auth.currentUser = null; },
    collection: (fs, ...p) => p.join('/'), doc: (c, id) => c + '/' + id, serverTimestamp: () => 0,
    writeBatch: () => ({ set() {}, commit: async () => {} }), Timestamp: { fromMillis: (ms) => TS(ms) }, where: () => ({}), orderBy: () => ({}), limit: () => ({}), query: () => ({}), getDocs: async () => ({ docs: [] }) };
})();
window.__ddSrv = async (action, body) => {
  const log = JSON.parse(localStorage.getItem('__srv') || '[]'); log.push({ action, body }); localStorage.setItem('__srv', JSON.stringify(log));
  if (action === 'ping') return { ok: true, vapid: 'BGdAWsg6YTMPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', ai: true };
  if (action === 'shop') return { ok: true, code: 'abc234' };
  if (action === 'inbox') { if (localStorage.getItem('__ord') !== '1') return { ok: true, list: [] }; localStorage.setItem('__ord', '2');
    return { ok: true, list: [{ id: 'w1', at: Date.now(), name: 'सीमा', phone: '9000011111', mode: 'home', addr: 'वार्ड 3, ननौरा', when: 'आज शाम', note: 'कम मीठा', lines: [{ n: 'रसगुल्ला', q: 10, u: 'पीस', r: 1500, p: 1, a: 15000 }], total: 15000 }] }; }
  return { ok: true };
};
window.Notification = class { constructor() {} static get permission() { return 'granted'; } static requestPermission() { return Promise.resolve('granted'); } };
navigator.serviceWorker.getRegistration = async () => ({ pushManager: { getSubscription: async () => null, subscribe: async () => ({ options: {}, toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/T', keys: { p256dh: 'p', auth: 'a' } }) }) } });
"""
SEED = r"""async () => {
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(11, 0, 0, 0); return d.toISOString(); };
  const md = (() => { const d = new Date(); return String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
  const tk = (() => { const d = new Date(); return d.getFullYear() + '-' + md; })();
  const bills = []; for (let i = 1; i <= 28; i++) bills.push({ id: 'b' + i, no: i, at: day(-i), pay: 'cash', cid: null, lines: [{ iid: 'i1', name: 'रसगुल्ला', unit: 'पीस', rate: 1500, per: 1, qty: 10 }, { iid: 'i2', name: 'चाय', unit: 'पीस', rate: 1000, per: 1, qty: 5 }], total: 20000 });
  const data = {
    kv: [{ k: 'settings', v: { lang: 'hi', mode: 'full', cat: 'restaurant', onboarded: true, welcome: 9, since: day(-60), wa: false, billTheme: 'maroon', cash: { day: tk, start: 100000, upper: 0 }, shop: { name: 'टेस्ट ढाबा', owner: '', phone: '9876543210', vpa: 'test@upi', addr: 'ननौरा', fssai: '' } } }],
    items: [{ id: 'i1', name: 'रसगुल्ला', unit: 'पीस', rate: 1500, per: 1, createdAt: day(-60), stk: { base: 400, at: day(-40) } }, { id: 'i2', name: 'चाय', unit: 'पीस', rate: 1000, per: 1, createdAt: day(-60) },
      { id: 'i3', name: 'काजू कतली', unit: 'kg', rate: 90000, per: 1, createdAt: day(-60), stk: { base: 5, at: day(-40) } }, { id: 'i4', name: 'दूध', unit: 'लीटर', rate: 6000, per: 1, createdAt: day(-60) }],
    bills,
    customers: [{ id: 'c1', name: 'राम कुमार', phone: '9123456789', bday: md, promise: { day: tk, amt: 20000, at: day(-3) }, createdAt: day(-90) }],
    entries: [{ id: 'e1', cid: 'c1', kind: 'udhar', amt: 50000, note: 'पुराना', at: day(-40), createdAt: day(-40) }]
  };
  const db = await new Promise((res, rej) => { const r = indexedDB.open('dukandar-diary'); r.onsuccess = () => res(r.result); r.onerror = rej; });
  for (const [s, list] of Object.entries(data)) await new Promise((res, rej) => { const t = db.transaction(s, 'readwrite'); for (const o of list) t.objectStore(s).put(o); t.oncomplete = res; t.onerror = rej; });
  db.close();
}"""
READ = """async (s) => { const db = await new Promise((res) => { const r = indexedDB.open('dukandar-diary'); r.onsuccess = () => res(r.result); }); const out = await new Promise((res) => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => res(q.result); }); db.close(); return out; }"""

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, locale='hi-IN', accept_downloads=True); ctx.add_init_script(MOCK)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and 'speech' not in m.text.lower() and errs.append(m.text))
    main = lambda: pg.inner_text('main')
    pg.goto(BASE); pg.wait_for_selector('[data-act="cloud-restore"]'); pg.evaluate(SEED); pg.reload(); pg.wait_for_selector('text=टेस्ट ढाबा')
    pg.goto(BASE + '#/home'); pg.wait_for_selector('[data-act="ask"]')
    h = main()
    check('जन्मदिन' in h and '[data-act="bday-poster"]' and pg.locator('[data-act="bday-poster"]').count() == 1, '💎 होम: आज ग्राहक का जन्मदिन — पोस्टर भेजें')
    check('वादा' in h, '💎 होम: आज का पैसे का वादा')
    check('आज की सलाह' in h and 'काजू कतली' in h and 'रसगुल्ला' in h, 'सलाह: सबसे ज़्यादा बिका + 15 दिन से नहीं बिका')
    pg.screenshot(path='/tmp/dd_p1_home.png', full_page=True)
    # 🎙 बोलकर सवाल (लिखकर)
    pg.click('[data-act="ask"]'); pg.wait_for_selector('form[data-form="ask"]')
    pg.fill('form[data-form="ask"] input[name=q]', 'कल कितना बिका?'); pg.click('form[data-form="ask"] button[type=submit]'); pg.wait_for_selector('[data-ans]')
    check('₹200' in pg.inner_text('[data-ans]') and 'बिल' in pg.inner_text('[data-ans]'), '💎 बोलकर सवाल: कल की बिक्री ₹200 — ' + pg.inner_text('[data-ans]')[:40])
    pg.click('[data-act="ask-q"]:has-text("कुल उधार")'); pg.wait_for_timeout(150)
    check('₹500' in pg.inner_text('[data-ans]'), '💎 बोलकर सवाल: कुल उधार ₹500')
    pg.fill('form[data-form="ask"] input[name=q]', 'राम का कितना बाकी है'); pg.click('form[data-form="ask"] button[type=submit]'); pg.wait_for_timeout(150)
    check('राम कुमार' in pg.inner_text('[data-ans]'), '💎 बोलकर सवाल: ग्राहक का बाकी नाम से')
    pg.click('.sheet [data-act="sheet-close"]'); pg.wait_for_timeout(200)
    # 🎂 जन्मदिन पोस्टर
    pg.click('[data-act="bday-poster"]'); pg.wait_for_function("document.querySelector('#posterprev') && document.querySelector('#posterprev').naturalWidth === 1080", timeout=8000)
    check(pg.locator('[data-act="pk-send"]').count() == 1, '💎 जन्मदिन पोस्टर बना (1080×1920) + भेजें बटन'); pg.go_back(); pg.wait_for_timeout(200)
    # 🤝 वादे
    pg.goto(BASE + '#/promises'); pg.wait_for_selector('main h1')
    check('राम कुमार' in main() and 'आज' in main(), '💎 वादों की सूची: आज वाला वादा')
    pg.goto(BASE + '#/c/c1'); pg.wait_for_selector('[data-act="promise-wa"]')
    check('वादा' in main(), '💎 ग्राहक के पन्ने पर वादा + याद दिलाएँ')
    # 🎆 त्योहार
    pg.goto(BASE + '#/fest'); pg.wait_for_selector('main h1')
    f = main(); check('रसगुल्ला' in f and 'चाय' in f and pg.locator('[data-act="fest-share"]').count() == 1, '💎 त्योहार की तैयारी: रोज़ की बिक्री से अंदाज़ा + सूची भेजें')
    # 📦 न बिकने वाला माल
    pg.goto(BASE + '#/stock'); pg.wait_for_selector('[data-act="slow-poster"]')
    pg.click('[data-act="slow-poster"]'); pg.wait_for_selector('[data-in="pt"]')
    check('काजू कतली' in pg.input_value('[data-in="pt"]'), '💎 न बिकने वाला माल → ऑफ़र पोस्टर पहले से भरा')
    # GST
    pg.goto(BASE + '#/more'); pg.click('[data-act="gst-open"]'); pg.wait_for_selector('form[data-form="gst"]')
    pg.check('form[data-form="gst"] input[name=on]'); pg.fill('#gn', '10ABCDE1234F1Y5'); pg.click('form[data-form="gst"] button[type=submit]'); pg.wait_for_timeout(150)
    check('सही' in pg.inner_text('.sheet [data-err]'), 'ग़लत GSTIN मना')
    pg.fill('#gn', '10abcde1234f1z5'); pg.click('form[data-form="gst"] button[type=submit]'); pg.wait_for_timeout(300)
    pg.goto(BASE + '#/items'); pg.click('[data-act="item-open"][data-id="i1"]'); pg.wait_for_selector('input[name=gst][value="5"]', state='attached')
    pg.click('.sheet label:has(input[name=gst][value="5"])'); pg.fill('#ihsn', '2106'); pg.click('form[data-form="item"] button[type=submit]:not([data-next])'); pg.wait_for_timeout(300)
    pg.goto(BASE + '#/billnew'); pg.fill('[data-in="bq"]', 'रसगु'); pg.click('[data-act="bill-add"][data-id="i1"]'); pg.wait_for_timeout(150)
    for _ in range(6): pg.click('[data-act="qty"][data-i="0"][data-d="1"]')
    bt = pg.inner_text('body'); check('GST (दाम में शामिल): ₹5' in bt and '₹105' in bt, 'नए बिल में GST दिखा (7 × ₹15 = ₹105 में ₹5 शामिल)')
    pg.click('[data-act="bill-save"]'); pg.wait_for_selector('.sheet [data-act="bill-photo"]')
    bl = [x for x in pg.evaluate(READ, 'bills') if x.get('gst')]
    check(len(bl) == 1 and bl[0]['gst']['tax'] == 500 and bl[0]['total'] == 10500 and bl[0]['lines'][0]['hsn'] == '2106', 'बिल में GST सेव: कर ₹5, कुल ₹105, HSN')
    pg.click('.sheet [data-act="bill-photo"]'); pg.wait_for_function("document.querySelector('#billprev') && document.querySelector('#billprev').naturalWidth > 0", timeout=8000)
    check(True, 'GST बिल की फ़ोटो बनी'); pg.go_back(); pg.wait_for_timeout(200)
    pg.goto(BASE + '#/report'); pg.wait_for_selector('main h1')
    check('GST सार' in main() and '5%' in main(), 'रिपोर्ट में GST सार (5%)')
    # Excel
    pg.goto(BASE + '#/more'); pg.click('[data-act="excel-open"]'); pg.wait_for_selector('[data-act="excel-dl"]')
    with pg.expect_download() as dl: pg.click('[data-act="excel-dl"][data-k="bills"]')
    txt = open(dl.value.path(), encoding='utf-8').read()
    check(txt.startswith('﻿') and 'रसगुल्ला' in txt and '105.00' in txt, 'Excel (CSV): हिंदी के साथ, बिल की रकम')
    with pg.expect_download() as dl2: pg.click('[data-act="excel-dl"][data-k="gst"]')
    g = open(dl2.value.path(), encoding='utf-8').read()
    check('10ABCDE1234F1Z5' in g and '2.50' in g, 'GST फ़ाइल: GSTIN + CGST ₹2.50')
    pg.click('.sheet-bg', position={'x': 10, 'y': 10}); pg.wait_for_timeout(200)
    # टेबल / KOT
    pg.goto(BASE + '#/bill'); pg.wait_for_selector('.tbl-grid')
    pg.click('[data-act="tbl-open"][data-t="3"]'); pg.wait_for_selector('[data-in="bq"]')
    pg.fill('[data-in="bq"]', 'चाय'); pg.click('[data-act="bill-add"][data-id="i2"]'); pg.click('[data-act="qty"][data-i="0"][data-d="1"]'); pg.wait_for_timeout(100)
    pg.click('[data-act="kot"]'); pg.wait_for_function("document.querySelector('#kotprev') && document.querySelector('#kotprev').naturalWidth === 576", timeout=6000)
    check(True, 'KOT पर्ची बनी (टेबल 3, चाय × 2)'); pg.go_back(); pg.wait_for_timeout(200)
    pg.click('[data-act="kot"]'); pg.wait_for_timeout(200)
    check('कोई नया सामान नहीं' in pg.inner_text('body'), 'दोबारा KOT: सिर्फ़ नया सामान जाता है')
    pg.click('[data-act="tbl-hold"]'); pg.wait_for_selector('.tbl-grid')
    check(pg.locator('.tbl.on').count() == 1 and '₹20' in pg.inner_text('.tbl.on'), 'टेबल 3 चालू (₹20) — बिल बाद में')
    pg.click('[data-act="tbl-open"][data-t="3"]'); pg.wait_for_selector('[data-act="bill-save"]')
    pg.click('[data-act="bill-save"]'); pg.wait_for_selector('.sheet [data-act="bill-photo"]'); pg.go_back(); pg.wait_for_timeout(200)
    pg.goto(BASE + '#/bill'); pg.wait_for_selector('.tbl-grid')
    check(pg.locator('.tbl.on').count() == 0, 'बिल बनते ही टेबल ख़ाली')
    # दूध रजिस्टर
    pg.goto(BASE + '#/milk'); pg.click('[data-act="milk-add"]'); pg.wait_for_selector('form[data-form="milkc"]')
    pg.fill('#mn', 'शर्मा जी'); pg.fill('#ma', '1'); pg.fill('#mpm', '0.5'); pg.fill('#mr', '60'); pg.click('form[data-form="milkc"] button[type=submit]'); pg.wait_for_selector('[data-act="milk-off"]')
    bt = pg.inner_text('body'); check('शर्मा जी' in bt and 'सुबह 1 L · शाम 0.5 L' in bt, 'दूध: ग्राहक जुड़ा, आज सुबह 1 + शाम 0.5 लीटर')
    pg.click('[data-act="milk-off"]'); pg.wait_for_timeout(200)
    check('छुट्टी ✓' in pg.inner_text('body'), 'दूध: आज छुट्टी')
    pg.click('[data-act="milk-off"]'); pg.wait_for_timeout(200)
    pg.click('a:has-text("महीने का बिल")'); pg.wait_for_selector('[data-act="milk-bill"]')
    check('₹90' in pg.inner_text('body'), 'महीने का दूध: ₹90 (1.5 L × ₹60)')
    pg.click('[data-act="milk-bill"]'); pg.wait_for_timeout(300)
    check('खाते में' in pg.inner_text('body') and any(e.get('milk') and e['amt'] == 9000 for e in pg.evaluate(READ, 'entries')), 'दूध का बिल उधार खाते में जुड़ा')
    # ऑनलाइन दुकान
    pg.goto(BASE + '#/online'); pg.click('[data-act="cloud-login"]'); pg.wait_for_selector('[data-act="onl-start"]')
    pg.click('[data-act="onl-start"]'); pg.wait_for_selector('.qr-big svg')
    check('order.html?s=abc234' in main(), 'ऑनलाइन दुकान: लिंक + QR बना')
    shop = [x for x in json.loads(pg.evaluate("localStorage.getItem('__srv')")) if x['action'] == 'shop'][-1]['body']['data']
    check(len(shop['items']) == 4 and 'cost' not in json.dumps(shop) and 'stk' not in json.dumps(shop), 'सर्वर पर सिर्फ़ नाम-दाम गया (ख़रीद दाम/स्टॉक नहीं)')
    pg.click('[data-act="onl-item"][data-id="i3"]'); pg.wait_for_timeout(4800)
    shop2 = [x for x in json.loads(pg.evaluate("localStorage.getItem('__srv')")) if x['action'] == 'shop'][-1]['body']['data']
    check(len(shop2['items']) == 3, 'सामान ऑनलाइन से हटाया → सूची अपने-आप अपडेट')
    pg.evaluate("localStorage.setItem('__ord', '1')"); pg.goto(BASE + '#/inbox'); pg.click('[data-act="inbox-pull"]'); pg.wait_for_selector('text=सीमा')
    acks = [x for x in json.loads(pg.evaluate("localStorage.getItem('__srv')")) if x['action'] == 'ack']
    check(len(acks) == 1 and acks[0]['body']['ids'] == ['w1'], 'ऑर्डर फ़ोन में आया → सर्वर को बताया (वहाँ से मिटेगा)')
    pg.goto(BASE + '#/home'); pg.wait_for_selector('#oa .oa')
    oa = pg.inner_text('#oa')
    check('नया ऑनलाइन ऑर्डर' in oa and '₹150' in oa and 'वार्ड 3' in oa and 'कम मीठा' in oa, '🔔 पूरी स्क्रीन पर नया ऑर्डर: रकम, पता, नोट')
    pg.screenshot(path='/tmp/dd_p2_alert.png')
    pg.click('[data-act="oin-later"]'); pg.wait_for_timeout(200)
    check(pg.locator('#oa .oa').count() == 0, '5 मिनट बाद — स्क्रीन हटी')
    pg.goto(BASE + '#/inbox'); pg.click('[data-act="oin-ok"]'); pg.wait_for_timeout(400)
    od = [o for o in pg.evaluate(READ, 'orders') if o.get('src') == 'web']
    cs = [c for c in pg.evaluate(READ, 'customers') if c.get('phone') == '9000011111']
    check(len(od) == 1 and od[0]['items'][0]['iid'] == 'i1' and 'वार्ड 3' in od[0]['note'] and len(cs) == 1, 'मंज़ूर → ऑर्डर/बुकिंग में + नया ग्राहक (फ़ोन के साथ)')
    # सप्लायर (वितरक का कोड)
    pg.goto(BASE + '#/sup'); pg.click('[data-act="sup-add"]'); pg.wait_for_selector('#sd2')
    pg.fill('#sn2', 'अमृत डेयरी'); pg.fill('#sd2', 'XY12'); pg.click('form[data-form="sup"] button[type=submit]'); pg.wait_for_timeout(150)
    check('6 अक्षर' in pg.inner_text('.sheet [data-err]'), 'ग़लत वितरक कोड मना')
    pg.fill('#sd2', 'xyz234'); pg.click('form[data-form="sup"] button[type=submit]'); pg.wait_for_timeout(300)
    sid = [x for x in pg.evaluate(READ, 'suppliers')][0]['id']
    pg.goto(BASE + '#/s/' + sid); pg.wait_for_selector('a:has-text("माल मँगाएँ")')
    check('order.html?s=xyz234' in pg.get_attribute('a:has-text("माल मँगाएँ")', 'href'), 'सप्लायर से सीधा "माल मँगाएँ" (वितरक का पेज)')
    # ब्लूटूथ raster
    r = pg.evaluate("""async () => { const m = await import('./js/print.js'); const c = document.createElement('canvas'); c.width = 200; c.height = 100; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 200, 100); x.fillStyle = '#000'; x.fillRect(0, 0, 100, 100); const d = m.raster(c, 384); return [Array.from(d.slice(0, 10)), d.length]; }""")
    check(r[0][:5] == [0x1b, 0x40, 0x1d, 0x76, 0x30] and r[0][6] == 48 and r[1] > 48 * 190, 'ब्लूटूथ प्रिंट: 58mm ESC/POS फ़ोटो-बाइट सही')
    # PIN
    pg.goto(BASE + '#/more'); pg.click('[data-act="pin-open"]'); pg.wait_for_selector('#p1')
    pg.fill('#p1', '1234'); pg.fill('#p2', '1234'); pg.click('form[data-form="pin"] button[type=submit]'); pg.wait_for_timeout(300)
    pg.reload(); pg.wait_for_selector('.pin-pad')
    check('टेस्ट ढाबा' in main() and 'उधार' not in main(), 'PIN ताला: खोलते ही PIN, हिसाब छिपा')
    for k in '1235': pg.click(f'[data-act="pin-key"][data-k="{k}"]')
    pg.wait_for_timeout(300); check('ग़लत PIN' in main(), 'ग़लत PIN पर नहीं खुला')
    for k in '1234': pg.click(f'[data-act="pin-key"][data-k="{k}"]')
    pg.wait_for_timeout(500); check(pg.locator('.pin-pad').count() == 0 and pg.locator('[data-act="pin-open"]').count() == 1, 'सही PIN से खुला (वहीं जहाँ थे)')
    check(not errs, 'कोई JS एरर नहीं: ' + '; '.join(errs[:3]))
    # ग्राहक का ऑर्डर पेज (सर्वर नकली)
    pg2 = ctx.new_page(); e2 = []; pg2.on('pageerror', lambda e: e2.append(str(e)))
    posted = []
    def route(rt):
        req = rt.request
        if req.method == 'GET': rt.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'shop': {'name': 'टेस्ट ढाबा', 'phone': '9876543210', 'addr': 'ननौरा', 'note': '₹300 से ऊपर फ़्री डिलीवरी', 'open': True, 'dist': False, 'home': True, 'pick': True, 'min': 0, 'items': [{'n': 'रसगुल्ला', 'r': 1500, 'u': 'पीस', 'p': 1, 'g': ''}, {'n': 'काजू', 'r': 10000, 'u': 'ग्राम', 'p': 100, 'g': ''}]}}))
        else: posted.append(json.loads(req.post_data)); rt.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'no': 'AB12', 'total': 23000}))
    pg2.route('https://script.google.com/**', route)
    pg2.goto('http://localhost:8790/order.html?s=abc234'); pg2.wait_for_selector('text=रसगुल्ला')
    pg2.click('[data-n="रसगुल्ला"]'); pg2.click('[data-n="रसगुल्ला"][data-d="1"]'); pg2.click('[data-n="काजू"]'); pg2.click('[data-n="काजू"][data-d="1"]')
    check('₹230' in pg2.inner_text('#bar'), 'ग्राहक पेज: 2 रसगुल्ला + 200 ग्राम काजू = ₹230')
    pg2.click('#bar .btn'); pg2.wait_for_selector('#fn')
    pg2.fill('#fn', 'सीमा'); pg2.fill('#fp', '12345'); pg2.click('#send'); pg2.wait_for_selector('.err')
    check('मोबाइल' in pg2.inner_text('.err'), 'ग्राहक पेज: ग़लत नंबर पर रोका')
    pg2.fill('#fp', '9000011111'); pg2.fill('#fa', 'वार्ड 3'); pg2.click('#send'); pg2.wait_for_selector('text=ऑर्डर भेज दिया')
    check(posted and posted[-1]['o']['lines'] == [{'n': 'रसगुल्ला', 'q': 2}, {'n': 'काजू', 'q': 200}] and posted[-1]['code'] == 'abc234', 'ग्राहक का ऑर्डर सर्वर को गया (सिर्फ़ नाम + मात्रा)')
    pg2.screenshot(path='/tmp/dd_p3_order.png')
    check(not e2, 'ग्राहक पेज पर कोई एरर नहीं')
    b.close()
print(f'\nसब ठीक: {ok}')

# वितरक मोड: दुकान का ऑनलाइन ऑर्डर मंज़ूर → उस दुकान की कल की लाइन में
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844}); ctx.add_init_script(MOCK)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('[data-act="cloud-restore"]')
    pg.evaluate("""async () => {
      const d = new Date(); const tk = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const data = { kv: [{ k: 'settings', v: { lang: 'hi', mode: 'dist', cat: 'dist', onboarded: true, welcome: 9, wa: false, cos: [{ id: 'co1', name: 'अमृत', pack: 'bag' }], shop: { name: 'गुप्ता एजेंसी', phone: '9876500000' } } },
        { k: 'oin', v: [{ id: 'w9', at: Date.now(), name: 'शिव किराना', phone: '9000022222', mode: 'home', addr: 'दुकान पर', when: 'कल सुबह', note: '', lines: [{ n: 'अमृत दूध', q: 20, u: 'लीटर', r: 5600, p: 1, a: 112000 }, { n: 'पनीर', q: 2, u: 'kg', r: 36000, p: 1, a: 72000 }], total: 184000 }] }],
        items: [{ id: 'm1', name: 'अमृत दूध', unit: 'लीटर', rate: 5600, per: 1, co: 'co1' }] };
      const db = await new Promise((res) => { const r = indexedDB.open('dukandar-diary'); r.onsuccess = () => res(r.result); });
      for (const [s, list] of Object.entries(data)) await new Promise((res) => { const t = db.transaction(s, 'readwrite'); for (const o of list) t.objectStore(s).put(o); t.oncomplete = res; });
      db.close(); }""")
    pg.reload(); pg.wait_for_selector('#oa .oa')
    check('₹1,840' in pg.inner_text('#oa'), 'वितरक: दुकान का ऑर्डर पूरी स्क्रीन पर')
    pg.click('[data-act="oin-ok"]'); pg.wait_for_timeout(500)
    rows = pg.evaluate(READ, 'drows'); cs = pg.evaluate(READ, 'customers')
    import datetime
    tm = (datetime.date.today() + datetime.timedelta(days=1)).isoformat()
    check(len(rows) == 1 and rows[0]['day'] == tm and rows[0]['q'] == {'m1': 20} and rows[0]['sp'][0]['name'] == 'पनीर' and cs[0]['phone'] == '9000022222' and cs[0]['cycle'] == 'day', 'वितरक: मंज़ूर → नई दुकान + कल की लाइन (दूध 20 L + पनीर ख़ास सामान)')
    check(not errs, 'वितरक मोड में कोई एरर नहीं')
    b.close()
print(f'\nकुल ठीक: {ok}')
