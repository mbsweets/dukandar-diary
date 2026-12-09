import test from 'node:test';
import assert from 'node:assert/strict';
import { rowLines, rowAmt, coTotals, coOrderText, packsFor, crateBal, prevQ, collectList, rowEmpty } from '../js/dist.js';

const cos = [{ id: 'am', name: 'अमृत', pack: 'bag', packName: 'पन्नी' }, { id: 'rf', name: 'राज फ्रेश', pack: 'crate', packName: 'कैरेट' }];
const items = [
  { id: 'm1', name: 'अमृत दूध 500ml', unit: 'पीस', rate: 3000, co: 'am', pp: 40 }, { id: 'd1', name: 'अमृत दही 400g', unit: 'पीस', rate: 4000, co: 'am' },
  { id: 'm2', name: 'राज फ्रेश दूध 500ml', unit: 'पीस', rate: 2900, co: 'rf', pp: 24 }, { id: 'p2', name: 'राज फ्रेश पनीर', unit: 'kg', rate: 36000, co: 'rf', pp: 0 }
];
const at = (d, h = 7) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).toISOString();

test('वितरक: दुकान का बिल, ख़ास सामान, कंपनी का जोड़ और पन्नी/कैरेट', () => {
  const r1 = { day: '2026-12-10', cid: 's1', q: { m1: 50, d1: 10, m2: 30 }, sp: [{ name: 'अमूल खोआ', qty: 2, unit: 'kg', rate: 32000 }] };
  const r2 = { day: '2026-12-10', cid: 's2', q: { m1: 40, p2: 1.5 } };
  assert.equal(rowLines(r1, items).length, 4);
  assert.equal(rowAmt(r1, items), 50 * 3000 + 10 * 4000 + 30 * 2900 + 2 * 32000);
  const t = coTotals([r1, r2], items, cos);
  assert.deepEqual(t.am.items.map((i) => [i.name, i.qty, i.packs]), [['अमृत दही 400g', 10, 0], ['अमृत दूध 500ml', 90, 3]]);
  assert.equal(t.rf.packs, 2);
  const txt = coOrderText(t.am, '2026-12-10', 'MB वितरक');
  assert.ok(txt.includes('*अमृत — ऑर्डर*') && txt.includes('अमृत दूध 500ml: 90 पीस (3 पन्नी)') && txt.includes('कुल 3 पन्नी'));
  assert.deepEqual(packsFor(r1, items, cos), { rf: 2 });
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
