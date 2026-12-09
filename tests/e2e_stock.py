"""स्टॉक (गिनें, बिक्री से घटे, माल आया, कम स्टॉक), बारकोड स्कैन (नकली कैमरा/डिटेक्टर), 58mm प्रिंट, मुनाफ़ा,
टूटा डेटा आने पर भी ऐप चलता रहे (MB ऐप जैसा बचाव)।"""
import sys
from playwright.sync_api import sync_playwright
BASE = 'http://localhost:8790/index.html'
ok = 0
def check(cond, name):
    global ok
    if not cond: print('FAIL', name); sys.exit(1)
    ok += 1; print('PASS', name)
STUB = """window.__code = ''; window.__printed = 0; window.print = () => { window.__printed++; };
window.BarcodeDetector = class { constructor() {} async detect() { const c = window.__code; window.__code = ''; return c ? [{ rawValue: c }] : []; } };"""
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}); ctx.add_init_script(STUB)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    main = lambda: pg.inner_text('main'); sub = lambda: pg.click('.sheet button[type=submit]')
    pg.goto(BASE); pg.click('text=डेमो दुकान देखें'); pg.wait_for_selector('text=आज की बिक्री')
    pg.goto(BASE + '#/stock'); pg.wait_for_selector('text=जिनका स्टॉक अभी नहीं गिना')
    pg.click('.item:has-text("काजू") [data-act="stk-set"]'); pg.fill('#kq', '5000'); sub(); pg.wait_for_timeout(150)
    check('5000 ग्राम' in main(), 'काजू गिना: 5000 ग्राम')
    pg.goto(BASE + '#/billnew'); pg.fill('[data-in="bq"]', 'काजू'); pg.wait_for_timeout(100)
    check('स्टॉक 5000' in main(), 'बिल में खोजते समय स्टॉक दिखा')
    pg.click('[data-act="bill-add"]'); pg.click('[data-act="bill-save"]'); pg.wait_for_selector('text=बिल सेव हो गया')
    pg.click('[data-act="bill-print"]'); pg.wait_for_timeout(100)
    check(pg.evaluate('window.__printed') == 1 and 'गुप्ता जनरल स्टोर' in pg.inner_text('#print') and 'काजू' in pg.inner_text('#print'), '58mm रसीद प्रिंट हुई')
    pg.go_back(); pg.wait_for_timeout(150)
    pg.goto(BASE + '#/stock'); pg.wait_for_timeout(150)
    check('4900 ग्राम' in main(), 'बिल (100 ग्राम) के बाद स्टॉक 4900')
    pg.goto(BASE + '#/items'); pg.click('[data-act="item-open"]:has-text("काजू")'); pg.fill('#ilow', '6000'); pg.fill('#icost', '80'); sub(); pg.wait_for_timeout(150)
    pg.goto(BASE + '#/home'); pg.wait_for_timeout(150)
    check('कम स्टॉक (1)' in main(), 'सीमा 6000 > 4900 → होम पर कम स्टॉक')
    pg.goto(BASE + '#/stock'); pg.click('.item:has-text("काजू") [data-act="stk-in"]'); pg.fill('#kq', '2000'); sub(); pg.wait_for_timeout(150)
    check('6900 ग्राम' in main(), 'माल आया +2000 → 6900')
    pg.goto(BASE + '#/report'); pg.wait_for_timeout(150)
    check('अनुमानित मुनाफ़ा' in main(), 'रिपोर्ट में मुनाफ़ा (ख़रीद दाम डालने पर)')

    pg.goto(BASE + '#/items'); pg.click('[data-act="item-open"]:has-text("बिस्कुट")'); pg.fill('#ibc', '8901234567890'); sub(); pg.wait_for_timeout(150)
    pg.goto(BASE + '#/billnew'); pg.wait_for_selector('[data-act="scan-open"]')
    pg.click('[data-act="scan-open"]'); pg.wait_for_selector('#scanv'); pg.wait_for_timeout(500)
    pg.evaluate("window.__code = '8901234567890'"); pg.wait_for_function("document.querySelector('[data-scanmsg]') && document.querySelector('[data-scanmsg]').textContent.includes('बिस्कुट')", timeout=5000)
    check(True, 'बारकोड स्कैन: बिस्कुट बिल में जुड़ा')
    pg.evaluate("window.__code = '7777'"); pg.wait_for_selector('#ibc', timeout=5000)
    check(pg.input_value('#ibc') == '7777', 'नया बारकोड → नया सामान, बारकोड पहले से भरा')
    pg.fill('#in', 'नमक'); pg.fill('#ir', '25'); sub(); pg.wait_for_timeout(200)
    check(pg.locator('.line').count() == 2 and 'नमक' in main(), 'नया सामान भी बिल में जुड़ा')
    live = pg.evaluate("navigator.mediaDevices.enumerateDevices().then(() => document.querySelector('#scanv') ? 'open' : 'closed')")
    check(live == 'closed', 'स्कैन बंद होते ही कैमरा बंद')

    # टूटा डेटा: ग़लत रकम, बिना लाइन का बिल, बिना आइटम का ऑर्डर
    pg.evaluate("""() => new Promise((res) => { const r = indexedDB.open('dukandar-diary'); r.onsuccess = () => { const t = r.result.transaction(['entries', 'bills', 'orders'], 'readwrite');
      t.objectStore('entries').put({ id: 'bad1', cid: 'd1', kind: 'xx', amt: 'abc', at: null });
      t.objectStore('bills').put({ id: 'bad2', no: 999, at: new Date().toISOString(), lines: null, total: 'x', pay: 'zz' });
      t.objectStore('orders').put({ id: 'bad3', no: 99, cid: 'd1', items: 'x', pays: null });
      t.oncomplete = res; }; })""")
    for h in ['#/home', '#/khata', '#/c/d1', '#/bill', '#/orders?t=all', '#/galla', '#/report', '#/stock', '#/notify']:
        pg.goto(BASE + h); pg.reload(); pg.wait_for_timeout(250)
    check(not errs, 'टूटा डेटा होने पर भी हर स्क्रीन बिना गलती खुली: ' + '; '.join(errs[:3]))
    b.close()
print(f'{ok} checks passed')
