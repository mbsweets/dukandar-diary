import test from 'node:test';
import assert from 'node:assert/strict';
import { rateFor, baseRate, rowLines, rowAmt, rowGross, delivText } from '../js/dist.js';

const milk = { id: 'm', name: 'दूध', unit: 'लीटर', rate: 5600, per: 1, gr: { hotel: 5400 } };
const paneer = { id: 'p', name: 'पनीर', unit: 'kg', rate: 36000, per: 1, gr: { sweet: 34000 } };
const items = [milk, paneer];

test('rateFor: दुकान का अपना दाम > ग्रुप दाम > सामान्य दाम', () => {
  assert.equal(rateFor(milk, null), 5600);
  assert.equal(rateFor(milk, { pg: 'retail' }), 5600); // इस ग्रुप का दाम ख़ाली
  assert.equal(rateFor(milk, { pg: 'hotel' }), 5400);
  assert.equal(rateFor(milk, { pg: 'hotel', pr: { m: 5500 } }), 5500);
  assert.equal(rateFor(milk, { pr: { m: 0 } }), 0); // 0 भी मान्य (मुफ़्त)
  assert.equal(baseRate(milk, { pg: 'hotel', pr: { m: 5500 } }), 5400);
});

test('rowLines/rowAmt दुकान के दाम से, डिलीवरी के बाद छूट घटे', () => {
  const shop = { id: 's', pg: 'sweet', pr: { m: 5500 } };
  const row = { id: 'd|s', q: { m: 10, p: 2 }, sp: [{ id: 'x', name: 'खोआ', qty: 1, unit: 'kg', rate: 30000 }] };
  const ls = rowLines(row, items, shop);
  assert.deepEqual(ls.map((l) => l.rate), [5500, 34000, 30000]);
  assert.equal(rowAmt(row, items, shop), 55000 + 68000 + 30000);
  const done = { ...row, dlv: { lines: ls, amt: 152000, disc: 1000 } };
  assert.equal(rowGross(done, items, shop), 153000);
  assert.equal(rowAmt(done, items, shop), 152000);
  assert.equal(rowAmt({ ...done, dlv: { ...done.dlv, disc: 999999 } }, items, shop), 0); // कभी माइनस नहीं
  // पुराने दिन (डिलीवर) का दाम बाद में दाम बदलने से नहीं बदलता
  assert.equal(rowAmt(done, [{ ...milk, rate: 9900 }, paneer], { id: 's' }), 152000);
});

test('delivText में छूट की लाइन', () => {
  const row = { id: 'd|s', day: '2026-12-11', q: { m: 2 }, dlv: { lines: [{ iid: 'm', name: 'दूध', qty: 2, unit: 'लीटर', rate: 5600, per: 1 }], amt: 10200, disc: 1000 } };
  const t = delivText(row, items, { shop: 'MB', name: 'राम होटल', bal: 10200, day: row.day });
  assert.match(t, /जोड़: ₹112/); assert.match(t, /छूट: − ₹10/); assert.match(t, /आज का बिल: ₹102/);
  const t2 = delivText({ ...row, dlv: { ...row.dlv, disc: 0, amt: 11200 } }, items, { shop: 'MB', name: 'राम', bal: 0, day: row.day });
  assert.doesNotMatch(t2, /छूट/);
});

import { payOf, dupPay } from '../js/dist.js';
test('payOf: नकद + UPI, UPI पक्का होने पर ही मिला', () => {
  assert.deepEqual(payOf(null).got, 0);
  const a = payOf({ pay: { amt: 5000, mode: 'cash', eid: 'c' }, upi: { amt: 3000, chk: 'pending', at: 'x' } });
  assert.equal(a.cash, 5000); assert.equal(a.upiPend, 3000); assert.equal(a.upiOk, 0); assert.equal(a.got, 5000); assert.deepEqual(a.eids, ['c']);
  const b = payOf({ pay: { amt: 5000, mode: 'cash', eid: 'c' }, upi: { amt: 3000, chk: 'ok', eid: 'u' } });
  assert.equal(b.got, 8000); assert.deepEqual(b.eids, ['c', 'u']);
  const old = payOf({ pay: { amt: 4000, mode: 'upi', eid: 'o' } }); // पुराना रिकॉर्ड
  assert.equal(old.cash, 0); assert.equal(old.upiOk, 4000); assert.equal(old.upi.eid, 'o');
});
test('dupPay: 15 मिनट में उसी दुकान का उसी रकम का जमा', () => {
  const E = [{ id: 'j1', cid: 's', kind: 'jama', amt: 5000, createdAt: '2026-12-11T10:00:00Z' }, { id: 'j2', cid: 's', kind: 'jama', amt: 7000, createdAt: '2026-12-11T10:00:00Z', del: true }];
  assert.equal(dupPay(E, 's', 5000, '2026-12-11T10:10:00Z').id, 'j1');
  assert.equal(dupPay(E, 's', 5000, '2026-12-11T10:20:00Z'), null);
  assert.equal(dupPay(E, 's', 5000, '2026-12-11T10:05:00Z', ['j1']), null);
  assert.equal(dupPay(E, 's', 7000, '2026-12-11T10:01:00Z'), null); // हटाया हुआ गिना नहीं
  assert.equal(dupPay(E, 'x', 5000, '2026-12-11T10:01:00Z'), null);
});
test('delivText: UPI जाँच बाकी की लाइन', () => {
  const row = { id: 'd|s', day: '2026-12-11', dlv: { lines: [{ iid: 'm', name: 'दूध', qty: 1, unit: 'लीटर', rate: 5600, per: 1 }], amt: 5600, pay: { amt: 2000, mode: 'cash' }, upi: { amt: 3600, chk: 'pending' } } };
  const t = delivText(row, [], { shop: 'MB', name: 'राम', bal: 3600, day: row.day });
  assert.match(t, /मिला: नकद ₹20/); assert.match(t, /UPI ₹36: मिलने की जाँच बाकी/);
});
