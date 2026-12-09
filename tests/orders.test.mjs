import test from 'node:test';
import assert from 'node:assert/strict';
import { oTotal, oPaid, oDue, oState, buckets, nextDay, orderText, supBal, unitsFor, CATS } from '../js/orders.js';
import { dayCash, dayIndex, upperBal } from '../js/shop.js';

const at = (d, h = 10) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).toISOString();
const O = (id, day, items, pays = [], x = {}) => ({ id, no: id, cid: 'c', day, items, pays, ...x });

test('ऑर्डर: कुल, जमा, बाकी, हालत', () => {
  const o = O(1, '2026-12-25', [{ name: 'बूंदी', qty: 20, unit: 'kg', rate: 16000, per: 1 }, { name: 'रसगुल्ला', qty: 200, unit: 'पीस', rate: 1500, per: 1, date: '2026-12-26' }], [{ amt: 200000, mode: 'cash', at: at('2026-12-09') }]);
  assert.equal(oTotal(o), 320000 + 300000); assert.equal(oPaid(o), 200000); assert.equal(oDue(o), 420000);
  assert.equal(oState(o), 'open'); assert.equal(nextDay(o), '2026-12-25');
  o.items[0].done = true; assert.equal(nextDay(o), '2026-12-26');
  o.items[1].done = true; assert.equal(oState(o), 'unpaid');
  o.pays.push({ amt: 420000, mode: 'khata' }); assert.equal(oState(o), 'done');
  assert.equal(oState({ ...o, cancel: true }), 'cancel');
  const t = orderText(o, { shop: 'MB Sweets', name: 'रमेश' });
  assert.ok(t.includes('ऑर्डर #1 बुक हो गया ✓') && t.includes('2. रसगुल्ला 200 पीस = ₹3,000 (26/12/2026) ✓') && t.includes('*बाकी: ₹0*'));
});

test('ऑर्डर: छूटी / आज / कल / आगे', () => {
  const T = '2026-12-09';
  const list = [O(1, '2026-12-08', [{ qty: 1, rate: 1 }]), O(2, T, [{ qty: 1, rate: 1 }], [], { time: '18:00' }), O(3, T, [{ qty: 1, rate: 1 }], [], { time: '09:00' }), O(4, '2026-12-10', [{ qty: 1, rate: 1 }]),
    O(5, '2026-12-20', [{ qty: 1, rate: 1, done: true }, { qty: 1, rate: 1, date: '2026-12-08' }]), O(6, T, [{ qty: 1, rate: 1 }], [], { cancel: true }), O(7, T, [{ qty: 1, rate: 1, done: true }])];
  const b = buckets(list, T);
  assert.deepEqual(b.missed.map((o) => o.id), [1, 5]);
  assert.deepEqual(b.today.map((o) => o.id), [3, 2]);
  assert.deepEqual(b.tomorrow.map((o) => o.id), [4]);
  assert.equal(b.later.length, 0);
});

test('गल्ला: ऑर्डर का पैसा और सप्लायर को दिया', () => {
  const D = '2026-12-09';
  const data = { cash: { day: D, start: 100000, upper: 500000 }, days: [], bills: [], entries: [], expenses: [],
    orders: [O(1, '2026-12-25', [], [{ amt: 200000, mode: 'cash', at: at(D) }, { amt: 50000, mode: 'upi', at: at(D) }, { amt: 70000, mode: 'khata', at: at(D) }]), O(2, D, [], [{ amt: 999, mode: 'cash', at: at(D) }], { del: true })],
    stx: [{ kind: 'buy', amt: 900000, at: at(D) }, { kind: 'pay', amt: 30000, from: 'galla', at: at(D) }, { kind: 'pay', amt: 100000, from: 'upper', at: at(D) }, { kind: 'pay', amt: 40000, from: 'upi', at: at(D) }, { kind: 'pay', amt: 5, from: 'galla', at: at(D), del: true }] };
  const g = dayCash(D, data);
  assert.equal(g.cashOrder, 200000); assert.equal(g.upiTotal, 50000);
  assert.equal(g.supCash, 30000);
  assert.equal(g.expected, 100000 + 200000 - 30000);
  assert.equal(upperBal(data), 500000 - 100000);
  assert.deepEqual(supBal(data.stx), { bal: 900000 - 170000, lastAt: at(D) });
});

test('कैटेगरी: प्लेट सिर्फ़ खाने वाली दुकानों में', () => {
  assert.ok(unitsFor('restaurant').includes('प्लेट')); assert.ok(!unitsFor('kirana').includes('प्लेट'));
  assert.ok(unitsFor('nahi-hai').length === 5);
  for (const k in CATS) for (const [, u] of CATS[k].items) assert.ok(unitsFor(k).includes(u), k + ' ' + u);
});

import { buyLines, buyNote } from '../js/orders.js';
test('सप्लायर से माल: कैरेट भरो, रकम अपने-आप', () => {
  const items = [{ id: 'tm', name: 'TM 1 लीटर', unit: 'पैकेट', rate: 5600, cr: 12 }, { id: 'dh', name: 'दही 15 kg', unit: 'पीस', rate: 120000, cr: 0 }, { id: 'x', name: 'कुछ नहीं', unit: 'पीस', rate: 100 }];
  const r = buyLines(items, { tm: { c: '5', q: '3' }, dh: { q: '2' } });
  assert.deepEqual(r.lines.map((l) => [l.name, l.qty, l.crates]), [['TM 1 लीटर', 63, 5], ['दही 15 kg', 2, 0]]);
  assert.equal(r.amt, 63 * 5600 + 2 * 120000);
  assert.equal(buyNote(r.lines), 'TM 1 लीटर 5 कैरेट (63 पैकेट), दही 15 kg 2 पीस');
  assert.equal(buyLines(items, {}).amt, 0);
});
