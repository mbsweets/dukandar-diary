"""रिपोर्ट, स्टेटस पोस्टर (रेट लिस्ट/ऑफ़र), ग्राहक पॉइंट (कमाना + छूट), प्लान पेज।"""
import sys, base64
from playwright.sync_api import sync_playwright
BASE = 'http://localhost:8790/index.html'
ok = 0
def check(cond, name):
    global ok
    if not cond: print('FAIL', name); sys.exit(1)
    ok += 1; print('PASS', name)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 390, 'height': 844}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    main = lambda: pg.inner_text('main')
    pg.goto(BASE); pg.click('text=डेमो दुकान देखें'); pg.wait_for_selector('text=आज की बिक्री')
    pg.goto(BASE + '#/report'); pg.wait_for_selector('main svg rect', state='attached')
    n = pg.evaluate("new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate()")
    check(pg.locator('main svg rect').count() == n and 'कुल बिक्री' in main() and 'सबसे ज़्यादा बिकने वाला सामान' in main(), f'रिपोर्ट: {n} दिन का चार्ट, सबसे ज़्यादा बिकने वाला सामान')
    pg.screenshot(path='/tmp/dd_x1_report.png', full_page=True)
    pg.goto(BASE + '#/poster'); pg.wait_for_selector('[data-act="pk-make"]')
    pg.click('[data-act="pk-kind"][data-k="rate"]'); pg.wait_for_timeout(100)
    check(pg.locator('.chip.on').count() >= 6, 'रेट लिस्ट के लिए सामान पहले से चुने')
    pg.click('[data-act="pk-make"]'); pg.wait_for_function("document.querySelector('#posterprev') && document.querySelector('#posterprev').naturalWidth === 1080", timeout=8000)
    def save(fn):
        d = pg.evaluate("""async () => { const r = await fetch(document.querySelector('#posterprev').src); const bl = await r.blob(); return await new Promise((res) => { const f = new FileReader(); f.onload = () => res(f.result.split(',')[1]); f.readAsDataURL(bl); }); }""")
        open(fn, 'wb').write(base64.b64decode(d))
    save('/tmp/dd_x2_rate.png'); check(True, 'रेट लिस्ट पोस्टर बना (1080×1920)')
    pg.go_back(); pg.wait_for_timeout(150)
    pg.click('[data-act="pk-kind"][data-k="offer"]'); pg.fill('[data-in="pt"]', 'दिवाली धमाका ऑफ़र'); pg.fill('[data-in="ps"]', '₹500 की ख़रीद पर 1 kg चीनी मुफ़्त'); pg.fill('[data-in="pv"]', '31 दिसंबर तक')
    pg.click('[data-act="bill-theme"][data-k="saffron"]'); pg.click('[data-act="pk-make"]')
    pg.wait_for_function("document.querySelector('#posterprev') && document.querySelector('#posterprev').naturalWidth === 1080", timeout=8000)
    save('/tmp/dd_x3_offer.png'); check(True, 'ऑफ़र पोस्टर बना'); pg.go_back(); pg.wait_for_timeout(150)

    pg.goto(BASE + '#/more'); pg.click('[data-act="loyal-open"]'); pg.wait_for_selector('#lp')
    pg.click('.sheet label:has-text("चालू")'); pg.fill('#lm', '5'); pg.click('.sheet button[type=submit]'); pg.wait_for_timeout(150)
    def bill(redeem=False):
        pg.goto(BASE + '#/billnew'); pg.wait_for_selector('[data-in="bcq"]')
        pg.fill('[data-in="bcq"]', 'रमेश'); pg.click('[data-act="bill-cust"] >> nth=0'); pg.wait_for_timeout(100)
        pg.fill('[data-in="bq"]', '300'); pg.click('[data-act="bill-amt"]'); pg.wait_for_timeout(100)
        if redeem: return
        pg.click('[data-act="bill-save"]'); pg.wait_for_selector('text=बिल सेव हो गया'); pg.go_back(); pg.wait_for_timeout(150)
    bill(); bill(); bill(True)
    check('6 पॉइंट' in main() and pg.locator('[data-act="redeem"]').count() == 1, 'नकद बिल पर भी ग्राहक: 2 × ₹300 → 6 पॉइंट, छूट का बटन')
    pg.click('[data-act="redeem"]'); pg.wait_for_timeout(100)
    check(pg.inner_text('[data-total]') == '₹294', '6 पॉइंट = ₹6 छूट → ₹294')
    pg.click('[data-act="bill-save"]'); pg.wait_for_selector('text=बिल सेव हो गया'); pg.go_back(); pg.wait_for_timeout(150)
    pg.goto(BASE + '#/c/d1'); pg.wait_for_timeout(150)
    check('⭐ 2 पॉइंट' in main(), 'छूट के बाद बचे: 6 + 2 − 6 = 2 पॉइंट')
    pg.goto(BASE + '#/plan'); pg.wait_for_timeout(150)
    check('लॉन्च ऑफ़र' in main() and '₹99' in main() and 'हमेशा आपका' in main(), 'प्लान पेज: मुफ़्त/Pro, लॉन्च ऑफ़र, वादा')
    check(not errs, 'कोई गलती नहीं: ' + '; '.join(errs)); b.close()
print(f'{ok} checks passed')
