// Apps Script को नकली चीज़ों से चलाकर tick/plan/scan की जाँच
const fs = require('fs'), vm = require('vm'), crypto = require('crypto');
const props = {}, cache = {}, fetched = [], books = {};
const mk = (name) => { const rows = []; books[name] = rows; return { rows, appendRow: (r) => rows.push(r.slice()), setFrozenRows() {}, getDataRange: () => ({ getValues: () => rows.map((r) => r.slice()) }),
  getRange: (n, c, h, w) => ({ setValue: (v) => { rows[n - 1][c - 1] = v; }, setValues: (vs) => { vs[0].forEach((v, i) => { rows[n - 1][c - 1 + i] = v; }); } }), deleteRow: (n) => rows.splice(n - 1, 1) }; };
const sheets = {}; const rows = []; books.Push = rows;
const toS8 = (b) => Array.from(b, (x) => (x > 127 ? x - 256 : x));
const ctx = {
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: (k) => { delete props[k]; } }) },
  CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: (k) => { delete cache[k]; } }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) },
  SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n) => sheets[n] || null, insertSheet: (n) => { sheets[n] = mk(n); if (n === 'Push') { sheets[n].rows.length = 0; books.Push = sheets[n].rows; } return sheets[n]; } }) },
  ContentService: { createTextOutput: (s) => ({ setMimeType: () => ({ s }) }), MimeType: { JSON: 1 } },
  Utilities: {
    DigestAlgorithm: { SHA_256: 1 },
    computeDigest: (a, d) => toS8(crypto.createHash('sha256').update(typeof d === 'string' ? Buffer.from(d) : Buffer.from(d.map((x) => x & 255))).digest()),
    computeHmacSha256Signature: (d, k) => toS8(crypto.createHmac('sha256', Buffer.from(k.map((x) => x & 255))).update(Buffer.from(d.map((x) => x & 255))).digest()),
    base64EncodeWebSafe: (b) => (typeof b === 'string' ? Buffer.from(b) : Buffer.from(b.map((x) => x & 255))).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
    base64DecodeWebSafe: (s) => toS8(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')),
    getUuid: () => crypto.randomUUID(), newBlob: (s) => ({ getBytes: () => toS8(Buffer.from(s)) })
  },
  UrlFetchApp: { fetch: (url, opt) => { fetched.push({ url, opt }); if (/accounts:lookup/.test(url)) return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ users: [{ localId: 'U1' }] }) };
    if (/generativelanguage/.test(url) && /बिल पढ़ने में माहिर/.test(opt.payload)) return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"kind":"sup","party":"शर्मा ट्रेडर्स 9876543210","date":"2026-12-10","lines":[{"name":"चीनी","qty":"10","unit":"kg","rate":"42","amt":"420","unsure":["rate","xx"]},{"name":"","amt":0}],"total":"420","paid":"100","unsure":["date","bad"]}' }] } }] }) };
    if (/generativelanguage/.test(url)) return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"rows":[{"name":"रमेश 9876543210","amt":250,"type":"udhar"},{"name":"सुरेश","amt":"100","type":"jama","date":"2026-12-08"},{"name":"","amt":5}]}' }] } }] }) };
    return { getResponseCode: () => 201 }; } },
  ScriptApp: { getProjectTriggers: () => [], newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create() {} }) }) }) },
  Logger: { log: (m) => console.log('  log:', m) }, console, Date, JSON, Math
};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(process.argv[2], 'utf8'), ctx);
let ok = 0, bad = 0; const check = (c, m) => { if (c) ok++; else bad++; console.log((c ? '✓ ' : '✗ ') + m); };
ctx.setup();
const pub = JSON.parse(ctx.doGet().s).vapid; check(pub && pub.length > 80, 'VAPID चाबी बनी: ' + pub.slice(0, 12) + '…');
// असली P-256 चाबी से push subscription
const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
const b64u = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: b64u(ecdh.getPublicKey()), auth: b64u(crypto.randomBytes(16)) } };
const tok = 'x'.repeat(300), now = Date.now(), ist = (ms) => new Date(ms + 330 * 60000).toISOString().slice(0, 10);
const post = (b) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(b) } }).s);
check(post({ action: 'sub', tok: 'short', sub }).error === 'login', 'बिना लॉगिन टोकन मना');
check(post({ action: 'sub', tok, sub: { ...sub, endpoint: 'https://evil.com/x' } }).error === 'endpoint', 'अनजान push पता मना');
check(post({ action: 'sub', tok, sub, plan: [['galla:' + ist(now), now - 60000], ['orders:x', now + 3600e3], ['old:y', now - 3 * 3600e3]], upto: ist(now + 86400e3), daily: [['galla', '20:40'], ['bad', '10:00']] }).ok, 'फ़ोन जुड़ा');
const rows2 = books.Push; check(rows2.length === 2 && rows2[1][0] === 'U1' && !/रमेश|₹/.test(rows2[1].join('|')), 'शीट में सिर्फ़ uid/समय — कोई नाम/रकम नहीं');
check(JSON.parse(books.Push[1][6]).length === 1, 'गलत रोज़ वाली याद हटाई');
ctx.tick();
const pushes = fetched.filter((f) => /fcm/.test(f.url));
check(pushes.length === 1, 'समय हुई याद की एक घंटी (पुरानी/आगे वाली नहीं): ' + pushes.length);
check(pushes[0] && pushes[0].opt.headers['Content-Encoding'] === 'aes128gcm' && /^vapid t=.+, k=/.test(pushes[0].opt.headers.Authorization), 'encrypted + VAPID');
// असली ब्राउज़र की तरह खोलकर देखें (RFC 8291)
try {
  const body = Buffer.from(pushes[0].opt.payload.map((x) => x & 255)), salt = body.slice(0, 16), idlen = body[20], asPub = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
  const secret = ecdh.computeSecret(asPub), auth = Buffer.from(sub.keys.auth.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const hk = (salt, ikm, info, len) => Buffer.from(crypto.hkdfSync('sha256', ikm, salt, info, len));
  const ikm = hk(auth, secret, Buffer.concat([Buffer.from('WebPush: info\0'), ecdh.getPublicKey(), asPub]), 32);
  const cek = hk(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16), nonce = hk(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12);
  const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce); d.setAuthTag(ct.slice(-16)); const pt = Buffer.concat([d.update(ct.slice(0, -16)), d.final()]);
  const msg = JSON.parse(pt.slice(0, pt.lastIndexOf(2)).toString()); check(msg.i === 'galla:' + ist(now) && msg.t === 'गल्ला मिलान का समय', 'फ़ोन पर खुलने वाला संदेश सही: ' + msg.t);
} catch (e) { check(false, 'decrypt: ' + e.message); }
ctx.tick(); check(fetched.filter((f) => /fcm/.test(f.url)).length === 1, 'दोबारा नहीं बजी');
// ऐप कई दिन न खुले: plan पुराना → रोज़ वाली याद
books.Push[1][5] = '2020-01-01'; books.Push[1][4] = '[]'; books.Push[1][6] = JSON.stringify([['status', new Date(now + 330 * 60000 - 120000).toISOString().slice(11, 16)]]);
ctx.tick(); check(fetched.filter((f) => /fcm/.test(f.url)).length === 2, 'ऐप न खुले तो भी रोज़ का स्टेटस याद');
props.GEMINI_KEY = 'test-key';
const sc = post({ action: 'scan', tok, img: 'A'.repeat(5000), mime: 'image/jpeg' });
check(sc.ok && sc.rows.length === 2 && sc.rows[0].name === 'रमेश' && sc.rows[1].amt === 100 && sc.rows[1].type === 'jama', 'फ़ोटो से खाता: 2 एंट्री, फ़ोन नंबर हटा');
const gem = fetched.find((f) => /generativelanguage/.test(f.url)); check(gem && gem.opt.headers['x-goog-api-key'] === 'test-key' && !JSON.stringify(gem.opt.payload).includes('test-key'), 'चाबी सिर्फ़ header में');
{ const a = pushes[0].opt.headers.Authorization, jwt = a.match(/t=([^,]+)/)[1].split('.'), k = Buffer.from(pub.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const key = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: b64u(k.slice(1, 33)), y: b64u(k.slice(33)) }, format: 'jwk' });
  check(crypto.verify('sha256', Buffer.from(jwt[0] + '.' + jwt[1]), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(jwt[2].replace(/-/g, '+').replace(/_/g, '/'), 'base64')), 'VAPID हस्ताक्षर असली (ES256 सही)'); }
