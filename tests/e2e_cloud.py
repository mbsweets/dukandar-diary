"""क्लाउड बैकअप (नकली Firebase), नए फ़ोन पर वापस लाना, रोज़ का स्टेटस पोस्टर, ऐप बंद होने पर घंटी (नकली सर्वर), कॉपी की फ़ोटो से खाता।"""
import sys, json
from playwright.sync_api import sync_playwright
BASE = 'http://localhost:8790/index.html'
ok = 0
def check(cond, name):
    global ok
    if not cond: print('FAIL', name); sys.exit(1)
    ok += 1; print('PASS', name)

FIRE = r"""
window.__ddFireMock = (() => {
  const K = '__fs', load = () => JSON.parse(localStorage.getItem(K) || '{}'), save = (d) => localStorage.setItem(K, JSON.stringify(d));
  let clock = Date.now();
  const user = { uid: 'U1', email: 'shop@example.com', displayName: 'Test', getIdToken: async () => 'tok'.repeat(50) };
  const auth = { currentUser: localStorage.getItem('__in') ? user : null, authStateReady: async () => {} };
  const TS = (ms) => ({ ms, toMillis: () => ms });
  return {
    initializeApp: () => ({}), getAuth: () => auth, getFirestore: () => ({}),
    GoogleAuthProvider: class { setCustomParameters() {} },
    signInWithPopup: async () => { auth.currentUser = user; localStorage.setItem('__in', '1'); return { user }; },
    signOut: async () => { auth.currentUser = null; localStorage.removeItem('__in'); },
    collection: (fs, ...p) => p.join('/'), doc: (col, id) => col + '/' + id, serverTimestamp: () => '__ts',
    writeBatch: () => { const ops = []; return { set: (p, v) => ops.push([p, v]), commit: async () => { const d = load(); for (const [p, v] of ops) d[p] = { ...v, u: ++clock }; save(d); } }; },
    Timestamp: { fromMillis: (ms) => TS(ms) }, where: (f, op, v) => ({ w: v.ms }), orderBy: () => ({}), limit: (n) => ({ n }),
    query: (col, w, o, l) => ({ col, from: w.w, n: l.n }),
    getDocs: async (q) => { const d = load(); return { docs: Object.entries(d).filter(([p, v]) => p.startsWith(q.col + '/') && v.u > q.from).sort((a, b) => a[1].u - b[1].u).slice(0, q.n).map(([p, v]) => ({ data: () => ({ ...v, u: TS(v.u) }) })) }; }
  };
})();
window.__ddSrv = async (action, body) => {
  const log = JSON.parse(localStorage.getItem('__srv') || '[]'); log.push({ action, body }); localStorage.setItem('__srv', JSON.stringify(log));
  if (action === 'ping') return { ok: true, vapid: 'BGdAWsg6YTMPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', ai: true };
  if (action === 'scan') return { ok: true, rows: [{ name: 'रमेश यादव', amt: 250, type: 'udhar', date: '', note: '' }, { name: 'सीता देवी', amt: 120.5, type: 'jama', date: '2026-12-08', note: '' }, { name: 'गलत', amt: 5, type: 'udhar' }] };
  return { ok: true };
};
window.Notification = class { constructor(t) {} static get permission() { return 'granted'; } static requestPermission() { return Promise.resolve('granted'); } };
navigator.serviceWorker.getRegistration = async () => ({ pushManager: { getSubscription: async () => window.__sub || null,
  subscribe: async () => (window.__sub = { options: {}, toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/T1', keys: { p256dh: 'p', auth: 'a' } }), unsubscribe: async () => { window.__sub = null; return true; } }) } });
"""

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, locale='hi-IN'); ctx.add_init_script(FIRE)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    main = lambda: pg.inner_text('main')
    pg.goto(BASE); pg.wait_for_selector('[data-act="cloud-restore"]')
    check(pg.locator('[data-act="cloud-restore"]').count() == 1, 'शुरुआत में "पहले से हिसाब है? Google से लॉगिन" बटन')
    pg.click('text=आगे बढ़ें'); pg.click('text=बाद में डालूँगा'); pg.click('a[href="#/setup?s=3"]')
    pg.fill('#sn', 'टेस्ट किराना'); pg.click('button[type=submit]'); pg.click('[data-act="ob-cat"][data-k="kirana"]'); pg.click('[data-act="ob-next"]')
    pg.click('[data-form="ob4"] button[type=submit]'); pg.wait_for_selector('text=तैयार है'); pg.evaluate("location.hash = '#/welcome?s=1'")
    pg.wait_for_selector('text=दुकान की पहचान')
    # कॉपी की फ़ोटो से खाता — बिना लॉगिन
    pg.goto(BASE + '#/scan'); pg.wait_for_selector('main h1')
    check('पहले Google लॉगिन करें' in main(), 'फ़ोटो से खाता: पहले लॉगिन माँगता है')
    # क्लाउड बैकअप चालू
    pg.goto(BASE + '#/more'); pg.wait_for_selector('[data-act="cloud-login"]')
    check('क्लाउड बैकअप बंद है' in main(), 'और → क्लाउड बैकअप बंद कार्ड')
    pg.click('[data-act="cloud-login"]'); pg.wait_for_selector('text=क्लाउड बैकअप चालू ✓')
    check('shop@example.com' in main(), 'लॉगिन ईमेल दिखा')
    fs = json.loads(pg.evaluate("localStorage.getItem('__fs')"))
    check(any(v['s'] == 'kv' and v['i'] == 'settings' and 'टेस्ट किराना' in v['j'] for v in fs.values()), 'दुकान की सेटिंग क्लाउड में गई')
    check(all(k.startswith('users/U1/r/') for k in fs), 'सब कुछ सिर्फ़ users/{uid}/ के अंदर')
    # फ़ोटो से खाता
    pg.goto(BASE + '#/scan'); pg.wait_for_selector('[data-act="scan-pick"]')
    with pg.expect_file_chooser() as fc: pg.click('[data-act="scan-pick"]')
    pg.evaluate("""() => { const c = document.createElement('canvas'); c.width = 800; c.height = 1000; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 800, 1000); x.fillStyle = '#000'; x.font = '40px sans-serif'; x.fillText('रमेश 250', 50, 100); window.__img = c.toDataURL('image/png'); }""")
    import base64
    png = base64.b64decode(pg.evaluate('window.__img').split(',')[1]); open('/tmp/dd_scan.png', 'wb').write(png)
    fc.value.set_files('/tmp/dd_scan.png'); pg.wait_for_selector('[data-act="scan-save"]')
    check(pg.locator('[data-in="scn"]').count() == 3 and 'नया ग्राहक बनेगा' in main(), 'AI ने 3 लाइन पढ़ीं, नए ग्राहक दिखे')
    sent = [x for x in json.loads(pg.evaluate("localStorage.getItem('__srv')")) if x['action'] == 'scan']
    check(len(sent) == 1 and len(sent[0]['body']['img']) > 2000 and sent[0]['body']['tok'], 'फ़ोटो छोटी करके लॉगिन टोकन के साथ गई')
    pg.click('[data-act="scan-on"][data-i="2"]'); pg.fill('[data-in="sca"][data-i="0"]', '300')
    pg.click('[data-act="scan-save"]'); pg.wait_for_selector('text=रमेश यादव')
    check('सीता देवी' in main() and 'गलत' not in main(), '2 ग्राहक खाते में (हटाई लाइन नहीं)')
    pg.goto(BASE + '#/more'); pg.click('[data-act="cloud-sync"]'); pg.wait_for_timeout(600)
    fs = json.loads(pg.evaluate("localStorage.getItem('__fs')"))
    check(sum(1 for v in fs.values() if v['s'] == 'customers') == 2 and sum(1 for v in fs.values() if v['s'] == 'entries') == 2, 'नए ग्राहक और एंट्री क्लाउड में')
    check(any(v['s'] == 'entries' and '"amt":30000' in v['j'] for v in fs.values()), 'ठीक की गई रकम (₹300) क्लाउड में')
    # रोज़ का स्टेटस
    pg.goto(BASE + '#/poster'); pg.wait_for_selector('[data-act="pk-make"]')
    check(pg.locator('[data-act="pk-kind"]').count() == 4 and pg.locator('[data-in="pq"]').count() == 1, 'पोस्टर: सुविचार/त्योहार/रेट/ऑफ़र, आज का सुविचार')
    q1 = pg.input_value('[data-in="pq"]'); pg.click('[data-act="pk-q"][data-d="1"]'); check(pg.input_value('[data-in="pq"]') != q1, 'अगला सुविचार')
    pg.click('[data-act="pk-make"]'); pg.wait_for_function("document.querySelector('#posterprev') && document.querySelector('#posterprev').naturalWidth === 1080", timeout=8000)
    check(True, 'सुविचार पोस्टर बना (1080×1920)'); pg.go_back(); pg.wait_for_timeout(200)
    pg.click('[data-act="pk-kind"][data-k="greet"]'); pg.wait_for_selector('[data-act="pk-fest"]')
    check(pg.locator('[data-act="pk-fest"]').count() >= 3, 'अगले 45 दिन के त्योहार/दिवस: ' + str(pg.locator('[data-act="pk-fest"]').count()))
    pg.click('[data-act="pk-fest"]:has-text("क्रिसमस")'); check('क्रिसमस' in pg.input_value('[data-in="pg"]'), 'क्रिसमस का संदेश अपने-आप')
    pg.click('[data-act="pk-make"]'); pg.wait_for_function("document.querySelector('#posterprev') && document.querySelector('#posterprev').naturalWidth === 1080", timeout=8000)
    check(True, 'त्योहार पोस्टर बना'); pg.go_back(); pg.wait_for_timeout(200)
    pg.goto(BASE + '#/home'); pg.wait_for_selector('[data-act="st-quick"]')
    pg.click('[data-act="st-quick"]'); pg.wait_for_function("document.querySelector('#posterprev') && document.querySelector('#posterprev').naturalWidth === 1080", timeout=8000)
    check(pg.locator('[data-act="pk-send"]').count() == 1, 'होम से एक टैप में आज का स्टेटस + भेजें बटन'); pg.go_back(); pg.wait_for_timeout(200)
    # ऐप बंद होने पर घंटी
    pg.goto(BASE + '#/notify'); pg.wait_for_selector('[data-act="push-on"]')
    check(pg.locator('[data-act="rem-toggle"][data-k="status"]').count() == 1, 'रोज़ के स्टेटस की याद (सूचना पेज में)')
    pg.click('[data-act="push-on"]'); pg.wait_for_selector('[data-act="push-off"]')
    sub = [x for x in json.loads(pg.evaluate("localStorage.getItem('__srv')")) if x['action'] == 'sub'][-1]['body']
    txt = json.dumps(sub, ensure_ascii=False)
    check(sub['sub']['endpoint'].startswith('https://fcm.googleapis.com/') and sub['upto'] and any(d[0] == 'galla' for d in sub['daily']) and any(d[0] == 'status' for d in sub['daily']), 'फ़ोन सर्वर से जुड़ा: याद का समय + रोज़ वाली याद')
    check('रमेश' not in txt and '₹' not in txt and 'गल्ला' not in txt, 'सर्वर को कोई नाम/रकम/संदेश नहीं — सिर्फ़ id और समय')
    pg.click('[data-act="push-off"]'); pg.wait_for_selector('[data-act="push-on"]')
    check(json.loads(pg.evaluate("localStorage.getItem('__srv')"))[-1]['action'] == 'unsub', 'घंटी बंद → सर्वर से हटा')
    dump = pg.evaluate("localStorage.getItem('__fs')")
    # नया फ़ोन: लॉगिन करके वापस
    ctx2 = b.new_context(viewport={'width': 390, 'height': 844}, locale='hi-IN'); ctx2.add_init_script(FIRE)
    ctx2.add_init_script("if (!localStorage.getItem('__fs')) localStorage.setItem('__fs', " + json.dumps(dump) + ");")
    pg2 = ctx2.new_page(); pg2.on('pageerror', lambda e: errs.append(str(e)))
    pg2.goto(BASE); pg2.click('[data-act="cloud-restore"]'); pg2.wait_for_selector('text=टेस्ट किराना', timeout=8000)
    pg2.goto(BASE + '#/khata'); pg2.wait_for_selector('text=रमेश यादव')
    check('सीता देवी' in pg2.inner_text('main'), 'नए फ़ोन पर Google लॉगिन से पूरा हिसाब वापस')
    pg2.goto(BASE + '#/more'); pg2.wait_for_selector('text=क्लाउड बैकअप चालू ✓'); check(True, 'नए फ़ोन पर बैकअप भी चालू')
    # Chrome का डेटा मिटा: वापसी बटन छोड़कर नया सेटअप, फिर बैकअप चालू — पुरानी सेटिंग न बदले
    def fresh():
        c = b.new_context(viewport={'width': 390, 'height': 844}, locale='hi-IN'); c.add_init_script(FIRE)
        c.add_init_script("if (!localStorage.getItem('__fs')) localStorage.setItem('__fs', " + json.dumps(pg2.evaluate("localStorage.getItem('__fs')")) + ");")
        x = c.new_page(); x.on('pageerror', lambda e: errs.append(str(e))); return x
    pg3 = fresh(); pg3.goto(BASE); pg3.click('text=आगे बढ़ें'); pg3.click('text=बाद में डालूँगा')
    check('Google से बैकअप चालू करें' in pg3.inner_text('main') and 'कदम 2 / 5' in pg3.inner_text('main'), 'सेटअप कदम 2: Google बैकअप')
    pg3.click('a[href="#/setup?s=3"]'); pg3.fill('#sn', 'नई दुकान'); pg3.click('button[type=submit]'); pg3.click('[data-act="ob-cat"][data-k="kirana"]'); pg3.click('[data-act="ob-next"]')
    pg3.click('[data-form="ob4"] button[type=submit]'); pg3.wait_for_selector('text=तैयार है')
    pg3.goto(BASE + '#/more'); pg3.click('[data-act="cloud-login"]'); pg3.wait_for_selector('text=क्लाउड बैकअप चालू ✓'); pg3.wait_for_timeout(400)
    fs3 = json.loads(pg3.evaluate("localStorage.getItem('__fs')")); st = [v for v in fs3.values() if v['s'] == 'kv' and v['i'] == 'settings'][0]['j']
    check('टेस्ट किराना' in st and 'नई दुकान' not in st, 'डेटा मिटने के बाद नया सेटअप: क्लाउड की दुकान की सेटिंग नहीं बदली')
    pg3.goto(BASE + '#/khata'); pg3.wait_for_selector('text=रमेश यादव'); check(True, 'पुराने ग्राहक भी वापस आए')
    pg4 = fresh(); pg4.goto(BASE); pg4.click('text=आगे बढ़ें'); pg4.click('text=बाद में डालूँगा'); pg4.click('[data-act="ob-google"]')
    pg4.wait_for_selector('text=टेस्ट किराना', timeout=8000); pg4.goto(BASE + '#/khata'); pg4.wait_for_selector('text=सीता देवी')
    check(True, 'सेटअप के Google कदम से पुराना हिसाब सीधे वापस')
    # दूसरे फ़ोन का बदलाव पहले में
    pg.goto(BASE + '#/more'); pg.click('[data-act="cloud-sync"]'); pg.wait_for_timeout(500)
    pg.click('[data-act="cloud-logout"]'); pg.click('[data-act="confirm-yes"]'); pg.wait_for_selector('text=क्लाउड बैकअप बंद है')
    pg.goto(BASE + '#/khata'); check('रमेश यादव' in main(), 'लॉगआउट के बाद भी फ़ोन का हिसाब सुरक्षित')
    check('हिसाब का बैकअप बंद है' in pg.inner_text('body'), 'बैकअप बंद होने पर खाते पर लाल चेतावनी')
    check(not errs, 'कोई JS एरर नहीं: ' + '; '.join(errs[:3]))
    b.close()
print(f'\nसब ठीक: {ok}')
