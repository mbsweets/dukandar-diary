import test from 'node:test';
import assert from 'node:assert/strict';
import { remindersFor, dueNow, remCfg } from '../js/remind.js';

const D = '2026-12-13'; // रविवार
const at = (d, h = 10) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).toISOString();
const base = () => ({
  set: { mode: 'full', cat: 'sweets', rem: { galla: { t: '21:15' } } },
  customers: [{ id: 'c1', name: 'रमेश' }, { id: 'c2', name: 'सुरेश' }],
  entries: [{ id: 'e1', cid: 'c2', kind: 'udhar', amt: 50000, at: at('2026-10-01') }],
  bills: [{ at: at(D), pay: 'cash', total: 10000 }], expenses: [], days: [],
  orders: [
    { id: 'o1', no: 1, cid: 'c1', day: '2026-12-15', time: '17:00', items: [{ name: 'रसगुल्ला', qty: 200, unit: 'पीस', rate: 1500 }, { name: 'दही', qty: 10, unit: 'kg', rate: 8000, date: '2026-12-14' }], pays: [] },
    { id: 'o2', no: 2, cid: 'c1', day: '2026-12-14', items: [{ name: 'बूंदी', qty: 5, unit: 'kg', rate: 1 }], pays: [], prep: { days: 1, note: 'दूध 40 लीटर मँगवाना' } },
    { id: 'o3', no: 3, cid: 'c1', day: '2026-12-15', items: [{ name: 'x', qty: 1, rate: 1 }], pays: [], cancel: true }
  ],
  suppliers: [{ id: 's1', name: 'दूध वाला' }, { id: 's2', name: 'पूरा चुका' }],
  stx: [{ sid: 's1', kind: 'buy', amt: 300000, at: at('2026-12-01'), dueDay: '2026-12-14' }, { sid: 's2', kind: 'buy', amt: 100, at: at('2026-12-01'), dueDay: D }, { sid: 's2', kind: 'pay', amt: 100, at: at('2026-12-02') }]
});

test('याद: गल्ला, ऑर्डर, तैयारी, सप्लायर, उधार, बैकअप', () => {
  const r = remindersFor(D, base(), new Date(at(D, 8)).getTime());
  const ids = r.map((x) => x.id);
  assert.ok(ids.includes('galla:' + D));
  assert.equal(new Date(r.find((x) => x.kind === 'galla').at).getHours(), 21); // अपना चुना समय
  const o = r.find((x) => x.kind === 'orders');
  assert.ok(o.title.startsWith('ऑर्डर की डिलीवरी (2)') && o.body.includes('कल: दही 10 kg — रमेश') && o.body.includes('कल: बूंदी 5 kg'));
  // मिठाई: 2 दिन पहले तैयारी — o1 का रसगुल्ला 15 को → 13 को याद; o2 अपना 1 दिन → 13 को, नोट के साथ
  assert.ok(ids.includes('prep:o1:2026-12-15') && !ids.includes('prep:o1:2026-12-14'));
  assert.ok(r.find((x) => x.id === 'prep:o2:2026-12-14').body.startsWith('दूध 40 लीटर मँगवाना'));
  assert.ok(ids.includes('sup:s1:' + D) && !ids.some((i) => i.startsWith('sup:s2')));
  assert.ok(r.find((x) => x.kind === 'udhar').title.includes('1 ग्राहक'));
  assert.ok(ids.includes('backup:' + D));
  assert.ok(!ids.some((i) => i.includes('o3')));
});

test('याद: बंद करें, दिन बंद हो चुका, उधार मोड, समय से पहले नहीं', () => {
  const st = base(); st.set.rem = { prep: { on: false }, udhar: { on: false }, backup: { on: false }, status: { on: false }, week: { on: false } }; st.days = [{ id: D, closedAt: at(D, 20), counted: 0 }];
  const r = remindersFor(D, st);
  // तैयारी बंद, पर ऑर्डर #2 में अपनी अलग याद लगी है — वो आएगी; #1 वाली नहीं
  assert.deepEqual(r.map((x) => x.id).sort(), ['orders:' + D, 'prep:o2:2026-12-14', 'sup:s1:' + D]);
  const u = remindersFor(D, { ...base(), set: { mode: 'udhar', cat: 'kirana' } });
  assert.ok(!u.some((x) => ['galla', 'orders', 'prep'].includes(x.kind)));
  const all = remindersFor(D, base());
  assert.equal(dueNow(all, new Date(at(D, 8)).getTime() - 60000).length, 0);
  const at11 = new Date(at(D, 11)).getTime();
  assert.ok(dueNow(all, at11).some((x) => x.kind === 'orders'));
  assert.ok(!dueNow(all, at11, ['orders:' + D]).some((x) => x.kind === 'orders'));
  assert.equal(remCfg({ cat: 'kirana' }).prep.days, 1);
});

test('रोज़ का स्टेटस: त्योहार के दिन शुभकामना, पहले दिन तैयारी, बाकी दिन सुविचार', () => {
  const st = base();
  const x = remindersFor('2026-12-25', st).find((r) => r.kind === 'status');
  assert.ok(x && x.title.includes('क्रिसमस') && x.url === '#/poster?k=greet');
  const e = remindersFor('2026-12-31', st).find((r) => r.kind === 'status');
  assert.ok(e && e.title.startsWith('कल') && e.url === '#/poster?k=greet');
  const q = remindersFor('2026-12-10', st).find((r) => r.kind === 'status');
  assert.ok(q && q.url === '#/poster?k=quote');
  assert.ok(!remindersFor('2026-12-10', { ...st, set: { ...st.set, rem: { status: { on: false } } } }).some((r) => r.kind === 'status'));
});

test('हफ़्ते/महीने की रिपोर्ट और ऑर्डर के लिए दूध की याद', () => {
  const st = base();
  assert.ok(remindersFor('2026-12-13', st).some((r) => r.kind === 'week'));
  assert.ok(!remindersFor('2026-12-14', st).some((r) => r.kind === 'week'));
  const m = remindersFor('2027-01-01', st).find((r) => r.kind === 'month'); assert.ok(m && m.url === '#/report?m=2026-12');
  const st2 = { ...st, items: [{ id: 'r', name: 'रसगुल्ला', milk: 2 }], orders: [{ id: 'z', day: '2026-12-15', items: [{ iid: 'r', name: 'रसगुल्ला', qty: 3 }] }] };
  const x = remindersFor('2026-12-13', st2).find((r) => r.kind === 'milkneed'); assert.ok(x && x.title.includes('परसों 6 L'));
});
