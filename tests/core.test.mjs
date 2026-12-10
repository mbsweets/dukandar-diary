import test from 'node:test';
import assert from 'node:assert/strict';
import { toPaise, fmt, upiAmount } from '../js/money.js';
import { account, timeline, summary, filterRows, upiLink, reminderText, entryText, cleanPhone } from '../js/ledger.js';
import { parseAmount, parseSpeech } from '../js/voice.js';

const NOW = Date.parse('2026-12-08T15:00:00+05:30');
const E = (id, cid, kind, rs, at, extra = {}) => ({ id, cid, kind, amt: toPaise(rs), at, note: '', ...extra });

test('पैसे: टेक्स्ट से पैसे, कोई दशमलव गलती नहीं', () => {
  assert.equal(toPaise('1,250.50'), 125050);
  assert.equal(toPaise('₹ 99'), 9900);
  assert.equal(toPaise(0.1 + 0.2), 30);
  assert.ok(Number.isNaN(toPaise('12.345')));
  assert.ok(Number.isNaN(toPaise('abc')));
  assert.equal(fmt(125050), '₹1,250.50');
  assert.equal(fmt(1845000), '₹18,450');
  assert.equal(fmt(-50000), '− ₹500');
  assert.equal(fmt(50000, { sign: true }), '+ ₹500');
  assert.equal(fmt(123456789), '₹12,34,567.89');
  assert.equal(upiAmount(25050), '250.50');
});

test('खाता: बाकी, पुराना उधार पहले चुकता (FIFO), बकाया के दिन', () => {
  const es = [
    E('a', 'c', 'udhar', 1800, '2026-10-08T10:00:00+05:30'),
    E('b', 'c', 'jama', 500, '2026-10-16T10:00:00+05:30'),
    E('d', 'c', 'udhar', 1100, '2026-10-24T10:00:00+05:30')
  ];
  const a = account(es, NOW);
  assert.equal(a.bal, 240000);
  assert.equal(a.dueSince, '2026-10-08T10:00:00+05:30');
  assert.equal(a.dueDays, 61);
  // 1,800 पूरा चुकाया → बकाया 24 अक्टूबर से
  const b = account([...es, E('e', 'c', 'jama', 1300, '2026-11-01T10:00:00+05:30')], NOW);
  assert.equal(b.bal, 110000);
  assert.equal(b.dueSince, '2026-10-24T10:00:00+05:30');
  assert.equal(b.dueDays, 45);
});

test('खाता: एडवांस, बराबर, हटाई एंट्री नहीं गिनी जाती', () => {
  const adv = account([E('a', 'c', 'jama', 450, '2026-12-01T10:00:00+05:30')], NOW);
  assert.equal(adv.bal, -45000);
  assert.equal(adv.dueSince, null);
  const afterAdv = account([E('a', 'c', 'jama', 450, '2026-12-01T10:00:00+05:30'), E('b', 'c', 'udhar', 300, '2026-12-02T10:00:00+05:30')], NOW);
  assert.equal(afterAdv.bal, -15000);
  assert.equal(afterAdv.dueDays, 0);
  const del = account([E('a', 'c', 'udhar', 300, '2026-12-01T10:00:00+05:30', { del: true })], NOW);
  assert.equal(del.bal, 0);
  assert.equal(del.count, 0);
});

test('टाइमलाइन: नया ऊपर, हर एंट्री के बाद का बाकी', () => {
  const t = timeline([
    E('a', 'c', 'udhar', 100, '2026-12-01T10:00:00+05:30'),
    E('b', 'c', 'jama', 40, '2026-12-02T10:00:00+05:30')
  ]);
  assert.deepEqual(t.map((x) => [x.id, x.after]), [['b', 6000], ['a', 10000]]);
});

test('सार: कुल लेना, एडवांस, आज मिला, 30+ दिन; छँटाई', () => {
  const cs = [{ id: 'r', name: 'रमेश यादव' }, { id: 's', name: 'सुनीता देवी', phone: '9876543210' }, { id: 'v', name: 'विकास' }, { id: 'x', name: 'हटा', del: true }];
  const es = [
    E('1', 'r', 'udhar', 2400, '2026-10-20T10:00:00+05:30'),
    E('2', 's', 'udhar', 1250, '2026-12-07T18:10:00+05:30'),
    E('3', 's', 'jama', 200, '2026-12-08T09:00:00+05:30'),
    E('4', 'v', 'jama', 450, '2026-12-03T10:00:00+05:30')
  ];
  const s = summary(cs, es, NOW);
  assert.equal(s.lena, 240000 + 105000);
  assert.equal(s.advance, 45000);
  assert.equal(s.todayGot, 20000);
  assert.equal(s.oldCount, 1);
  assert.equal(s.rows.length, 3);
  assert.deepEqual(filterRows(s.rows).map((r) => r.id), ['r', 's', 'v']);
  assert.deepEqual(filterRows(s.rows, { tab: 'old' }).map((r) => r.id), ['r']);
  assert.deepEqual(filterRows(s.rows, { tab: 'adv' }).map((r) => r.id), ['v']);
  assert.deepEqual(filterRows(s.rows, { q: '98765' }).map((r) => r.id), ['s']);
  assert.deepEqual(filterRows(s.rows, { q: 'सुनी' }).map((r) => r.id), ['s']);
});

