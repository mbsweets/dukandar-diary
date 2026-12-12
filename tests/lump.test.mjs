import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dueOrders, splitPay, oDue } from '../js/orders.js';

const O = (id, day, at, rate, qty, paid = 0, extra = {}) => ({ id, no: id, cid: 'c1', day, at, items: [{ name: 'x', qty, rate, per: 1, unit: 'पीस' }], pays: paid ? [{ id: 'p' + id, amt: paid, at }] : [], ...extra });

test('बाकी वाले ऑर्डर: रद्द/पूरे/दूसरे ग्राहक के नहीं, सबसे पुराना पहले', () => {
  const os = [O('3', '2026-12-10', 'c', 10000, 1), O('1', '2026-12-01', 'a', 20000, 1, 5000), O('2', '2026-12-05', 'b', 5000, 1, 5000), O('4', '2026-11-30', 'd', 7000, 1, 0, { cancel: true }), { ...O('5', '2026-11-01', 'e', 9000, 1), cid: 'c2' }];
  assert.deepEqual(dueOrders(os, 'c1').map((o) => o.id), ['1', '3']);
});

test('पैसा सबसे पुराने ऑर्डर से बँटता है', () => {
  const os = [O('1', '2026-12-01', 'a', 20000, 1, 5000), O('3', '2026-12-10', 'c', 10000, 1)];
  assert.deepEqual(splitPay(os, 25000), { parts: [{ id: '1', amt: 15000 }, { id: '3', amt: 10000 }], left: 0 });
  assert.deepEqual(splitPay(os, 18050), { parts: [{ id: '1', amt: 15000 }, { id: '3', amt: 3050 }], left: 0 });
  assert.deepEqual(splitPay(os, 9000), { parts: [{ id: '1', amt: 9000 }], left: 0 });
  assert.equal(splitPay(os, 30000).left, 5000);
  assert.equal(os.reduce((t, o) => t + oDue(o), 0), 25000);
});
