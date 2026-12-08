// "पूरी दुकान" का हिसाब: बिल और गल्ला। सिर्फ़ शुद्ध फ़ंक्शन (टेस्ट आसान)।
// bill: { id, no, at, cid?, lines: [{ iid, name, qty, rate (पैसे), unit }], total (पैसे), pay: 'cash'|'upi'|'udhar', del? }
// expense: { id, at, amt, note, kind: 'shop'|'home' }  — गल्ले से निकला पैसा
// day: { id: 'YYYY-MM-DD', counted, moved, closedAt }   — दिन बंद: गिना हुआ, ऊपर/बैंक में रखा
// entry (उधार खाता) में जमा का mode: 'cash'|'upi' (पुरानी एंट्री में न हो तो नकद)

import { fmt } from './money.js';
import { parseAmount, matchCustomer } from './voice.js';
import { nameMatches } from './names.js';

export const lineAmt = (l) => Math.round(Number(l.qty) * l.rate);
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

/** एक दिन का पूरा गल्ला। */
export function dayCash(key, { bills = [], entries = [], expenses = [], days = [] }) {
  const on = (x) => !x.del && dayKey(x.at) === key;
  const B = bills.filter(on), J = entries.filter((e) => on(e) && e.kind === 'jama'), X = expenses.filter(on);
  const sum = (arr, f) => arr.reduce((s, x) => s + f(x), 0);
  const cashSales = sum(B.filter((b) => b.pay === 'cash'), (b) => b.total);
  const upiSales = sum(B.filter((b) => b.pay === 'upi'), (b) => b.total);
  const udharSales = sum(B.filter((b) => b.pay === 'udhar'), (b) => b.total);
  const cashCollect = sum(J.filter((e) => (e.mode || 'cash') === 'cash'), (e) => e.amt);
  const upiCollect = sum(J.filter((e) => e.mode === 'upi'), (e) => e.amt);
  const shopExp = sum(X.filter((x) => x.kind !== 'home'), (x) => x.amt);
  const homeExp = sum(X.filter((x) => x.kind === 'home'), (x) => x.amt);
  const day = days.find((d) => d.id === key) || null;
  // सुबह का गल्ला = पिछले बंद दिन में गिना हुआ − ऊपर/बैंक में रखा
  const prev = days.filter((d) => d.id < key && d.closedAt).sort((a, b) => (a.id < b.id ? 1 : -1))[0];
  const opening = day && Number.isFinite(day.opening) ? day.opening : prev ? Math.max(0, prev.counted - (prev.moved || 0)) : 0;
  const expected = opening + cashSales + cashCollect - shopExp - homeExp;
  const counted = day && Number.isFinite(day.counted) ? day.counted : null;
  return {
    key, opening, cashSales, upiSales, udharSales, sales: cashSales + upiSales + udharSales, billCount: B.length,
    cashCollect, upiCollect, shopExp, homeExp, expected, counted,
    diff: counted === null ? null : counted - expected,
    moved: day ? day.moved || 0 : 0, closed: !!(day && day.closedAt), upiTotal: upiSales + upiCollect,
    firstBillAt: B.map((b) => b.at).sort()[0] || null
  };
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
  const lines = bill.lines.map((l) => `${l.name} ${qtyTxt(l.qty)}${l.unit ? ' ' + l.unit : ''} × ${fmt(l.rate)} = ${fmt(lineAmt(l))}`);
  return [
    `*${shop}*` + (phone ? ` · ${phone}` : ''),
    `${en ? 'Bill' : 'बिल'} #${bill.no} · ${d.toLocaleDateString('en-IN')} ${d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` + (name ? ` · ${name}` : ''),
    '',
    ...lines,
    '',
    `*${en ? 'Total' : 'कुल'}: ${fmt(bill.total)}* (${PAY[bill.pay][en ? 1 : 0]})`,
    en ? 'Thank you, visit again!' : 'धन्यवाद, फिर पधारें!'
  ].join('\n');
}

// ---------- बोलकर बिल: "चीनी डेढ़ किलो, आटा 2 पैकेट और 1 दर्जन अंडा" ----------

const FRAC = { 'आधा': 0.5, 'आधी': 0.5, 'पाव': 0.25, 'डेढ़': 1.5, 'डेढ': 1.5, 'ढाई': 2.5, 'half': 0.5 };
const UNIT_WORDS = /(किलो|kg|केजी|ग्राम|gram|g|लीटर|litre|liter|पैकेट|packet|पीस|piece|pcs|दर्जन|dozen|बोतल|bottle|का|की|के|वाला|वाली|रुपये|रुपए|रुपया)(?=\s|$)/gi;

/** एक टुकड़े से मात्रा। */
export function parseQty(seg) {
  const s = ` ${seg} `;
  let q = null;
  for (const [w, v] of Object.entries(FRAC)) if (s.includes(` ${w} `)) { q = v; break; }
  if (q === null) {
    const n = parseAmount(seg);
    const m = s.match(/\s(सवा|साढ़े|साढे|पौने)\s/);
    if (n !== null) q = m ? (m[1] === 'सवा' ? n + 0.25 : m[1] === 'पौने' ? n - 0.25 : n + 0.5) : n;
  }
  if (q !== null && /(ग्राम|gram|\dg)(\s|$)/i.test(s) && q >= 50) q = q / 1000;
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
    return { item: item || null, name, qty: qty > 0 ? qty : 1 };
  }).filter(Boolean);
}
