import test from 'node:test';
import assert from 'node:assert/strict';
import { monthReport, points } from '../js/report.js';

const at = (d, h = 10) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).toISOString();
test('महीने की रिपोर्ट', () => {
  const st = {
    bills: [{ at: at('2026-12-02'), pay: 'cash', total: 10000, lines: [{ iid: 'a', name: 'चीनी', qty: 2, rate: 5000, per: 1 }] },
      { at: at('2026-12-02'), pay: 'upi', total: 30000, lines: [{ iid: 'a', name: 'चीनी', qty: 6, rate: 5000, per: 1 }] },
      { at: at('2026-12-05'), pay: 'udhar', total: 5000, lines: [{ iid: 'b', name: 'तेल', qty: 1, rate: 5000, per: 1 }] },
      { at: at('2026-11-30'), pay: 'cash', total: 999, lines: [] }, { at: at('2026-12-06'), pay: 'cash', total: 1, lines: [], del: true }],
    drows: [{ day: '2026-12-03', dlv: { amt: 20000, lines: [{ iid: 'm', name: 'दूध', qty: 4, rate: 5000, per: 1 }] } }],
    entries: [{ at: at('2026-12-04'), kind: 'jama', amt: 7000 }, { at: at('2026-12-04'), kind: 'udhar', amt: 3000 }, { at: at('2026-12-05'), kind: 'udhar', amt: 5000, billId: 'x' }],
    orders: [{ pays: [{ at: at('2026-12-07'), amt: 2000, mode: 'cash' }, { at: at('2026-12-07'), amt: 500, mode: 'khata' }] }],
    expenses: [{ at: at('2026-12-01'), amt: 100, kind: 'shop' }, { at: at('2026-12-01'), amt: 300, kind: 'home' }, { at: at('2026-12-01'), amt: 900, kind: 'up-out' }],
    stx: [{ at: at('2026-12-01'), kind: 'buy', amt: 50000 }, { at: at('2026-12-02'), kind: 'pay', amt: 20000 }],
    customers: [{ createdAt: at('2026-12-01') }, { createdAt: at('2026-10-01') }]
  };
  const r = monthReport('2026-12', st);
  assert.equal(r.days.length, 31);
  assert.equal(r.sales, 65000); assert.equal(r.cash, 10000); assert.equal(r.upi, 30000); assert.equal(r.udhar, 25000); assert.equal(r.bills, 4);
  assert.equal(r.collect, 7000); assert.equal(r.gave, 3000); assert.equal(r.orderIn, 2000);
  assert.equal(r.shopExp, 100); assert.equal(r.homeExp, 300); assert.equal(r.buy, 50000); assert.equal(r.supPaid, 20000); assert.equal(r.newCust, 1);
  assert.deepEqual(r.items.map((i) => [i.name, i.qty]), [['चीनी', 8], ['दूध', 4], ['तेल', 1]]);
  assert.equal(r.best.key, '2026-12-02'); assert.equal(r.activeDays, 3);
});
test('पॉइंट', () => {
  const bills = [{ cid: 'c', total: 25000 }, { cid: 'c', total: 9900 }, { cid: 'c', total: 30000, redeem: 2 }, { cid: 'x', total: 99999 }, { cid: 'c', total: 50000, del: true }];
  assert.deepEqual(points('c', bills, 100), { earned: 5, used: 2, bal: 3 });
  assert.deepEqual(points('c', bills, 50), { earned: 5 + 1 + 6, used: 2, bal: 10 });
});
