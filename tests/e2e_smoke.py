"""असली ब्राउज़र में पूरा रास्ता: सेटअप → ग्राहक → उधार → जमा → बदलना → मिटाना/वापस → रीलोड → मोड → डेमो।
चलाएँ: python3 -m http.server 8790 (repo में) ; python3 tests/e2e_smoke.py"""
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
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    pg.goto(BASE)
    pg.wait_for_selector('text=आप ऐप कैसे चलाना चाहते हैं?')
    check(pg.locator('.mode-card.on').count() == 1, 'शुरुआत में एक मोड चुना हुआ')
    pg.screenshot(path='/tmp/dd_1_start.png')
    pg.click('text=आगे बढ़ें')
    pg.fill('#sn', 'गुप्ता जनरल स्टोर')
    pg.fill('#sp', '12345')
    pg.click('button[type=submit]')
    check(pg.locator('[data-err]').inner_text() != '', 'गलत मोबाइल नंबर पकड़ा गया')
    pg.fill('#sp', '+91 98765 01203')
    pg.click('button[type=submit]')
    pg.wait_for_selector('text=लेना है')
    check('गुप्ता जनरल स्टोर' in pg.inner_text('h1'), 'होम पर दुकान का नाम')
    pg.screenshot(path='/tmp/dd_2_home.png')

    pg.click('a.tab:has-text("खाता")')
    pg.wait_for_selector('text=अभी कोई ग्राहक नहीं')
    pg.click('.empty >> text=ग्राहक जोड़ें')
    pg.fill('#cn', 'रमेश यादव'); pg.fill('#cp', '9876543210'); pg.fill('#co', '500')
    pg.click('.sheet button[type=submit]')
    pg.wait_for_selector('h1:has-text("रमेश यादव")')
    check('₹500' in pg.inner_text('.big'), 'पुराना बाकी ₹500')

    pg.click('text=उधार दिया')
    pg.wait_for_selector('.keypad')
    if 'on' in (pg.get_attribute('[data-act="wa-toggle"]', 'class') or ''):
        pg.click('[data-act="wa-toggle"]')
    for k in '250': pg.click(f'.keypad button[data-k="{k}"]')
    check('₹250' in pg.inner_text('.big'), 'कीपैड से ₹250')
    check('₹750' in pg.inner_text('.card.row:has(.av)'), 'बाकी का अंदाज़ा ₹500 → ₹750')
    pg.fill('[data-in="note"]', 'चीनी, तेल')
    pg.click('[data-act="entry-save"]')
    pg.wait_for_selector('h1:has-text("रमेश यादव")')
    check('₹750' in pg.inner_text('.big'), 'उधार के बाद ₹750')

    pg.click('text=पैसा मिला')
    for k in '100': pg.click(f'.keypad button[data-k="{k}"]')
    pg.click('[data-act="entry-save"]')
    pg.wait_for_selector('h1:has-text("रमेश यादव")')
    check('₹650' in pg.inner_text('.big'), 'जमा के बाद ₹650')
    check(pg.locator('[data-act="entry-open"]').count() == 3, 'तीन लेन-देन')
    pg.screenshot(path='/tmp/dd_3_customer.png', full_page=True)

    pg.locator('[data-act="entry-open"]').first.click()
    pg.fill('#ea', '150')
    pg.click('.sheet button[type=submit]')
    pg.wait_for_timeout(200)
    check('₹600' in pg.inner_text('.big'), 'जमा ₹100→₹150 बदला, बाकी ₹600')
    check(pg.locator('text=बदला गया').count() == 1, 'बदली एंट्री पर निशान')

    pg.locator('[data-act="entry-open"]').first.click()
    pg.click('[data-act="entry-del"]')
    pg.wait_for_timeout(200)
    check('₹750' in pg.inner_text('.big'), 'जमा मिटाई, बाकी ₹750')
    pg.click('[data-act="undo"]')
    pg.wait_for_timeout(200)
    check('₹600' in pg.inner_text('.big'), 'वापस करें से फिर ₹600')

    pg.reload(); pg.wait_for_selector('h1:has-text("रमेश यादव")')
    check('₹600' in pg.inner_text('.big'), 'रीलोड के बाद भी ₹600 (फ़ोन में सेव)')

    pg.goto(BASE + '#/more'); pg.wait_for_selector('text=ऐप का मोड')
    pg.click('[data-act="set-mode"][data-k="udhar"]')
    pg.wait_for_timeout(200)
    check(pg.locator('a.tab').count() == 2, 'उधार मोड में सिर्फ़ 2 टैब')
    pg.click('[data-act="set-mode"][data-k="full"]')
    pg.wait_for_timeout(200)
    check(pg.locator('a.tab').count() == 5, 'पूरी दुकान में 5 टैब')

    pg.goto(BASE + '#/entry'); pg.wait_for_selector('[data-in="eq"]')
    pg.fill('[data-in="eq"]', 'रमे')
    check(pg.locator('[data-act="cust-pick"]').count() == 1, 'उधार लिखते समय ग्राहक खोज')
    pg.fill('[data-in="eq"]', 'सोहन')
    pg.click('[data-act="cust-new-q"]')
    pg.click('.sheet button[type=submit]')
    pg.wait_for_selector('.keypad')
    check('सोहन' in pg.inner_text('.card.row .name'), 'खोज से नया ग्राहक बनकर चुना गया')
    check(not errs, 'कोई JavaScript गलती नहीं: ' + '; '.join(errs))

    # डेमो (नया ब्राउज़र)
    ctx2 = b.new_context(viewport={'width': 390, 'height': 844})
    p2 = ctx2.new_page(); e2 = []
    p2.on('pageerror', lambda e: e2.append(str(e)))
    p2.goto(BASE); p2.wait_for_selector('text=डेमो दुकान देखें')
    p2.click('[data-act="pick-mode"][data-k="udhar"]')
    p2.click('text=डेमो दुकान देखें')
    p2.wait_for_selector('#klist')
    check(p2.locator('#klist a.item').count() == 8, 'डेमो में 8 ग्राहक')
    check(p2.locator('.banner').count() == 1, 'डेमो की पट्टी दिखती है')
    p2.click('[data-act="ktab"][data-k="old"]')
    check(p2.locator('#klist a.item').count() == 2 and 'रमेश' in p2.inner_text('#klist'), '30+ दिन वाले छँटे')
    p2.click('[data-act="ktab"][data-k="old"]')
    p2.screenshot(path='/tmp/dd_4_khata_demo.png')
    p2.click('[data-act="demo-end"]'); p2.click('[data-act="confirm-yes"]')
    p2.wait_for_selector('#sn')
    check(True, 'डेमो हटाकर सेटअप पर')
    check(not e2, 'डेमो में कोई गलती नहीं: ' + '; '.join(e2))
    b.close()
print(f'{ok} checks passed')
