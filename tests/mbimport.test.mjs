import test from 'node:test';
import assert from 'node:assert/strict';
import { mbToDD, mbSupBal, mbPoints, mapUnit } from '../js/mbimport.js';
import { summary } from '../js/ledger.js';
import { oDue, supBal } from '../js/orders.js';

const T = '2026-12-09';
const ms = (d) => Date.parse(d + 'T10:00:00');
const MB = {
  shop: { name: 'Maa Bhagwati Misthan Bhandar', addr: 'Nanaura', phone: '8002010218', owner: 'Pankaj Gupta' },
  items: [{ id: 'i1', name: 'रसगुल्ला (किलो)', cat: 'mithai', unit: 'किलो', price: 320 }, { id: 'i2', name: 'रसगुल्ला (पीस)', cat: 'mithai', unit: 'पीस', price: 15 }, { id: 'x9', name: 'काजू', cat: 'dry', unit: 'ग्राम', price: 1.2, milk: null }, { id: 'i11', name: 'मोतीचूर लड्डू', cat: 'mithai', unit: 'किलो', price: 240, milk: 0.5 }],
  customers: [{ id: 'c1', name: 'राम', phone: '+91 91234 56789', address: 'वार्ड 2' }, { id: 'c2', name: 'श्याम', phone: '' }],
  orders: [
    { id: 'o1', no: 7, customerId: 'c1', date: '2026-12-11T16:00', items: [{ lid: 'l1', iid: 'i1', name: 'रसगुल्ला (किलो)', unit: 'किलो', rate: 320, qty: 2.5, delivered: false }], payments: [{ id: 'p1', amount: 300, date: '2026-12-08', note: 'Advance — UPI', m: 'u' }], cancelled: false, notes: 'शादी', createdAt: ms('2026-12-08') },
    { id: 'o2', no: 8, customerId: 'c2', date: '2026-12-01T10:00', items: [{ lid: 'l2', iid: 'i2', name: 'रसगुल्ला (पीस)', unit: 'पीस', rate: 15, qty: 10, delivered: true, deliveredAt: '2026-12-01' }], payments: [{ id: 'p2', amount: 150, date: '2026-12-01', m: 'c' }], cancelled: false, createdAt: ms('2026-12-01'), cpn: { amt: 0 } },
    { id: 'o3', no: 9, customerId: 'c2', date: '2026-12-02T10:00', items: [{ name: 'काजू', unit: 'ग्राम', rate: 1.2, qty: 250 }], payments: [], cancelled: true, createdAt: ms('2026-12-02') },
    { id: 'o4', no: 10, customerId: 'c1', date: '2026-12-03T10:00', items: [{ iid: 'i1', name: 'रसगुल्ला (किलो)', unit: 'किलो', rate: 320, qty: 1, delivered: true }], payments: [{ id: 'p4', amount: 20, date: '2026-12-03', m: 'c' }], cancelled: false, createdAt: ms('2026-12-03'), cpn: { amt: 50 } }
  ],
  khata: { parties: [{ id: 'k1', name: 'राम', phone: '9123456789' }, { id: 'k2', name: 'मोहन', phone: '' }, { id: 'k3', name: 'सीता', phone: '9000000003' }],
    entries: [{ id: 'e1', partyId: 'k1', type: 'u', amount: 500, date: '2026-11-01', note: '' }, { id: 'e2', partyId: 'k1', type: 'j', amount: 200.5, date: '2026-11-05', note: 'PhonePe' }, { id: 'e3', partyId: 'k2', type: 'u', amount: 120, date: '2026-11-10' }, { id: 'e4', partyId: 'k3', type: 'j', amount: 50, date: '2026-11-11', m: 'c' }, { id: 'e5', partyId: 'zz', type: 'u', amount: 9, date: '2026-11-11' }] },
  sup: [{ id: 'amrit', n: 'अमृत डेयरी', on: true, it: [{ id: 's1', n: 'दूध', u: 'लीटर', r: 56, cr: 12 }] }, { id: 'old', n: 'पुराना', on: false }, { id: 'peda', n: 'पेड़ा वाला', on: true }],
  daily: [{ d: '2026-12-01', sm: [{ s: 'amrit', v: 1000, pm: '' }, { s: 'peda', v: 300, pm: 'g' }], sp: [{ s: 'amrit', v: 400 }] }, { d: '2026-12-02', sm: [{ s: 'amrit', v: 500, pm: '' }], sp: [{ s: 'peda', v: 100 }] }],
  loyal: { m: [{ id: 'm1', name: 'राम', phone: '9123456789' }], b: [{ m: 'm1', t: ms('2026-11-01'), p: 12 }, { m: 'm1', t: ms('2026-11-20'), p: 6, r: 10 }, { m: 'm1', t: ms('2025-01-01'), p: 99 }, { m: 'm1', t: ms('2026-11-25'), p: 50, v: 1 }] }
};

