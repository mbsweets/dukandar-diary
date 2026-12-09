// वितरक / सप्लायर मोड (दूध-दही जैसे माल 30-40 दुकानों को देने वाले)। सिर्फ़ शुद्ध फ़ंक्शन।
// company (settings.cos): { id, name, pack: 'crate'|'bag', packName }   crate = लौटने वाला कैरेट/ट्रे, bag = पन्नी (नहीं लौटती)
// item: { ..., co, pp }   pp = 1 कैरेट/पन्नी में कितने
// shop (customer): { ..., route, seq, cycle: 'day'|'week'|'month' }
// drow (store drows): { id: `${day}|${cid}`, day, cid, q: { iid: qty }, sp: [{ id, name, qty, unit, rate }],
//        dlv?: { at, lines: [{ iid, name, qty, unit, rate, per }], amt, eid, pay?: { amt, mode, eid }, cr: { coId: { out, in } } } }
import { fmt } from './money.js';
import { lineAmt } from './shop.js';

export const rowId = (day, cid) => `${day}|${cid}`;
const qn = (q) => (Number.isInteger(q) ? q : Math.round(q * 1000) / 1000);

/** एक दुकान-एक दिन की लाइनें (आज के दाम से; डिलीवर हो चुका तो उस समय के दाम) */
export function rowLines(row, items) {
  if (row.dlv) return row.dlv.lines;
  const byId = new Map(items.map((i) => [i.id, i]));
  const out = [];
  for (const [iid, qty] of Object.entries(row.q || {})) { const it = byId.get(iid); if (it && qty > 0) out.push({ iid, name: it.name, qty, unit: it.unit, rate: it.rate, per: it.per || 1, co: it.co }); }
  for (const s of row.sp || []) if (s.qty > 0) out.push({ iid: null, name: s.name, qty: s.qty, unit: s.unit || '', rate: s.rate, per: 1, sp: true });
  return out;
}
export const rowAmt = (row, items) => rowLines(row, items).reduce((s, l) => s + lineAmt(l), 0);
export const rowEmpty = (row) => !row || (!Object.values(row.q || {}).some((x) => x > 0) && !(row.sp || []).some((s) => s.qty > 0));

/** कंपनी को ऑर्डर: हर कंपनी का सामान-वार जोड़ और कितने कैरेट/पन्नी */
export function coTotals(rows, items, cos) {
  const byId = new Map(items.map((i) => [i.id, i])), out = {};
  for (const c of cos) out[c.id] = { co: c, items: [], packs: 0 };
  const sum = new Map();
  for (const r of rows) for (const [iid, qty] of Object.entries(r.q || {})) if (qty > 0) sum.set(iid, (sum.get(iid) || 0) + qty);
  for (const [iid, qty] of sum) {
    const it = byId.get(iid); if (!it || !out[it.co]) continue;
    const packs = it.pp > 0 ? Math.ceil(qty / it.pp) : 0;
    out[it.co].items.push({ iid, name: it.name, unit: it.unit, qty: qn(qty), packs }); out[it.co].packs += packs;
  }
  for (const k in out) out[k].items.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}
export function coOrderText(t, day, shop) {
  const [y, m, d] = day.split('-'), pn = t.co.packName || (t.co.pack === 'crate' ? 'कैरेट' : 'पन्नी');
  return [`*${t.co.name} — ऑर्डर*`, `${shop} · डिलीवरी ${d}/${m}/${y}`, '',
    ...t.items.map((i) => `${i.name}: ${i.qty}${i.unit ? ' ' + i.unit : ''}${i.packs ? ` (${i.packs} ${pn})` : ''}`),
    '', t.packs ? `कुल ${t.packs} ${pn}` : '', 'धन्यवाद'].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
}

/** एक दुकान का सामान कितने कैरेट में जाएगा (हर कंपनी का) */
export function packsFor(row, items, cos) {
  const byId = new Map(items.map((i) => [i.id, i])), out = {};
  for (const c of cos) if (c.pack === 'crate') out[c.id] = 0;
  for (const [iid, qty] of Object.entries(row.q || {})) { const it = byId.get(iid); if (it && it.pp > 0 && out[it.co] !== undefined && qty > 0) out[it.co] += qty / it.pp; }
  for (const k in out) out[k] = Math.ceil(out[k] - 1e-9);
  return out;
}
/** दुकान के पास कितने कैरेट बाकी (दिए − लौटे) */
export function crateBal(drows, cid) {
  const out = {};
  for (const r of drows) { if (r.cid !== cid || !r.dlv || !r.dlv.cr) continue; for (const [co, x] of Object.entries(r.dlv.cr)) out[co] = (out[co] || 0) + (x.out || 0) - (x.in || 0); }
  return out;
}

/** पिछले भरे दिन की मात्रा (कल जैसा) — सिर्फ़ रोज़ वाला सामान, ख़ास सामान नहीं */
export function prevQ(drows, cid, day) {
  let best = null;
  for (const r of drows) if (r.cid === cid && r.day < day && !rowEmpty({ q: r.q }) && (!best || r.day > best.day)) best = r;
  return best ? { ...best.q } : null;
}

/** वसूली: किस दुकान से आज पैसा लेना है — रोज़ वाली रोज़, हफ़्ते वाली 7 दिन बाद, महीने वाली 30 दिन बाद */
export function collectList(shops, entries, now = Date.now()) {
  const out = [];
  for (const s of shops) {
    if (s.del) continue;
    const es = entries.filter((e) => e.cid === s.id && !e.del);
    const bal = es.reduce((t, e) => t + (e.kind === 'udhar' ? e.amt : -e.amt), 0);
    if (bal <= 0) continue;
    const lastPay = es.filter((e) => e.kind === 'jama').map((e) => e.at).sort().pop();
    const firstDue = es.filter((e) => e.kind === 'udhar').map((e) => e.at).sort()[0];
    const since = Math.floor((now - new Date(lastPay || firstDue).getTime()) / 86400e3);
    const gap = s.cycle === 'month' ? 30 : s.cycle === 'week' ? 7 : 1;
    if (since >= gap) out.push({ shop: s, bal, since });
  }
  return out.sort((a, b) => b.bal - a.bal);
}
export const shopSort = (a, b) => (a.route || 'zzz').localeCompare(b.route || 'zzz') || (a.seq || 999) - (b.seq || 999) || a.name.localeCompare(b.name);
export const delivText = (row, items, { shop, name, bal, day }) => {
  const [y, m, d] = day.split('-');
  return [`*${shop}*`, `${name} · ${d}/${m}/${y}`, '', ...rowLines(row, items).map((l) => `${l.name} ${qn(l.qty)}${l.unit ? ' ' + l.unit : ''} = ${fmt(lineAmt(l))}`), '',
    `*आज का बिल: ${fmt(rowAmt(row, items))}*`, row.dlv && row.dlv.pay ? `मिला: ${fmt(row.dlv.pay.amt)}` : '', Number.isFinite(bal) ? `*कुल बाकी: ${fmt(bal)}*` : ''].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
};
