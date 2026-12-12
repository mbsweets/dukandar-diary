import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { qrCaption, reminderText, entryText, payPageLink, payParams } from '../js/ledger.js';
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
  assert.match(app, /link: payLink\(bal, 'Khata ' \+ c\.name\)/);
  const se = app.slice(app.indexOf('async function saveEntry'), app.indexOf('const rateLbl'));
  assert.match(se, /waOpen\(c\.phone, entryText\(\{[^}]*link: payLink\(after,/);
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

test('संदेश में लिंक: बाकी हो तब ही, लिंक अलग पंक्ति में', () => {
  const link = 'https://x.io/pay.html?pa=a%40b&am=70';
  const r = reminderText({ shop: 'S', name: 'R', bal: 7000, link }); assert.match(r, new RegExp('\\n.*' + link.replace(/[.?]/g, '\\$&') + '\\n'));
  assert.match(entryText({ shop: 'S', name: 'R', kind: 'udhar', amt: 7000, after: 7000, link }), /\nयहाँ से भेजें: https:\/\/x\.io\/pay\.html\?pa=a%40b&am=70\nधन्यवाद।$/);
  assert.equal(entryText({ shop: 'S', name: 'R', kind: 'jama', amt: 7000, after: 0, link }), entryText({ shop: 'S', name: 'R', kind: 'jama', amt: 7000, after: 0 }));
  assert.match(entryText({ shop: 'S', name: 'R', kind: 'jama', amt: 100, after: 0 }), /हिसाब बराबर। धन्यवाद।$/);
});

test('pay.html: पेज का टेक्स्ट textContent से (कोई innerHTML में लिंक का हिस्सा नहीं), offline सूची में', () => {
  const h = readFileSync(new URL('../pay.html', import.meta.url), 'utf8');
  assert.match(h, /payParams\(location\.search\)/);
  for (const m of h.matchAll(/innerHTML\s*=\s*([^;]+)/g)) assert.equal(m[1].trim(), 'qrSvg(P.upi)');
  assert.match(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), /'pay\.html'/);
});