test('यूनिट और दाम', () => {
  assert.deepEqual(mapUnit('किलो', 32000), { unit: 'kg', per: 1, rate: 32000 });
  assert.deepEqual(mapUnit('ग्राम', 120), { unit: 'ग्राम', per: 100, rate: 12000 });
  assert.equal(mapUnit('डिब्बा', 5).unit, 'डिब्बा');
});
test('सप्लायर का बाकी MB जैसा (पहले माल पहले चुकता, एडवांस)', () => {
  assert.deepEqual(mbSupBal(MB.daily, 'amrit'), { bal: 1100, adv: 0 });
  assert.deepEqual(mbSupBal(MB.daily, 'peda'), { bal: 0, adv: 100 });
});
test('पॉइंट MB जैसे (ख़त्म हुए और रद्द बिल नहीं)', () => {
  assert.equal(mbPoints(MB.loyal.b, 'm1', T), 8);
});
test('पूरा इम्पोर्ट: MB के कुल = डायरी के कुल', () => {
  const R = mbToDD(MB, { today: T, now: '2026-12-09T12:00:00.000Z' });
  // ग्राहक: राम (ऑर्डर + उधारी + पॉइंट एक ही), श्याम, मोहन, सीता
  assert.deepEqual(R.customers.map((c) => c.name).sort(), ['मोहन', 'राम', 'श्याम', 'सीता']);
  const ram = R.customers.find((c) => c.name === 'राम');
  assert.equal(ram.phone, '9123456789'); assert.equal(ram.ptsOpen, 8); assert.equal(ram.addr, 'वार्ड 2');
  const s = summary(R.customers, R.entries);
  assert.equal(s.lena, R.mb.udhar); assert.equal(s.lena, 29950 + 12000); assert.equal(R.mb.advance, 5000);
  assert.equal(R.entries.find((e) => e.id === 'mb-e2').mode, 'upi');
  const due = R.orders.filter((o) => !o.cancel).reduce((t, o) => t + Math.max(0, oDue(o)), 0);
  assert.equal(due, R.mb.orderDue); assert.equal(due, 80000 - 30000 + (32000 - 5000 - 2000));
  assert.equal(R.orders.find((o) => o.id === 'mb-o1').time, '16:00');
  assert.equal(R.orders.find((o) => o.id === 'mb-o1').items[0].iid, 'mb-i1');
  assert.ok(R.orders.find((o) => o.id === 'mb-o3').cancel);
  const sb = R.suppliers.map((x) => supBal(R.stx.filter((t) => t.sid === x.id)).bal);
  assert.equal(sb.reduce((a, b) => a + b, 0), R.mb.supDue - R.mb.supAdv);
  assert.equal(R.suppliers.length, 2); assert.equal(R.suppliers[0].items[0].rate, 5600); assert.equal(R.suppliers[0].items[0].cr, 12);
  assert.equal(R.items.find((i) => i.id === 'mb-i1').milk, 2); assert.equal(R.items.find((i) => i.id === 'mb-i11').milk, 0.5); assert.ok(!('milk' in R.items.find((i) => i.id === 'mb-x9')));
  assert.equal(R.shop.phone, '8002010218'); assert.equal(R.skipped, 2);
  assert.throws(() => mbToDD({ foo: 1 }, { today: T }), /not-mb/);
});

