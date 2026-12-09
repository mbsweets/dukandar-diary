import test from 'node:test';
import assert from 'node:assert/strict';
import { stockOf, isLow, profitOf } from '../js/shop.js';

test('स्टॉक: गिना + आया − बिका − ऑर्डर में दिया', () => {
  const it = { id: 'a', stk: { base: 50, at: '2026-12-01T00:00:00Z' }, ins: [{ at: '2026-12-02T00:00:00Z', qty: 20 }, { at: '2026-11-30T00:00:00Z', qty: 999 }], low: 10 };
  const bills = [{ at: '2026-12-03T00:00:00Z', lines: [{ iid: 'a', qty: 12 }, { iid: 'b', qty: 5 }] }, { at: '2026-12-03T00:00:00Z', lines: [{ iid: 'a', qty: 3 }], del: true }, { at: '2026-11-29T00:00:00Z', lines: [{ iid: 'a', qty: 7 }] }];
  const orders = [{ items: [{ iid: 'a', qty: 50, done: true, doneAt: '2026-12-04T00:00:00Z' }] }, { cancel: true, items: [{ iid: 'a', qty: 5, done: true, doneAt: '2026-12-04T00:00:00Z' }] }];
  assert.equal(stockOf(it, bills, []), 58);
  assert.equal(stockOf(it, bills, orders), 8);
  assert.ok(isLow(it, 8) && !isLow(it, 58) && isLow({}, 0) && !isLow({}, null));
  assert.equal(stockOf({ id: 'x' }, bills), null);
});
test('मुनाफ़ा: सिर्फ़ ख़रीद दाम वाले सामान पर', () => {
  const items = [{ id: 'a', cost: 4000 }, { id: 'b' }];
  const bills = [{ lines: [{ iid: 'a', qty: 2, rate: 4600, per: 1 }, { iid: 'b', qty: 1, rate: 1000, per: 1 }] }, { del: true, lines: [{ iid: 'a', qty: 9, rate: 4600, per: 1 }] }];
  assert.deepEqual(profitOf(bills, items), { profit: 1200, covered: 9200, sales: 10200 });
});
