import test from 'node:test';
import assert from 'node:assert/strict';
import { dayIndex, upperBal } from '../js/shop.js';
import { remindersFor, dueNow } from '../js/remind.js';

test('ऑर्डर का पैसा: काउंटर / ऊपर / UPI तीनों अलग', () => {
  const at = '2026-12-09T10:00:00';
  const orders = [{ id: 'o', pays: [{ amt: 100, at, mode: 'cash', k: 1 }, { amt: 200, at, mode: 'up' }, { amt: 300, at, mode: 'upi' }, { amt: 400, at, mode: 'cash' }] }];
  const d = dayIndex({ orders, set: { ordUp: true } }).get('2026-12-09');
  assert.equal(d.cashOrder, 100); assert.equal(d.upOrder, 600); assert.equal(d.upiOrder, 300);
  assert.equal(upperBal({ orders, set: { ordUp: true, cash: { day: '2026-12-01', start: 0, upper: 0 } } }), 600);
  assert.equal(upperBal({ orders, set: { cash: { day: '2026-12-01', start: 0, upper: 0 } } }), 200);
});
test('खर्च/सप्लायर: ऊपर से, घर से, ऑनलाइन — काउंटर गल्ले से नहीं कटता', () => {
  const at = '2026-12-09T10:00:00';
  const expenses = [{ amt: 50, at, kind: 'shop', from: 'upper' }, { amt: 30, at, kind: 'shop' }, { amt: 20, at, kind: 'home', from: 'upi' }];
  const stx = [{ kind: 'pay', amt: 70, at, from: 'home' }];
  const d = dayIndex({ expenses, stx }).get('2026-12-09');
  assert.equal(d.shopExp, 80); assert.equal(d.expOff, 70); assert.equal(d.supHome, 70); assert.equal(d.supCash, 0);
  assert.equal(upperBal({ expenses, set: { cash: { day: '2026-12-01', start: 0, upper: 1000 } } }), 950);
});
test('MB घंटी: ऑर्डर 2 बजे + दोहराव, "देख लिया" पर सब बंद', () => {
  const D = '2026-12-09', orders = [{ id: 'o1', day: '2026-12-10', items: [{ name: 'रसगुल्ला', qty: 1, done: false }] }];
  const st = { set: { mode: 'full', xsale: true, rem: { galla: { on: false }, status: { on: false }, prep: { on: false } } }, orders, items: [], bills: [], customers: [] };
  const r = remindersFor(D, st).filter((x) => x.kind === 'orders');
  assert.deepEqual(r.map((x) => new Date(x.at).toTimeString().slice(0, 5)), ['14:00', '14:40', '15:40', '17:10', '19:10']);
  const late = new Date(2026, 11, 9, 17, 15).getTime();
  assert.deepEqual(dueNow(r, late, []).map((x) => x.id), ['orders:' + D + '@17:10']); assert.equal(dueNow(r, late, ['orders:' + D]).length, 0);
  assert.equal(remindersFor(D, { ...st, set: { ...st.set, xsale: false } }).filter((x) => x.kind === 'orders').length, 1);
});

test('बिल/उधार वसूली "ऊपर" में: बिक्री में जुड़े, काउंटर में नहीं, ऊपर गल्ले में जुड़े', () => {
  const at = '2026-12-10T10:00:00', cash = { day: '2026-12-01', start: 0, upper: 0 };
  const bills = [{ total: 400, at, pay: 'up', lines: [] }, { total: 100, at, pay: 'cash', lines: [] }], entries = [{ kind: 'jama', amt: 50, at, mode: 'up' }];
  const d = dayIndex({ bills, entries }).get('2026-12-10');
  assert.equal(d.cashSales, 500); assert.equal(d.upDirect, 450); assert.equal(d.cashCollect, 50);
  assert.equal(upperBal({ bills, entries, set: { cash } }), 450);
});