import { parseCatalogMilk } from '../js/mbimport.js';
import { milkNeed } from '../js/milk.js';
import { readFileSync } from 'node:fs';
test('MB की catalog.js से दूध की तालिका (असली फ़ाइल, सिर्फ़ पढ़कर)', () => {
  let txt = ''; try { txt = readFileSync('/home/claude/mb-sweets/catalog.js', 'utf8'); } catch (e) { return; }
  const m = parseCatalogMilk(txt);
  assert.equal(m.i1, 2); assert.equal(m.i4, 0.08); assert.equal(m.i11, 0);
});
test('ऑर्डर के लिए दूध: न दी गई लाइनें × दूध', () => {
  const items = [{ id: 'a', name: 'रसगुल्ला (किलो)', unit: 'kg', milk: 2 }, { id: 'b', name: 'लड्डू', milk: 0 }, { id: 'c', name: 'रसमलाई', mbcat: 'mithai' }];
  const orders = [{ id: 'o', day: '2026-12-11', items: [{ iid: 'a', name: 'रसगुल्ला (किलो)', qty: 2.5 }, { iid: 'b', name: 'लड्डू', qty: 3 }, { iid: 'c', name: 'रसमलाई', qty: 10 }, { iid: 'a', name: 'रसगुल्ला (किलो)', qty: 1, done: true }] }, { id: 'p', day: '2026-12-12', items: [{ iid: 'a', name: 'रसगुल्ला (किलो)', qty: 5, date: '2026-12-11' }] }, { id: 'x', cancel: true, day: '2026-12-11', items: [{ iid: 'a', qty: 9 }] }];
  const r = milkNeed(orders, items, '2026-12-11', (o, it) => it.date || o.day);
  assert.equal(r.l, 15); assert.equal(r.lines[0].qty, 7.5); assert.deepEqual(r.unk, [{ name: 'रसमलाई', qty: 10 }]);
});

import { dayCash, upperBal } from '../js/shop.js';
import { monthReport } from '../js/report.js';
test('MB जैसा रात का हिसाब: बिना बिल वाली बिक्री गल्ले/रिपोर्ट में, ऑर्डर का नकद ऊपर वाले गल्ले में', () => {
  const day = '2026-12-09', at = '2026-12-09T08:00:00.000Z';
  const base = { set: { cash: { day, start: 100000, upper: 500000 } }, bills: [{ id: 'b', at, pay: 'cash', total: 20000, lines: [] }], entries: [], expenses: [], stx: [], drows: [],
    orders: [{ id: 'o', src: 'mb', items: [], pays: [{ amt: 30000, mode: 'cash', at }] }, { id: 'w', src: 'web', items: [], pays: [{ amt: 5000, mode: 'cash', at }] }], days: [] };
  assert.equal(dayCash(day, base).expected, 100000 + 20000 + 35000);
  const up = { ...base, set: { ...base.set, ordUp: true } };
  assert.equal(dayCash(day, up).expected, 100000 + 20000 + 5000, 'ऑनलाइन ऑर्डर का नकद काउंटर में, बाकी ऊपर');
  assert.equal(dayCash(day, up).upOrder, 30000); assert.equal(upperBal(up), 500000 + 30000);
  const closed = { ...up, days: [{ id: day, closedAt: at, counted: 180000, moved: 0, xcash: 55000, xupi: 12000 }] };
  const g = dayCash(day, closed);
  assert.equal(g.cashSales, 75000); assert.equal(g.expected, 180000); assert.equal(g.diff, 0); assert.equal(g.upiSales, 12000);
  const R = monthReport('2026-12', closed); assert.equal(R.sales, 20000 + 55000 + 12000);
});
