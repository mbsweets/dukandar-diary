import test from 'node:test';
import assert from 'node:assert/strict';
import { catOf, showCat, gramsOf, poolLedger, poolNow, shortFor, gTxt } from '../js/pstock.js';

const P = { id: 'p', name: 'पनीर खुला', unit: 'kg', gp: true, gm: [{ id: 'm1', at: '2026-12-10T06:00:00.000Z', k: 'in', g: 20000 }] };
const K200 = { id: 'k2', name: 'पनीर 200g', unit: 'पीस', pool: 'p', g: 200 }, K500 = { id: 'k5', name: 'पनीर 500g', unit: 'पीस', pool: 'p', g: 500 };
const MILK = { id: 'm', name: 'दूध', unit: 'लीटर' }, MATAR = { id: 'x', name: 'मटर', unit: 'kg', dc: 'other' };
const items = [P, K200, K500, MILK, MATAR];
const dl = (id, at, lines) => ({ id, cid: 'c', dlv: { at, lines } });

test('कैटेगरी: पुराना सामान दूध-डेयरी, पनीर नाम से, अन्य हर जगह', () => {
  assert.equal(catOf(MILK), 'dairy'); assert.equal(catOf(K200), 'paneer'); assert.equal(catOf(MATAR), 'other');
  assert.ok(showCat(MILK, undefined) && showCat(K200, 'all'));
  assert.ok(showCat(MILK, 'dairy') && !showCat(K200, 'dairy') && showCat(MATAR, 'dairy'));
  assert.ok(!showCat(MILK, 'paneer') && showCat(K200, 'paneer') && showCat(MATAR, 'paneer'));
});

test('ग्राम: पैकेट, खुला kg, खुला ग्राम, दूध नहीं', () => {
  assert.equal(gramsOf(K200, 5), 1000); assert.equal(gramsOf(P, 0.5), 500);
  assert.equal(gramsOf({ ...P, unit: 'ग्राम' }, 750), 750); assert.equal(gramsOf(MILK, 10), 0);
});

test('आपका उदाहरण: 20 kg में 5×200g + 500g खुला = 18.5 kg बचा', () => {
  const drows = [dl('a', '2026-12-10T08:00:00.000Z', [{ iid: 'k2', qty: 5 }, { iid: 'm', qty: 10 }]), dl('b', '2026-12-10T09:00:00.000Z', [{ iid: 'p', qty: 0.5 }])];
  assert.equal(poolNow(P, items, drows, []), 18500);
  const d = poolLedger(P, items, drows, [], '2026-12-10T00:00:00.000Z', '2026-12-11T00:00:00.000Z');
  assert.deepEqual(d, { open: 0, in: 20000, ret: 0, waste: 0, adj: 0, sold: 1500, close: 18500 });
});

test('वापसी, बर्बादी, गिनती, बिल — रोज़ की शीट का जोड़ मिलता है', () => {
  const pool = { ...P, gm: [...P.gm, { id: 'm2', at: '2026-12-11T05:00:00.000Z', k: 'in', g: 5000 }, { id: 'm3', at: '2026-12-11T10:00:00.000Z', k: 'ret', g: 500 }, { id: 'm4', at: '2026-12-11T11:00:00.000Z', k: 'waste', g: 200 }] };
  const drows = [dl('a', '2026-12-10T08:00:00.000Z', [{ iid: 'k2', qty: 25 }]), dl('b', '2026-12-11T08:00:00.000Z', [{ iid: 'p', qty: 18 }])];
  const d = poolLedger(pool, items, drows, [], '2026-12-11T00:00:00.000Z', '2026-12-12T00:00:00.000Z');
  assert.deepEqual(d, { open: 15000, in: 5000, ret: 500, waste: 200, adj: 0, sold: 18000, close: 2300 });
  // गिनती में 2 kg निकला → फ़र्क़ सुधार में
  const c = { ...pool, gm: [...pool.gm, { id: 'm5', at: '2026-12-11T12:00:00.000Z', k: 'count', g: 2000 }] };
  const e = poolLedger(c, items, drows, [], '2026-12-11T00:00:00.000Z', '2026-12-12T00:00:00.000Z');
  assert.equal(e.close, 2000); assert.equal(e.adj, -300);
  // गिनती के बाद बिल से बिक्री
  assert.equal(poolNow(c, items, drows, [{ id: 'b1', at: '2026-12-11T13:00:00.000Z', lines: [{ iid: 'k5', qty: 2 }] }]), 1000);
  // हटाया बिल नहीं गिनता
  assert.equal(poolNow(c, items, drows, [{ id: 'b2', del: true, at: '2026-12-11T13:00:00.000Z', lines: [{ iid: 'k5', qty: 2 }] }]), 2000);
});

test('स्टॉक कम होने की चेतावनी, बदली डिलीवरी में सिर्फ़ फ़र्क़', () => {
  const drows = [dl('a', '2026-12-10T08:00:00.000Z', [{ iid: 'k2', qty: 90 }])]; // 18 kg गया, 2 kg बचा
  assert.deepEqual(shortFor([], [{ iid: 'k5', qty: 4 }], items, drows, []), []);
  const s = shortFor([], [{ iid: 'k5', qty: 5 }], items, drows, []);
  assert.equal(s.length, 1); assert.equal(s[0].need, 2500); assert.equal(s[0].have, 2000);
  assert.deepEqual(shortFor([{ iid: 'k2', qty: 90 }], [{ iid: 'k2', qty: 95 }], items, drows, []), []);
  assert.equal(gTxt(18500), '18.5 kg'); assert.equal(gTxt(750), '750 ग्राम');
});
