"""सप्लायर: रेट लिस्ट बनाओ, माल लेते समय बस कैरेट भरो — रकम अपने-आप (MB ऐप जैसा)।"""
import sys
from playwright.sync_api import sync_playwright
BASE = 'http://localhost:8790/index.html'
ok = 0
def check(cond, name):
    global ok
    if not cond: print('FAIL', name); sys.exit(1)
    ok += 1; print('PASS', name)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 390, 'height': 844}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.click('text=डेमो दुकान देखें'); pg.wait_for_selector('text=आज की बिक्री')
    pg.goto(BASE + '#/s/ds1'); pg.wait_for_selector('[data-act="srate-open"]')
    pg.click('[data-act="srate-open"]'); pg.wait_for_selector('[data-form="sitem"]')
    def add(name, unit, rate, cr=''):
        pg.fill('[data-form="sitem"] input[name=name]', name); pg.click(f'[data-form="sitem"] label:has-text("{unit}")'); pg.fill('#srr', rate); pg.fill('#src', cr)
        pg.click('[data-form="sitem"] button[type=submit]'); pg.wait_for_timeout(150)
    add('TM 1 लीटर', 'पैकेट', '56', '12'); add('दही 15 kg', 'पीस', '1200')
    check(pg.locator('.sheet [data-act="srate-edit"]').count() == 2 and '1 कैरेट = 12 पैकेट' in pg.inner_text('.sheet'), 'रेट लिस्ट में 2 सामान, कैरेट = 12 पैकेट')
    pg.click('[data-act="sheet-close"]'); pg.wait_for_timeout(150)
    pg.click('[data-act="stx-add"][data-k="buy"]'); pg.wait_for_selector('[data-stot]')
    pg.fill('input[name^="c_"]', '5'); pg.fill('.line:has-text("TM") input[name^="q_"]', '3'); pg.fill('.line:has-text("दही") input[name^="q_"]', '2'); pg.wait_for_timeout(100)
    check(pg.inner_text('[data-stot]') == '₹5,928', 'कैरेट भरते ही रकम अपने-आप: 5 कैरेट + 3 = 63 × ₹56 + 2 × ₹1,200 = ₹5,928')
    pg.click('.sheet button[type=submit]'); pg.wait_for_timeout(200)
    m = pg.inner_text('main')
    check('TM 1 लीटर 5 कैरेट (63 पैकेट), दही 15 kg 2 पीस' in m and '₹20,928' in m, 'माल लिखा गया, देना बाकी ₹20,928')
    check(not errs, 'कोई गलती नहीं: ' + '; '.join(errs)); b.close()
print(f'{ok} checks passed')
