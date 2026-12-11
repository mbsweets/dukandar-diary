// वितरक / सप्लायर मोड (दूध-दही जैसे माल 30-40 दुकानों को देने वाले)। सिर्फ़ शुद्ध फ़ंक्शन।
// company (settings.cos): { id, name, pack: 'crate'|'bag', phone }   crate = कैरेट में आता है, bag = पन्नी/खुला (हिसाब सीधे लीटर में)
// item: { ..., co, pk: 'crate'|'packet', pp }   pp = 1 कैरेट/पैकेट में कितने पीस (जैसे दही 200g: 12, 400g: 6); 2-15 kg वाले हर पीस — pp नहीं
// shop (customer): { ..., route, seq, cycle: 'day'|'week'|'month', pg?: 'hotel'|'sweet'|'retail'|'biz', pr?: { iid: paise } }
// drow (store drows): { id: `${day}|${cid}`, day, cid, q: { iid: qty }, sp: [{ id, name, qty, unit, rate }],
//        dlv?: { at, lines: [{ iid, name, qty, unit, rate, per }], amt (छूट के बाद), disc?, eid, pay?: { amt, mode: 'cash', eid }, upi?: { amt, at, chk: 'pending'|'ok', eid? }, cr: { coId: { out, in } } } }
import { fmt } from './money.js';
import { lineAmt } from './shop.js';

export const rowId = (day, cid) => `${day}|${cid}`;
const qn = (q) => (Number.isInteger(q) ? q : Math.round(q * 1000) / 1000);

// दाम के ग्रुप: दुकान (customer) पर pg, सामान पर gr: { hotel: paise, ... } (ख़ाली = सामान्य दाम), दुकान का अपना दाम pr: { iid: paise }
export const PGROUPS = [['hotel', 'होटल', 'Hotel'], ['sweet', 'मिठाई दुकान', 'Sweet shop'], ['retail', 'खुदरा दुकान', 'Retail shop'], ['biz', 'अन्य व्यापार', 'Other business']];
const okRate = (x) => Number.isFinite(x) && x >= 0;
/** इस दुकान के लिए सामान का दाम: पहले दुकान का अपना दाम, फिर ग्रुप का दाम, फिर सामान्य दाम */
export function rateFor(it, shop) {
  if (!it) return 0;
  const own = shop && shop.pr ? shop.pr[it.id] : undefined; if (okRate(own)) return own;
  const g = shop && shop.pg && it.gr ? it.gr[shop.pg] : undefined; if (okRate(g)) return g;
  return it.rate;
}
/** दुकान के अपने दाम के बिना (ग्रुप या सामान्य) — "याद रखें" में तुलना के लिए */
export const baseRate = (it, shop) => rateFor(it, shop ? { ...shop, pr: {} } : null);

/** एक दुकान-एक दिन की लाइनें (आज के दाम से; डिलीवर हो चुका तो उस समय के दाम) */
export function rowLines(row, items, shop) {
  if (row.dlv) return row.dlv.lines;
  const byId = new Map(items.map((i) => [i.id, i]));
  const out = [];
  for (const [iid, qty] of Object.entries(row.q || {})) { const it = byId.get(iid); if (it && qty > 0) out.push({ iid, name: it.name, qty, unit: it.unit, rate: rateFor(it, shop), per: it.per || 1, co: it.co }); }
  for (const s of row.sp || []) if (s.qty > 0) out.push({ iid: null, name: s.name, qty: s.qty, unit: s.unit || '', rate: s.rate, per: 1, sp: true });
  return out;
}
/** छूट से पहले का जोड़ */
export const rowGross = (row, items, shop) => rowLines(row, items, shop).reduce((s, l) => s + lineAmt(l), 0);
/** बिल की रकम (डिलीवरी पर दी गई छूट घटाकर) */
export const rowAmt = (row, items, shop) => Math.max(0, rowGross(row, items, shop) - ((row.dlv && row.dlv.disc) || 0));
/** डिलीवरी पर मिला पैसा: नकद + UPI। UPI तभी "मिला" जब मालिक ने देखकर पक्का किया (chk 'ok')।
 *  पुराना रिकॉर्ड pay.mode === 'upi' = पक्का UPI माना जाता है (तब बिना जाँच के सेव होता था)। */
export function payOf(dlv) {
  const p = (dlv && dlv.pay) || null, u = (dlv && dlv.upi) || null, old = !!(p && p.mode === 'upi');
  const cash = p && !old ? p.amt || 0 : 0, cashEid = p && !old ? p.eid || null : null;
  const upi = old ? { amt: p.amt || 0, chk: 'ok', eid: p.eid } : u && u.amt > 0 ? { ...u } : null;
  const upiOk = upi && upi.chk === 'ok' ? upi.amt : 0, upiPend = upi && upi.chk !== 'ok' ? upi.amt : 0;
  return { cash, cashEid, upi, upiOk, upiPend, got: cash + upiOk, eids: [cashEid, upi && upi.eid].filter(Boolean) };
}
/** इसी दुकान का हाल का (15 मिनट के अंदर) उसी रकम का जमा — दोबारा तो नहीं लिखा जा रहा? */
export function dupPay(entries, cid, amt, at, skip = []) {
  const t = Date.parse(at);
  return entries.find((e) => !e.del && e.cid === cid && e.kind === 'jama' && e.amt === amt && !skip.includes(e.id) && Math.abs(Date.parse(e.createdAt || e.at) - t) < 15 * 60e3) || null;
}
export const rowEmpty = (row) => !row || (!Object.values(row.q || {}).some((x) => x > 0) && !(row.sp || []).some((s) => s.qty > 0));

