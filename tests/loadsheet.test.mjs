import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSheet } from '../js/dist.js';

const items = [
  { id: 'm', name: 'दूध 500ml', unit: 'पीस', rate: 3000, co: 'amul', pp: 24, pk: 'crate' },
  { id: 'd', name: 'दही', unit: 'पीस', rate: 2000, co: 'amul' },
  { id: 'x', name: 'पुराना', unit: 'पीस', rate: 100, del: true }
];
const shops = [{ id: 'b', name: 'बाबू', route: 'A', seq: 2 }, { id: 'a', name: 'अजय', route: 'A', seq: 1 }, { id: 'c', name: 'चमन', route: 'B' }];
const rows = [
  { id: 'r1', day: 'D', cid: 'b', q: { m: 30, d: 5 }, sp: [] },
  { id: 'r2', day: 'D', cid: 'a', q: { m: 24, x: 9 }, sp: [{ id: 's', name: 'पनीर', unit: 'kg', qty: 2, rate: 30000 }] },
  { id: 'r3', day: 'D', cid: 'c', q: {}, sp: [] },
  { id: 'r4', day: 'D', cid: 'gone', q: { m: 5 } }
];

test('लोडिंग शीट: कुल माल, कैरेट, रूट का क्रम', () => {
  const L = loadSheet(rows, items, shops);
  assert.deepEqual(L.shops.map((s) => s.name), ['अजय', 'बाबू']);
  const milk = L.items.find((i) => i.name === 'दूध 500ml');
  assert.equal(milk.qty, 54);
  assert.equal(L.items.find((i) => i.name === 'दही').qty, 5);
  assert.equal(L.items.find((i) => i.name === 'पनीर').qty, 2);
  assert.ok(!L.items.some((i) => i.name === 'पुराना'));
  assert.equal(L.crates.amul, 1 + 2);
  assert.deepEqual(L.shops[1].crates, { amul: 2 });
});
test('ख़ाली दिन', () => {
  const L = loadSheet([], items, shops);
  assert.equal(L.shops.length, 0); assert.equal(L.items.length, 0); assert.deepEqual(L.crates, {});
});
