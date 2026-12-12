// ऑर्डर / बुकिंग, सप्लायर का हिसाब, और दुकान की कैटेगरी। सिर्फ़ शुद्ध फ़ंक्शन।
// order: { id, no, cid, at, day: 'YYYY-MM-DD', time: 'HH:MM', note,
//          items: [{ iid, name, qty, unit, rate, per, date?: 'YYYY-MM-DD', done?, doneAt? }],
//          pays: [{ id, at, amt, mode: 'cash'|'upi'|'khata', eid? }], cancel?, cancelAt? }
// supplier: { id, name, phone, createdAt, del? }
// stx: { id, sid, kind: 'buy'|'pay', amt, note, at, from?: 'galla'|'upper'|'upi', del? }
import { fmt } from './money.js';
import { lineAmt, addDays, UNIT_LIST } from './shop.js';

export const oTotal = (o) => o.items.reduce((s, l) => s + lineAmt(l), 0);
export const oPaid = (o) => (o.pays || []).reduce((s, p) => s + p.amt, 0);
export const oDue = (o) => oTotal(o) - oPaid(o);
export const itemDay = (o, it) => it.date || o.day;
/** एक ग्राहक के बाकी वाले ऑर्डर (रद्द नहीं), सबसे पुराना पहले */
export const dueOrders = (orders, cid) => orders.filter((o) => !o.del && !o.cancel && o.cid === cid && oDue(o) > 0).sort((a, b) => (a.day === b.day ? (a.at < b.at ? -1 : 1) : a.day < b.day ? -1 : 1));
/** कई ऑर्डर का पैसा एक साथ (MB जैसा): सबसे पुराने ऑर्डर से शुरू करके बाँटो। लौटाता है [{ id, amt }] और बचा पैसा */
export function splitPay(orders, amt) {
  let left = amt; const parts = [];
  for (const o of orders) { if (left <= 0) break; const take = Math.min(left, oDue(o)); if (take > 0) { parts.push({ id: o.id, amt: take }); left -= take; } }
  return { parts, left };
}
/** 'cancel' रद्द | 'done' पूरा | 'unpaid' सब दिया, पैसा बाकी | 'open' देना बाकी */
export const oState = (o) => (o.cancel ? 'cancel' : o.items.length && o.items.every((i) => i.done) ? (oDue(o) > 0 ? 'unpaid' : 'done') : 'open');
/** अगली बिना-दी डिलीवरी की तारीख़ */
export const nextDay = (o) => o.items.filter((i) => !i.done).map((i) => itemDay(o, i)).sort()[0] || null;

/** छूटी / आज / कल / आगे — जिनका कुछ देना बाकी है */
export function buckets(orders, today) {
  const tm = addDays(today, 1), r = { missed: [], today: [], tomorrow: [], later: [] };
  for (const o of orders) {
    if (o.del || o.cancel) continue;
    const d = nextDay(o);
    if (!d) continue;
    r[d < today ? 'missed' : d === today ? 'today' : d === tm ? 'tomorrow' : 'later'].push(o);
  }
  const key = (o) => nextDay(o) + (o.time || '99');
  for (const k in r) r[k].sort((a, b) => (key(a) < key(b) ? -1 : 1));
  return r;
}

const dmy = (key) => { const [y, m, d] = key.split('-'); return `${d}/${m}/${y}`; };
const qtyTxt = (q) => (Number.isInteger(q) ? String(q) : String(Math.round(q * 1000) / 1000));
export const timeTxt = (t) => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };

/** WhatsApp पर ऑर्डर की पुष्टि */
export function orderText(o, { shop, phone, name, lang = 'hi' }) {
  const en = lang === 'en', T = (h, e) => (en ? e : h);
  const lines = o.items.map((l, i) => `${i + 1}. ${l.name} ${qtyTxt(l.qty)}${l.unit ? ' ' + l.unit : ''} = ${fmt(lineAmt(l))}${l.date && l.date !== o.day ? ` (${dmy(l.date)})` : ''}${l.done ? ' ✓' : ''}`);
  const paid = (o.pays || []).filter((p) => p.mode !== 'khata').reduce((t, p) => t + p.amt, 0), khata = oPaid(o) - paid, due = oDue(o);
  return [
    `*${shop}*` + (phone ? ` · ${phone}` : ''),
    `${T('ऑर्डर', 'Order')} #${o.no} ${o.cancel ? T('रद्द हुआ', 'cancelled') : T('बुक हो गया ✓', 'booked ✓')}`,
    name ? `${T('नाम', 'Name')}: ${name}` : '',
    `${T('डिलीवरी', 'Delivery')}: ${dmy(o.day)}${o.time ? ', ' + timeTxt(o.time) : ''}`,
    o.note ? `${T('नोट', 'Note')}: ${o.note}` : '',
    '', ...lines, '',
    `*${T('कुल', 'Total')}: ${fmt(oTotal(o))}*`,
    paid ? `${T('जमा', 'Paid')}: ${fmt(paid)}` : '',
    khata ? `${T('उधार खाते में', 'Added to credit')}: ${fmt(khata)}` : '',
    `*${T('बाकी', 'Balance')}: ${fmt(Math.max(0, due))}*`,
    T('धन्यवाद!', 'Thank you!')
  ].filter((x, i, a) => x !== '' || (a[i - 1] !== '' && i > 0)).join('\n');
}

// ---------- सप्लायर ----------
export function supBal(stx) {
  let bal = 0, last = null;
  for (const t of stx) { if (t.del) continue; bal += t.kind === 'buy' ? t.amt : -t.amt; if (!last || t.at > last) last = t.at; }
  return { bal, lastAt: last };
}

