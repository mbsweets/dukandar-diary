// "पूरी दुकान" का हिसाब: बिल और गल्ला। सिर्फ़ शुद्ध फ़ंक्शन (टेस्ट आसान)।
// item: { id, name, rate (पैसे), unit, per }  — per=100 हो तो दाम 100 ग्राम/ml का
// bill: { id, no, at, cid?, lines: [{ iid, name, qty, rate, unit, per }], total (पैसे), pay: 'cash'|'upi'|'udhar', del? }
// expense: { id, at, amt, note, kind }  kind: 'shop' दुकान खर्च | 'home' घर के लिए | 'up-in' ऊपर वाले गल्ले में डाला | 'up-out' ऊपर से निकाला
// day: { id: 'YYYY-MM-DD', opening?, counted, moved, closedAt }  — moved = दिन बंद पर काउंटर से ऊपर वाले गल्ले में रखा
// cash (settings): { day, start, upper }  — पहली बार: उस दिन सुबह का गल्ला, और ऊपर वाले गल्ले में कितना था
// entry (उधार खाता) में जमा का mode: 'cash'|'upi' (पुरानी एंट्री में न हो तो नकद)

import { fmt } from './money.js';
import { parseAmount, matchCustomer } from './voice.js';
import { nameMatches } from './names.js';

export const UNIT_LIST = ['पीस', 'kg', 'ग्राम', 'लीटर', 'ml'];
export const perOf = (unit) => (unit === 'ग्राम' || unit === 'ml' ? 100 : 1);
export const stepOf = (unit) => (unit === 'kg' || unit === 'लीटर' ? 0.5 : perOf(unit) === 100 ? 50 : 1);
export const startQty = (unit) => (perOf(unit) === 100 ? 100 : 1);
/** "₹46/kg", "₹12/100 ग्राम" */
export const rateTxt = (rate, unit, per = perOf(unit)) => `${fmt(rate)}/${per === 100 ? '100 ' : ''}${unit || ''}`.replace(/\/$/, '');

export const lineAmt = (l) => Math.round((Number(l.qty) * l.rate) / (l.per || 1));
export const billTotal = (lines) => lines.reduce((s, l) => s + lineAmt(l), 0);

/** स्थानीय तारीख़ (YYYY-MM-DD) — toISOString नहीं, वो UTC देता है। */
export function dayKey(d) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}