check(post({ action: 'scan', tok, img: 'A'.repeat(5000) }).ok, 'दूसरी फ़ोटो');
{ const bl = post({ action: 'bill', tok, imgs: ['A'.repeat(5000), 'B'.repeat(5000)], hint: 'sup', items: ['चीनी', 'आटा 9123456789'] });
  check(bl.ok && bl.bill.kind === 'sup' && bl.bill.party === 'शर्मा ट्रेडर्स' && bl.bill.lines.length === 1 && bl.bill.lines[0].qty === 10 && bl.bill.lines[0].unsure.join() === 'rate' && bl.bill.total === 420 && bl.bill.paid === 100 && bl.bill.unsure.join() === 'date', 'बिल की फ़ोटो: पार्टी (फ़ोन हटा), लाइन, कुल, जमा, शक वाले खाने');
  const g = JSON.parse(fetched.filter((f) => /generativelanguage/.test(f.url)).pop().opt.payload);
  check(g.contents[0].parts.length === 3 && g.contents[0].parts[0].text.includes('चीनी') && !g.contents[0].parts[0].text.includes('9123456789'), 'बिल: पूरा पन्ना + ज़ूम टुकड़ा, सामान सूची गई (फ़ोन नंबर नहीं)');
  check(post({ action: 'bill', tok, imgs: ['short'] }).error === 'img' && post({ action: 'bill', tok }).error === 'img', 'बिल: ग़लत/ख़ाली फ़ोटो रोकी'); }

