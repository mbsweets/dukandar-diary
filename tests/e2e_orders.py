"""ऑर्डर / बुकिंग, सप्लायर, कैटेगरी: अलग-अलग तारीख़, एडवांस, दिया ✓, उधार खाते में, रद्द + पैसा वापस, गल्ला मिलान, डेमो।
चलाएँ: python3 -m http.server 8790 (repo में) ; python3 tests/e2e_orders.py"""
import sys, datetime
from playwright.sync_api import sync_playwright

BASE = 'http://localhost:8790/index.html'
ok = 0
def check(cond, name):
    global ok
    if not cond:
        print('FAIL', name); sys.exit(1)
    ok += 1; print('PASS', name)
day = lambda n: (datetime.date.today() + datetime.timedelta(days=n)).isoformat()

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, locale='hi-IN')
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    main = lambda: pg.inner_text('main')
    pg.goto(BASE); pg.click('text=आगे बढ़ें'); pg.click('text=बाद में डालूँगा'); pg.click('a[href="#/setup?s=3"]')
    pg.fill('#sn', 'MB Sweets'); pg.click('button[type=submit]'); pg.click('[data-act="ob-cat"][data-k="sweets"]'); pg.click('[data-act="ob-next"]')
    pg.click('[data-form="ob4"] button[type=submit]'); pg.wait_for_selector('text=तैयार है'); pg.evaluate("location.hash = '#/welcome?s=1'")
    pg.wait_for_selector('text=दुकान की पहचान'); pg.click('[data-act="wgo"]:has-text("आगे")')
    pg.fill('#cs', '1000'); pg.click('[data-form="cashstart"] button[type=submit]'); pg.wait_for_selector('text=अपना सामान जोड़ें')
    check(pg.locator('[data-act="starter"]').count() >= 10 and 'रसगुल्ला' in main(), 'मिठाई कैटेगरी के तैयार सामान')
    pg.click('[data-act="starter"][data-n="रसगुल्ला"]'); pg.wait_for_selector('#ir')
    check(pg.input_value('#in') == 'रसगुल्ला' and pg.is_checked('input[name=unit][value=पीस]') and pg.locator('input[name=unit][value=प्लेट]').count() == 1, 'नाम-यूनिट भरा, मिठाई में प्लेट यूनिट भी')
    pg.fill('#ir', '15'); pg.click('.sheet button[type=submit]:not([data-next])'); pg.wait_for_timeout(150)
    pg.click('[data-act="starter"][data-n="बूंदी"]'); pg.fill('#ir', '160'); pg.click('.sheet button[type=submit]:not([data-next])'); pg.wait_for_timeout(150)
    check('रसगुल्ला' not in pg.inner_text('.chips') and '2 सामान जुड़े' in main(), 'जुड़ा सामान तैयार सूची से हटा')
    pg.click('[data-act="welcome-done"]'); pg.wait_for_selector('text=आज की बिक्री')
    check(pg.locator('a.tab').count() == 6 and pg.locator('a.tab:has-text("ऑर्डर")').count() == 1, '6 टैब, ऑर्डर टैब')

    pg.click('a.tab:has-text("ऑर्डर")'); pg.wait_for_selector('.fab')
    check('मिठाई का ऑर्डर' in main(), 'कैटेगरी के हिसाब से ऑर्डर का नाम')
    pg.click('.fab'); pg.wait_for_selector('[data-in="bcq"]')
    check(pg.locator('[data-act="o-save"]').is_disabled(), 'ग्राहक बिना ऑर्डर नहीं')
    pg.fill('[data-in="bcq"]', 'रमेश'); pg.click('[data-act="bill-cust-new"]'); pg.wait_for_selector('#cn')
    pg.fill('#cp', '9876543210'); pg.click('.sheet button[type=submit]'); pg.wait_for_timeout(200)
    pg.fill('#od', day(2)); pg.wait_for_timeout(100)
    pg.click('.chip:has-text("बूंदी")'); pg.click('[data-act="line-edit"][data-i="0"]'); pg.fill('#lq', '20'); pg.click('.sheet button[type=submit]'); pg.wait_for_timeout(150)
    pg.click('.chip:has-text("रसगुल्ला")'); pg.click('[data-act="line-edit"][data-i="1"]'); pg.fill('#lq', '200'); pg.fill('#ldt', day(3)); pg.click('.sheet button[type=submit]'); pg.wait_for_timeout(150)
    check(pg.inner_text('.foot-sticky .big') == '₹6,200', 'ऑर्डर कुल: 20 kg बूंदी + 200 रसगुल्ला = ₹6,200')
    check('परसों' not in pg.inner_text('.line >> nth=0') and pg.locator('.line >> nth=1').inner_text().count('·') >= 1, 'रसगुल्ला की अलग तारीख़ दिखी')
    pg.fill('[data-in="onote"]', 'शादी — 300 लोग'); pg.fill('#oa', '2000')
    pg.click('[data-act="wa-toggle"]')  # WhatsApp बंद
    pg.click('[data-act="o-save"]'); pg.wait_for_selector('text=ऑर्डर #1')
    m = main(); check('₹6,200' in m and '₹4,200' in m and 'शादी' in m, 'ऑर्डर बुक: कुल ₹6,200, एडवांस 2,000, बाकी ₹4,200')
    pg.screenshot(path='/tmp/dd_o1_detail.png', full_page=True)
    pg.goto(BASE + '#/orders?t=later'); pg.wait_for_timeout(150)
    check('#1' in main(), 'ऑर्डर "आगे" वाली सूची में')
    pg.goto(BASE + '#/galla'); pg.wait_for_timeout(150)
    check('₹3,000' in main() and 'ऑर्डर का पैसा' in main(), 'गल्ला: 1,000 + एडवांस 2,000 = ₹3,000')

    pg.goto(BASE + '#/orders?t=all'); pg.click('a.item:has-text("#1")'); pg.wait_for_selector('[data-act="o-done"]')
    pg.click('[data-act="o-done"][data-i="0"]'); pg.wait_for_timeout(100)
    check(pg.locator('.tick.on').count() == 1, 'बूंदी दिया ✓')
    pg.click('[data-act="o-pay"]'); pg.fill('#pa', '1000'); pg.click('.sheet label:has-text("UPI")'); pg.click('.sheet button[type=submit]'); pg.wait_for_timeout(150)
    check('₹3,200' in main(), 'UPI 1,000 के बाद बाकी ₹3,200')
    pg.click('[data-act="o-alldone"]'); pg.wait_for_timeout(150)
    pg.click('[data-act="o-khata"]'); pg.click('[data-act="confirm-yes"]'); pg.wait_for_timeout(200)
    check('पूरा ✓' in main(), 'बाकी उधार खाते में, ऑर्डर पूरा')
    pg.click('[data-act="o-photo"]')
    pg.wait_for_function("document.querySelector('#billprev') && document.querySelector('#billprev').naturalWidth > 0", timeout=8000)
    check('ऑर्डर की फ़ोटो' in pg.inner_text('.sheet'), 'ऑर्डर की फ़ोटो बनी')
    pg.screenshot(path='/tmp/dd_o2_photo.png'); pg.go_back(); pg.wait_for_timeout(150)
    pg.goto(BASE + '#/khata'); pg.wait_for_selector('#klist'); pg.click('#klist a.item:has-text("रमेश")'); pg.wait_for_timeout(150)
    check('₹3,200' in main() and 'ऑर्डर #1' in main(), 'ग्राहक खाते में ऑर्डर का ₹3,200 उधार')

    pg.click('a:has-text("+ नया ऑर्डर")'); pg.wait_for_selector('[data-act="o-save"]')
    check('रमेश' in main(), 'ग्राहक पेज से ऑर्डर: ग्राहक पहले से चुना')
    pg.click('.chip:has-text("बूंदी")'); pg.fill('#oa', '500'); pg.click('[data-act="o-save"]'); pg.wait_for_selector('text=ऑर्डर #2')
    pg.click('[data-act="o-cancel"]'); pg.click('[data-act="ocancel-yes"][data-r="1"]'); pg.wait_for_timeout(200)
    check('रद्द' in main() and pg.locator('[data-act="o-pay"]').count() == 0, 'ऑर्डर #2 रद्द, पैसा लौटाया')
    pg.goto(BASE + '#/galla'); pg.wait_for_timeout(150)
    check('₹3,000' in main(), 'रद्द + वापसी के बाद गल्ला फिर ₹3,000')

    pg.goto(BASE + '#/more'); pg.click('a[href="#/sup"]'); pg.click('[data-act="sup-add"]'); pg.fill('#sn2', 'अग्रवाल ट्रेडर्स'); pg.fill('#so2', '5000'); pg.click('.sheet button[type=submit]')
    pg.wait_for_selector('text=इनको देना है'); check('₹5,000' in main(), 'सप्लायर: पुराना बाकी ₹5,000')
    pg.click('[data-act="stx-add"][data-k="pay"]'); pg.fill('#ta', '1000'); pg.click('.sheet button[type=submit]'); pg.wait_for_timeout(150)
    pg.click('[data-act="stx-add"][data-k="buy"]'); pg.fill('#ta', '2500'); pg.fill('#tn', 'चीनी 1 बोरी'); pg.click('.sheet button[type=submit]'); pg.wait_for_timeout(150)
    check('₹6,500' in main(), 'दिया 1,000, माल 2,500 → देना ₹6,500')
    pg.goto(BASE + '#/galla'); pg.wait_for_timeout(150)
    check('₹2,000' in main() and 'सप्लायर को दिया' in main(), 'गल्ले से सप्लायर को दिया: ₹2,000 बचा')
    pg.goto(BASE + '#/more'); pg.click('[data-act="shop-edit"]'); pg.wait_for_selector('#hn')
    check(pg.locator('#hf').count() == 1, 'मिठाई दुकान में FSSAI नंबर का खाना')
    pg.fill('#hf', '12345678901234'); pg.click('.sheet button[type=submit]'); pg.wait_for_timeout(150)
    check(not errs, 'कोई JavaScript गलती नहीं: ' + '; '.join(errs))

    c2 = b.new_context(viewport={'width': 390, 'height': 844}); p2 = c2.new_page(); e2 = []
    p2.on('pageerror', lambda e: e2.append(str(e)))
    p2.goto(BASE); p2.click('text=डेमो दुकान देखें'); p2.wait_for_selector('text=आज की बिक्री')
    m2 = p2.inner_text('main')
    check('ऑर्डर की डिलीवरी' in m2 and 'छूटी 1' in m2.replace('⚠ ', '').replace('\n', ' '), 'डेमो होम: छूटी डिलीवरी दिखी')
    p2.screenshot(path='/tmp/dd_o3_demohome.png', full_page=True)
    p2.goto(BASE + '#/orders'); p2.wait_for_timeout(150)
    check(p2.locator('.chip.on:has-text("आज")').count() == 1 and '#1' in p2.inner_text('main'), 'डेमो: आज का ऑर्डर')
    p2.goto(BASE + '#/sup'); p2.wait_for_timeout(150)
    check('₹19,800' in p2.inner_text('main'), 'डेमो सप्लायर: कुल देना ₹19,800')
    check(not e2, 'डेमो में कोई गलती नहीं: ' + '; '.join(e2))
    b.close()
print(f'{ok} checks passed')
