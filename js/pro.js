// 💎 Pro के ख़ास फ़ीचर — सब हिसाब फ़ोन में ही, कहीं कुछ नहीं भेजा जाता।
import { dayKey, addDays, stockOf } from './shop.js';
import { FEST } from './days.js';
const live = (a) => (a || []).filter((x) => !x.del);
const r1 = (x) => Math.round(x * 10) / 10;

// ---------- 🎆 त्योहार की तैयारी ----------
export const BIG_FEST = ['fest', 'holi', 'diwali', 'chhath', 'eid', 'xmas', 'ny'];
export const festSoon = (today, days = 45) => FEST.filter((f) => BIG_FEST.includes(f.kind) && f.d >= today && f.d <= addDays(today, days));
/** पिछले 28 दिन की रोज़ की औसत बिक्री × गुणा × दिन + उन दिनों के बुक ऑर्डर − स्टॉक = कितना बनाना/मँगाना */
export function festPrep({ bills, orders, items, today, fest, mult = 2, days = 3 }) {
  const from = addDays(today, -28), per = new Map(), booked = new Map(), key = (l) => l.iid || 'n:' + l.name;
  for (const b of live(bills)) {
    const d = dayKey(b.at); if (d < from || d >= today) continue;
    for (const l of b.lines) { const k = key(l), x = per.get(k) || { iid: l.iid || null, name: l.name, unit: l.unit || '', qty: 0 }; x.qty += Number(l.qty) || 0; per.set(k, x); }
  }
  const start = addDays(fest.d, -(days - 1));
  for (const o of live(orders)) {
    if (o.cancel) continue;
    for (const l of o.items || []) {
      const d = l.date || o.day; if (l.done || d < start || d > fest.d) continue;
      const k = key(l), x = booked.get(k) || { iid: l.iid || null, name: l.name, unit: l.unit || '', qty: 0 }; x.qty += Number(l.qty) || 0; booked.set(k, x);
    }
  }
  const out = [];
  for (const k of new Set([...per.keys(), ...booked.keys()])) {
    const p = per.get(k), bk = booked.get(k), any = p || bk, base = p ? p.qty / 28 : 0, walk = r1(base * mult * days), book = bk ? r1(bk.qty) : 0;
    const it = any.iid && items.find((i) => i.id === any.iid), stock = it ? stockOf(it, bills, orders) : null;
    out.push({ name: any.name, unit: any.unit, perDay: r1(base), walk, book, stock, need: Math.max(0, r1(walk + book - (stock > 0 ? stock : 0))) });
  }
  return out.filter((x) => x.walk + x.book > 0).sort((a, b) => b.walk + b.book - (a.walk + a.book));
}

// ---------- 🤝 वादे वाली वसूली ----------
/** c.promise = { day, amt?, at } — वादे के बाद आया जमा गिनकर: kept / today / later / broken */
export function promiseState(c, entries, today) {
  const p = c && c.promise; if (!p || !p.day) return null;
  const paid = live(entries).filter((e) => e.cid === c.id && e.kind === 'jama' && e.at >= p.at).reduce((s, e) => s + e.amt, 0);
  const kept = p.amt ? paid >= p.amt : paid > 0;
  return { ...p, paid, kept, state: kept ? 'kept' : p.day < today ? 'broken' : p.day === today ? 'today' : 'later' };
}

// ---------- 🎂 जन्मदिन / सालगिरह (c.bday, c.anniv = 'MM-DD') ----------
export function eventsOn(customers, today) {
  const md = today.slice(5), out = [];
  for (const c of live(customers)) { if (c.bday === md) out.push({ c, k: 'bday' }); if (c.anniv === md) out.push({ c, k: 'anniv' }); }
  return out;
}

// ---------- 📦 न बिकने वाला माल ----------
export function slowItems(items, bills, orders, today, days = 15) {
  const from = addDays(today, -days), sold = new Set();
  for (const b of live(bills)) { if (dayKey(b.at) < from) continue; for (const l of b.lines) if (l.iid) sold.add(l.iid); }
  return live(items).filter((i) => !sold.has(i.id) && (i.createdAt || '2000-01-01').slice(0, 10) <= from)
    .map((i) => ({ i, s: stockOf(i, bills, orders) })).filter((x) => x.s !== null && x.s > 0);
}

// ---------- 🎙 बोलकर सवाल: शब्दों से मतलब (फ़ोन में ही, AI नहीं) ----------
export function askIntent(text) {
  const t = String(text || '').toLowerCase().replace(/[?।!,.]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return { k: '?' };
  if (/गल्ल|गल्ला|galla|कैश|नकद/.test(t)) return { k: 'galla' };
  if (/मुनाफ़|मुनाफ|फ़ायद|फायद|profit/.test(t)) return { k: 'profit' };
  if (/बाकी|बाक़ी|उधार|बकाया|लेना है|baki|udhar/.test(t)) {
    const m = t.match(/^(.+?)\s+(का|की|के|ka|ki|ke|पर)\s/);
    if (m && !/^(कुल|सब|टोटल|total|बाज़ार|बाजार|मार्केट|सभी|सबका)/.test(m[1])) return { k: 'due', name: m[1].replace(/\s+(जी|भाई|बाबू)$/, '').trim() };
    return { k: 'dueAll' };
  }
  if (/स्टॉक|stock|कितना बचा|कितनी बची|कितने बचे|बचा है/.test(t)) {
    const m = t.match(/^(.+?)\s+(कितना|कितनी|कितने|का|की|के|stock|स्टॉक)\s?/);
    return { k: 'stock', name: m ? m[1].trim() : '' };
  }
  if (/ऑर्डर|आर्डर|order|बुकिंग/.test(t)) return { k: 'orders', day: /कल/.test(t) ? 1 : 0 };
  if (/बिक्री|बिका|बिकी|सेल|sale|कमाई|धंधा|धंधे|बिक/.test(t)) {
    if (/महीन|month/.test(t)) return { k: 'sales', p: 'month' };
    if (/हफ़्त|हफ्त|सप्ताह|week/.test(t)) return { k: 'sales', p: 'week' };
    if (/कल|yesterday/.test(t)) return { k: 'sales', p: 'yday' };
    return { k: 'sales', p: 'today' };
  }
  return { k: '?' };
}
