"""हर स्क्रीन खोलो → कोई JS एरर नहीं; हर खिड़की (शीट) खोलकर फ़ोन का बैक → सिर्फ़ खिड़की बंद, पीछे की स्क्रीन वहीं"""
import sys, re
from playwright.sync_api import sync_playwright
src = open('tests/e2e_pro.py', encoding='utf-8').read(); MOCK = src.split('MOCK = r"""', 1)[1].split('"""', 1)[0]
SEED = open('tests/e2e_day.py', encoding='utf-8').read().split('SEED = """', 1)[1].split('"""', 1)[0]
BASE = 'http://localhost:8790/index.html'
ROUTES = ['', 'khata', 'c/c1', 'entry', 'billnew', 'orders', 'o/o1', 'o/o2', 'onew', 'galla', 'report', 'report?y=2026', 'sup', 's/s1', 'more', 'items', 'online', 'inbox', 'milk', 'milkneed',
          'fest', 'promises', 'scan', 'poster', 'notify', 'plan', 'brand', 'logo', 'stock', 'trash', 'collect', 'deliver', 'cos', 'dorder', 'soon', 'mbimport', 'setup']
SKIP = {'cloud-logout', 'logout', 'wipe', 'reset-all', 'mbi-pick', 'pick-logo', 'restore', 'scan-pick', 'scan-cam', 'ask', 'ask-mic', 'entry-mic', 'print', 'bt-print'}
bad = []
pg_hash = lambda x: x.evaluate('location.hash')
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844}, locale='hi-IN'); ctx.add_init_script(MOCK)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and not re.search(r'net::|Failed to load resource|wa\.me|favicon', m.text) else None)
    pg.goto(BASE); pg.wait_for_selector('main'); pg.evaluate(SEED); pg.reload(); pg.wait_for_selector('main')
    seen = set(); opened = 0
    for r in ROUTES:
        errs.clear(); pg.goto(BASE + '#/' + r); pg.wait_for_timeout(500)
        if errs: bad.append(f'#/{r}: ' + ' | '.join(errs[:2]))
        acts = pg.eval_on_selector_all('main [data-act]', "els => els.filter(e => e.offsetParent).map(e => e.dataset.act)")
        for a in dict.fromkeys(acts):
            if a in seen or a in SKIP: continue
            seen.add(a); pg.goto(BASE + '#/' + r); pg.wait_for_timeout(250); h0 = pg.evaluate('location.hash')
            el = pg.locator(f'main [data-act="{a}"]').first
            if not el.is_visible(): continue
            errs.clear()
            try: el.click(timeout=1500)
            except Exception: continue
            pg.wait_for_timeout(350)
            if errs: bad.append(f'#/{r} [{a}]: ' + ' | '.join(errs[:2]))
            if pg.locator('.sheet').count() and pg.locator('.sheet').first.is_visible() and pg.evaluate('location.hash') == h0:
                opened += 1; pg.evaluate('history.back()'); pg.wait_for_timeout(450)
                still = pg.locator('.sheet').count() and pg.locator('.sheet').first.is_visible()
                if still or pg.evaluate('location.hash') != h0: bad.append(f'#/{r} [{a}]: बैक दबाने पर ' + ('खिड़की बंद नहीं हुई' if still else 'पीछे की स्क्रीन बदल गई → ' + pg.evaluate('location.hash')))
    # पुष्टि वाली खिड़की: हाँ के बाद एक बैक = पिछली स्क्रीन (बेकार बैक नहीं) — नए पेज पर साफ़ शुरुआत
    c2 = b.new_context(viewport={'width': 390, 'height': 844}, locale='hi-IN'); c2.add_init_script(MOCK); pg = c2.new_page(); pg.goto(BASE); pg.wait_for_selector('main'); pg.evaluate(SEED); pg.reload(); pg.wait_for_selector('main')
    pg.goto(BASE + '#/s/s1'); pg.wait_for_timeout(300); pg.goto(BASE + '#/galla'); pg.wait_for_timeout(300)
    pg.click('[data-act="hub-sup"][data-k="pay"]'); pg.click('[data-act="sup-pick"][data-id="s1"]'); pg.fill('#ta', '99999'); pg.click('form[data-form="stx"] button[type=submit]'); pg.wait_for_selector('[data-act="confirm-yes"]')
    pg.click('[data-act="confirm-yes"]'); pg.wait_for_timeout(800)
    if pg.locator('.sheet').count() and pg.locator('.sheet').first.is_visible(): bad.append('पुष्टि के बाद खिड़की खुली रह गई')
    if pg.evaluate('location.hash') != '#/galla': bad.append('पुष्टि के बाद स्क्रीन बदल गई: ' + pg.evaluate('location.hash'))
    pg.evaluate('history.back()'); pg.wait_for_timeout(500)
    if pg.evaluate('location.hash') != '#/s/s1': bad.append('पुष्टि के बाद पहला बैक बेकार गया / ग़लत जगह: ' + pg.evaluate('location.hash'))
    # टैब: होम → खाता → ऑर्डर → हिसाब, फिर बैक = होम
    pg.goto(BASE + '#/home'); pg.wait_for_timeout(300)
    for t in ['#/khata', '#/orders', '#/galla']: pg.click(f'nav a.tab[href="{t}"]'); pg.wait_for_timeout(300)
    pg.evaluate('history.back()'); pg.wait_for_timeout(500)
    if pg.evaluate('location.hash') not in ('#/home', '#/'): bad.append('टैब बदलने के बाद बैक होम पर नहीं गया: ' + pg.evaluate('location.hash'))
    # डबल बैक से बंद
    c3 = b.new_context(viewport={'width': 390, 'height': 844}, locale='hi-IN'); c3.add_init_script(MOCK); q = c3.new_page(); q.goto(BASE); q.wait_for_selector('main'); q.evaluate(SEED); q.goto('about:blank'); q.goto(BASE + '#/home'); q.wait_for_selector('main'); q.wait_for_timeout(400)
    q.evaluate('setTimeout(() => history.back(), 0)'); q.wait_for_timeout(400)
    if 'फिर से बैक' not in q.inner_text('body') or 'index.html' not in q.url: bad.append('होम पर पहला बैक: सूचना नहीं आई / ऐप बंद हो गया')
    q.wait_for_timeout(2300); q.evaluate('setTimeout(() => history.back(), 0)'); q.wait_for_timeout(400)
    if 'index.html' not in q.url: bad.append('2 सेकंड बाद अकेला बैक दबाने से ऐप बंद हो गया (होना: सिर्फ़ सूचना)')
    q.evaluate('setTimeout(() => history.back(), 0)'); q.wait_for_timeout(700)
    if 'index.html' in q.url: bad.append('डबल बैक से ऐप बंद नहीं हुआ')
    q = c3.new_page(); q.goto(BASE + '#/o/o1'); q.wait_for_selector('main'); q.wait_for_timeout(300); q.evaluate('setTimeout(() => history.back(), 0)'); q.wait_for_timeout(500)
    if 'index.html' in q.url and pg_hash(q) not in ('#/home', '#/'): bad.append('घंटी/लिंक वाली स्क्रीन से बैक होम पर नहीं गया: ' + pg_hash(q))
    if 'index.html' not in q.url: bad.append('स्क्रीन से एक बैक में ऐप बंद हो गया')
    b.close()
print(f'स्क्रीन: {len(ROUTES)} · बटन जाँचे: {len(seen)} · खिड़कियाँ बैक से जाँचीं: {opened}')
for x in bad: print('BAD', x)
print('सब ठीक' if not bad else f'गड़बड़: {len(bad)}')
sys.exit(1 if bad else 0)
