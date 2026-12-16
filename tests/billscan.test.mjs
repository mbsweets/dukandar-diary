import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normUnit, convQty, nameScore, bestMatch, rankByName, cleanBill, billCheck, isDup, linesNote } from '../js/billscan.js';

test('इकाई पहचान', () => {
  assert.equal(normUnit('Kg.'), 'kg'); assert.equal(normUnit('किलो'), 'kg'); assert.equal(normUnit('gm'), 'ग्राम');
  assert.equal(normUnit('Ltr'), 'लीटर'); assert.equal(normUnit('pkt'), 'पीस'); assert.equal(normUnit('दर्जन'), 'दर्जन'); assert.equal(normUnit('बोरी'), '');
});
test('मात्रा बदलना: kg → ग्राम, लीटर → ml, दर्जन → पीस, ग़लत इकाई', () => {
  assert.deepEqual(convQty(2, 'kg', 'ग्राम'), { q: 2000, ok: true });
  assert.deepEqual(convQty(500, 'gm', 'kg'), { q: 0.5, ok: true });
  assert.deepEqual(convQty(1.5, 'ltr', 'ml'), { q: 1500, ok: true });
  assert.deepEqual(convQty(2, 'dozen', 'पीस'), { q: 24, ok: true });
  assert.equal(convQty(3, 'kg', 'पीस').ok, false);
  assert.equal(convQty(3, '', 'kg').q, 3);
});
test('नाम मिलाना: हिंदी/अंग्रेज़ी, छोटा-बड़ा, वज़न हटाकर', () => {
  const items = [{ id: 'a', name: 'चीनी' }, { id: 'b', name: 'आटा (आशीर्वाद)' }, { id: 'c', name: 'Parle G Biscuit' }, { id: 'd', name: 'काजू' }];
  assert.equal(bestMatch('चीनी 50kg', items).x.id, 'a');
  assert.equal(bestMatch('आटा', items).x.id, 'b');
  assert.equal(bestMatch('parle-g biscut', items).x.id, 'c');
  assert.equal(bestMatch('साबुन', items), null);
  assert.equal(rankByName('काजु', items)[0].id, 'd');
  assert.ok(nameScore('Ramesh Kumar', 'ramesh kumar') === 1);
});
test('AI जवाब साफ़: ग़ायब रकम भरो, गुणा न मिले तो शक, भविष्य की तारीख़ हटाओ', () => {
  const b = cleanBill({ kind: 'sup', party: ' शर्मा ', date: '2099-01-01', total: '0', paid: 900,
    lines: [{ name: 'चीनी', qty: 10, unit: 'kg', rate: 42 }, { name: 'तेल', qty: 2, unit: 'ltr', rate: 150, amt: 400 }, { name: '', amt: 0 }, { name: 'मैदा', qty: '5', rate: '30', amt: '150', unsure: ['name', 'zz'] }] }, '2026-12-16');
  assert.equal(b.lines.length, 3);
  assert.equal(b.lines[0].amt, 420); assert.equal(b.lines[0].unit, 'kg');
  assert.ok(b.lines[1].off && b.lines[1].uns.includes('amt'));
  assert.deepEqual(b.lines[2].uns, ['name']);
  assert.equal(b.total, 970); assert.equal(b.paid, 900); assert.equal(b.date, ''); assert.ok(b.uns.includes('date'));
  assert.equal(b.party, 'शर्मा'); assert.equal(b.kind, 'sup');
});
test('जोड़ की जाँच और दोहराव', () => {
  assert.equal(billCheck({ lines: [{ amt: 100 }, { amt: 50, on: false }], total: 100 }).ok, true);
  const c = billCheck({ lines: [{ amt: 100 }, { amt: 50 }], total: 200 }); assert.equal(c.ok, false); assert.equal(c.diff, 50);
  const day = (at) => at.slice(0, 10), recs = [{ sid: 's1', kind: 'buy', amt: 42000, at: '2026-12-10T10:00:00Z' }];
  assert.ok(isDup(recs, { pid: 's1', field: 'sid', amt: 42000, day: '2026-12-10', kind: 'buy', dayOf: day }));
  assert.ok(!isDup(recs, { pid: 's1', field: 'sid', amt: 42000, day: '2026-12-11', kind: 'buy', dayOf: day }));
  assert.equal(linesNote([{ name: 'चीनी', qty: 10, unit: 'kg' }, { name: 'तेल', qty: 0 }]), 'चीनी 10 kg, तेल');
});