// ---------- दुकान की कैटेगरी ----------
// items: शुरुआती सामान के नाम + यूनिट (दाम दुकानदार खुद भरे — अंदाज़े का दाम नहीं)
export const CATS = {
  kirana: { hi: 'किराना / जनरल स्टोर', en: 'Grocery / General store', food: 1, order: ['शादी / थोक ऑर्डर', 'Wedding / bulk order'],
    items: [['आटा', 'kg'], ['चावल', 'kg'], ['चीनी', 'kg'], ['अरहर दाल', 'kg'], ['सरसों तेल', 'लीटर'], ['रिफ़ाइंड तेल', 'लीटर'], ['नमक', 'पीस'], ['चाय पत्ती', 'ग्राम'], ['बिस्कुट', 'पीस'], ['साबुन', 'पीस'], ['सर्फ़', 'पीस'], ['माचिस', 'पीस']] },
  sweets: { hi: 'मिठाई / स्वीट्स', en: 'Sweets', food: 1, plate: 1, order: ['मिठाई का ऑर्डर (शादी, तिलक, छठ)', 'Sweets order (wedding, festival)'],
    items: [['रसगुल्ला', 'पीस'], ['गुलाब जामुन', 'पीस'], ['लड्डू', 'kg'], ['बर्फ़ी', 'kg'], ['पेड़ा', 'kg'], ['कलाकंद', 'kg'], ['बालूशाही', 'पीस'], ['बूंदी', 'kg'], ['दही', 'kg'], ['पनीर', 'kg'], ['समोसा', 'पीस'], ['नमकीन', 'kg']] },
  restaurant: { hi: 'होटल / रेस्टोरेंट / ढाबा', en: 'Hotel / Restaurant / Dhaba', food: 1, plate: 1, table: 1, order: ['पार्टी / कैटरिंग ऑर्डर', 'Party / catering order'],
    items: [['चाय', 'पीस'], ['कॉफ़ी', 'पीस'], ['समोसा', 'पीस'], ['थाली', 'प्लेट'], ['चाउमीन', 'प्लेट'], ['मोमो', 'प्लेट'], ['डोसा', 'प्लेट'], ['पनीर टिक्का', 'प्लेट'], ['रोटी', 'पीस'], ['चावल', 'प्लेट'], ['पानी की बोतल', 'पीस'], ['कोल्ड ड्रिंक', 'पीस']] },
  dairy: { hi: 'डेयरी / दूध', en: 'Dairy / Milk', food: 1, order: ['दूध-दही की बुकिंग', 'Milk / curd booking'],
    items: [['दूध', 'लीटर'], ['दही', 'kg'], ['पनीर', 'kg'], ['घी', 'kg'], ['मक्खन', 'ग्राम'], ['छाछ', 'लीटर'], ['खोया', 'kg']] },
  bakery: { hi: 'बेकरी / केक', en: 'Bakery / Cakes', food: 1, order: ['केक / पार्टी ऑर्डर', 'Cake / party order'],
    items: [['केक', 'kg'], ['पेस्ट्री', 'पीस'], ['ब्रेड', 'पीस'], ['रस्क', 'पीस'], ['कुकीज़', 'ग्राम'], ['पैटीज़', 'पीस']] },
  veg: { hi: 'सब्ज़ी / फल', en: 'Vegetables / Fruits', food: 1, order: ['थोक / शादी ऑर्डर', 'Bulk / wedding order'],
    items: [['आलू', 'kg'], ['प्याज़', 'kg'], ['टमाटर', 'kg'], ['हरी मिर्च', 'ग्राम'], ['केला', 'पीस'], ['सेब', 'kg'], ['संतरा', 'kg']] },
  medical: { hi: 'मेडिकल / दवा', en: 'Medical / Pharmacy', order: ['दवा मँगवाना', 'Medicine order'], items: [] },
  cloth: { hi: 'कपड़ा / रेडीमेड', en: 'Clothes / Readymade', order: ['ऑर्डर / सिलाई', 'Order / tailoring'], items: [] },
  hardware: { hi: 'हार्डवेयर / सैनिटरी', en: 'Hardware / Sanitary', order: ['साइट / थोक ऑर्डर', 'Site / bulk order'], items: [] },
  mobile: { hi: 'मोबाइल / इलेक्ट्रॉनिक्स', en: 'Mobile / Electronics', order: ['रिपेयर / बुकिंग', 'Repair / booking'], items: [] },
  other: { hi: 'अन्य', en: 'Other', order: ['ऑर्डर / बुकिंग', 'Order / booking'], items: [] }
};
export const catOf = (k) => CATS[k] || CATS.other;
export const unitsFor = (cat) => (catOf(cat).plate ? [...UNIT_LIST, 'प्लेट'] : UNIT_LIST);

/** सप्लायर से माल: रेट लिस्ट + लिखी मात्रा → लाइनें और रकम। कैरेट वाला सामान: कैरेट × (1 कैरेट में कितने) + खुला */
export function buyLines(items, input) {
  const lines = [];
  for (const it of items) {
    const x = input[it.id] || {}, cr = Number(x.c) || 0, loose = Number(x.q) || 0, qty = it.cr > 0 ? cr * it.cr + loose : loose;
    if (qty > 0) lines.push({ name: it.name, unit: it.unit, qty: Math.round(qty * 1000) / 1000, crates: it.cr > 0 ? cr : 0, rate: it.rate });
  }
  return { lines, amt: lines.reduce((t, l) => t + Math.round(l.qty * l.rate), 0) };
}
export const buyNote = (lines) => lines.map((l) => `${l.name} ${l.crates ? `${l.crates} कैरेट (${l.qty} ${l.unit})` : `${l.qty} ${l.unit}`}`).join(', ');
