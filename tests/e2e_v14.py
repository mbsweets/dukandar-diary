"""v1.4: ऑर्डर पैसा 3 तरीके, खर्च चिप्स/कहाँ से, रिपोर्ट दिन-वार, Drive बैकअप, आज ख़त्म, ग्राहक पेज UPI"""
import sys, json
from playwright.sync_api import sync_playwright
src = open('tests/e2e_pro.py', encoding='utf-8').read(); MOCK = src.split('MOCK = r"""', 1)[1].split('"""', 1)[0]
BASE = 'http://localhost:8790/index.html'
ok = 0
def check(c, n):
    global ok
    if not c: print('FAIL', n); sys.exit(1)
    ok += 1; print('PASS', n)
SEED = """async () => {
  const d = new Date(), tk = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const data = { kv: [{ k: 'settings', v: { lang: 'hi', mode: 'full', cat: 'sweets', onboarded: true, welcome: 9, wa: false, xsale: true, ordUp: true, shop: { name: 'MB Sweets', phone: '9876500000', vpa: 'mb@upi' }, online: { code: 'abc234', open: true } } }],
    items: [{ id: 'i1', name: 'रसगुल्ला', unit: 'पीस', rate: 1000, per: 1 }],
    orders: [{ id: 'o1', no: 7, cid: null, day: tk, items: [{ id: 'l1', iid: 'i1', name: 'रसगुल्ला', unit: 'पीस', rate: 1000, qty: 10 }], pays: [], at: d.toISOString(), createdAt: d.toISOString() }] };
  const db = await new Promise((res) => { const r = indexedDB.open('dukandar-diary'); r.onsuccess = () => res(r.result); });
  for (const [s, list] of Object.entries(data)) await new Promise((res) => { const t = db.transaction(s, 'readwrite'); for (const o of list) t.objectStore(s).put(o); t.oncomplete = res; });
}"""
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844}, locale='hi-IN'); ctx.add_init_script(MOCK)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('main'); pg.evaluate(SEED); pg.goto(BASE + '#/o/o1'); pg.reload(); pg.wait_for_selector('[data-act="o-pay"]')
    pg.click('[data-act="o-pay"]'); pg.wait_for_selector('form[data-form="opay"]')
    t = pg.inner_text('form[data-form="opay"]')
    check('काउंटर' in t and 'ऊपर गल्ला' in t and 'UPI' in t, 'ऑर्डर पैसा: 3 विकल्प')
    check(pg.locator('input[name=mode][value=cash]').is_checked(), 'पहले से काउंटर चुना')
    pg.check('form[data-form="opay"] input[name=mode][value=up]', force=True); pg.fill('form[data-form="opay"] input[name=amt]', '50'); pg.click('form[data-form="opay"] button[type=submit]'); pg.wait_for_timeout(500)
    check('ऊपर गल्ला' in pg.inner_text('main'), 'जमा में "ऊपर गल्ला" लिखा दिखा')
    pg.goto(BASE + '#/galla'); pg.wait_for_selector('[data-act="exp-add"][data-k="shop"]'); pg.click('[data-act="exp-add"][data-k="shop"]'); pg.wait_for_selector('[data-act="xn-chip"]')
    pg.click('[data-act="xn-chip"][data-v="गैस"]'); check(pg.input_value('#xn') == 'गैस', 'खर्च चिप से "गैस" भरा')
    check(pg.locator('input[name=from][value=upper]').is_checked(), 'MB तरीके में खर्च "ऊपर से"')
    pg.fill('#xa', '120'); pg.click('form[data-form="exp"] button[type=submit]'); pg.wait_for_timeout(400)
    st = pg.evaluate("""async () => { const db = await new Promise((r) => { const q = indexedDB.open('dukandar-diary'); q.onsuccess = () => r(q.result); }); return new Promise((r) => { const q = db.transaction('expenses').objectStore('expenses').getAll(); q.onsuccess = () => r(q.result); }); }""")
    check(st and st[0]['from'] == 'upper' and st[0]['note'] == 'गैस', 'खर्च "ऊपर से" सेव हुआ')
    pg.goto(BASE + '#/report'); pg.wait_for_selector('text=हर दिन की बिक्री'); check('रोज़ औसत' in pg.inner_text('main'), 'रिपोर्ट: दिन-वार बिक्री कार्ड')
    pg.goto(BASE + '#/online'); pg.click('[data-act="cloud-login"]'); pg.wait_for_selector('[data-act="onl-out"]'); pg.click('[data-act="onl-out"]'); pg.wait_for_selector('text=🚫 आज ख़त्म')
    check(True, 'ऑनलाइन: "आज ख़त्म" बटन')
    pg.goto(BASE + '#/more'); pg.wait_for_selector('main')
    check(pg.locator('[data-act="dbk-now"]').count() == 1, 'और: Google Drive बैकअप बटन')
    pg.click('[data-act="dbk-now"]'); pg.wait_for_selector('[data-act="dbk-list"]', timeout=8000)
    log = json.loads(pg.evaluate("localStorage.getItem('__srv') || '[]'")); bk = [x for x in log if x['action'] == 'bk']
    check(bk and json.loads(bk[-1]['body']['data'])['app'] == 'dukandar-diary' and bk[-1]['body']['n'] >= 2, 'Drive बैकअप: पूरा डाटा सर्वर को गया, फिर "वापस लाएँ" दिखा')
    check(not errs, 'कोई JS एरर नहीं: ' + '; '.join(errs[:3]))
    # ग्राहक पेज
    pg2 = ctx.new_page(); e2 = []; pg2.on('pageerror', lambda e: e2.append(str(e)))
    tk = pg2.evaluate("(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })()") if False else None
    def route(rt):
        req = rt.request
        if req.method == 'GET':
            import datetime; t0 = datetime.date.today().isoformat()
            rt.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'shop': {'name': 'MB Sweets', 'phone': '9876500000', 'addr': 'ननौरा', 'note': '', 'open': True, 'home': True, 'pick': True, 'min': 0, 'vpa': 'mb@upi', 'items': [{'n': 'रसगुल्ला', 'r': 1000, 'u': 'पीस', 'p': 1, 'x': ''}, {'n': 'पेड़ा', 'r': 2000, 'u': 'पीस', 'p': 1, 'x': t0}]}}))
        else: rt.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'no': 'AB12', 'total': 2000}))
    pg2.route('https://script.google.com/**', route)
    pg2.goto('http://localhost:8790/order.html?s=abc234'); pg2.wait_for_selector('text=रसगुल्ला')
    check('आज ख़त्म' in pg2.inner_text('main') and pg2.locator('[data-n="पेड़ा"]').count() == 0, 'ग्राहक पेज: पेड़ा "आज ख़त्म", जोड़ नहीं सकते')
    pg2.click('[data-n="रसगुल्ला"]'); pg2.click('[data-n="रसगुल्ला"][data-d="1"]'); pg2.click('#bar .btn'); pg2.wait_for_selector('#fn')
    pg2.fill('#fn', 'सीमा'); pg2.fill('#fp', '9000011111'); pg2.fill('#fa', 'वार्ड 3'); pg2.click('#send'); pg2.wait_for_selector('text=ऑर्डर भेज दिया')
    pg2.wait_for_selector('#upiqr svg', timeout=5000)
    h = pg2.inner_html('main')
    check('upi://pay?pa=mb%40upi' in h and 'am=20.00' in h, 'ग्राहक पेज: UPI से ₹20 भेजने का बटन + QR')
    check(not e2, 'ग्राहक पेज पर कोई एरर नहीं')
    b.close()
print(f'\nसब ठीक: {ok}')
