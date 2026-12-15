import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { qrCaption, reminderText, entryText, dueHead, payPageLink, payParams, shortPayLink, APP_URL } from '../js/ledger.js';
import { shareFile } from '../js/brand.js';

const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('QR संदेश: रकम और UPI ID, कच्चा upi:// लिंक नहीं', () => {
  const t = qrCaption({ shop: 'मां भगवती', paise: 7000, vpa: 'abc@ybl' });
  assert.match(t, /₹70/); assert.match(t, /abc@ybl/); assert.doesNotMatch(t, /upi:\/\//);
  assert.doesNotMatch(qrCaption({ shop: 'S', paise: 100, vpa: 'a@b', lang: 'en' }), /upi:\/\//);
  assert.doesNotMatch(reminderText({ shop: 'S', name: 'R', bal: 7000, link: 'UPI a@b' }), /upi:\/\//);
});

test('कोई भी संदेश (WhatsApp/शेयर) कच्चा upi:// लिंक नहीं भेजता', () => {
  for (const m of app.matchAll(/(waOpen|shareText)\(([^;]*)/g)) assert.doesNotMatch(m[2], /upiFor\(|upiLink\(/, m[0].slice(0, 80));
  assert.doesNotMatch(app, /पेमेंट लिंक भेजें/);
});

test('WhatsApp बटन सीधे ग्राहक की चैट खोलता है, संदेश में भुगतान पेज का लिंक; फ़ोटो बटन अलग', () => {
  const rw = app.slice(app.indexOf("'remind-wa':"), app.indexOf("'remind-sms':"));
  assert.match(rw, /'remind-wa': \(\) => \{ const c = cust\(route\(\)\.id\); waOpen\(c\.phone, reminder\(/);
  assert.match(rw, /'rem-img-wa':[^\n]*openSheet\(\{ type: 'billimg', rcid: c\.id, cap:/);
  assert.match(app, /link: payShort\(bal\), app: APP_URL/);
  const se = app.slice(app.indexOf('async function saveEntry'), app.indexOf('const rateLbl'));
  assert.match(se, /const cap = entryText\(\{[^}]*link: payShort\(after\), app: APP_URL/);
  // बाकी हो और UPI ID हो: QR रसीद + संदेश एक ही शेयर में; बाकी न हो तो सीधी चैट
  assert.match(se, /qrSend = !!\(S\.set\.wa && c\.phone && after > 0 && payShort\(after\)\)/);
  assert.match(se, /if \(S\.set\.wa && c\.phone && !qrSend\) waOpen\(c\.phone, cap\)/);
  // सेव होते ही: फ़ोटो कॉपी + चैट अपने आप; कॉपी न हो तो फ़ोटो वाली खिड़की
  assert.match(se, /const auto = qrSend \? autoChat\(c\.phone, cap, \(\) => entryImg\(e, c, after\)\) : null/);
  assert.match(se, /auto\.then\(\(ok\) => \{ if \(!ok\) openSheet\(\{ type: 'billimg', eid: e\.id, cap \}\)/);
});

test('वितरक: डिलीवरी पर बाकी हो तो बिल की QR फ़ोटो + संदेश साथ; फ़ोटो बटन में भी संदेश', () => {
  const dl = app.slice(app.indexOf("if (kind === 'dlv')"), app.indexOf("if (kind === 'opay')"));
  assert.match(dl, /if \(dm && dm\.pl\) \{[^\n]*\n\s*autoChat\(sc\.phone, dm\.t, \(\) => dlvImg\(nrow\)\)\.then\(\(ok\) => \{ if \(!ok\) openSheet\(\{ type: 'billimg', did: nrow\.id, cap: dm\.t \}\)/);
  assert.match(app, /'dlv-img':[^\n]*cap: dlvMsg\(row, sc\)\.t/);
  assert.match(app, /'rem-img':[^\n]*cap: reminder\(c,/);
  assert.doesNotMatch(app, /link: payLink\(/); // संदेशों में लंबा लिंक नहीं
});

test('shareFile: फ़ोटो के साथ संदेश भी जाता है (WhatsApp में caption)', async () => {
  let got = null;
  Object.defineProperty(globalThis, 'navigator', { value: { canShare: () => true, share: async (d) => { got = d; } }, configurable: true });
  const r = await shareFile(new Blob(['x'], { type: 'image/png' }), 'yaad.png', 'दुकान', 'नमस्ते');
  assert.equal(r, 'shared'); assert.equal(got.text, 'नमस्ते'); assert.equal(got.files[0].name, 'yaad.png');
  got = null; await shareFile(new Blob(['x'], { type: 'image/png' }), 'b.png', 'दुकान');
  assert.equal(got.text, undefined);
  Object.defineProperty(globalThis, 'navigator', { value: { canShare: (d) => !d.text, share: async (d) => { got = d; } }, configurable: true }); // कुछ फ़ोन फ़ोटो+टेक्स्ट साथ नहीं लेते
  await shareFile(new Blob(['x'], { type: 'image/png' }), 'c.png', 'दुकान', 'नमस्ते');
  assert.equal(got.text, undefined); assert.equal(got.files.length, 1);
});

test('भुगतान पेज का लिंक: https, दबने वाला, पेज उसे सही पढ़ता है', () => {
  const base = 'https://mbsweets.github.io/dukandar-diary/pay.html';
  const l = payPageLink({ base, vpa: 'pk20@ybl', payee: 'Maa Bhagwati', paise: 7050, note: 'Khata Sudhir' });
  assert.ok(l.startsWith(base + '?')); assert.doesNotMatch(l, /\s|upi:\/\//);
  const P = payParams(new URL(l).search);
  assert.equal(P.pa, 'pk20@ybl'); assert.equal(P.am, '70.50'); assert.equal(P.pn, 'Maa Bhagwati');
  assert.match(P.upi, /^upi:\/\/pay\?pa=pk20%40ybl&pn=Maa\+Bhagwati&cu=INR&am=70\.50&tn=Khata\+Sudhir$/);
  assert.equal(payPageLink({ base, vpa: '', paise: 100 }), '');
  const h = payParams(new URL(payPageLink({ base, vpa: 'ab@ybl', payee: '', paise: 100, shop: 'माँ भगवती' })).search);
  assert.equal(h.sn, 'माँ भगवती'); assert.doesNotMatch(h.upi, /sn=|%E0/); // हिंदी नाम सिर्फ़ पेज पर, UPI लिंक में नहीं
  for (const bad of ['', '?pa=abc', '?pa=a@b&am=1e9', '?pa=<x>@ybl', '?pa=a@ybl&am=-5']) assert.equal(payParams(bad), null, bad);
});

test('छोटा पे लिंक: …/pay?UPI-ID/रकम, पेज उसे पढ़कर रकम भरा UPI लिंक बनाता है', () => {
  const base = 'https://mbsweets.github.io/dukandar-diary/pay';
  const l = shortPayLink({ base, vpa: '9608276093@upi', paise: 78000 });
  assert.equal(l, base + '?9608276093/upi/780'); assert.ok(l.length < 70);
  const P = payParams(new URL(l).search);
  assert.equal(P.pa, '9608276093@upi'); assert.equal(P.am, '780'); assert.equal(P.upi, 'upi://pay?pa=9608276093%40upi&cu=INR&am=780');
  assert.equal(payParams(new URL(shortPayLink({ base, vpa: 'pk.20@okhdfcbank', paise: 7050 })).search).am, '70.50');
  for (const bad of [{ vpa: '', paise: 100 }, { vpa: 'a@b', paise: 0 }, { vpa: 'x y@ybl', paise: 100 }]) assert.equal(shortPayLink({ base, ...bad }), '');
  for (const bad of ['?a/b/1', '?ab/ybl/1e9', '?ab/ybl/-5', '?ab/ybl/5/x', '?<x>/ybl/5']) assert.equal(payParams(bad), null, bad);
});

test('संदेश: छोटा "पे करें" लिंक, फिर धन्यवाद, फिर ऐप की लाइन', () => {
  const link = 'https://x.io/pay?ab/ybl/70';
  const r = reminderText({ shop: 'S', name: 'R', bal: 7000, link, app: APP_URL });
  assert.equal(r, `💰 *कुल बाकी: ₹70*\n\nनमस्ते R जी, S में आपका ₹70 बकाया है। सुविधा हो तो चुका दीजिए।\n👉 पे करें: ${link}\nधन्यवाद।\n\n📲 दुकानदार डायरी ऐप डाउनलोड करें: ${APP_URL}`);
  assert.equal(reminderText({ shop: 'S', name: 'R', bal: 7000 }), '💰 *कुल बाकी: ₹70*\n\nनमस्ते R जी, S में आपका ₹70 बकाया है। सुविधा हो तो चुका दीजिए।\nधन्यवाद।');
  assert.match(entryText({ shop: 'S', name: 'R', kind: 'udhar', amt: 7000, after: 7000, link, app: APP_URL }), /अब बाकी ₹70।\n👉 पे करें: https:\/\/x\.io\/pay\?ab\/ybl\/70\nधन्यवाद।\n\n📲 दुकानदार डायरी ऐप/);
  assert.equal(entryText({ shop: 'S', name: 'R', kind: 'jama', amt: 7000, after: 0, link, app: APP_URL }), entryText({ shop: 'S', name: 'R', kind: 'jama', amt: 7000, after: 0 }));
  assert.match(entryText({ shop: 'S', name: 'R', kind: 'jama', amt: 100, after: 0 }), /हिसाब बराबर। धन्यवाद।$/);
  assert.match(qrCaption({ shop: 'S', paise: 7000, vpa: 'ab@ybl', link, app: APP_URL }), /👉 पे करें: .*\n\n📲/);
  assert.match(reminderText({ shop: 'S', name: 'R', bal: 7000, link, app: APP_URL, lang: 'en' }), /👉 Pay: .*\nThank you\.\n\n📲 Get the Dukandar Diary app/);
});

test('बाकी रकम संदेश की पहली लाइन में मोटे अक्षर में; बाकी न हो तो नहीं', () => {
  assert.ok(entryText({ shop: 'S', name: 'R', kind: 'udhar', amt: 20800, after: 120800 }).startsWith('💰 *कुल बाकी: ₹1,208*\n\n'));
  assert.ok(entryText({ shop: 'S', name: 'R', kind: 'jama', amt: 500, after: 0 }).startsWith('नमस्ते'));
  assert.ok(entryText({ shop: 'S', name: 'R', kind: 'jama', amt: 500, after: -100 }).startsWith('नमस्ते'));
  assert.ok(reminderText({ shop: 'S', name: 'R', bal: 7000, lang: 'en' }).startsWith('💰 *Total due: ₹70*\n\n'));
  assert.ok(qrCaption({ shop: 'S', paise: 7000, vpa: 'ab@ybl' }).startsWith('💰 *भुगतान की रकम: ₹70*\n\nS\n'));
  assert.equal(dueHead(0), '');
  assert.equal(dueHead(12345), '💰 *कुल बाकी: ₹123.45*\n\n');
});

test('pay.html: पेज का टेक्स्ट textContent से (कोई innerHTML में लिंक का हिस्सा नहीं), offline सूची में', () => {
  const h = readFileSync(new URL('../pay.html', import.meta.url), 'utf8');
  assert.match(h, /payParams\(location\.search\)/);
  for (const m of h.matchAll(/innerHTML\s*=\s*([^;]+)/g)) assert.equal(m[1].trim(), 'qrSvg(P.upi)');
  assert.match(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), /'pay\.html'/);
});

test('सीधी चैट: फ़ोटो क्लिपबोर्ड में (PNG), फिर ग्राहक की wa.me चैट संदेश के साथ; "एक साथ" बटन भी रहता है', () => {
  const h = app.slice(app.indexOf("'billimg-chat':"), app.indexOf("'sheet-go':"));
  const cw = h.indexOf('clipboard.write('), wo = h.indexOf('waOpen(sc.phone, sh.cap');
  assert.ok(cw > 0 && wo > cw, 'पहले फ़ोटो कॉपी, फिर चैट');
  assert.match(h, /new ClipboardItem\(\{ 'image\/png': BIMG\.blob \}\)/);
  assert.match(app, /data-act="billimg-chat"/); assert.match(app, /फ़ोटो \+ संदेश एक साथ/);
});

test('autoChat: पहले फ़ोटो क्लिपबोर्ड में (देर हो तो रुकता नहीं), फिर ग्राहक की चैट', () => {
  const a = app.slice(app.indexOf('async function autoChat'), app.indexOf('async function billPreview'));
  assert.ok(a.indexOf('clipboard.write(') > 0 && a.indexOf('waOpen(phone, cap)') > a.indexOf('clipboard.write('));
  assert.match(a, /Promise\.race\(\[mk\(\), new Promise\(\(r\) => setTimeout\(\(\) => r\(null\), 2500\)\)\]\)/);
});

test('नया Play ऐप: फ़ोटो + संदेश एक टैप में ऐप के अपने हिस्से से सीधे चैट में, न खुले तो पुराना तरीका', () => {
  assert.match(app, /const NATIVE = \(\(\) => \{[^\n]*Android[^\n]*ns=1[^\n]*dd-native/);
  const n = app.slice(app.indexOf('async function nativeShare'), app.indexOf('async function autoChat'));
  assert.match(n, /if \(!NATIVE \|\| !blob\) return false/);
  assert.match(n, /intent:\/\/send#Intent;scheme=ddshare;package=io\.github\.mbsweets\.dukandardiary;S\.phone=\$\{encodeURIComponent\(phone \|\| ''\)\};S\.text=\$\{encodeURIComponent\(cap \|\| ''\)\};S\.img=\$\{encodeURIComponent\(b64\)\};end/);
  assert.match(n, /visibilitychange/);
  const a = app.slice(app.indexOf('async function autoChat'), app.indexOf('async function billPreview'));
  assert.ok(a.indexOf('nativeShare(') < a.indexOf('waOpen('), 'पहले ऐप वाला तरीका, फिर wa.me');
  const b = app.slice(app.indexOf("'billimg-chat':"), app.indexOf("'sheet-go':"));
  assert.ok(b.indexOf('nativeShare(') > 0 && b.indexOf('nativeShare(') < b.indexOf('waOpen('));
});
