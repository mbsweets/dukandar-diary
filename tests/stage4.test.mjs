import test from 'node:test';
import assert from 'node:assert/strict';
import { dueAge, ageLevel, ageTxt, creditAlerts, lineCost, dayReport } from '../js/dist.js';
import { baseOf, toBase, gTxt, gramsOf, batches, expAlerts, poolLedger } from '../js/pstock.js';

const D = (d) => `2026-12-${String(d).padStart(2, '0')}T10:00:00.000Z`;
test('dueAge: पहला उधार पहले चुकता', () => {
  const es = [{ kind: 'udhar', amt: 1000, at: D(1) }, { kind: 'udhar', amt: 500, at: D(5) }, { kind: 'jama', amt: 1200, at: D(6) }];
  const a = dueAge(es, D(20)); assert.equal(a.bal, 300); assert.equal(a.since, D(5)); assert.equal(a.days, 15);
  assert.equal(dueAge([...es, { kind: 'jama', amt: 300, at: D(7) }], D(20)).days, 0);
  assert.equal(dueAge([{ kind: 'udhar', amt: 9, at: D(1), del: true }], D(20)).bal, 0);
  assert.deepEqual([3, 7, 14, 15, 29, 30, 90].map(ageLevel), [0, 7, 7, 15, 15, 30, 30]);
  assert.equal(ageTxt(31), '30 दिन से ज़्यादा'); assert.equal(ageTxt(2), '7 दिन से कम');
});
test('creditAlerts: सीमा से ऊपर पहले, फिर पुराना उधार', () => {
  const shops = [{ id: 'a', lim: 50000 }, { id: 'b' }, { id: 'c' }];
  const es = [{ cid: 'a', kind: 'udhar', amt: 60000, at: D(18) }, { cid: 'b', kind: 'udhar', amt: 9000, at: D(1) }, { cid: 'c', kind: 'udhar', amt: 9000, at: D(17) }];
  const al = creditAlerts(shops, es, D(20));
  assert.deepEqual(al.map((x) => x.shop.id), ['a', 'b']); assert.equal(al[0].over, true); assert.equal(al[1].level, 15);
});
test('स्टॉक: kg, लीटर, पीस', () => {
  assert.deepEqual(['kg', 'ग्राम', 'लीटर', 'ml', 'पीस'].map(baseOf), ['g', 'g', 'ml', 'ml', 'pc']);
  assert.equal(toBase('लीटर', 1.5), 1500); assert.equal(toBase('पीस', 3), 3);
  assert.equal(gTxt(1500, 'ml'), '1.5 लीटर'); assert.equal(gTxt(12, 'pc'), '12 पीस'); assert.equal(gTxt(750), '750 ग्राम');
  const pc = { id: 'k', gp: true, unit: 'पीस', gm: [{ id: 1, at: D(1), k: 'in', g: 50 }] };
  assert.equal(gramsOf(pc, 4), 4);
  const rows = [{ day: '2026-12-02', cid: 's', dlv: { at: D(2), lines: [{ iid: 'k', qty: 12, rate: 100, per: 1 }] } }];
  assert.equal(poolLedger(pc, [pc], rows, []).close, 38);
});
test('बैच और एक्सपायरी: पुराना पहले बिका माना', () => {
  const p = { gm: [{ k: 'in', at: D(1), g: 5000, exp: '2026-12-10' }, { k: 'in', at: D(8), g: 3000, exp: '2026-12-15' }] };
  const b = batches(p, 4000); // 4 kg बचा: 3 kg नया + 1 kg पुराना
  assert.deepEqual(b.map((x) => x.left), [3000, 1000]);
  const al = expAlerts(p, 4000, '2026-12-11', '2026-12-12'); assert.equal(al.length, 1); assert.equal(al[0].expired, true); assert.equal(al[0].left, 1000);
  assert.equal(expAlerts(p, 2000, '2026-12-11', '2026-12-12').length, 0); // पुराना पूरा बिक गया
});
test('lineCost: पता न हो तो null, ढेर का आख़िरी ख़रीद दाम', () => {
  const pool = { id: 'p', gp: true, unit: 'kg', gm: [{ k: 'in', at: D(1), g: 1000, cost: 30000 }, { k: 'in', at: D(3), g: 1000, cost: 32000 }] };
  const pk = { id: 'k', pool: 'p', g: 200, unit: 'पीस', per: 1 }, milk = { id: 'm', unit: 'लीटर', per: 1, cost: 5000 }, x = { id: 'x', unit: 'पीस', per: 1 };
  const items = [pool, pk, milk, x];
  assert.equal(lineCost({ iid: 'k', qty: 5 }, items), 32000); // 1 kg × ₹320
  assert.equal(lineCost({ iid: 'm', qty: 2 }, items), 10000);
  assert.equal(lineCost({ iid: 'x', qty: 2 }, items), null);
  assert.equal(lineCost({ iid: null, qty: 2, cost: 100 }, items), 200);
  assert.equal(lineCost({ iid: null, qty: 2 }, items), null);
});
test('dayReport: पैसा, वापसी, मुनाफ़ा सिर्फ़ जहाँ लागत पता', () => {
  const items = [{ id: 'm', unit: 'लीटर', per: 1, cost: 5000 }, { id: 'x', unit: 'पीस', per: 1 }];
  const drows = [{ day: '2026-12-11', cid: 's', dlv: { amt: 13000, disc: 0, lines: [{ iid: 'm', name: 'दूध', qty: 2, unit: 'लीटर', rate: 5600, per: 1 }, { iid: 'x', name: 'खोआ', qty: 1, unit: 'पीस', rate: 1800, per: 1 }], pay: { amt: 5000, mode: 'cash' }, upi: { amt: 2000, chk: 'pending' }, cr: { am: { out: 2, in: 1 } } } },
    { day: '2026-12-10', cid: 's', dlv: { amt: 999, lines: [] } }];
  const es = [{ kind: 'jama', amt: 5000, mode: 'cash', at: '2026-12-11T05:00:00.000Z' }, { kind: 'jama', amt: 700, mode: 'upi', at: '2026-12-11T06:00:00.000Z' }, { kind: 'jama', amt: 300, ret: true, at: '2026-12-11T06:00:00.000Z' }, { kind: 'jama', amt: 99, open: true, at: '2026-12-11T06:00:00.000Z' }];
  const r = dayReport('2026-12-11', { drows, entries: es, items });
  assert.equal(r.shops, 1); assert.equal(r.amt, 13000); assert.equal(r.cash, 5000); assert.equal(r.upi, 700); assert.equal(r.ret, 300); assert.equal(r.upiPend, 2000);
  assert.equal(r.profit, 1200); assert.equal(r.costKnown, 1); assert.equal(r.noCost, 1); assert.deepEqual(r.cr.am, { out: 2, in: 1 });
  assert.equal(r.items[0].name, 'दूध');
});

import { fixHindi } from '../js/extimport.js';
test('fixHindi: सिर्फ़ आगे आई "ि" ठीक, सही नाम नहीं बिगड़ते', () => {
  for (const ok of ['रमेश', 'तरुण', 'करुणा', 'किशन', 'विक्रम', 'शेख', 'Anuj Ki Mami']) assert.equal(fixHindi(ok), ok);
  assert.equal(fixHindi('िकशन'), 'किशन');
  assert.equal(fixHindi('राम िसंह'), 'राम सिंह');
  assert.equal(fixHindi('िक्रम'), 'क्रिम');
});

import fs from 'node:fs';
test('ऑफ़लाइन: हर js फ़ाइल sw.js की सूची में है', () => {
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const js = fs.readdirSync(new URL('../js/', import.meta.url)).filter((f) => f.endsWith('.js'));
  for (const f of js) assert.ok(sw.includes(`'js/${f}'`), `sw.js में js/${f} नहीं है`);
});
