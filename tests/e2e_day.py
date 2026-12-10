"""MB का पूरा एक दिन — हाथ से निकाले जवाब से मिलान (v1.5)
शुरू: ऊपर गल्ला ₹10,000 · ऑर्डर: ऊपर ₹500, काउंटर ₹300, UPI ₹200 · गैस ₹1,000 (ऊपर से, कैलकुलेटर 600+400)
माल आया ₹5,000 (बाद में) · चुकाया ₹2,000 (ऊपर) + ₹500 (घर से) · ऊपर से निकाला ₹1,500 · रात: ऊपर रखे ₹8,000, Paytm ₹3,000
उम्मीद: नकद बिक्री 8,000−300 = ₹7,700 · UPI बिक्री 3,000−200 = ₹2,800 · ऊपर गल्ला 10,000+500+8,000−1,000−2,000−1,500 = ₹14,000
सप्लायर बाकी 5,000−2,000−500 = ₹2,500 · महीने की बचत 10,500+1,000−5,000−1,000 = ₹5,500"""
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
  const data = { kv: [{ k: 'settings', v: { lang: 'hi', mode: 'full', cat: 'sweets', onboarded: true, welcome: 9, wa: false, xsale: true, ordUp: true, cash: { day: tk, start: 0, upper: 1000000 }, shop: { name: 'MB Sweets', phone: '9876500000' } } }],
    customers: [{ id: 'c1', name: 'सीमा', phone: '', createdAt: d.toISOString() }],
    suppliers: [{ id: 's1', name: 'अमृत डेयरी', phone: '9000000001', items: [] }],
    orders: [{ id: 'o1', no: 7, cid: null, day: tk, items: [{ id: 'l1', name: 'रसगुल्ला', unit: 'पीस', rate: 10000, qty: 10 }], pays: [], at: d.toISOString(), createdAt: d.toISOString() }, { id: 'o2', no: 8, cid: 'c1', day: tk, items: [{ id: 'l2', name: 'पेड़ा', unit: 'पीस', rate: 10000, qty: 5 }], pays: [], at: d.toISOString(), createdAt: d.toISOString() }] };
  const db = await new Promise((res) => { const r = indexedDB.open('dukandar-diary'); r.onsuccess = () => res(r.result); });
  for (const [s, list] of Object.entries(data)) await new Promise((res) => { const t = db.transaction(s, 'readwrite'); for (const o of list) t.objectStore(s).put(o); t.oncomplete = res; });
}"""
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844}, locale='hi-IN'); ctx.add_init_script(MOCK)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    main = lambda: pg.inner_text('main')
    pg.goto(BASE); pg.wait_for_selector('main'); pg.evaluate(SEED); pg.goto(BASE + '#/o/o1'); pg.reload(); pg.wait_for_selector('[data-act="o-pay"]')
    for amt, mode in [('500', 'up'), ('300', 'cash'), ('200', 'upi')]:
        pg.click('[data-act="o-pay"]'); pg.wait_for_selector('#pa'); pg.fill('#pa', amt); pg.check(f'form[data-form="opay"] input[name=mode][value={mode}]', force=True)
        pg.click('form[data-form="opay"] button[type=submit]'); pg.wait_for_timeout(300)
    check('ऊपर गल्ला' in main() and 'नकद' in main() and 'UPI' in main(), 'ऑर्डर: ₹500 ऊपर, ₹300 काउंटर, ₹200 UPI जमा')
    pg.goto(BASE + '#/galla'); pg.wait_for_selector('[data-act="hub-sup"]')
    check('आज क्या हुआ' in main() and 'हिसाब' in pg.inner_text('nav'), 'हिसाब टैब: "आज क्या हुआ" 6 बटन')
    pg.locator('[data-act="exp-add"][data-k="shop"]').first.click(); pg.wait_for_selector('#xa'); pg.click('[data-act="calc"]')
    for k in '600+400=': pg.click(f'[data-act="calc-k"][data-k="{k}"]')
    check(pg.input_value('#xa') == '1000', '🧮 कैलकुलेटर: 600+400 = 1000')
    pg.click('[data-act="xn-chip"][data-v="गैस"]'); pg.click('form[data-form="exp"] button[type=submit]'); pg.wait_for_timeout(300)
    def sup(k, amt, frm=None):
        pg.click(f'[data-act="hub-sup"][data-k="{k}"]'); pg.wait_for_selector('[data-act="sup-pick"]'); pg.click('[data-act="sup-pick"][data-id="s1"]'); pg.wait_for_selector('#ta')
        pg.fill('#ta', amt)
        if frm: pg.check(f'form[data-form="stx"] input[name=from][value={frm}]', force=True)
        pg.click('form[data-form="stx"] button[type=submit]'); pg.wait_for_timeout(300)
    sup('buy', '5000'); sup('pay', '2000'); sup('pay', '500', 'home')
    check(main().count('अमृत डेयरी') >= 3, 'आज की सप्लायर एंट्री हब में दिखी')
    pg.locator('[data-act="exp-add"][data-k="up-out"]').first.click(); pg.wait_for_selector('#xa'); pg.fill('#xa', '1500'); pg.click('form[data-form="exp"] button[type=submit]'); pg.wait_for_timeout(300)
    check('आज का हिसाब' in main() and pg.locator('#gc').count() == 0, 'नीचे वाला गल्ला गिनना नहीं पड़ता')
    pg.fill('#gm', '8000'); pg.fill('#gp', '3000'); pg.fill('#gu', '14000'); pg.wait_for_timeout(200)
    check('₹7,700' in pg.inner_text('[data-diff]'), 'नकद बिक्री = ₹7,700')
    check('₹2,800' in pg.inner_text('[data-upi]'), 'UPI बिक्री = ₹2,800')
    check('₹14,000' in pg.inner_text('[data-next]'), 'ऊपर वाले गल्ले में होना चाहिए = ₹14,000')
    check('बराबर' in pg.inner_text('[data-upc]'), 'गिनकर ₹14,000 → ✅ बराबर')
    pg.fill('#gu', '13900'); pg.wait_for_timeout(150); check('₹100' in pg.inner_text('[data-upc]') and 'कम' in pg.inner_text('[data-upc]'), 'गिनकर ₹13,900 → ⚠️ ₹100 कम')
    pg.click('form[data-form="close"] button[type=submit]'); pg.wait_for_selector('text=दिन बंद हो गया ✓')
    m = main()
    check('₹7,700' in m and '₹2,800' in m and '₹1,000' in m, 'बंद के बाद: नकद ₹7,700 · UPI ₹2,800 · ऑर्डर ₹1,000')
    check('₹14,000' in pg.inner_text('.card:has-text("ऊपर वाला गल्ला")'), 'ऊपर वाला गल्ला अभी कुल ₹14,000')
    pg.goto(BASE + '#/s/s1'); pg.wait_for_selector('main h1')
    m = main(); check('₹2,500' in m and 'से बाकी' in m and 'महीने-वार' in m, 'सप्लायर: बाकी ₹2,500, कब से बाकी, महीने-वार')
    wa = pg.get_attribute('a[href*="wa.me/919000000001"]', 'href'); check(wa and '%E2%82%B9' in wa, 'सप्लायर को WhatsApp हिसाब का लिंक')
    pg.goto(BASE + '#/report'); pg.wait_for_selector('text=महीने की बचत')
    m = pg.inner_text('.card:has-text("महीने की बचत")'); check('₹5,500' in m, 'महीने की बचत = ₹5,500')
    pg.click('[data-act="fixed-edit"]'); pg.wait_for_selector('form[data-form="fixed"]'); pg.fill('input[name=n_0]', 'किराया'); pg.fill('input[name=a_0]', '2000'); pg.fill('#bdg', '500')
    pg.click('form[data-form="fixed"] button[type=submit]'); pg.wait_for_timeout(300)
    m = pg.inner_text('.card:has-text("महीने की बचत")'); check('₹3,500' in m and 'बजट से ज़्यादा' in m, 'पक्का खर्च ₹2,000 → बचत ₹3,500; बजट ₹500 पार ⚠️')
    q = pg.get_attribute('[data-act="acct"]', 'data-q'); import re
    check(not re.search(r'[6-9]\d{9}', q.replace(',', '')), 'अकाउंटेंट वाले सवाल में कोई फ़ोन नंबर नहीं')
    pg.click('[data-act="acct"]'); pg.wait_for_timeout(800); check(pg.locator('.sheet').count() >= 1, '🎤 अकाउंटेंट से समझो — शीट खुली')
    pg.keyboard.press('Escape'); pg.goto(BASE + '#/report?y=' + pg.evaluate("String(new Date().getFullYear())")); pg.wait_for_selector('text=साल की रिपोर्ट')
    pg.fill('input[name=a]', pg.evaluate("new Date().toISOString().slice(0,8)+'01'")); pg.click('form[data-form="rng"] button[type=submit]'); pg.wait_for_timeout(300)
    check('₹10,500' in main(), 'साल की रिपोर्ट + तारीख़ से तारीख़: बिक्री ₹10,500')
    pg.goto(BASE + '#/galla'); pg.wait_for_selector('[data-act="gl-edit"]')
    tx = pg.inner_text('[data-act="gl-edit"]'); check('दिन बंद' in tx and '₹7,700' in tx and '₹14,000' in tx, 'दिन बंद के बाद सबसे ऊपर पट्टी: नकद ₹7,700 · ऊपर ₹14,000')
    check(pg.locator('[data-act="gl-set"][data-k="ordUp"]').count() == 0, '"पहले से ऊपर गल्ला" वाला बटन हटा')
    # ज़्यादा पैसा → पूछकर एडवांस
    pg.goto(BASE + '#/o/o2'); pg.wait_for_selector('[data-act="o-pay"]'); pg.click('[data-act="o-pay"]'); pg.wait_for_selector('#pa')
    check(pg.locator('form[data-form="opay"] input[name=mode][value=cash]').is_checked(), 'पैसा लेते समय पहले से 💵 काउंटर (कोई बटन नहीं)')
    pg.fill('#pa', '700'); pg.check('form[data-form="opay"] input[name=mode][value=upi]', force=True); pg.click('form[data-form="opay"] button[type=submit]')
    pg.wait_for_selector('[data-act="confirm-yes"]'); check('₹200' in pg.inner_text('.sheet') and 'एडवांस' in pg.inner_text('.sheet'), 'ऑर्डर ₹500 पर ₹700 → "₹200 ज़्यादा — एडवांस में?" पूछा')
    pg.click('[data-act="confirm-yes"]'); pg.wait_for_timeout(500)
    pg.goto(BASE + '#/c/c1'); pg.wait_for_selector('main h1'); check('एडवांस जमा है' in main() and '₹200' in main(), 'ग्राहक सीमा के खाते में ₹200 एडवांस')
    pg.goto(BASE + '#/o/o1'); pg.wait_for_selector('[data-act="o-pay"]'); pg.click('[data-act="o-pay"]'); pg.wait_for_selector('#pa'); pg.fill('#pa', '50'); pg.click('form[data-form="opay"] button[type=submit]'); pg.wait_for_timeout(300)
    check('ग्राहक जोड़ें' in pg.inner_text('.sheet'), 'बिना ग्राहक वाले ऑर्डर में ज़्यादा पैसा → "ग्राहक जोड़ें" बताया'); pg.keyboard.press('Escape')
    pg.goto(BASE + '#/s/s1'); pg.wait_for_selector('[data-act="stx-add"][data-k="pay"]'); pg.click('[data-act="stx-add"][data-k="pay"]'); pg.wait_for_selector('#ta'); pg.fill('#ta', '3000'); pg.click('form[data-form="stx"] button[type=submit]')
    pg.wait_for_selector('[data-act="confirm-yes"]'); check('₹500' in pg.inner_text('.sheet'), 'सप्लायर बाकी ₹2,500 पर ₹3,000 → "₹500 ज़्यादा" पूछा')
    pg.click('[data-act="confirm-yes"]'); pg.wait_for_timeout(500); check('एडवांस' in main() and '₹500' in main(), 'सप्लायर के पास ₹500 एडवांस')
    # रोज़ की बिक्री लिखो (दिन बंद होने के बाद भी दोहराव नहीं)
    import re
    pg.goto(BASE + '#/'); pg.wait_for_selector('[data-act="qs-add"]'); hm = main()
    check('ऊपर गल्ले में होना चाहिए' in hm and '✓ दिन बंद' in hm, 'होम: काउंटर गल्ले की जगह 🔝 ऊपर गल्ला, "✓ दिन बंद"')
    up = lambda: int(re.search(r'🔝 ₹([\d,]+)', pg.inner_text('[data-act="gl-edit"]')).group(1).replace(',', ''))
    def qs(amt, mode):
        pg.click('[data-act="qs-add"]'); pg.wait_for_selector('#qa'); pg.fill('#qa', amt); pg.check(f'form[data-form="qsale"] input[name=mode][value={mode}]', force=True)
        pg.click('form[data-form="qsale"] button[type=submit]'); pg.wait_for_timeout(400)
    pg.goto(BASE + '#/galla'); pg.wait_for_selector('[data-act="gl-edit"]'); u0 = up()
    qs('1000', 'cash'); qs('500', 'upi'); st = pg.inner_text('[data-act="gl-edit"]')
    check('नकद ₹7,700' in st and 'UPI ₹2,100' in st and up() == u0, 'बंद दिन में काउंटर ₹1,000 + UPI ₹500 लिखा → नकद ₹7,700 वही; UPI = Paytm 3,000 − ऑर्डर/खाते का UPI 900 = ₹2,100 (दोहराव नहीं)')
    qs('400', 'up'); st = pg.inner_text('[data-act="gl-edit"]')
    check('नकद ₹8,100' in st and up() == u0 + 400, 'ऊपर ₹400 वाली बिक्री → नकद ₹8,100, ऊपर गल्ला +₹400')
    pg.locator('[data-act="qs-open"]').first.click(); pg.wait_for_selector('[data-act="qs-del"]'); pg.click('[data-act="qs-del"]'); pg.wait_for_timeout(400)
    check('नकद ₹8,100' in pg.inner_text('[data-act="gl-edit"]') and pg.locator('[data-act="qs-open"]').count() == 2, 'बिक्री हटाई → रात वाला हिसाब फिर से सही (नकद ₹8,100)')
    pg.goto(BASE + '#/report'); pg.wait_for_selector('text=महीने की बचत'); check('₹10,200' in main(), 'रिपोर्ट में बिक्री ₹10,200 (8,100 + 2,100)')
    import datetime
    from zoneinfo import ZoneInfo
    FIRST = "(() => { const f = document.querySelector('form[data-form=close]'), h = document.querySelector('[data-act=hub-sup]'); return !!(f && h && (f.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING)); })()"
    for hh, want, name in [(20, True, 'रात 8:45: "दिन बंद करें" सबसे ऊपर, बाकी नीचे'), (14, False, 'दोपहर 2:45: "आज क्या हुआ" ऊपर, दिन बंद नीचे')]:
        c2 = b.new_context(viewport={'width': 390, 'height': 844}, locale='hi-IN', timezone_id='Asia/Kolkata'); c2.add_init_script(MOCK); p2 = c2.new_page()
        p2.clock.set_fixed_time(datetime.datetime.now(ZoneInfo('Asia/Kolkata')).replace(hour=hh, minute=45))
        p2.goto(BASE); p2.wait_for_selector('main'); p2.evaluate(SEED); p2.goto(BASE + '#/galla'); p2.reload(); p2.wait_for_selector('form[data-form="close"]')
        check(p2.evaluate(FIRST) == want, name); c2.close()
    check(not errs, 'कोई JS एरर नहीं: ' + '; '.join(errs[:3]))
    b.close()
print(f'\nसब ठीक: {ok}')
