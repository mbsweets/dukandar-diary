import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { qrCaption, reminderText } from '../js/ledger.js';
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

test('रिमाइंडर और पैसा-लिखने के बाद: UPI ID हो तो QR फ़ोटो वाली खिड़की खुलती है', () => {
  const rw = app.slice(app.indexOf("'remind-wa':"), app.indexOf("'remind-sms':"));
  assert.match(rw, /S\.set\.shop\.vpa && bal > 0\) openSheet\(\{ type: 'billimg', rcid: c\.id, cap:/);
  const se = app.slice(app.indexOf('async function saveEntry'), app.indexOf('const rateLbl'));
  assert.match(se, /S\.set\.shop\.vpa && after > 0 \? \{ type: 'billimg', rcid: c\.id, cap: msg \}/);
  assert.match(se, /if \(msg && !imgAfter\) waOpen/);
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
