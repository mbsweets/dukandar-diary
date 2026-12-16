"""वितरक मोड: कंपनी (पन्नी/कैरेट), सामान, दुकानें (रूट, रोज़/हफ़्ता), कल का ऑर्डर, ख़ास सामान, कंपनी को ऑर्डर,
डिलीवरी (पैसा, कैरेट), दुकान का बाकी और कैरेट, पिछले दिन जैसा, घंटियाँ।"""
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
    ctx.add_init_script('window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; };')
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    main = lambda: pg.inner_text('main')
    sub = lambda: pg.click('.sheet button[type=submit]')
    pg.goto(BASE); pg.click('text=आगे बढ़ें'); pg.click('text=बाद में डालूँगा'); pg.click('a[href="#/setup?s=3"]')
    pg.fill('#sn', 'राज वितरक'); pg.click('button[type=submit]'); pg.wait_for_selector('[data-act="ob-cat"]')
    pg.click('[data-act="ob-cat"][data-k="dist"]'); pg.click('[data-act="ob-next"]'); pg.wait_for_selector('[data-form="ob4"]')
    check(pg.locator('.mode-card.on[data-k="dist"]').count() == 1, 'वितरक चुनने पर वितरक तरीका सुझाया')
    check(pg.locator('input[name=cat]').count() == 0, 'वितरक में दुकान की कैटेगरी नहीं पूछी')
    pg.click('label:has-text("सब सामान")'); pg.click('[data-form="ob4"] button[type=submit]'); pg.wait_for_selector('text=तैयार है')
    pg.click('a[href="#/welcome?s=2"]'); pg.wait_for_selector('text=कंपनी और सामान')
    pg.click('a[href="#/cos"]'); pg.wait_for_selector('[data-act="co-add"]')
    pg.click('[data-act="co-add"]'); pg.fill('#con', 'अमृत'); pg.click('.sheet label:has-text("पन्नी")'); sub(); pg.wait_for_timeout(150)
    pg.click('[data-act="co-add"]'); pg.fill('#con', 'राज फ्रेश'); sub(); pg.wait_for_timeout(150)
    def item(block, name, rate, pp='', unit=None, pk=None):
        pg.click(f'.card:has(b:has-text("{block}")) [data-act="item-add"]'); pg.wait_for_selector('#in')
        pg.fill('#in', name); pg.fill('#ir', rate)
        if unit: pg.click(f'.sheet .seg.units label:has-text("{unit}") >> nth=0')
        if pk: pg.click(f'.sheet label:has-text("{pk}")')
        if pp: pg.fill('#ipp', pp)
        pg.click('.sheet button[type=submit]:not([data-next])'); pg.wait_for_timeout(150)
    item('अमृत ·', 'अमृत दूध', '60', unit='लीटर'); item('अमृत ·', 'अमृत दही 200g', '15', pp='12', pk='पैकेट')
    item('राज फ्रेश ·', 'राज दूध 500ml', '29', pp='24', pk='कैरेट')
    item('राज फ्रेश ·', 'राज खुला दूध', '58', unit='लीटर', pk='कैरेट'); item('अन्य सामान', 'अमूल खोआ', '320', unit='kg')
    check('12 लीटर/कैरेट' in main(), 'कैरेट वाला दूध: ख़ाली छोड़ा तो 1 कैरेट = 12 लीटर')
    m = main(); check('अमृत · लीटर में' in m and 'राज फ्रेश · कैरेट में' in m and '12 पीस/पैकेट' in m and '24 पीस/कैरेट' in m and '₹60/लीटर' in m and 'अमूल खोआ' in m, 'दो कंपनी (लीटर/कैरेट), पैकेट वाला दही, अन्य सामान')
    pg.go_back(); pg.wait_for_selector('text=कंपनी और सामान'); pg.click('[data-act="wgo"]:has-text("आगे")'); pg.wait_for_selector('text=अपनी दुकानें')
    def shop(name, route, cyc):
        pg.click('[data-act="add-cust"]'); pg.wait_for_selector('#cn'); pg.fill('#cn', name); pg.fill('#cr', route); pg.click(f'.sheet label:has-text("{cyc}")'); sub(); pg.wait_for_timeout(200)
    shop('शर्मा स्टोर', 'स्टेशन रोड', 'रोज़'); shop('गुप्ता किराना', 'बाज़ार', 'हफ़्ता')
    check('शर्मा स्टोर' in main() and 'हफ़्ता' in main(), 'दुकानें रूट और भुगतान के साथ जुड़ीं')
    pg.click('[data-act="welcome-done"]'); pg.wait_for_selector('text=कल का ऑर्डर')
    check(pg.locator('a.tab').count() == 5 and pg.locator('a.tab:has-text("डिलीवरी")').count() == 1, 'वितरक के टैब: होम, दुकानें, ऑर्डर, डिलीवरी, और')

    pg.click('a.tab:has-text("ऑर्डर")'); pg.wait_for_selector('[data-act="dshop"]')
    pg.click('[data-act="dshop"]:has-text("शर्मा")'); pg.wait_for_selector('[data-in="dq"]')
    q = lambda shopname, item, v: pg.fill(f'.card:has(b:has-text("{shopname}")) .line:has-text("{item}") input', v)
    q('शर्मा', 'अमृत दूध', '25'); q('शर्मा', 'राज दूध', '30'); q('शर्मा', 'अमृत दही', '10'); pg.wait_for_timeout(150)
    check('अमृत दूध 25' in pg.inner_text('.card:has(b:has-text("शर्मा")) [data-sum]'), 'मात्रा भरते ही सार बदला')
    pg.click('[data-act="dsp-add"]'); pg.fill('#spn', 'अमूल खोआ'); pg.fill('#spq', '2'); pg.fill('#spr', '320'); pg.click('.sheet label:has-text("kg")'); sub(); pg.wait_for_timeout(200)
    pg.click('[data-act="dshop"]:has-text("गुप्ता")'); q('गुप्ता', 'अमृत दूध', '20'); q('गुप्ता', 'अमृत दही', '20'); pg.wait_for_timeout(150)
    pg.reload(); pg.wait_for_selector('[data-act="dco-open"]')
    m = main(); check('2/2 दुकान भरी' in m and '45 लीटर' in m and '2 कैरेट' in m and 'पन्नी' not in m, 'कंपनी का जोड़: अमृत 45 लीटर, राज 2 कैरेट')
    pg.click('[data-act="dco-open"]:has-text("अमृत")'); pg.wait_for_selector('[data-act="dco-send"]')
    pg.click('[data-act="dco-send"]'); pg.wait_for_timeout(150)
    u = pg.evaluate('window.__opened.slice(-1)[0] || ""')
    import urllib.parse
    txt = urllib.parse.unquote(u.split('text=')[-1])
    check('wa.me' in u and 'अमृत — ऑर्डर' in txt and 'अमृत दूध: 45 लीटर' in txt and 'अमृत दही 200g: 30 पीस → 3 पैकेट (36 पीस)' in txt, 'अमृत को WhatsApp पर: 45 लीटर, दही 3 पैकेट')
    pg.wait_for_timeout(200); pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    check('भेजा ✓' in main(), 'अमृत: भेजा ✓')

    pg.goto(BASE + '#/deliver?d=' + day(1)); pg.wait_for_selector('[data-act="dlv-open"]')
    check(pg.locator('[data-act="dlv-open"]').count() == 2 and '₹4,660' in main(), 'डिलीवरी: 2 दुकानें, कुल माल ₹4,660')
    pg.click('[data-act="dlv-open"]:has-text("शर्मा")'); pg.wait_for_selector('#dpa')
    check(pg.inner_text('[data-dlvamt]') == '₹3,160' and pg.locator('input[name^=out_]').count() == 1 and pg.input_value('input[name^=out_]') == '2', 'शर्मा: ₹3,160, सिर्फ़ राज के 2 कैरेट अपने-आप')
    pg.fill('#dpa', '1000'); sub(); pg.wait_for_timeout(250)
    check('दिया ✓ · ₹1,000' in main(), 'दिया ✓ और ₹1,000 मिला')
    pg.goto(BASE + '#/khata'); pg.wait_for_selector('#klist'); pg.click('#klist a.item:has-text("शर्मा")'); pg.wait_for_timeout(200)
    m = main(); check('₹2,160' in m and 'राज फ्रेश: 2 कैरेट दुकान पर' in m, 'दुकान का बाकी ₹2,160 और 2 कैरेट दुकान पर')
    pg.click('[data-act="entry-open"] >> nth=0'); pg.wait_for_selector('.sheet')
    check(pg.locator('.sheet [data-act="dlv-open"]').count() == 1, 'डिलीवरी वाली एंट्री सिर्फ़ डिलीवरी से बदलती है')
    pg.click('.sheet [data-act="dlv-open"]'); pg.wait_for_selector('#dpa'); pg.fill('input[name^=in_]', '1'); sub(); pg.wait_for_timeout(250)
    pg.goto(BASE + '#/c/' + pg.evaluate("location.hash").split('/')[-1]); pg.wait_for_timeout(200)
    pg.goto(BASE + '#/khata'); pg.click('#klist a.item:has-text("शर्मा")'); pg.wait_for_timeout(200)
    check('राज फ्रेश: 1 कैरेट दुकान पर' in main(), '1 खाली कैरेट लौटा → 1 बाकी')

    pg.goto(BASE + '#/dorder?d=' + day(2)); pg.wait_for_selector('[data-act="dcopy-all"]')
    pg.click('[data-act="dcopy-all"]'); pg.wait_for_timeout(250)
    check('2/2 दुकान भरी' in main() and 'अमूल खोआ' not in main(), 'पिछले दिन जैसा: दोनों दुकान भरीं, ख़ास सामान नहीं दोहराया')
    pg.goto(BASE + '#/home'); pg.wait_for_selector('text=आज की डिलीवरी')
    pg.screenshot(path='/tmp/dd_d1_home.png', full_page=True)
    pg.goto(BASE + '#/notify'); pg.wait_for_timeout(150)
    check('ऑर्डर लेने का समय' in main() and 'कंपनी को ऑर्डर भेजें' in main() and 'वसूली' in main() and 'गल्ला मिलान' not in main(), 'वितरक की घंटियाँ अलग')
    pg.goto(BASE + '#/dorder?d=' + day(1)); pg.click('[data-act="dshop"]:has-text("शर्मा")'); pg.wait_for_timeout(150)
    check(pg.locator('.card:has(b:has-text("शर्मा")) input[data-in="dq"][disabled]').count() >= 2, 'डिलीवर हो चुके ऑर्डर बदले नहीं जा सकते')
    pg.screenshot(path='/tmp/dd_d2_order.png', full_page=True)
    check(not errs, 'कोई JavaScript गलती नहीं: ' + '; '.join(errs))
    b.close()
print(f'{ok} checks passed')
