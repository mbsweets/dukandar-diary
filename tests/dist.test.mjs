import test from 'node:test';
import assert from 'node:assert/strict';
import { rowLines, rowAmt, coTotals, coOrderText, coSum, packsFor, crateBal, prevQ, collectList, rowEmpty } from '../js/dist.js';

const cos = [{ id: 'am', name: 'अमृत', pack: 'bag', packName: 'पन्नी' }, { id: 'rf', name: 'राज फ्रेश', pack: 'crate', packName: 'कैरेट' }];
const items = [
  { id: 'm1', name: 'अमृत दूध', unit: 'लीटर', rate: 6000, co: 'am' }, { id: 'd1', name: 'अमृत दही 200g', unit: 'पीस', rate: 1500, co: 'am', pk: 'packet', pp: 12 },
  { id: 'm2', name: 'राज फ्रेश दूध 500ml', unit: 'पीस', rate: 2900, co: 'rf', pk: 'crate', pp: 24 }, { id: 'p2', name: 'राज फ्रेश पनीर', unit: 'kg', rate: 36000, co: 'rf', pp: 0 },
  { id: 'd5', name: 'राज फ्रेश दही 5 kg', unit: 'पीस', rate: 45000, co: 'rf' }
];
const at = (d, h = 7) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).toISOString();

test('वितरक: दुकान का बिल, ख़ास सामान, कंपनी का जोड़ — लीटर, पैकेट, कैरेट', () => {
  const r1 = { day: '2026-12-10', cid: 's1', q: { m1: 25, d1: 10, m2: 30, d5: 2 }, sp: [{ name: 'अमूल खोआ', qty: 2, unit: 'kg', rate: 32000 }] };
  const r2 = { day: '2026-12-10', cid: 's2', q: { m1: 20, d1: 20, p2: 1.5 } };
  assert.equal(rowLines(r1, items).length, 5);
  assert.equal(rowAmt(r1, items), 25 * 6000 + 10 * 1500 + 30 * 2900 + 2 * 45000 + 2 * 32000);
  const t = coTotals([r1, r2], items, cos);
  assert.equal(t.am.liters, 45); assert.equal(t.am.crates, 0);
  const dahi = t.am.items.find((i) => i.iid === 'd1');
  assert.deepEqual([dahi.qty, dahi.packs, dahi.pk, dahi.full], [30, 3, 'packet', 36]); // 30 पीस → 3 पैकेट (36 पीस)
  assert.equal(t.rf.crates, 2); assert.equal(t.rf.items.find((i) => i.iid === 'd5').packs, 0); // 5 kg वाला हर पीस
  assert.equal(coSum(t.am), '45 लीटर'); assert.equal(coSum(t.rf), '2 कैरेट');
  const txt = coOrderText(t.am, '2026-12-10', 'MB वितरक');
  assert.ok(txt.includes('*अमृत — ऑर्डर*') && txt.includes('अमृत दूध: 45 लीटर') && txt.includes('अमृत दही 200g: 30 पीस → 3 पैकेट (36 पीस)') && txt.includes('कुल 45 लीटर') && !txt.includes('पन्नी'));
  assert.deepEqual(packsFor(r1, items), { rf: 2 });
  assert.ok(rowEmpty({ q: { m1: 0 } }) && !rowEmpty(r2));
});

test('वितरक: कैरेट बाकी, कल जैसा, वसूली का चक्र', () => {
  const rows = [
    { cid: 's1', day: '2026-12-08', q: { m2: 24 }, dlv: { cr: { rf: { out: 1, in: 0 } } } },
    { cid: 's1', day: '2026-12-09', q: { m2: 48, m1: 0 }, dlv: { cr: { rf: { out: 2, in: 1 } } } },
    { cid: 's2', day: '2026-12-09', q: { m1: 40 } }
  ];
  assert.deepEqual(crateBal(rows, 's1'), { rf: 2 });
  assert.deepEqual(prevQ(rows, 's1', '2026-12-10'), { m2: 48, m1: 0 });
  assert.equal(prevQ(rows, 's3', '2026-12-10'), null);
  const now = new Date(at('2026-12-10', 18)).getTime();
  const shops = [{ id: 'a', name: 'रोज़', cycle: 'day' }, { id: 'b', name: 'हफ़्ता', cycle: 'week' }, { id: 'c', name: 'महीना', cycle: 'month' }, { id: 'd', name: 'चुका', cycle: 'day' }];
  const entries = [
    { cid: 'a', kind: 'udhar', amt: 1000, at: at('2026-12-09') }, { cid: 'b', kind: 'udhar', amt: 5000, at: at('2026-12-01') }, { cid: 'b', kind: 'jama', amt: 1000, at: at('2026-12-05') },
    { cid: 'c', kind: 'udhar', amt: 9000, at: at('2026-11-20') }, { cid: 'd', kind: 'udhar', amt: 100, at: at('2026-12-09') }, { cid: 'd', kind: 'jama', amt: 100, at: at('2026-12-10') }];
  assert.deepEqual(collectList(shops, entries, now).map((x) => x.shop.id), ['a']); // हफ़्ता: 5 दिन, महीना: 20 दिन — अभी नहीं
  assert.deepEqual(collectList(shops, entries, new Date(at('2026-12-21')).getTime()).map((x) => x.shop.id), ['c', 'b', 'a']);
});

test('वितरक: कैरेट वाला दूध लीटर में — 1 कैरेट = 12 लीटर', () => {
  const its = [{ id: 'rm', name: 'राज दूध', unit: 'लीटर', rate: 5800, co: 'rf', pk: 'crate', pp: 12 }];
  const t = coTotals([{ q: { rm: 18 } }, { q: { rm: 12 } }], its, cos).rf;
  assert.deepEqual([t.liters, t.crates, t.items[0].packs, t.items[0].full], [30, 3, 3, 36]);
  assert.ok(coOrderText(t, '2026-12-10', 'X').includes('राज दूध: 30 लीटर → 3 कैरेट (36 लीटर)'));
  assert.deepEqual(packsFor({ q: { rm: 18 } }, its), { rf: 2 });
});
