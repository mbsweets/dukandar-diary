import test from 'node:test';
import assert from 'node:assert/strict';
import { lineAmt, billTotal, dayKey, addDays, dayCash, topItems, billText } from '../js/shop.js';

const at = (d, h = 10) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).toISOString();

test('बिल: आधा किलो, दशमलव मात्रा, कुल', () => {
  const lines = [{ qty: 0.5, rate: 4600 }, { qty: 2, rate: 4600 }, { qty: 1.25, rate: 3999 }];
  assert.equal(lineAmt(lines[0]), 2300);
  assert.equal(billTotal(lines), 2300 + 9200 + 4999);
});

test('तारीख़: स्थानीय दिन, महीना बदलना', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(dayKey(new Date(2026, 11, 8, 23, 30)), '2026-12-08');
});

test('गल्ला: सुबह का पैसा, नकद बिक्री, उधार वसूली, खर्च, घर खर्च, फ़र्क', () => {
  const D = '2026-12-08';
  const data = {
    days: [{ id: '2026-12-07', counted: 600000, moved: 500000, closedAt: at('2026-12-07', 21) }, { id: D, counted: 654000 }],
    bills: [
      { at: at(D, 8), pay: 'cash', total: 520000 }, { at: at(D, 9), pay: 'upi', total: 325000 },
      { at: at(D, 11), pay: 'udhar', total: 64000 }, { at: at(D, 12), pay: 'cash', total: 99900, del: true },
      { at: at('2026-12-07'), pay: 'cash', total: 1 }
    ],
    entries: [{ at: at(D), kind: 'jama', amt: 70000 }, { at: at(D), kind: 'jama', amt: 20000, mode: 'upi' }, { at: at(D), kind: 'udhar', amt: 5000 }],
    expenses: [{ at: at(D), amt: 35000, kind: 'shop' }, { at: at(D), amt: 50000, kind: 'home' }]
  };
  const g = dayCash(D, data);
  assert.equal(g.opening, 100000); // 6,000 गिना − 5,000 ऊपर रखा
  assert.equal(g.cashSales, 520000);
  assert.equal(g.upiSales, 325000);
  assert.equal(g.udharSales, 64000);
  assert.equal(g.sales, 909000);
  assert.equal(g.cashCollect, 70000);
  assert.equal(g.upiTotal, 345000);
  assert.equal(g.expected, 100000 + 520000 + 70000 - 35000 - 50000);
  assert.equal(g.diff, 654000 - 605000);
  assert.equal(g.billCount, 3);
  assert.equal(g.closed, false);
  const empty = dayCash('2026-12-09', data);
  assert.equal(empty.opening, 100000); // 8 तारीख़ बंद नहीं हुई तो 7 वाला ही
  assert.equal(empty.counted, null);
});

test('ज़्यादा बिकने वाले सामान और बिल का संदेश', () => {
  const items = [{ id: 'a', name: 'आटा' }, { id: 'c', name: 'चीनी' }, { id: 'd', name: 'दूध', del: true }];
  const bills = [{ lines: [{ iid: 'c' }] }, { lines: [{ iid: 'c' }, { iid: 'a' }] }];
  assert.deepEqual(topItems(bills, items).map((i) => i.id), ['c', 'a']);
  const t = billText({ no: 7, at: at('2026-12-08'), pay: 'udhar', total: 9200, lines: [{ name: 'चीनी', qty: 2, unit: 'kg', rate: 4600 }] }, { shop: 'गुप्ता स्टोर', name: 'रमेश' });
  assert.ok(t.includes('बिल #7') && t.includes('चीनी 2 kg × ₹46 = ₹92') && t.includes('*कुल: ₹92* (उधार)'));
});

import { parseQty, parseBillSpeech } from '../js/shop.js';
test('बोलकर बिल: मात्रा और सामान', () => {
  assert.equal(parseQty('डेढ़ किलो चीनी'), 1.5);
  assert.equal(parseQty('आधा किलो चीनी'), 0.5);
  assert.equal(parseQty('250 ग्राम चाय'), 0.25);
  assert.equal(parseQty('एक दर्जन अंडा'), 12);
  assert.equal(parseQty('साढ़े तीन किलो आलू'), 3.5);
  const items = [{ id: 'a', name: 'आटा 5 kg' }, { id: 'c', name: 'चीनी' }, { id: 't', name: 'सरसों तेल 1 L' }, { id: 'e', name: 'अंडा' }, { id: 's', name: 'Sugar free', del: true }];
  const r = parseBillSpeech('चीनी डेढ़ किलो, आटा 2 पैकेट और 1 दर्जन अंडा फिर तेल, माचिस', items);
  assert.deepEqual(r.map((x) => [x.item && x.item.id, x.qty]), [['c', 1.5], ['a', 2], ['e', 12], ['t', 1], [null, 1]]);
  assert.equal(r[4].name, 'माचिस');
});