/** कंपनी को ऑर्डर: हर कंपनी का सामान-वार जोड़ और कितने कैरेट/पन्नी */
export function coTotals(rows, items, cos) {
  const byId = new Map(items.map((i) => [i.id, i])), out = {};
  for (const c of cos) out[c.id] = { co: c, items: [], crates: 0, liters: 0 };
  const sum = new Map();
  for (const r of rows) for (const [iid, qty] of Object.entries(r.q || {})) if (qty > 0) sum.set(iid, (sum.get(iid) || 0) + qty);
  for (const [iid, qty] of sum) {
    const it = byId.get(iid); if (!it || !out[it.co]) continue;
    const packs = it.pp > 0 ? Math.ceil(qty / it.pp - 1e-9) : 0, pk = it.pp > 0 ? it.pk || 'crate' : '';
    out[it.co].items.push({ iid, name: it.name, unit: it.unit, qty: qn(qty), packs, pk, full: qn(packs * it.pp) });
    if (pk === 'crate') out[it.co].crates += packs;
    out[it.co].liters += it.unit === 'लीटर' ? qty : it.unit === 'ml' ? qty / 1000 : 0;
  }
  for (const k in out) out[k].items.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}
export const pkName = (pk) => (pk === 'packet' ? 'पैकेट' : 'कैरेट');
/** "45 लीटर · 4 कैरेट" */
export const coSum = (t) => [t.liters ? `${qn(t.liters)} लीटर` : '', t.crates ? `${t.crates} कैरेट` : ''].filter(Boolean).join(' · ');
export const itemOrderTxt = (i) => `${i.qty}${i.unit ? ' ' + i.unit : ''}${i.packs ? ` → ${i.packs} ${pkName(i.pk)}${i.full !== i.qty ? ` (${i.full} ${i.unit || ''})` : ''}` : ''}`;
export function coOrderText(t, day, shop) {
  const [y, m, d] = day.split('-');
  return [`*${t.co.name} — ऑर्डर*`, `${shop} · डिलीवरी ${d}/${m}/${y}`, '',
    ...t.items.map((i) => `${i.name}: ${itemOrderTxt(i)}`),
    '', t.liters ? `कुल ${qn(t.liters)} लीटर` : '', t.crates ? `कुल ${t.crates} कैरेट` : '', 'धन्यवाद'].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
}

/** एक दुकान का सामान कितने कैरेट में जाएगा (हर कंपनी का) — सिर्फ़ कैरेट वाला सामान (पैकेट और लीटर नहीं) */
export function packsFor(row, items) {
  const byId = new Map(items.map((i) => [i.id, i])), out = {};
  for (const [iid, qty] of Object.entries(row.q || {})) { const it = byId.get(iid); if (it && it.pp > 0 && (it.pk || 'crate') === 'crate' && it.co && qty > 0) out[it.co] = (out[it.co] || 0) + qty / it.pp; }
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
    const lastPay = es.filter((e) => e.kind === 'jama' && !e.open).map((e) => e.at).sort().pop();
    const firstDue = es.filter((e) => e.kind === 'udhar').map((e) => e.at).sort()[0];
    const since = Math.floor((now - new Date(lastPay || firstDue).getTime()) / 86400e3);
    const gap = s.cycle === 'month' ? 30 : s.cycle === 'week' ? 7 : 1;
    if (since >= gap) out.push({ shop: s, bal, since });
  }
  return out.sort((a, b) => b.bal - a.bal);
}
export const shopSort = (a, b) => (a.route || 'zzz').localeCompare(b.route || 'zzz') || (a.seq || 999) - (b.seq || 999) || a.name.localeCompare(b.name);
const payTxt = (dlv) => {
  const P = payOf(dlv), parts = [P.cash ? `नकद ${fmt(P.cash)}` : '', P.upiOk ? `UPI ${fmt(P.upiOk)}` : ''].filter(Boolean);
  return [parts.length ? `मिला: ${parts.join(' + ')}` : '', P.upiPend ? `UPI ${fmt(P.upiPend)}: मिलने की जाँच बाकी, पक्का होने पर बाकी से घटेगा` : ''].filter(Boolean);
};
export const delivText = (row, items, { shop, name, bal, day, sc }) => {
  const [y, m, d] = day.split('-'), disc = (row.dlv && row.dlv.disc) || 0;
  return [`*${shop}*`, `${name} · ${d}/${m}/${y}`, '', ...rowLines(row, items, sc).map((l) => `${l.name} ${qn(l.qty)}${l.unit ? ' ' + l.unit : ''} = ${fmt(lineAmt(l))}`), '',
    disc ? `जोड़: ${fmt(rowGross(row, items, sc))}` : '', disc ? `छूट: − ${fmt(disc)}` : '',
    `*आज का बिल: ${fmt(rowAmt(row, items, sc))}*`, ...payTxt(row.dlv), Number.isFinite(bal) ? `*कुल बाकी: ${fmt(bal)}*` : ''].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
};
