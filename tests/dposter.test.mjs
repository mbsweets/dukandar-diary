import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyPlan, dayNo, itemCat, shopCat, rotate, dateTxt } from '../js/dposter.js';
import { FEST } from '../js/days.js';

const idx = { cats: { morning: [1, 2, 3, 4].map((i) => ({ f: `morning/m${i}.jpg` })), fest: [1, 2].map((i) => ({ f: `fest/f${i}.jpg` })), sweets: [1, 2, 3].map((i) => ({ f: `sweets/s${i}.jpg` })), dairy: [{ f: 'dairy/d1.jpg' }] } };
const items = [{ id: 'a', name: 'काजू कतली', priceTxt: '₹880/kg' }, { id: 'b', name: 'जलेबी', priceTxt: '₹240/kg' }];
const plainDay = (() => { for (let k = '2027-02-01'; ; ) { if (!FEST.some((f) => f.d === k)) return k; k = new Date(new Date(k + 'T12:00:00Z').getTime() + 86400e3).toISOString().slice(0, 10); } })();
const next = (k, n = 1) => new Date(new Date(k + 'T12:00:00Z').getTime() + n * 86400e3).toISOString().slice(0, 10);

test('dayNo counts days', () => { assert.equal(dayNo('2026-01-01'), 0); assert.equal(dayNo('2026-01-31'), 30); assert.equal(dayNo('2027-01-01'), 365); });

test('festival day gets the festival poster with a festival photo', () => {
  const p = dailyPlan({ key: '2026-12-25', index: idx, top: items });
  assert.equal(p.kind, 'greet'); assert.equal(p.title, 'क्रिसमस'); assert.equal(p.fk, 'xmas');
  assert.match(p.photo.f, /^fest\//);
});

test('plain days rotate only quote and weekday greeting, even with items', () => {
  const kinds = [0, 1].map((n) => dailyPlan({ key: next(plainDay, n), index: idx, top: items, items }).kind).sort();
  assert.deepEqual(kinds, ['quote', 'week']);
});
test('no items and no own photos: only quote and weekday posters', () => {
  const kinds = new Set([0, 1, 2, 3].map((n) => dailyPlan({ key: next(plainDay, n), index: idx }).kind));
  assert.deepEqual([...kinds].sort(), ['quote', 'week']);
});
test('automatic poster never shows a rate or price, for a whole year and every design', () => {
  for (let n = 0; n < 366; n++) for (let v = 0; v < 3; v++) {
    const p = dailyPlan({ key: next('2026-12-13', n), variant: v, index: idx, top: items, items, own: ['x1'] });
    assert.equal(p.price, ''); assert.ok(['quote', 'week', 'greet'].includes(p.kind));
    assert.doesNotMatch(p.title + ' ' + p.sub, /₹/);
  }
});
test('special days and festivals come first on their day', () => {
  for (const d of ['2026-12-23', '2027-01-26', '2027-01-14']) { const p = dailyPlan({ key: d, index: idx }); assert.equal(p.kind, 'greet'); assert.equal(p.title, FEST.find((f) => f.d === d).hi); }
});
test('price shows only when the shopkeeper adds it', () => {
  assert.equal(dailyPlan({ key: plainDay, index: idx, price: '₹60/किलो' }).price, '₹60/किलो');
  assert.equal(dailyPlan({ key: plainDay, index: idx }).price, '');
});
test('own photos are used for the weekday poster', () => {
  let p; for (let n = 0; n < 2; n++) { p = dailyPlan({ key: next(plainDay, n), index: idx, own: ['x1', 'x2'] }); if (p.kind === 'week') break; }
  assert.equal(p.photo.src, 'own'); assert.ok(['x1', 'x2'].includes(p.photo.id));
});
test('same day gives the same poster; "another" changes it', () => {
  const a = dailyPlan({ key: plainDay, index: idx, top: items }), b = dailyPlan({ key: plainDay, index: idx, top: items });
  assert.deepEqual(a, b);
  const c = dailyPlan({ key: plainDay, index: idx, top: items, variant: 1 });
  assert.notDeepEqual([a.kind, a.photo], [c.kind, c.photo]);
});

test('morning photos cycle through all before repeating', () => {
  const seen = []; for (let n = 0; n < 60 && seen.length < 4; n++) { const p = dailyPlan({ key: next(plainDay, n), index: idx }); if (p.kind === 'quote') seen.push(p.photo.f); }
  assert.equal(new Set(seen).size, 4);
});

test('no photos at all still gives a poster (drawn background)', () => {
  const p = dailyPlan({ key: plainDay, index: { cats: {} } });
  assert.equal(p.photo, null); assert.ok(p.title && p.sub);
});

test('helpers', () => {
  assert.equal(itemCat('पनीर'), 'dairy'); assert.equal(itemCat('समोसा'), 'snacks'); assert.equal(itemCat('Kaju Katli'), 'sweets'); assert.equal(itemCat('चावल'), 'grocery');
  assert.equal(shopCat([{ name: 'दूध' }, { name: 'पनीर' }, { name: 'चीनी' }]), 'dairy');
  assert.equal(rotate([], 3), null);
  assert.equal(dateTxt('2026-12-12'), 'शनिवार, 12 दिसंबर'); assert.equal(dateTxt('2026-12-12', true), 'Saturday, 12 Dec');
});

test('English labels', () => {
  const p = dailyPlan({ key: '2026-12-25', index: idx, en: true });
  assert.equal(p.title, 'Christmas'); assert.match(p.tag, /^Best wishes/);
});
