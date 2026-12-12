import test from 'node:test';
import assert from 'node:assert/strict';
import { khataPack, khataUnpack, timeline } from '../js/ledger.js';

test('khata link pack/unpack keeps Hindi and amounts', () => {
  const es = [
    { id: 'a', kind: 'udhar', amt: 12000, note: 'दूध 2 L', at: '2026-12-10T10:00:00Z' },
    { id: 'b', kind: 'jama', amt: 50000, at: '2026-12-11T10:00:00Z' },
    { id: 'c', kind: 'udhar', amt: 78050, at: '2026-12-12T10:00:00Z' }
  ];
  const h = khataPack({ name: 'रमेश यादव', bal: 40050, rows: timeline(es), at: '2026-12-12T11:00:00Z' });
  assert.match(h, /^[A-Za-z0-9_-]+$/);
  const k = khataUnpack('#k=' + h);
  assert.equal(k.n, 'रमेश यादव');
  assert.equal(k.b, 40050);
  assert.equal(k.t, '2026-12-12');
  assert.equal(k.r.length, 3);
  assert.deepEqual(k.r[0], { d: '2026-12-12', l: 'उधार', a: 78050, af: 40050 });
  assert.equal(k.r[2].l, 'उधार — दूध 2 L');
  assert.equal(k.r[1].a, -50000);
});
test('khata link rejects junk', () => {
  assert.equal(khataUnpack('#k=@@@'), null);
  assert.equal(khataUnpack('#x=abc'), null);
  assert.equal(khataUnpack('#k=' + Buffer.from('{"v":2}').toString('base64url')), null);
});
test('khata link keeps only last 30 and marks more', () => {
  const es = Array.from({ length: 40 }, (_, i) => ({ id: 'e' + i, kind: 'udhar', amt: 100, at: new Date(Date.UTC(2026, 10, 1, i)).toISOString() }));
  const k = khataUnpack('#k=' + khataPack({ name: 'x', bal: 4000, rows: timeline(es) }));
  assert.equal(k.r.length, 30); assert.equal(k.more, true); assert.equal(k.r[0].af, 4000);
});