test('UPI लिंक और संदेश', () => {
  const l = upiLink({ vpa: 'shop@upi', payee: 'गुप्ता स्टोर', paise: 240000, note: 'उधार' });
  assert.ok(l.startsWith('upi://pay?pa=shop%40upi'));
  assert.ok(l.includes('am=2400') && l.includes('cu=INR'));
  assert.equal(upiLink({ vpa: '', paise: 1 }), '');
  assert.ok(reminderText({ shop: 'गुप्ता स्टोर', name: 'रमेश', bal: 240000 }).includes('₹2,400 बकाया'));
  assert.ok(entryText({ shop: 'S', name: 'R', kind: 'jama', amt: 50000, after: -10000 }).includes('₹100 एडवांस'));
  assert.ok(entryText({ shop: 'S', name: 'R', kind: 'udhar', amt: 25000, after: 265000 }).includes('अब बाकी ₹2,650'));
});

test('मोबाइल नंबर की जाँच', () => {
  assert.equal(cleanPhone('+91 98765 43210'), '9876543210');
  assert.equal(cleanPhone('09876543210'), '9876543210');
  assert.equal(cleanPhone('5876543210'), '');
  assert.equal(cleanPhone('98765'), '');
});

test('बोली से रकम', () => {
  assert.equal(parseAmount('250 का उधार'), 250);
  assert.equal(parseAmount('2 हज़ार'), 2000);
  assert.equal(parseAmount('ढाई सौ'), 250);
  assert.equal(parseAmount('डेढ़ हज़ार'), 1500);
  assert.equal(parseAmount('साढ़े तीन सौ'), 350);
  assert.equal(parseAmount('दो हज़ार पाँच सौ'), 2500);
  assert.equal(parseAmount('बारह सौ'), 1200);
  assert.equal(parseAmount('पचास'), 50);
  assert.equal(parseAmount('कुछ नहीं'), null);
});

test('बोली से पूरी एंट्री', () => {
  const cs = [{ id: 'r', name: 'रमेश यादव' }, { id: 's', name: 'सुनीता देवी' }];
  const a = parseSpeech('रमेश को 250 का उधार, चीनी और तेल', cs);
  assert.equal(a.cid, 'r'); assert.equal(a.rupees, 250); assert.equal(a.kind, 'udhar'); assert.ok(a.sure);
  assert.equal(a.note, 'चीनी, तेल');
  const b = parseSpeech('सुनीता ने ढाई सौ जमा किए', cs);
  assert.equal(b.cid, 's'); assert.equal(b.rupees, 250); assert.equal(b.kind, 'jama');
  const c = parseSpeech('सुनीता ने 500 दिए', cs);
  assert.equal(c.kind, 'jama');
  const d = parseSpeech('रमेश को 300 दिया', cs);
  assert.equal(d.kind, 'udhar');
  const e = parseSpeech('मोहन को 100 का उधार', cs);
  assert.equal(e.cid, null); assert.equal(e.name, 'मोहन'); assert.equal(e.sure, false);
});

import { skel, nameMatches } from '../js/names.js';
import { matchCustomer } from '../js/voice.js';

test('नाम: हिंदी ↔ English एक जैसे', () => {
  for (const [a, b] of [['रमेश', 'Ramesh'], ['सुनीता', 'Suneeta'], ['सुनीता देवी', 'Sunita Devi'], ['किशन लाल', 'Kishan Lal'], ['संजय', 'Sanjay'], ['सनी', 'Sunny'], ['विजय', 'Vijay'], ['मो. आलम', 'Md Alam'], ['फ़िरोज़', 'Firoz'], ['भरत', 'Bharat']]) {
    assert.equal(skel(a), skel(b), `${a} ↔ ${b}`);
  }
  assert.ok(nameMatches('Ramesh Yadav', 'रमेश'));
  assert.ok(nameMatches('रमेश यादव', 'rames'));
  assert.ok(!nameMatches('Suresh', 'रमेश'));
});

test('बोली: English में लिखा ग्राहक हिंदी बोली से मिले', () => {
  const cs = [{ id: 'r', name: 'Ramesh Yadav' }, { id: 's', name: 'Sunita' }, { id: 'k', name: 'Kishan Lal' }];
  assert.equal(matchCustomer('रमेश', cs)?.id, 'r');
  assert.equal(matchCustomer('रमेश यादव', cs)?.id, 'r');
  assert.equal(matchCustomer('सुनीता', cs)?.id, 's');
  assert.equal(matchCustomer('किशन', cs)?.id, 'k');
  assert.equal(matchCustomer('मोहन', cs), null);
  const p = parseSpeech('रमेश को 250 का उधार', cs);
  assert.equal(p.cid, 'r'); assert.ok(p.sure);
  // दो एक जैसे नाम: अपने-आप नहीं चुनता
  assert.equal(matchCustomer('रोहित', [{ id: 'a', name: 'Rohit' }, { id: 'b', name: 'Rohit Kumar' }])?.id, 'a');
  assert.equal(matchCustomer('रमेश', [{ id: 'a', name: 'Ramesh Yadav' }, { id: 'b', name: 'Ramesh Singh' }]), null);
});

test('बोलकर लिखो: हिंदी में बोला, English में लिखा नाम मिले', async () => {
  const { parseSpeech } = await import('../js/voice.js');
  const C = [{ id: 1, name: 'Gadi wala' }, { id: 2, name: 'Champa Devi' }, { id: 3, name: 'Krishna' }, { id: 4, name: 'Ramesh' }, { id: 5, name: 'Suresh' }];
  const who = (t) => (C.find((c) => c.id === parseSpeech(t, C).cid) || {}).name || null;
  assert.equal(who('गाड़ी वाला को 250 उधार'), 'Gadi wala');
  assert.equal(who('चंपा देवी को 50'), 'Champa Devi');
  assert.equal(who('कृष्णा को 30 उधार'), 'Krishna');
  assert.equal(who('सुरेश को 20'), 'Suresh');
  assert.equal(who('महेश को 9'), null);
});
