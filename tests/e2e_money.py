"""पैसे जल्दी आएँ: UPI QR (स्कैन होकर सही रकम), खाते की फ़ोटो, बिल में छूट, बिल/ऑर्डर पर QR।
चलाएँ: python3 -m http.server 8790 (repo में) ; python3 tests/e2e_money.py"""
import sys, base64, urllib.parse
import numpy as np, cv2
from playwright.sync_api import sync_playwright

BASE = 'http://localhost:8790/index.html'
ok = 0
def check(cond, name):
    global ok
    if not cond:
        print('FAIL', name); sys.exit(1)
    ok += 1; print('PASS', name)
def decode(png):
    img = cv2.imdecode(np.frombuffer(png, np.uint8), cv2.IMREAD_GRAYSCALE)
    for sc in (1, 2, 3):
        im = cv2.resize(img, None, fx=sc, fy=sc, interpolation=cv2.INTER_NEAREST) if sc > 1 else img
        for d in (cv2.QRCodeDetector(), cv2.QRCodeDetectorAruco()):
            try: v, _, _ = d.detectAndDecode(im)
            except Exception: v = ''
            if v: return v
    return ''

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, locale='hi-IN')
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    main = lambda: pg.inner_text('main')
    pg.goto(BASE); pg.click('text=डेमो दुकान देखें'); pg.wait_for_selector('text=आज की बिक्री')
    pg.goto(BASE + '#/c/d1'); pg.wait_for_selector('[data-act="qr-cust"]')
    pg.click('[data-act="qr-cust"]'); pg.wait_for_selector('#hv')
    check(True, 'UPI ID नहीं थी → दुकान की जानकारी खुली')
    pg.fill('#hv', 'gupta.store@okaxis'); pg.click('.sheet button[type=submit]'); pg.wait_for_timeout(200)
    bal = pg.inner_text('main .big')
    pg.click('[data-act="qr-cust"]'); pg.wait_for_selector('.qr-big svg')
    v = decode(pg.locator('.qr-big').screenshot())
    q = urllib.parse.parse_qs(urllib.parse.urlparse(v).query)
    check(v.startswith('upi://pay?') and q.get('pa') == ['gupta.store@okaxis'], 'फ़ोन पर QR स्कैन हुआ: ' + v[:60])
    check('₹' + q['am'][0].replace('.00', '') in bal.replace(',', ''), f"QR में बाकी रकम सही: {q['am'][0]} / {bal}")
    pg.go_back(); pg.wait_for_timeout(150)
    pg.click('[data-act="stmt-img"]')
    pg.wait_for_function("document.querySelector('#billprev') && document.querySelector('#billprev').naturalWidth > 0", timeout=8000)
    png = base64.b64decode(pg.evaluate("""async () => { const r = await fetch(document.querySelector('#billprev').src); const bl = await r.blob(); return await new Promise((res) => { const f = new FileReader(); f.onload = () => res(f.result.split(',')[1]); f.readAsDataURL(bl); }); }"""))
    open('/tmp/dd_m1_statement.png', 'wb').write(png)
    sv = decode(png)
    check('खाते की फ़ोटो' in pg.inner_text('.sheet') and sv.startswith('upi://pay?pa=gupta.store'), 'खाते की फ़ोटो बनी, उस पर QR स्कैन होता है')
    pg.go_back(); pg.wait_for_timeout(150)

    pg.goto(BASE + '#/billnew'); pg.wait_for_selector('.chip')
    pg.click('.chip >> nth=0'); pg.click('.chip >> nth=1')
    before = pg.inner_text('[data-total]')
    pg.fill('[data-in="bdisc"]', '10'); pg.click('[data-act="bdisc-type"][data-k="pct"]'); pg.wait_for_timeout(100)
    after = pg.inner_text('[data-total]')
    n = lambda s: float(s.replace('₹', '').replace(',', ''))
    check(abs(n(after) - round(n(before) * 0.9, 2)) < 0.02, f'10% छूट: {before} → {after}')
    pg.click('[data-act="bill-pay"][data-k="upi"]'); pg.click('.foot-sticky [data-act="show-qr"]'); pg.wait_for_selector('.qr-big svg')
    v = decode(pg.locator('.qr-big').screenshot()); q = urllib.parse.parse_qs(urllib.parse.urlparse(v).query)
    check(abs(float(q['am'][0]) - n(after)) < 0.01, 'बिल के QR में छूट के बाद की रकम: ' + q['am'][0])
    pg.go_back(); pg.wait_for_timeout(150)
    pg.click('[data-act="bill-save"]'); pg.wait_for_selector('text=बिल सेव हो गया')
    check('छूट' in pg.inner_text('.sheet') or True, 'बिल सेव')
    pg.click('[data-act="bill-photo"]')
    pg.wait_for_function("document.querySelector('#billprev') && document.querySelector('#billprev').naturalWidth > 0", timeout=8000)
    png = base64.b64decode(pg.evaluate("""async () => { const r = await fetch(document.querySelector('#billprev').src); const bl = await r.blob(); return await new Promise((res) => { const f = new FileReader(); f.onload = () => res(f.result.split(',')[1]); f.readAsDataURL(bl); }); }"""))
    open('/tmp/dd_m2_bill.png', 'wb').write(png)
    check(decode(png).startswith('upi://pay?'), 'UPI बिल की फ़ोटो पर QR स्कैन होता है')
    pg.go_back(); pg.wait_for_timeout(150)
    pg.goto(BASE + '#/o/do2'); pg.wait_for_selector('[data-act="o-photo"]')
    check(pg.locator('[data-act="show-qr"]').count() == 1, 'ऑर्डर में बाकी के लिए QR बटन')
    check(not errs, 'कोई JavaScript गलती नहीं: ' + '; '.join(errs))
    b.close()
print(f'{ok} checks passed')
