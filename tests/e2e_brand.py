"""पहचान: स्वागत के कदम, सामान (ग्राम), लोगो मेकर, सिग्नेचर, बिल फ़ोटो के 6 डिज़ाइन, ऊपर वाला गल्ला।
चलाएँ: python3 -m http.server 8790 (repo में) ; python3 tests/e2e_brand.py"""
import sys, base64
from playwright.sync_api import sync_playwright

BASE = 'http://localhost:8790/index.html'
ok = 0
def check(cond, name):
    global ok
    if not cond:
        print('FAIL', name); sys.exit(1)
    ok += 1; print('PASS', name)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, locale='hi-IN')
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    pg.goto(BASE); pg.click('text=आगे बढ़ें')
    pg.fill('#sn', 'MB Sweets'); pg.fill('#so', 'पंकज गुप्ता'); pg.check('input[name=cat][value=sweets]', force=True); pg.click('button[type=submit]')
    pg.wait_for_selector('text=दुकान की पहचान')
    pg.click('a[href="#/logo"]'); pg.wait_for_selector('canvas[data-logo="big"]')
    check(pg.input_value('#lt') == 'MB', 'लोगो के अक्षर नाम से अपने-आप: MB')
    pg.click('[data-act="lg-col"][data-k="blue"]'); pg.click('[data-act="lg-design"][data-k="awning"]'); pg.wait_for_timeout(300)
    check(pg.locator('canvas[data-logo]').count() == 7, 'लोगो के 6 डिज़ाइन + बड़ा नमूना')
    pg.screenshot(path='/tmp/dd_b1_logo.png')
    pg.click('[data-act="lg-save"]'); pg.wait_for_selector('text=दुकान की पहचान'); pg.wait_for_timeout(200)
    check(pg.locator('main img[alt="लोगो"]').count() == 1 and 'कदम 1/3' in pg.inner_text('main'), 'लोगो लगा और वापस पहले कदम पर')
    pg.click('[data-act="sign-open"]'); pg.wait_for_selector('#sigpad')
    bx = pg.locator('#sigpad').bounding_box()
    pg.mouse.move(bx['x'] + 30, bx['y'] + 80); pg.mouse.down()
    for i in range(1, 20): pg.mouse.move(bx['x'] + 30 + i * 14, bx['y'] + 80 + (i % 4) * 12)
    pg.mouse.up(); pg.click('[data-act="sig-save"]'); pg.wait_for_timeout(250)
    check(pg.locator('main img[alt="सिग्नेचर"]').count() == 1, 'उंगली से सिग्नेचर सेव')
    pg.click('[data-act="bill-theme"][data-k="green"]'); pg.click('[data-act="bill-sample"]')
    pg.wait_for_function("document.querySelector('#billprev') && document.querySelector('#billprev').naturalWidth > 0", timeout=8000)
    check(pg.locator('.sheet .theme-sw.on:has-text("हरा")').count() == 1, 'नमूना बिल, चुना डिज़ाइन हरा')
    pg.screenshot(path='/tmp/dd_b2_sample.png')
    pg.go_back(); pg.wait_for_timeout(200)
    check(pg.locator('.sheet').count() == 0, 'बैक से नमूना बंद')

    pg.click('[data-act="wgo"]:has-text("आगे")'); pg.fill('#cs', '2500'); pg.fill('#cu', '10000')
    pg.click('[data-form="cashstart"] button[type=submit]'); pg.wait_for_selector('text=अपना सामान जोड़ें')
    pg.click('[data-act="item-add"]'); pg.wait_for_selector('#in')
    pg.fill('#in', 'काजू'); pg.check('input[name=unit][value=ग्राम]', force=True)
    check('100 ग्राम' in pg.inner_text('[data-ratelbl]'), 'ग्राम चुनने पर दाम 100 ग्राम का')
    pg.fill('#ir', '120'); pg.click('[data-next="1"]'); pg.wait_for_timeout(200)
    check(pg.input_value('#in') == '' and pg.is_checked('input[name=unit][value=ग्राम]'), 'सेव करके अगला: खाली फ़ॉर्म, वही यूनिट')
    pg.fill('#in', 'दूध'); pg.check('input[name=unit][value=लीटर]', force=True); pg.fill('#ir', '60'); pg.click('.sheet button[type=submit]:not([data-next])'); pg.wait_for_timeout(200)
    m = pg.inner_text('main'); check('₹120/100 ग्राम' in m and '₹60/लीटर' in m and '2 सामान जुड़े' in m, 'सामान सूची में यूनिट के साथ')
    pg.click('[data-act="welcome-done"]'); pg.wait_for_selector('text=आज की बिक्री')
    check('दुकान का सेटअप पूरा करें' not in pg.inner_text('main'), 'सेटअप पूरा: होम पर याद नहीं')

    pg.click('a[href="#/billnew"]'); pg.click('.chip:has-text("काजू")')
    check(pg.inner_text('.foot-sticky .big') == '₹120' and '100 ग्राम' in pg.inner_text('.line'), 'काजू पहली बार 100 ग्राम = ₹120')
    pg.click('[data-act="qty"][data-d="1"]'); check(pg.inner_text('.foot-sticky .big') == '₹180', '+ से 150 ग्राम = ₹180')
    pg.click('[data-act="bill-save"]'); pg.wait_for_selector('text=बिल सेव हो गया')
    pg.click('[data-act="bill-photo"]')
    pg.wait_for_function("document.querySelector('#billprev') && document.querySelector('#billprev').naturalWidth > 0", timeout=8000)
    check(pg.locator('[data-act="billimg-send"]').count() == 1, 'असली बिल की फ़ोटो और भेजें बटन')
    with pg.expect_download() as dl:
        pg.click('[data-act="billimg-send"]')
    check(dl.value.suggested_filename == 'bill-1.png', 'शेयर न हो तो फ़ोटो डाउनलोड')
    pg.go_back(); pg.wait_for_timeout(200)

    pg.goto(BASE + '#/galla'); pg.wait_for_selector('[data-form="close"]')
    m = pg.inner_text('main')
    check('पहले एक बार अभी का पैसा' not in m and '₹2,680' in m, 'गल्ला: 2,500 + 180 = ₹2,680 होना चाहिए')
    check('₹10,000' in m, 'ऊपर वाला गल्ला ₹10,000')
    pg.click('[data-act="exp-add"][data-k="up-out"]'); pg.fill('#xa', '4000'); pg.fill('#xn', 'बैंक में जमा'); pg.click('.sheet button[type=submit]'); pg.wait_for_timeout(200)
    m = pg.inner_text('main'); check('₹6,000' in m and '₹2,680' in m, 'ऊपर से निकाला: ₹6,000, काउंटर पर असर नहीं')
    pg.fill('#gc', '2680'); pg.fill('#gm', '2000'); pg.click('[data-form="close"] button[type=submit]'); pg.wait_for_timeout(200)
    check('₹8,000' in pg.inner_text('main'), 'दिन बंद पर ऊपर रखा ₹2,000 जुड़ा: ₹8,000')

    # 6 डिज़ाइन की फ़ोटो फ़ाइल में (देखने के लिए)
    data = pg.evaluate("""async () => { const m = await import('./js/brand.js'); const out = {};
      const bill = { no: 7, at: new Date().toISOString(), pay: 'udhar', lines: [{ name: 'चीनी', qty: 2, unit: 'kg', rate: 4600, per: 1 }, { name: 'सरसों तेल (कच्ची घानी) एक लीटर वाली बोतल', qty: 1, unit: 'लीटर', rate: 17500, per: 1 }, { name: 'काजू', qty: 250, unit: 'ग्राम', rate: 12000, per: 100 }], total: 9200 + 17500 + 30000 };
      const logo = (await import('./js/store.js')).getKV ? null : null;
      for (const t of Object.keys(m.BILL_THEMES)) { const bl = await m.billImage({ bill, theme: t, shop: { name: 'MB Sweets', owner: 'पंकज गुप्ता', phone: '+91 98765 01203', addr: 'ननौरा, दरभंगा', vpa: 'shop@upi' }, cust: { name: 'रमेश कुमार', phone: '+91 98765 43210' }, bal: 82500, logo: document.querySelector('.tabbar') ? JSON.parse('null') : null, sign: null });
        out[t] = await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(bl); }); }
      return out; }""")
    for k, v in data.items():
        open(f'/tmp/dd_bill_{k}.png', 'wb').write(base64.b64decode(v.split(',')[1]))
    check(len(data) == 6, '6 बिल डिज़ाइन की फ़ोटो बनीं')
    check(not errs, 'कोई JavaScript गलती नहीं: ' + '; '.join(errs))
    b.close()
print(f'{ok} checks passed')
