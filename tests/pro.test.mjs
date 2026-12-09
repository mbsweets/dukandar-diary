import test from 'node:test';
import assert from 'node:assert/strict';
import { festSoon, festPrep, promiseState, eventsOn, slowItems, askIntent } from '../js/pro.js';
import { gstCalc, gstMonth, csv, half } from '../js/gst.js';
import { milkDay, milkMonth, pruneEx } from '../js/milk.js';
import { insights } from '../js/insight.js';
import { proState, FREE_NOW } from '../js/plan.js';

const T = '2026-12-09';
test('त्योहार: अगले 45 दिन के बड़े त्योहार (दिवस नहीं)', () => {
  const l = festSoon(T, 45); assert.ok(l.some((f) => f.hi === 'क्रिसमस') && l.every((f) => f.kind !== 'day'));
});
test('त्योहार की तैयारी: रोज़ की बिक्री × गुणा × दिन + बुक ऑर्डर − स्टॉक', () => {
  const items = [{ id: 'r', name: 'रसगुल्ला', unit: 'पीस', rate: 1500, stk: { base: 20, at: '2026-12-01T00:00:00Z' } }];
  const bills = []; for (let i = 1; i <= 28; i++) bills.push({ id: 'b' + i, at: `2026-11-${String(Math.min(i, 30)).padStart(2, '0')}T10:00:00Z`, lines: [{ iid: 'r', name: 'रसगुल्ला', unit: 'पीस', qty: 10, rate: 1500 }], total: 15000 });
  bills.forEach((b, i) => { b.at = new Date(Date.parse('2026-11-11T10:00:00Z') + i * 86400e3).toISOString(); });
  const orders = [{ id: 'o', day: '2026-12-25', items: [{ iid: 'r', name: 'रसगुल्ला', qty: 50 }] }];
  const fest = { d: '2026-12-25', hi: 'क्रिसमस' };
  const p = festPrep({ bills, orders, items, today: T, fest, mult: 2, days: 3 });
  const r = p.find((x) => x.name === 'रसगुल्ला');
  assert.ok(r.perDay > 9 && r.perDay <= 10, 'रोज़ ~10');
  assert.equal(r.book, 50);
  assert.ok(r.walk >= 54 && r.walk <= 60);
});
test('वादा: पूरा, आज, टूटा', () => {
  const c = { id: 'c', promise: { day: '2026-12-08', amt: 50000, at: '2026-12-01T10:00:00Z' } };
  assert.equal(promiseState(c, [], T).state, 'broken');
  assert.equal(promiseState(c, [{ cid: 'c', kind: 'jama', amt: 50000, at: '2026-12-05T10:00:00Z' }], T).state, 'kept');
  assert.equal(promiseState({ ...c, promise: { ...c.promise, day: T } }, [{ cid: 'c', kind: 'jama', amt: 100, at: '2026-12-05T10:00:00Z' }], T).state, 'today');
  assert.equal(promiseState({ id: 'x' }, [], T), null);
});
test('जन्मदिन/सालगिरह आज', () => {
  const e = eventsOn([{ id: 'a', name: 'राम', bday: '12-09' }, { id: 'b', name: 'श्याम', anniv: '12-09' }, { id: 'c', name: 'x', bday: '01-01' }, { id: 'd', name: 'y', bday: '12-09', del: true }], T);
  assert.deepEqual(e.map((x) => x.k + x.c.id), ['bdaya', 'annivb']);
});
test('न बिकने वाला माल: 15 दिन से नहीं बिका, स्टॉक बचा', () => {
  const items = [{ id: 'a', name: 'काजू', createdAt: '2026-10-01T00:00:00Z', stk: { base: 5, at: '2026-10-01T00:00:00Z' } }, { id: 'b', name: 'चीनी', createdAt: '2026-10-01T00:00:00Z', stk: { base: 5, at: '2026-10-01T00:00:00Z' } }, { id: 'c', name: 'नया', createdAt: '2026-12-05T00:00:00Z', stk: { base: 5, at: '2026-12-05T00:00:00Z' } }];
  const bills = [{ id: 'x', at: '2026-12-08T10:00:00Z', lines: [{ iid: 'b', name: 'चीनी', qty: 1, rate: 1 }], total: 1 }];
  assert.deepEqual(slowItems(items, bills, [], T).map((x) => x.i.id), ['a']);
});
test('बोलकर सवाल: मतलब समझना', () => {
  assert.deepEqual(askIntent('आज कितना बिका?'), { k: 'sales', p: 'today' });
  assert.deepEqual(askIntent('कल की बिक्री कितनी हुई'), { k: 'sales', p: 'yday' });
  assert.deepEqual(askIntent('इस महीने की बिक्री'), { k: 'sales', p: 'month' });
  assert.deepEqual(askIntent('रमेश का कितना बाकी है'), { k: 'due', name: 'रमेश' });
  assert.deepEqual(askIntent('रमेश जी का उधार'), { k: 'due', name: 'रमेश' });
  assert.deepEqual(askIntent('कुल उधार कितना है'), { k: 'dueAll' });
  assert.deepEqual(askIntent('गल्ले में कितना होना चाहिए'), { k: 'galla' });
  assert.deepEqual(askIntent('चीनी कितनी बची है'), { k: 'stock', name: 'चीनी' });
  assert.deepEqual(askIntent('आज के ऑर्डर'), { k: 'orders', day: 0 });
  assert.deepEqual(askIntent('इस महीने मुनाफ़ा'), { k: 'profit' });
  assert.equal(askIntent('नमस्ते').k, '?');
});
test('GST: शामिल और ऊपर से, छूट के साथ', () => {
  const a = gstCalc([{ amt: 10500, g: 5 }, { amt: 11800, g: 18 }], 0, true);
  assert.equal(a.total, 22300); assert.deepEqual(a.rows.map((r) => [r.g, r.taxable, r.tax]), [[5, 10000, 500], [18, 10000, 1800]]);
  const b = gstCalc([{ amt: 10000, g: 18 }], 1000, false);
  assert.equal(b.taxable, 9000); assert.equal(b.tax, 1620); assert.equal(b.total, 10620);
  assert.deepEqual(half(1621), { cgst: 810, sgst: 811 });
  const m = gstMonth([{ at: '2026-12-02T10:00:00Z', total: 22300, gst: { rows: a.rows } }, { at: '2026-11-30T10:00:00Z', total: 1, gst: { rows: a.rows } }, { at: '2026-12-03T10:00:00Z', total: 5 }], '2026-12');
  assert.equal(m.n, 1); assert.equal(m.tax, 2300); assert.equal(m.rows[1].cgst + m.rows[1].sgst, 1800);
  assert.ok(csv([['a,b', 'x"y']]).startsWith('﻿"a,b","x""y"'));
});
test('दूध: रोज़ का तय, छुट्टी, रेट बदलना, महीने का बिल', () => {
  const m = { on: true, hist: [{ from: '2026-12-01', am: 1, pm: 0.5, rate: 6000 }, { from: '2026-12-16', am: 2, pm: 0, rate: 6400 }], ex: { '2026-12-05': [0, 0], '2026-12-06': [2, 1] } };
  assert.deepEqual(milkDay(m, '2026-11-30'), { am: 0, pm: 0, rate: 0, ex: false });
  assert.equal(milkDay(m, '2026-12-05').am + milkDay(m, '2026-12-05').pm, 0);
  const x = milkMonth(m, '2026-12', '2026-12-31');
  // 1-15: 13 दिन × 1.5 + छुट्टी 0 + 3 = 22.5 L @60 ; 16-31: 16 × 2 = 32 L @64
  assert.equal(x.liters, 54.5); assert.equal(x.amt, Math.round(19.5 * 6000) + 3 * 6000 + 32 * 6400);
  assert.equal(milkMonth(m, '2026-12', '2026-12-09').days.length, 9);
  assert.ok(!('2025-01-01' in pruneEx({ ex: { '2025-01-01': [1, 1], '2026-12-01': [1, 1] } }, T).ex));
});
test('सलाह और Pro ढांचा', () => {
  assert.equal(FREE_NOW, true); assert.equal(proState({}).pro, true);
  const l = insights({ bills: [], items: [], today: T, oldDue: { n: 2, amt: 500 } });
  assert.equal(l[0].k, 'due');
});
