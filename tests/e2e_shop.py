"""पूरी दुकान: बिल (सामान जोड़ना, मात्रा, खुला सामान, नकद/उधार), गल्ला, दिन बंद, बिल रद्द, डेमो की बिक्री।
चलाएँ: python3 -m http.server 8790 (repo में) ; python3 tests/e2e_shop.py"""
import sys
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
    pg.goto(BASE); pg.wait_for_selector('text=आगे बढ़ें')
    pg.click('text=आगे बढ़ें'); pg.click('text=बाद में डालूँगा'); pg.click('a[href="#/setup?s=3"]')
    pg.fill('#sn', 'गुप्ता स्टोर'); pg.click('button[type=submit]'); pg.click('[data-act="ob-cat"][data-k="kirana"]'); pg.click('[data-act="ob-next"]')
    pg.click('[data-form="ob4"] button[type=submit]'); pg.wait_for_selector('text=तैयार है'); pg.evaluate("location.hash = '#/welcome?s=1'")
    pg.wait_for_selector('text=दुकान की पहचान'); pg.click('[data-act="wgo"]:has-text("आगे")')
    pg.fill('#cs', '0'); pg.click('[data-form="cashstart"] button[type=submit]'); pg.wait_for_selector('text=अपना सामान जोड़ें')
    pg.click('[data-act="welcome-done"]')
    pg.wait_for_selector('text=आज की बिक्री')
    check('अभी बोहनी नहीं हुई' in pg.inner_text('main'), 'होम: अभी बोहनी नहीं')
    tot = lambda: pg.inner_text('.foot-sticky .big')

    pg.click('a[href="#/billnew"]'); pg.wait_for_selector('[data-in="bq"]')
    pg.fill('[data-in="bq"]', 'चीनी'); pg.click('[data-act="item-new-q"]')
    pg.wait_for_selector('#ir'); check(pg.input_value('#in') == 'चीनी', 'नए सामान में नाम पहले से भरा')
    pg.check('input[name=unit][value=kg]', force=True); pg.fill('#ir', '46'); pg.click('.sheet button[type=submit]')
    pg.wait_for_selector('.line'); check(tot() == '₹46', 'सामान बिल में जुड़ा ₹46')
    pg.click('[data-act="qty"][data-d="1"]'); pg.click('[data-act="qty"][data-d="1"]'); check(tot() == '₹92', 'kg में + दो बार (आधा-आधा किलो) = 2 kg = ₹92')
    pg.click('[data-act="line-edit"]'); pg.fill('#lq', '1.5'); pg.click('.sheet button[type=submit]')
    pg.wait_for_timeout(150); check(tot() == '₹69', 'डेढ़ किलो = ₹69')
    pg.fill('[data-in="bq"]', '20'); pg.click('[data-act="bill-amt"]')
    check(tot() == '₹89' and pg.locator('.line').count() == 2, 'खुला सामान ₹20 जुड़ा, कुल ₹89')
    pg.set_viewport_size({'width': 360, 'height': 640})
    bx = pg.locator('[data-act="bill-save"]').bounding_box()
    check(bx and bx['y'] + bx['height'] <= 640, 'छोटे फ़ोन पर बिल सेव बटन दिखता है')
    pg.set_viewport_size({'width': 390, 'height': 844})
    pg.click('[data-act="bill-save"]'); pg.wait_for_selector('text=बिल सेव हो गया')
    pg.screenshot(path='/tmp/dd_s1_billsaved.png')
    pg.go_back(); pg.wait_for_timeout(250)
    check(pg.locator('.sheet').count() == 0 and '#2' in pg.inner_text('h1'), 'बैक से खिड़की बंद, अगला बिल #2')

    pg.click('.chip:has-text("चीनी")'); pg.click('[data-act="bill-pay"][data-k="udhar"]')
    check(pg.locator('[data-act="bill-save"]').is_disabled(), 'उधार में ग्राहक बिना सेव नहीं')
    pg.fill('[data-in="bcq"]', 'रमेश'); pg.click('[data-act="bill-cust-new"]')
    pg.wait_for_selector('#cn'); pg.click('.sheet button[type=submit]'); pg.wait_for_timeout(200)
    check('रमेश' in pg.inner_text('main') and '₹0 → ₹46' in pg.inner_text('main').replace('\n', ' '), 'नया ग्राहक बिल में, बाकी ₹0 → ₹46')
    pg.click('[data-act="bill-save"]'); pg.wait_for_selector('text=बिल सेव हो गया'); pg.click('[data-act="sheet-close"]')

    pg.goto(BASE + '#/khata'); pg.wait_for_selector('#klist')
    pg.click('#klist a.item:has-text("रमेश")'); pg.wait_for_timeout(200)
    check('बिल #2' in pg.inner_text('main') and '₹46' in pg.inner_text('main'), 'उधार बिल ग्राहक के खाते में')
    pg.click('[data-act="entry-open"]:has-text("बिल #2")'); pg.wait_for_selector('.sheet')
    check(pg.locator('.sheet input').count() == 0 and pg.locator('.sheet [data-act="bill-open"]').count() == 1, 'बिल वाली एंट्री सीधे नहीं बदलती, बिल देखें बटन')
    pg.go_back(); pg.wait_for_timeout(200)

    pg.goto(BASE + '#/galla'); pg.wait_for_selector('[data-form="close"]')
    pg.click('[data-act="exp-add"][data-k="shop"]'); pg.fill('#xa', '10'); pg.fill('#xn', 'चाय'); pg.click('.sheet button[type=submit]'); pg.wait_for_timeout(150)
    pg.click('[data-act="exp-add"][data-k="home"]'); pg.fill('#xa', '20'); pg.click('.sheet button[type=submit]'); pg.wait_for_timeout(150)
    m = pg.inner_text('main')
    check('₹59' in m and 'चाय' in m, 'गल्ला: 89 − 10 − 20 = ₹59 होना चाहिए')
    pg.fill('#gc', '60'); check('₹1 ज़्यादा है' in pg.inner_text('[data-diff]'), 'गिनने पर ₹1 ज़्यादा दिखा')
    pg.fill('#gm', '50'); check('₹10' in pg.inner_text('[data-next]'), 'कल सुबह गल्ले में ₹10')
    pg.click('[data-form="close"] button[type=submit]'); pg.wait_for_timeout(200)
    check('दिन बंद हो गया ✓' in pg.inner_text('main'), 'दिन बंद हुआ')
    pg.screenshot(path='/tmp/dd_s2_galla.png', full_page=True)

    pg.goto(BASE + '#/bill'); pg.wait_for_selector('.fab')
    check(pg.locator('[data-act="bill-open"]').count() == 2 and '₹135' in pg.inner_text('.card.ink'), 'बिल सूची: 2 बिल, ₹135')
    pg.click('[data-act="bill-open"]:has-text("#2")'); pg.click('[data-act="bill-del"]'); pg.click('[data-act="confirm-yes"]'); pg.wait_for_timeout(200)
    check(pg.locator('[data-act="bill-open"]').count() == 1, 'बिल रद्द हुआ')
    pg.goto(BASE + '#/khata'); pg.wait_for_selector('#klist'); pg.wait_for_timeout(100)
    check('₹46' not in pg.inner_text('#klist'), 'रद्द बिल का उधार भी हटा')
    pg.reload(); pg.goto(BASE + '#/home'); pg.wait_for_selector('text=आज की बिक्री')
    check('₹89' in pg.inner_text('.card.ink') and '✓ दिन बंद' in pg.inner_text('.card.ink'), 'रीलोड के बाद होम पर बिक्री ₹89, दिन बंद')
    pg.goto(BASE + '#/trash'); pg.wait_for_timeout(150)
    check('बिल #2' in pg.inner_text('main'), 'रद्द बिल हटाई गई एंट्री में')
    pg.goto(BASE + '#/more'); pg.click('[data-act="set-mode"][data-k="udhar"]'); pg.goto(BASE + '#/bill'); pg.wait_for_timeout(150)
    check(pg.locator('a.tab').count() == 2, 'उधार मोड में बिल/गल्ला छिपे')
    check(not errs, 'कोई JavaScript गलती नहीं: ' + '; '.join(errs))

    c2 = b.new_context(viewport={'width': 390, 'height': 844}); p2 = c2.new_page(); e2 = []
    p2.on('pageerror', lambda e: e2.append(str(e)))
    p2.goto(BASE); p2.wait_for_selector('text=डेमो दुकान देखें'); p2.click('text=डेमो दुकान देखें')
    p2.wait_for_selector('text=आज की बिक्री')
    check('₹1,059' in p2.inner_text('.card.ink'), 'डेमो: आज की बिक्री ₹1,059')
    p2.screenshot(path='/tmp/dd_s3_demo_home.png', full_page=True)
    p2.goto(BASE + '#/billnew'); p2.wait_for_selector('.chip')
    check(p2.locator('.chip').count() >= 6, 'डेमो: जल्दी वाले सामान के बटन')
    p2.screenshot(path='/tmp/dd_s4_billnew.png')
    p2.goto(BASE + '#/more'); p2.click('[data-act="demo-end"]'); p2.click('[data-act="confirm-yes"]'); p2.wait_for_selector('#sp')
    check(not e2, 'डेमो में कोई गलती नहीं: ' + '; '.join(e2))
    b.close()
print(f'{ok} checks passed')
