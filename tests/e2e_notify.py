"""सूचनाएँ: समय चुनना, होम पर याद, देख लिया, फ़ोन की सूचना (दर्ज), ऑर्डर की तैयारी, सप्लायर की तारीख़।
चलाएँ: python3 -m http.server 8790 (repo में) ; python3 tests/e2e_notify.py"""
import sys, datetime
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
    # headless ब्राउज़र में असली सूचना नहीं चलती — नकली Notification से जाँचते हैं कि ऐप ने सूचना भेजी
    ctx.add_init_script("window.__notes = []; window.Notification = class { constructor(t, o) { window.__notes.push(t); } static get permission() { return 'granted'; } static requestPermission() { return Promise.resolve('granted'); } };")
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    main = lambda: pg.inner_text('main')
    pg.goto(BASE); pg.click('text=डेमो दुकान देखें'); pg.wait_for_selector('text=आज की बिक्री')
    pg.click('a[href="#/notify"]'); pg.wait_for_selector('text=सूचनाएँ और याद')
    check('फ़ोन पर सूचना चालू ✓' in main(), 'इजाज़त मिलने पर "चालू ✓"')
    check(pg.locator('[data-act="rem-toggle"]').count() == 14, '14 तरह की याद (स्टॉक, स्टेटस, वादा, जन्मदिन, त्योहार, दूध, हफ़्ता, महीना भी), सबमें बंद/चालू')
    hm = pg.evaluate("(() => { const d = new Date(Date.now() - 120000); return String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0'); })()")
    pg.fill('input[data-k="galla"][data-f="t"]', hm); pg.fill('input[data-k="orders"][data-f="t"]', hm); pg.wait_for_timeout(200)
    pg.reload(); pg.wait_for_selector('text=सूचनाएँ और याद')
    check(pg.input_value('input[data-k="galla"][data-f="t"]') == hm, 'चुना हुआ समय सेव रहा: ' + hm)
    check('समय हो गया' in main() and 'दिन बंद करें' in main(), 'आज की सूची में गल्ले की याद "समय हो गया"')
    pg.goto(BASE + '#/home'); pg.wait_for_selector('text=आज की याद')
    m = main(); check('दिन बंद करें — गल्ला मिलाएँ' in m and 'ऑर्डर की डिलीवरी' in m, 'होम पर याद: गल्ला + ऑर्डर')
    check(pg.locator('.dot-n').count() == 1, 'घंटी पर गिनती')
    shown = pg.evaluate("""() => new Promise((res) => { const r = indexedDB.open('dukandar-diary'); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('shown'); q.onsuccess = () => res(q.result ? q.result.v : []); }; })""")
    check(any(x.startswith('galla:') for x in shown) and any(x.startswith('orders:') for x in shown), 'फ़ोन की सूचना भेजी गई (दर्ज): ' + ', '.join(shown))
    notes = pg.evaluate('window.__notes')
    check('दिन बंद करें — गल्ला मिलाएँ' in notes, 'फ़ोन पर सूचना दिखी: ' + ' | '.join(notes))
    pg.screenshot(path='/tmp/dd_n1_home.png')
    pg.click('[data-act="rem-ack"]'); pg.wait_for_timeout(150)
    check('आज की याद' not in main() and pg.locator('.dot-n').count() == 0, 'देख लिया → याद हटी')
    pg.reload(); pg.wait_for_selector('text=आज की बिक्री')
    check('आज की याद' not in main(), 'रीलोड के बाद भी देख ली हुई याद नहीं')

    pg.goto(BASE + '#/notify'); pg.click('[data-act="rem-toggle"][data-k="galla"]'); pg.wait_for_timeout(150)
    check(pg.locator('input[data-k="galla"]').count() == 0, 'गल्ले की याद बंद')

    pg.goto(BASE + '#/onew?c=d1'); pg.wait_for_selector('[data-in="oprep"]')
    pg.click('.chip >> nth=0'); pg.select_option('[data-in="oprep"]', '1'); pg.fill('[data-in="oprepnote"]', 'दूध 40 लीटर मँगवाना')
    pg.click('[data-act="wa-toggle"]') if pg.locator('[data-act="wa-toggle"].on').count() else None
    pg.click('[data-act="o-save"]'); pg.wait_for_selector('text=ऑर्डर #4')
    check('1 दिन पहले याद' in main() and 'दूध 40 लीटर मँगवाना' in main(), 'ऑर्डर में तैयारी की याद दिखी')

    pg.goto(BASE + '#/s/ds1'); pg.click('[data-act="stx-add"][data-k="buy"]'); pg.fill('#ta', '1000')
    today = pg.evaluate("(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); })()")
    pg.fill('#tdue', today); pg.click('.sheet button[type=submit]'); pg.wait_for_timeout(150)
    check('देना है आज' in main(), 'सप्लायर के माल पर देने की तारीख़')
    pg.goto(BASE + '#/notify'); pg.wait_for_timeout(150)
    check('सप्लायर को भुगतान: अग्रवाल ट्रेडर्स' in main(), 'आज की सूची में सप्लायर भुगतान की याद')
    pg.screenshot(path='/tmp/dd_n2_notify.png', full_page=True)
    check(not errs, 'कोई JavaScript गलती नहीं: ' + '; '.join(errs))
    b.close()
print(f'{ok} checks passed')