const blank = () => ({ xcash: 0, xupi: 0, upOrder: 0, cashSales: 0, upiSales: 0, udharSales: 0, billCount: 0, cashCollect: 0, upiCollect: 0, shopExp: 0, homeExp: 0, upIn: 0, upOut: 0, cashOrder: 0, upiOrder: 0, supCash: 0, supUpper: 0, supUpi: 0, supHome: 0, upDirect: 0, expOff: 0, expUp: 0, firstBillAt: null });
/** हर दिन का जोड़ एक ही बार में (तेज़)। */
export function dayIndex({ bills = [], entries = [], expenses = [], orders = [], stx = [], days = [], set = {} }) {
  const idx = new Map();
  const get = (at) => { const k = dayKey(at); if (!idx.has(k)) idx.set(k, blank()); return idx.get(k); };
  for (const b of bills) {
    if (b.del) continue;
    const d = get(b.at);
    d[b.pay === 'upi' ? 'upiSales' : b.pay === 'udhar' ? 'udharSales' : 'cashSales'] += b.total;
    if (b.pay === 'up') d.upDirect += b.total;
    d.billCount++;
    if (!d.firstBillAt || b.at < d.firstBillAt) d.firstBillAt = b.at;
  }
  for (const e of entries) if (!e.del && !e.open && !e.ret && e.kind === 'jama') { const d = get(e.at); d[e.mode === 'upi' ? 'upiCollect' : 'cashCollect'] += e.amt; if (e.mode === 'up') d.upDirect += e.amt; }
  for (const x of expenses) {
    if (x.del) continue;
    const k = { home: 'homeExp', 'up-in': 'upIn', 'up-out': 'upOut' }[x.kind] || 'shopExp';
    const d = get(x.at); d[k] += x.amt;
    if ((k === 'shopExp' || k === 'homeExp') && (x.from === 'upper' || x.from === 'upi')) { d.expOff += x.amt; if (x.from === 'upper') d.expUp += x.amt; }
  }
  // ऑर्डर का एडवांस/बाकी पैसा (उधार खाते में डाला हुआ नहीं)
  // MB का नियम (set.ordUp): ऑर्डर का नकद (ऑनलाइन वाले छोड़कर) सीधे ऊपर वाले गल्ले में
  for (const o of orders) if (!o.del) for (const p of o.pays || []) if (p.mode !== 'khata') get(p.at)[p.mode === 'upi' ? 'upiOrder' : p.mode === 'up' || (set && set.ordUp && o.src !== 'web' && !p.k) ? 'upOrder' : 'cashOrder'] += p.amt;
  // रात को गल्ला गिनकर निकली बिना बिल वाली बिक्री (MB जैसा)
  for (const x of days) for (const q of x.qs || []) if (!q.del) { const d = get(x.id + 'T12:00:00'); d[q.mode === 'upi' ? 'upiSales' : 'cashSales'] += q.amt; if (q.mode === 'up') d.upDirect += q.amt; }
  for (const x of days) if (x.closedAt && (x.xcash || x.xupi)) { const d = get(x.id + 'T12:00:00'); d.xcash += x.xcash || 0; d.xupi += x.xupi || 0; d.cashSales += x.xcash || 0; d.upiSales += x.xupi || 0; }
  // सप्लायर को दिया
  for (const t of stx) if (!t.del && !t.open && t.kind === 'pay') get(t.at)[t.from === 'upper' ? 'supUpper' : t.from === 'upi' ? 'supUpi' : t.from === 'home' ? 'supHome' : 'supCash'] += t.amt;
  return idx;
}
const netOf = (d) => d.cashSales + d.cashCollect + d.cashOrder - d.upDirect - d.shopExp - d.homeExp + d.expOff - d.supCash;

/**
 * एक दिन का पूरा गल्ला।
 * सुबह का गल्ला = सबसे नया आधार (पहली बार लिखा पैसा / हाथ से ठीक किया / पिछला बंद दिन: गिना − ऊपर रखा)
 *                 + उसके बाद के जिन दिनों को बंद नहीं किया, उनका नकद हिसाब।
 */
export function dayCash(key, data) {
  const days = data.days || [], cash = data.cash ?? data.set?.cash ?? null;
  const idx = data.idx || dayIndex(data);
  const d = idx.get(key) || blank();
  const day = days.find((x) => x.id === key) || null;
  const bases = [];
  if (cash && cash.day <= key) bases.push({ from: cash.day, amt: cash.start, rank: 1 });
  for (const x of days) {
    if (x.closedAt && x.id < key && Number.isFinite(x.counted)) bases.push({ from: addDays(x.id, 1), amt: Math.max(0, x.counted - (x.moved || 0)), rank: 2 });
    if (Number.isFinite(x.opening) && x.id <= key) bases.push({ from: x.id, amt: x.opening, rank: 3 });
  }
  bases.sort((a, b) => (a.from === b.from ? b.rank - a.rank : a.from < b.from ? 1 : -1));
  const base = bases[0] || null;
  let opening = base ? base.amt : 0;
  for (const [k, v] of idx) if (k < key && (!base || k >= base.from)) opening += netOf(v);
  const expected = opening + netOf(d);
  const counted = day && Number.isFinite(day.counted) ? day.counted : null;
  return {
    key, opening, ...d, sales: d.cashSales + d.upiSales + d.udharSales, expected, counted,
    diff: counted === null ? null : counted - expected,
    moved: day ? day.moved || 0 : 0, closed: !!(day && day.closedAt), upiTotal: d.upiSales + d.upiCollect + d.upiOrder,
    noBase: !base
  };
}