// ---------- ऑनलाइन दुकान ----------
const get = (q) => JSON.parse(ctx.doGet({ parameter: q }).s);
const sv = post({ action: 'shop', tok, data: { name: 'MB Sweets', phone: '+91 9876543210', open: true, home: true, pick: true, min: 5000, items: [{ n: 'रसगुल्ला', r: 1500, u: 'पीस', p: 1 }, { n: 'काजू कतली', r: 90000, u: 'kg', p: 1 }, { n: 'बेकार', r: 0 }] } });
check(sv.ok && /^[a-z0-9]{6}$/.test(sv.code), 'दुकान की सूची सर्वर पर, कोड: ' + sv.code);
const cat = get({ a: 'shop', c: sv.code });
check(cat.ok && cat.shop.items.length === 2 && !('uid' in cat.shop) && cat.shop.phone === '9876543210', 'ग्राहक को सूची मिली (uid नहीं, बिना दाम वाला सामान नहीं)');
check(get({ a: 'shop', c: 'zzzzzz' }).error === 'shop', 'ग़लत कोड पर सूची नहीं');
const pushesBefore = fetched.filter((f) => /fcm/.test(f.url)).length;
const badO = post({ action: 'order', code: sv.code, o: { name: 'राम', phone: '12345', lines: [{ n: 'रसगुल्ला', q: 4 }] } });
check(badO.error === 'phone', 'ग़लत फ़ोन नंबर पर ऑर्डर नहीं');
check(post({ action: 'order', code: sv.code, o: { name: 'राम', phone: '9123456789', mode: 'pick', lines: [{ n: 'रसगुल्ला', q: 2 }] } }).error === 'min', 'कम से कम रकम से कम का ऑर्डर नहीं');
const od = post({ action: 'order', code: sv.code, o: { name: 'राम कुमार', phone: '+91 91234 56789', mode: 'home', addr: 'वार्ड 5, ननौरा', when: 'आज शाम', lines: [{ n: 'रसगुल्ला', q: 10, r: 1 }, { n: 'काजू कतली', q: 0.5 }, { n: 'नकली', q: 3 }] } });
check(od.ok && od.total === 15000 + 45000, 'ऑर्डर गया, दाम सर्वर ने ख़ुद जोड़े (ग्राहक का दाम नहीं माना): ₹' + (od.total / 100));
const op = fetched.filter((f) => /fcm/.test(f.url));
check(op.length === pushesBefore + 1, 'दुकानदार के फ़ोन पर तुरंत घंटी');
{ const body = Buffer.from(op[op.length - 1].opt.payload.map((x) => x & 255)), salt = body.slice(0, 16), idlen = body[20], asPub = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
  const secret = ecdh.computeSecret(asPub), auth = Buffer.from(sub.keys.auth.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const hk = (salt, ikm, info, len) => Buffer.from(crypto.hkdfSync('sha256', ikm, salt, info, len));
  const ikm = hk(auth, secret, Buffer.concat([Buffer.from('WebPush: info\0'), ecdh.getPublicKey(), asPub]), 32);
  const d = crypto.createDecipheriv('aes-128-gcm', hk(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16), hk(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12)); d.setAuthTag(ct.slice(-16));
  const pt = Buffer.concat([d.update(ct.slice(0, -16)), d.final()]).toString(); const m = JSON.parse(pt.slice(0, pt.lastIndexOf('\x02')));
  check(m.o === 1 && m.u === '#/inbox' && !/राम|9123|वार्ड/.test(pt), 'घंटी में सिर्फ़ रकम/सामान की गिनती — ग्राहक का नाम, फ़ोन, पता नहीं: ' + m.t); }
for (let i = 0; i < 5; i++) post({ action: 'order', code: sv.code, o: { name: 'x', phone: '9000000001', mode: 'pick', lines: [{ n: 'काजू कतली', q: 1 }] } });
check(post({ action: 'order', code: sv.code, o: { name: 'x', phone: '9000000001', mode: 'pick', lines: [{ n: 'काजू कतली', q: 1 }] } }).error === 'busy', 'एक फ़ोन से घंटे में 5 से ज़्यादा ऑर्डर नहीं');
const ib = post({ action: 'inbox', tok });
check(ib.ok && ib.list.length === 6 && ib.list.some((x) => x.name === 'राम कुमार' && x.addr), 'दुकान के ऐप को ऑर्डर मिले (नाम/पता सिर्फ़ दुकान को)');
// दोहराई घंटी: 5 मिनट बाद फिर
books.Orders.forEach((r, i) => { if (i) r[6] = Date.now() - 300000; });
const before = fetched.filter((f) => /fcm/.test(f.url)).length; ctx.tick();
check(fetched.filter((f) => /fcm/.test(f.url)).length - before === 6, 'जो ऑर्डर नहीं लिया, उसकी 5 मिनट बाद फिर घंटी');
books.Orders.forEach((r, i) => { if (i) { r[5] = 7; r[6] = 0; } });
const b2 = fetched.filter((f) => /fcm/.test(f.url)).length; ctx.tick();
check(fetched.filter((f) => /fcm/.test(f.url)).length === b2, '7 बार (30 मिनट) के बाद घंटी बंद');
check(post({ action: 'ack', tok, ids: ib.list.map((x) => x.id) }).n === 6 && books.Orders.length === 1, 'ऐप ने ले लिया → सर्वर से मिटा');


// ---------- ग्राहक के ऑर्डर की हालत + सहायक AI ----------
const o2 = post({ action: 'order', code: sv.code, o: { name: 'गीता', phone: '9333333333', mode: 'home', addr: 'वार्ड 1', dd: '2026-12-10', tm: '17:00', loc: '26.1542,85.8918', when: 'कल · शाम 5–8', lines: [{ n: 'रसगुल्ला', q: 4 }] } });
check(o2.ok && o2.t && o2.k, 'ऑर्डर पर ग्राहक को हालत देखने की गुप्त चाबी मिली');
check(get({ a: 'st', c: sv.code, t: o2.t, k: o2.k }).st === 'new', 'ग्राहक: हालत "new"');
check(get({ a: 'st', c: sv.code, t: o2.t, k: 'ग़लत' }).ok === false, 'ग़लत चाबी से हालत नहीं दिखती');
const ib2 = post({ action: 'inbox', tok }).list.find((x) => x.id === o2.t);
check(ib2 && ib2.dd === '2026-12-10' && ib2.tm === '17:00' && ib2.loc === '26.1542,85.8918', 'दुकान को दिन, समय और लोकेशन मिली');
check(post({ action: 'st', tok, id: o2.t, st: 'out' }).ok && get({ a: 'st', c: sv.code, t: o2.t, k: o2.k }).st === 'out', 'दुकान ने "रास्ते में" किया → ग्राहक को दिखा');
check(post({ action: 'st', tok, id: o2.t, st: 'hacked' }).ok === false, 'ग़लत हालत मना');
const st2 = books.Status.find((r) => r[0] === o2.t); check(st2 && !/गीता|9333|वार्ड/.test(st2.join('|')), 'हालत वाली शीट में नाम/फ़ोन/पता नहीं');
const ai = post({ action: 'ai', tok, q: 'आज कितना बिका?', ctx: JSON.stringify({ today: { sales: 1200 } }), hist: [{ r: 'u', t: 'नमस्ते' }, { r: 'a', t: 'नमस्ते!' }] });
check(ai.ok && ai.a, 'सहायक AI ने जवाब दिया');
const gcall = fetched.filter((f) => /generativelanguage/.test(f.url)).pop(), gb = JSON.parse(gcall.opt.payload);
check(gb.systemInstruction && gb.contents.length === 3 && gb.contents[2].parts[0].text.includes('आज कितना बिका'), 'AI को सिस्टम निर्देश + पिछली बातें + सवाल गया');
check(post({ action: 'ai', tok, q: 'x', ctx: 'राम 9123456789' }).error === 'pii', 'फ़ोन नंबर वाला संदर्भ AI को नहीं जाता');
console.log(`\n${ok} ठीक, ${bad} गलत`); process.exit(bad ? 1 : 0);
