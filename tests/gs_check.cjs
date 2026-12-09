// Apps Script को नकली चीज़ों से चलाकर tick/plan/scan की जाँच
const fs = require('fs'), vm = require('vm'), crypto = require('crypto');
const props = {}, cache = {}, rows = [], fetched = [];
const sheet = { appendRow: (r) => rows.push(r.slice()), setFrozenRows() {}, getDataRange: () => ({ getValues: () => rows.map((r) => r.slice()) }),
  getRange: (n, c, h, w) => ({ setValue: (v) => { rows[n - 1][c - 1] = v; }, setValues: (vs) => { vs[0].forEach((v, i) => { rows[n - 1][c - 1 + i] = v; }); } }), deleteRow: (n) => rows.splice(n - 1, 1) };
const toS8 = (b) => Array.from(b, (x) => (x > 127 ? x - 256 : x));
const ctx = {
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: (k) => { delete props[k]; } }) },
  CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => { cache[k] = v; } }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) },
  SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => (rows.length ? sheet : null), insertSheet: () => sheet }) },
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
check(rows.length === 2 && rows[1][0] === 'U1' && !/रमेश|₹/.test(rows[1].join('|')), 'शीट में सिर्फ़ uid/समय — कोई नाम/रकम नहीं');
check(JSON.parse(rows[1][6]).length === 1, 'गलत रोज़ वाली याद हटाई');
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
rows[1][5] = '2020-01-01'; rows[1][4] = '[]'; rows[1][6] = JSON.stringify([['status', new Date(now + 330 * 60000 - 120000).toISOString().slice(11, 16)]]);
ctx.tick(); check(fetched.filter((f) => /fcm/.test(f.url)).length === 2, 'ऐप न खुले तो भी रोज़ का स्टेटस याद');
props.GEMINI_KEY = 'test-key';
const sc = post({ action: 'scan', tok, img: 'A'.repeat(5000), mime: 'image/jpeg' });
check(sc.ok && sc.rows.length === 2 && sc.rows[0].name === 'रमेश' && sc.rows[1].amt === 100 && sc.rows[1].type === 'jama', 'फ़ोटो से खाता: 2 एंट्री, फ़ोन नंबर हटा');
const gem = fetched.find((f) => /generativelanguage/.test(f.url)); check(gem && gem.opt.headers['x-goog-api-key'] === 'test-key' && !JSON.stringify(gem.opt.payload).includes('test-key'), 'चाबी सिर्फ़ header में');
{ const a = pushes[0].opt.headers.Authorization, jwt = a.match(/t=([^,]+)/)[1].split('.'), k = Buffer.from(pub.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const key = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: b64u(k.slice(1, 33)), y: b64u(k.slice(33)) }, format: 'jwk' });
  check(crypto.verify('sha256', Buffer.from(jwt[0] + '.' + jwt[1]), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(jwt[2].replace(/-/g, '+').replace(/_/g, '/'), 'base64')), 'VAPID हस्ताक्षर असली (ES256 सही)'); }
check(post({ action: 'scan', tok, img: 'A'.repeat(5000) }).ok, 'दूसरी फ़ोटो');
console.log(`\n${ok} ठीक, ${bad} गलत`); process.exit(bad ? 1 : 0);