/** ऊपर वाले गल्ले में अभी कितना: पहली बार लिखा + दिन बंद पर रखा + डाला − निकाला। */
export function upperBal(data) {
  const cash = data.cash ?? data.set?.cash ?? null, from = cash ? cash.day : '';
  let bal = cash ? cash.upper || 0 : 0;
  for (const x of data.days || []) if (x.closedAt && x.id >= from) bal += x.moved || 0;
  for (const x of data.days || []) if (x.id >= from) for (const q of x.qs || []) if (!q.del && q.mode === 'up') bal += q.amt;
  for (const b of data.bills || []) if (!b.del && b.pay === 'up' && dayKey(b.at) >= from) bal += b.total;
  for (const e of data.entries || []) if (!e.del && e.kind === 'jama' && e.mode === 'up' && dayKey(e.at) >= from) bal += e.amt;
  for (const x of data.expenses || []) if (!x.del && dayKey(x.at) >= from) bal += x.kind === 'up-in' ? x.amt : x.kind === 'up-out' || x.from === 'upper' ? -x.amt : 0;
  for (const t of data.stx || []) if (!t.del && t.kind === 'pay' && t.from === 'upper' && dayKey(t.at) >= from) bal -= t.amt;
  const ou = data.set && data.set.ordUp;
  for (const o of data.orders || []) if (!o.del) for (const p of o.pays || []) if (dayKey(p.at) >= from && (p.mode === 'up' || (ou && o.src !== 'web' && p.mode === 'cash' && !p.k))) bal += p.amt;
  return bal;
}

/** सबसे ज़्यादा बिकने वाले सामान (बिल बनाते समय ऊपर के बटन)। */
export function topItems(bills, items, n = 6) {
  const count = new Map();
  for (const b of bills) if (!b.del) for (const l of b.lines) count.set(l.iid, (count.get(l.iid) || 0) + 1);
  return items.filter((i) => !i.del).sort((a, b) => (count.get(b.id) || 0) - (count.get(a.id) || 0) || a.name.localeCompare(b.name)).slice(0, n);
}

const PAY = { cash: ['नकद', 'Cash'], upi: ['UPI', 'UPI'], udhar: ['उधार', 'Credit'] };
const qtyTxt = (q) => (Number.isInteger(q) ? String(q) : String(Math.round(q * 1000) / 1000));

/** WhatsApp पर भेजने लायक बिल। */
export function billText(bill, { shop, phone, name, lang = 'hi' }) {
  const en = lang === 'en';
  const d = new Date(bill.at);
  const lines = bill.lines.map((l) => `${l.name} ${qtyTxt(l.qty)}${l.unit ? ' ' + l.unit : ''} × ${(l.per || 1) === 100 ? rateTxt(l.rate, l.unit, 100) : fmt(l.rate)} = ${fmt(lineAmt(l))}`);
  return [
    `*${shop}*` + (phone ? ` · ${phone}` : ''),
    `${en ? 'Bill' : 'बिल'} #${bill.no} · ${d.toLocaleDateString('en-IN')} ${d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` + (name ? ` · ${name}` : '') + (bill.table ? ` · ${en ? 'Table' : 'टेबल'} ${bill.table}` : ''),
    '',
    ...lines,
    '',
    ...(bill.disc ? [`${en ? 'Subtotal' : 'जोड़'}: ${fmt(bill.sub)}`, `${en ? 'Discount' : 'छूट'}: − ${fmt(bill.disc)}`] : []),
    `*${en ? 'Total' : 'कुल'}: ${fmt(bill.total)}* (${PAY[bill.pay][en ? 1 : 0]})`,
    en ? 'Thank you, visit again!' : 'धन्यवाद, फिर पधारें!'
  ].join('\n');
}

// ---------- बोलकर बिल: "चीनी डेढ़ किलो, आटा 2 पैकेट और 1 दर्जन अंडा" ----------

const FRAC = { 'आधा': 0.5, 'आधी': 0.5, 'पाव': 0.25, 'डेढ़': 1.5, 'डेढ': 1.5, 'ढाई': 2.5, 'half': 0.5 };
const UNIT_WORDS = /(किलो|kg|केजी|ग्राम|gram|g|ml|एमएल|मिली|लीटर|litre|liter|पैकेट|packet|पीस|piece|pcs|दर्जन|dozen|बोतल|bottle|का|की|के|वाला|वाली|रुपये|रुपए|रुपया)(?=\s|$)/gi;

