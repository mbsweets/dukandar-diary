"""MB Sweets → दुकानदार डायरी: पुराने ऐप का हिसाब लाना (कुल मिलान), ऑर्डर के लिए दूध, ऑनलाइन ऑर्डर का दिन/समय/लोकेशन + ग्राहक को हालत,
सहायक AI (फ़ोन नंबर नहीं) + याद रखो, रिपोर्ट PDF, ग्राहक पेज पर दिन/समय और हालत।"""
import sys, json, datetime, re
from playwright.sync_api import sync_playwright
BASE = 'http://localhost:8790/index.html'
ok = 0
def check(cond, name):
    global ok
    if not cond: print('FAIL', name); sys.exit(1)
    ok += 1; print('PASS', name)
src = open('tests/e2e_pro.py').read()
MOCK = re.search(r'MOCK = r"""(.*?)"""', src, re.S).group(1).replace("if (action === 'shop') return { ok: true, code: 'abc234' };", "if (action === 'shop') return { ok: true, code: 'abc234' };\n  if (action === 'ai') return { ok: true, a: 'दुकान ठीक चल रही है — कल की बिक्री अच्छी थी।' };") + "\nwindow.__printed = 0; window.print = () => { window.__printed++; };"
READ = re.search(r'READ = """(.*?)"""', src, re.S).group(1)
T = datetime.date.today(); d = lambda n: (T + datetime.timedelta(days=n)).isoformat()
ms = lambda s: int(datetime.datetime.fromisoformat(s + 'T10:00:00').timestamp() * 1000)
MB = {
  'shop': {'name': 'Maa Bhagwati Misthan Bhandar', 'addr': 'Nanaura, Darbhanga', 'phone': '8002010218', 'owner': 'Pankaj Gupta'},
  'items': [{'id': 'i1', 'name': 'रसगुल्ला (किलो)', 'cat': 'mithai', 'unit': 'किलो', 'price': 320}, {'id': 'i2', 'name': 'रसगुल्ला (पीस)', 'cat': 'mithai', 'unit': 'पीस', 'price': 15}, {'id': 'i11', 'name': 'मोतीचूर लड्डू', 'cat': 'mithai', 'unit': 'किलो', 'price': 240}],
  'customers': [{'id': 'c1', 'name': 'राम', 'phone': '9123456789', 'address': 'वार्ड 2'}, {'id': 'c2', 'name': 'श्याम', 'phone': ''}],
  'orders': [{'id': 'o1', 'no': 7, 'customerId': 'c1', 'date': d(1) + 'T16:00', 'items': [{'lid': 'l1', 'iid': 'i1', 'name': 'रसगुल्ला (किलो)', 'unit': 'किलो', 'rate': 320, 'qty': 2.5}], 'payments': [{'id': 'p1', 'amount': 300, 'date': d(-1), 'm': 'u'}], 'cancelled': False, 'notes': 'शादी', 'createdAt': ms(d(-1))},
             {'id': 'o2', 'no': 8, 'customerId': 'c2', 'date': d(-8) + 'T10:00', 'items': [{'iid': 'i2', 'name': 'रसगुल्ला (पीस)', 'unit': 'पीस', 'rate': 15, 'qty': 10, 'delivered': True}], 'payments': [{'id': 'p2', 'amount': 100, 'date': d(-8), 'm': 'c'}], 'cancelled': False, 'createdAt': ms(d(-8))}],
  'khata': {'parties': [{'id': 'k1', 'name': 'राम', 'phone': '9123456789'}, {'id': 'k2', 'name': 'मोहन', 'phone': ''}],
            'entries': [{'id': 'e1', 'partyId': 'k1', 'type': 'u', 'amount': 500, 'date': d(-40)}, {'id': 'e2', 'partyId': 'k1', 'type': 'j', 'amount': 200.5, 'date': d(-30), 'note': 'PhonePe'}, {'id': 'e3', 'partyId': 'k2', 'type': 'u', 'amount': 120, 'date': d(-20)}]},
  'sup': [{'id': 'amrit', 'n': 'अमृत डेयरी', 'on': True, 'it': [{'id': 's1', 'n': 'दूध', 'u': 'लीटर', 'r': 56, 'cr': 12}]}],
  'daily': [{'d': d(-5), 'gm': 1, 'gc': 1500, 'upi': 700, 'xe': [{'b': 'gas', 'v': 200, 'pm': 'g'}], 'hm': [{'n': 'राशन', 'v': 300}], 'sm': [{'s': 'amrit', 'v': 1000, 'pm': ''}], 'sp': [{'s': 'amrit', 'v': 400}]}],
  'loyal': {'m': [{'id': 'm1', 'name': 'राम', 'phone': '9123456789'}], 'b': [{'m': 'm1', 't': ms(d(-10)), 'p': 12}]}
}
open('/tmp/mb-backup.json', 'w').write(json.dumps(MB, ensure_ascii=False))

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844}, locale='hi-IN', accept_downloads=True); ctx.add_init_script(MOCK)
    CAT = open('/home/claude/mb-sweets/catalog.js', encoding='utf-8').read()   # MB की असली catalog.js (सिर्फ़ पढ़कर) — लाइव पर यही रास्ता
    ctx.route('**/mb-sweets/catalog.js', lambda rt: rt.fulfill(status=200, content_type='application/javascript', body=CAT))
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and 'speech' not in m.text.lower() and errs.append(m.text))
    body = lambda: pg.inner_text('body')
    pg.goto(BASE + '#/mbimport'); pg.wait_for_selector('[data-act="mbi-pick"]')
    check(True, 'नए फ़ोन पर सीधे "MB से हिसाब लाएँ" खुलता है (सेटअप से पहले)')
    with pg.expect_file_chooser() as fc: pg.click('[data-act="mbi-pick"]')
    fc.value.set_files('/tmp/mb-backup.json'); pg.wait_for_selector('[data-act="mbi-go"]')
    t = body(); check('mb-backup.json' in t and 'उधारी' in t, 'फ़ाइल पढ़ी: पहले गिनती और MB के कुल दिखे')
    pg.click('[data-act="mbi-go"]'); pg.wait_for_selector('text=अब ये 3 काम')
    t = body(); check('सब हिसाब आ गया' in t and t.count('✓') >= 6 and '✗' not in t, 'MB के कुल = डायरी के कुल (उधारी, एडवांस, ऑर्डर बाकी, सप्लायर, पॉइंट) ✓')
    pg.goto(BASE + '#/khata'); pg.wait_for_selector('text=मोहन')
    check('राम' in body() and '₹299.50' in body(), 'खाता: राम ₹299.50 बाकी, मोहन भी')
    pg.goto(BASE + '#/home'); pg.wait_for_selector('text=Maa Bhagwati')
    check(True, 'होम खुला — दुकान का नाम MB से')
    pg.goto(BASE + '#/milkneed'); pg.wait_for_selector('main h1')
    check('5 L' in body(), 'ऑर्डर के लिए दूध: कल 2.5 kg रसगुल्ला = 5 L')
    pg.goto(BASE + '#/s/mb-amrit'); pg.wait_for_selector('main h1')
    check('₹600' in body(), 'सप्लायर अमृत: पुराना बाकी ₹600')
    # MB जैसा रात का हिसाब
    pg.goto(BASE + '#/galla'); pg.click('text=गल्ले का पैसा लिखें'); pg.wait_for_selector('#cs')
    pg.fill('#cs', '2000'); pg.fill('#cu', '5000'); pg.click('form[data-form="cashstart"] button[type=submit]'); pg.wait_for_timeout(400)
    check(pg.locator('[data-act="gl-set"][data-k="xsale"].on').count() == 1, 'MB से आने पर MB के गल्ले वाले नियम अपने-आप चालू')
    check('आज का हिसाब' in body() and pg.locator('#gc').count() == 0, 'MB तरीका: नीचे वाला गल्ला गिनना नहीं पड़ता')
    pg.fill('#gm', '2500'); pg.wait_for_timeout(150)
    import re
    dt = pg.inner_text('[data-diff]'); mm = re.search(r'बिना बिल की नकद बिक्री: ₹([\d,]+)', dt); A = int(mm.group(1).replace(',', '')) if mm else -1
    check(A >= 0 and 'ऊपर वाले गल्ले में होना चाहिए' in pg.inner_text('[data-next]'), f'ऊपर रखे ₹2,500 → बिना बिल की नकद बिक्री ₹{A} + ऊपर वाले गल्ले की रकम दिखी')
    pg.fill('#gp', '300'); pg.wait_for_timeout(150)
    check('बिना बिल की UPI बिक्री: ₹300' in pg.inner_text('[data-upi]'), 'Paytm ₹300 → बिना बिल की UPI बिक्री ₹300')
    pg.click('form[data-form="close"] button[type=submit]'); pg.wait_for_selector('text=दिन बंद हो गया ✓')
    dy = [x for x in pg.evaluate(READ, 'days') if x.get('closedAt') and x.get('src') != 'mb'][0]
    check(dy['xcash'] == A * 100 and dy['xupi'] == 30000 and dy['moved'] == 250000, 'दिन बंद: नकद/UPI बिक्री और ऊपर रखे नोट सेव')
    pg.goto(BASE + '#/report'); pg.wait_for_selector('main h1')
    check(f'₹{A + 300:,}'.replace(',', ',') in body() or f'₹{A + 300}' in body(), 'रिपोर्ट की बिक्री में भी जुड़ी')
    mbd = [x for x in pg.evaluate(READ, 'days') if x.get('src') == 'mb']
    qs = {q['mode']: q['amt'] for q in (mbd[0]['qs'] if mbd else [])}
    check(len(mbd) == 1 and qs.get('cash') == 150000 and qs.get('upi') == 70000, 'MB के दिन की बिक्री आई: नकद ₹1,500 · UPI ₹700')
    ex = [x for x in pg.evaluate(READ, 'expenses') if x.get('src') == 'mb']
    check(sorted((x['kind'], x['amt']) for x in ex) == [('home', 30000), ('shop', 20000)], 'MB का खर्च (गैस ₹200) और घर (राशन ₹300) आया')
    sx = [x for x in pg.evaluate(READ, 'stx') if x['sid'] == 'mb-amrit' and not x.get('del')]
    check(sum(x['amt'] if x['kind'] == 'buy' else -x['amt'] for x in sx) == 60000 and any(x['id'].startswith('mb-sm-') for x in sx), 'सप्लायर का पूरा इतिहास आया, बाकी ₹600 वही')
    # दोबारा डालना = कोई दोहराव नहीं
    n_before = len(pg.evaluate(READ, 'entries'))
    pg.goto(BASE + '#/mbimport'); pg.reload(); pg.wait_for_selector('[data-act="mbi-pick"]')
    with pg.expect_file_chooser() as fc: pg.click('[data-act="mbi-pick"]')
    fc.value.set_files('/tmp/mb-backup.json'); pg.wait_for_selector('[data-act="mbi-go"]'); pg.click('[data-act="mbi-go"]'); pg.wait_for_selector('text=अब ये 3 काम')
    check(len(pg.evaluate(READ, 'entries')) == n_before and len(pg.evaluate(READ, 'customers')) == 3, 'दोबारा डालने पर कुछ दोहराया नहीं गया')
    # "बैकअप फ़ाइल से वापस लाएँ" में MB की फ़ाइल डालें तो भी सही जगह
    pg.goto(BASE + '#/more'); pg.wait_for_selector('[data-act="restore"]')
    with pg.expect_file_chooser() as fc: pg.click('[data-act="restore"]')
    fc.value.set_files('/tmp/mb-backup.json'); pg.wait_for_selector('[data-act="mbi-go"]')
    check('#/mbimport' in pg.url, 'गलत बटन (बैकअप से वापस) में MB फ़ाइल डाली → अपने-आप "MB से हिसाब लाएँ" पर')
    # ऑनलाइन ऑर्डर: दिन/समय/लोकेशन + हालत
    pg.goto(BASE + '#/online'); pg.click('[data-act="cloud-login"]'); pg.wait_for_selector('[data-act="onl-start"]'); pg.click('[data-act="onl-start"]'); pg.wait_for_selector('.qr-big svg')
    pg.evaluate("""async (dd) => { const db = await new Promise((res) => { const r = indexedDB.open('dukandar-diary'); r.onsuccess = () => res(r.result); }); await new Promise((res) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put({ k: 'oin', v: [{ id: 'w5', at: Date.now(), name: 'गीता', phone: '9333333333', mode: 'home', addr: 'वार्ड 1', when: 'परसों · शाम 5–8', dd, tm: '17:00', loc: '26.15420,85.89180', note: '', lines: [{ n: 'रसगुल्ला (किलो)', q: 1, u: 'kg', r: 32000, p: 1, a: 32000 }], total: 32000 }] }); t.oncomplete = res; }); db.close(); }""", d(2))
    pg.reload(); pg.wait_for_selector('#oa .oa')
    check('नक्शे पर देखें' in pg.inner_text('#oa') and 'परसों' in pg.inner_text('#oa'), 'पूरी स्क्रीन ऑर्डर: समय + नक्शे का लिंक')
    pg.click('[data-act="oin-ok"]'); pg.wait_for_timeout(600)
    od = [o for o in pg.evaluate(READ, 'orders') if o.get('web') == 'w5'][0]
    check(od['day'] == d(2) and od['time'] == '17:00' and 'maps.google.com/?q=26.15420,85.89180' in od['note'] and od.get('wst') == 'accepted', 'मंज़ूर: ग्राहक का चुना दिन/समय, लोकेशन लिंक, हालत "मंज़ूर" गई')
    pg.goto(BASE + '#/o/' + od['id']); pg.wait_for_selector('[data-act="web-out"]'); pg.click('[data-act="web-out"]'); pg.wait_for_timeout(400)
    pg.click('[data-act="o-alldone"]') if pg.locator('[data-act="o-alldone"]').count() else pg.click('[data-act="o-done"][data-i="0"]')
    pg.wait_for_timeout(500)
    sts = [x['body']['st'] for x in json.loads(pg.evaluate("localStorage.getItem('__srv')")) if x['action'] == 'st']
    check(sts == ['accepted', 'out', 'delivered'], 'ग्राहक को हालत: मंज़ूर → रास्ते में → पहुँचा')
    # सहायक AI
    pg.goto(BASE + '#/home'); pg.click('[data-act="ask"]'); pg.wait_for_selector('form[data-form="ask"]')
    pg.fill('form[data-form="ask"] input[name=q]', 'याद रखो दूध 60 रुपये लीटर आता है'); pg.click('form[data-form="ask"] button[type=submit]'); pg.wait_for_selector('[data-ans]')
    check('याद रख लिया' in pg.inner_text('[data-ans]'), 'सहायक: "याद रखो" से बात सीखी')
    pg.fill('form[data-form="ask"] input[name=q]', 'दुकान कैसी चल रही है, क्या सुधार करूँ?'); pg.click('form[data-form="ask"] button[type=submit]'); pg.wait_for_function("document.querySelector('[data-ans]') && document.querySelector('[data-ans]').innerText.includes('ठीक चल रही')", timeout=5000)
    ai = [x['body'] for x in json.loads(pg.evaluate("localStorage.getItem('__srv')")) if x['action'] == 'ai'][-1]
    check(not re.search(r'[6-9]\d{9}', ai['ctx']) and 'राम' in ai['ctx'] and 'दूध 60 रुपये' in ai['ctx'] and 'वार्ड' not in ai['ctx'], 'AI को नाम/रकम/सिखाई बात गई — फ़ोन नंबर और पता नहीं')
    pg.fill('form[data-form="ask"] input[name=q]', 'राम का कितना बाकी'); pg.click('form[data-form="ask"] button[type=submit]'); pg.wait_for_timeout(200)
    check('₹299.50' in pg.inner_text('[data-ans]') and pg.locator('[data-act="ask-ai"]').count() == 1, 'सीधा सवाल फ़ोन में ही + "AI से विस्तार से" बटन')
    pg.click('.sheet [data-act="sheet-close"]'); pg.wait_for_timeout(200)
    # रिपोर्ट PDF
    pg.goto(BASE + '#/report'); pg.click('[data-act="rep-pdf"]'); pg.wait_for_timeout(200)
    check(pg.evaluate('window.__printed') == 1 and 'Maa Bhagwati' in pg.inner_text('#print'), 'रिपोर्ट: PDF/प्रिंट')
    check(not errs, 'कोई JS एरर नहीं: ' + '; '.join(errs[:3]))
    # ग्राहक पेज: दिन/समय + हालत
    pg2 = ctx.new_page(); e2 = []; pg2.on('pageerror', lambda e: e2.append(str(e))); posted = []
    def route(rt):
        q = rt.request.url
        if rt.request.method == 'GET' and 'a=st' in q: rt.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'st': 'out', 'at': 1796800000000}))
        elif rt.request.method == 'GET': rt.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'shop': {'name': 'MB', 'phone': '8002010218', 'open': True, 'home': True, 'pick': True, 'min': 0, 'items': [{'n': 'रसगुल्ला (पीस)', 'r': 1500, 'u': 'पीस', 'p': 1}]}}))
        else: posted.append(json.loads(rt.request.post_data)); rt.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'no': 'AB12', 'total': 3000, 't': 'tid1', 'k': 'key1'}))
    pg2.route('https://script.google.com/**', route)
    pg2.goto('http://localhost:8790/order.html?s=abc234'); pg2.wait_for_selector('[data-n]')
    pg2.click('[data-n="रसगुल्ला (पीस)"]'); pg2.click('[data-n="रसगुल्ला (पीस)"][data-d="1"]'); pg2.click('#bar .btn'); pg2.wait_for_selector('#fn')
    pg2.click(f'[data-dd="{d(1)}"]'); pg2.click('[data-sl="17:00"]')
    pg2.fill('#fn', 'गीता'); pg2.fill('#fp', '9333333333'); pg2.fill('#fa', 'वार्ड 1'); pg2.click('#send'); pg2.wait_for_selector('text=ऑर्डर की हालत देखें')
    o = posted[-1]['o']; check(o['dd'] == d(1) and o['tm'] == '17:00' and 'शाम 5–8' in o['when'], 'ग्राहक पेज: दिन (कल) + समय (शाम 5–8) चुना')
    pg2.click('text=ऑर्डर की हालत देखें'); pg2.wait_for_selector('.steps')
    check('रास्ते में है' in pg2.inner_text('.steps .now'), 'ग्राहक को हालत दिखी: रास्ते में है')
    pg2.goto('http://localhost:8790/order.html?s=abc234'); pg2.wait_for_selector('[data-n]')
    check('आपके ऑर्डर' in pg2.inner_text('#m'), 'ग्राहक पेज पर "आपके ऑर्डर" — हालत का लिंक याद रहा')
    check(not e2, 'ग्राहक पेज पर कोई एरर नहीं')
    b.close()
print(f'\nसब ठीक: {ok}')