const SMALL = /(ग्राम|gram|\dg|ml|एमएल|मिली)(\s|$)/i, BIG = /(किलो|kg|केजी|लीटर|litre|liter)(\s|$)/i;
/** एक टुकड़े से मात्रा (kg/लीटर के हिसाब से)। */
export function parseQty(seg) {
  const s = ` ${seg} `;
  let q = null;
  for (const [w, v] of Object.entries(FRAC)) if (s.includes(` ${w} `)) { q = v; break; }
  if (q === null) {
    const n = parseAmount(seg);
    const m = s.match(/\s(सवा|साढ़े|साढे|पौने)\s/);
    if (n !== null) q = m ? (m[1] === 'सवा' ? n + 0.25 : m[1] === 'पौने' ? n - 0.25 : n + 0.5) : n;
  }
  if (q !== null && SMALL.test(s) && q >= 50) q = q / 1000;
  if (q !== null && /(दर्जन|dozen)/i.test(s)) q = q * 12;
  return q;
}

/** बोले हुए वाक्य → [{ item | null, name, qty }] */
export function parseBillSpeech(text, items) {
  const live = items.filter((i) => !i.del);
  return text.split(/[,।]|\s(?:और|फिर|then|and)\s/i).map((x) => x.trim()).filter(Boolean).map((seg) => {
    const qty = parseQty(seg) ?? 1;
    const name = seg.replace(/[\d.]+/g, ' ').replace(UNIT_WORDS, ' ')
      .replace(/(^|\s)(एक|दो|तीन|चार|पाँच|पांच|छह|सात|आठ|नौ|दस|आधा|आधी|पाव|डेढ़|डेढ|ढाई|सवा|साढ़े|साढे|पौने|half)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
    if (!name) return null;
    let item = matchCustomer(name, live);
    if (!item) { const hits = live.filter((i) => nameMatches(i.name, name)); if (hits.length === 1) item = hits[0]; }
    let q = qty > 0 ? qty : 1;
    // 100 ग्राम वाले सामान में मात्रा ग्राम में: "250 ग्राम" → 250, "आधा किलो" → 500, "काजू 1" → 1 किलो = 1000
    if (item && perOf(item.unit) === 100) q = SMALL.test(` ${seg} `) || BIG.test(` ${seg} `) || q < 10 ? Math.round(q * 1000) : q;
    return { item: item || null, name, qty: q };
  }).filter(Boolean);
}

// ---------- स्टॉक ----------
// item.stk = { base, at }  — आख़िरी बार गिना हुआ स्टॉक; item.ins = [{ at, qty, note }] — माल आया; item.low = कम स्टॉक की सीमा; item.cost = ख़रीद दाम (पैसे, rate जैसा ही)
/** अभी कितना स्टॉक: गिना हुआ + उसके बाद आया − बिल में बिका − ऑर्डर में दिया */
export function stockOf(item, bills = [], orders = []) {
  if (!item.stk) return null;
  const from = item.stk.at;
  let q = item.stk.base;
  for (const x of item.ins || []) if (x.at >= from) q += x.qty;
  for (const b of bills) if (!b.del && b.at >= from) for (const l of b.lines) if (l.iid === item.id) q -= Number(l.qty);
  for (const o of orders) if (!o.del && !o.cancel) for (const l of o.items) if (l.iid === item.id && l.done && (l.doneAt || '') >= from) q -= Number(l.qty);
  return Math.round(q * 1000) / 1000;
}
export const isLow = (item, q) => q !== null && (q <= 0 || (item.low > 0 && q <= item.low));
/** बिलों से अनुमानित मुनाफ़ा (जिन सामान का ख़रीद दाम पता है) */
export function profitOf(bills, items, inRange = () => true) {
  const cost = new Map(items.filter((i) => i.cost > 0).map((i) => [i.id, i]));
  let profit = 0, covered = 0, sales = 0;
  for (const b of bills) {
    if (b.del || !inRange(b)) continue;
    let bs = 0, bc = 0;
    for (const l of b.lines) { const amt = lineAmt(l); bs += amt; const it = cost.get(l.iid); if (!it) continue; bc += amt; profit += amt - Math.round((Number(l.qty) * it.cost) / (l.per || 1)); }
    if (b.disc && bs) profit -= Math.round((b.disc * bc) / bs); // छूट का हिस्सा
    sales += bs; covered += bc;
  }
  return { profit, covered, sales };
}
