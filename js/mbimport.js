// MB Sweets के पुराने बिलिंग ऐप की बैकअप फ़ाइल (.json) → दुकानदार डायरी के रिकॉर्ड। MB ऐप को कभी नहीं छूता — सिर्फ़ फ़ाइल पढ़ता है।
// MB में रकम रुपये में (दशमलव), डायरी में पैसे में। हिसाब के नियम MB के कोड से वैसे ही लिए (orderDue, supBal, lpState)।
const P = (r) => Math.round((Number(r) || 0) * 100);
const r2 = (n) => Math.round(n * 100) / 100;
const arr = (a) => (Array.isArray(a) ? a.filter((x) => x && typeof x === 'object') : []);
const ph10 = (p) => { const d = String(p || '').replace(/\D/g, ''); return d.length >= 10 ? d.slice(-10) : ''; };
const dayAt = (d, t = '12:00') => (/^\d{4}-\d{2}-\d{2}$/.test(String(d)) ? new Date(`${d}T${t}:00`).toISOString() : null);
const msAt = (ms) => (Number(ms) > 0 ? new Date(Number(ms)).toISOString() : null);

// MB की catalog.js से (मिठाई में दूध, लीटर प्रति यूनिट) — फ़ाइल न मिले तो यही
export const MB_MILK = { i1: 2, i5: 2, i7: 2, i9: 2, i10: 2, i3: 2, i2: 0.1, i6: 0.1, i8: 0.1, i4: 0.08, i11: 0, i12: 0, i13: 0, i35: 0, i33: 1, i34: 2 };

export function mapUnit(u, rate) {
  const s = String(u || '').trim(), x = s.toLowerCase();
  if (/^(किलो|kg|केजी|kilo)$/.test(x)) return { unit: 'kg', per: 1, rate };
  if (/^(लीटर|litre|liter|ltr|l)$/.test(x)) return { unit: 'लीटर', per: 1, rate };
  if (/^(ग्राम|gm|g|gram)$/.test(x)) return { unit: 'ग्राम', per: 100, rate: rate * 100 };
  if (/^(ml|मि\.?ली\.?)$/.test(x)) return { unit: 'ml', per: 100, rate: rate * 100 };
  return { unit: s || 'पीस', per: 1, rate };
}

/** MB का सप्लायर बाकी (पहले आया माल पहले चुकता) — MB के supLedger + supBal जैसा */
export function mbSupBal(daily, sid) {
  const L = [], ok = (a) => arr(a).filter((x) => Number(x.v) > 0);
  for (const e of arr(daily)) {
    for (const m of ok(e.sm)) if (m.s === sid) L.push({ d: e.d, t: 'm', v: Number(m.v), pm: m.pm || '' });
    for (const p of ok(e.sp)) if (p.s === sid) L.push({ d: e.d, t: 'p', v: Number(p.v) });
  }
  L.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.t === b.t ? 0 : a.t === 'm' ? -1 : 1));
  const q = []; let adv = 0;
  for (const x of L) {
    if (x.t === 'm') { if (x.pm !== '') continue; let v = x.v; if (adv > 0) { const u0 = Math.min(adv, v); adv = r2(adv - u0); v = r2(v - u0); } if (v > 0.001) q.push({ d: x.d, v }); }
    else { let r = x.v; while (r > 0.001 && q.length) { const u = Math.min(r, q[0].v); q[0].v = r2(q[0].v - u); r = r2(r - u); if (q[0].v <= 0.001) q.shift(); } if (r > 0.001) adv = r2(adv + r); }
  }
  const due = r2(q.reduce((t, z) => t + z.v, 0));
  return { bal: r2(Math.max(0, due - adv)), adv: r2(Math.max(0, adv - due)) };
}

/** MB के पॉइंट (MB के lpState जैसा: 365 दिन में ख़त्म, इनाम का कर्ज़) */
export function mbPoints(bills, mid, today, days = 365) {
  const add = (k, n) => { const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const dk = (t) => { const d = new Date(Number(t)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const lots = []; let debt = 0;
  const exp = (d) => lots.forEach((L) => { if (L.left > 0 && L.exp <= d) L.left = 0; });
  for (const b of arr(bills).filter((x) => x.m === mid).sort((a, b) => a.t - b.t)) {
    if (b.v) continue;
    const d = dk(b.t); exp(d);
    if (Number(b.r) > 0) { let need = Number(b.r); for (const L of lots) { if (need <= 0) break; const t = Math.min(L.left, need); L.left -= t; need -= t; } if (need > 0) debt += need; }
    const got = (Number(b.p) || 0) + (Number(b.bo) || 0), pay = Math.min(debt, got); debt -= pay;
    lots.push({ exp: add(d, days), left: got - pay });
  }
  exp(today);
  return Math.max(0, Math.round(lots.reduce((s, L) => s + L.left, 0) - debt));
}

/**
 * st = MB का state (बैकअप फ़ाइल)। लौटाता है { customers, entries, items, orders, suppliers, stx, shop, loyalOn, mb (MB के कुल), skipped }
 * id: हर रिकॉर्ड का id 'mb-' से शुरू — दोबारा डालें तो दोहराव नहीं, बस बदल जाता है।
 */
// MB के रोज़ के हिसाब (st.daily) से: हर दिन की बिक्री, खर्च, घर, निकाला/डाला, सप्लायर का माल/चुकाया
const EXN = { milk: 'दूध · दही · पनीर', sweet: 'मिठाई (बाहर से)', snack: 'नमकीन-स्नैक्स', cold: 'कोल्ड ड्रिंक', cake: 'केक (बाहर से)', raw: 'बनाने का कच्चा सामान', gas: 'गैस', pack: 'डिब्बा · थैली · कप · प्लेट' };
const FROM = { g: 'upper', u: 'upi', h: 'home' };
const okv = (a) => arr(a).filter((x) => Number(x.v) > 0);
function mbExList(e) {
  const L = [], ex = e.ex && typeof e.ex === 'object' && !Array.isArray(e.ex) ? e.ex : {};
  for (const [k, x] of Object.entries(ex)) if (x && Number(x.v) > 0) L.push({ n: EXN[k] || k, v: Number(x.v), g: x.g !== false });
  for (const o of okv(e.exo)) L.push({ n: String(o.n || 'अन्य'), v: Number(o.v), g: o.g !== false });
  for (const x of okv(e.xe)) L.push({ n: (x.b && x.b !== 'other' ? EXN[x.b] || x.b : x.n || 'अन्य') + (x.nt ? ' · ' + x.nt : ''), v: Number(x.v), g: (x.pm || 'g') === 'g' });
  return L;
}
function mbPayMode(p) {
  if (p.m === 'u' || p.m === 'c') return p.m;
  const nt = String(p.note || ''), mo = /^ऑनलाइन ऑर्डर — (.+)$/.exec(nt);
  if (mo) return /upi/i.test(mo[1]) ? 'u' : 'c';
  return / adjust$|उधार|khata/i.test(nt) ? 'x' : 'c';
}
export function mbDaily(st, sups, skip = () => false) {
  const out = { days: [], expenses: [], stx: [] }, OP = new Map();
  for (const o of arr(st.orders)) if (!o.cancelled) for (const p of arr(o.payments)) {
    const a = Number(p.amount) || 0, d = String(p.date || '').slice(0, 10), m = mbPayMode(p);
    if (a <= 0 || m === 'x' || !d) continue;
    const r = OP.get(d) || { k: 0, u: 0 }; if (m === 'u') r.u += a; else if (p.g !== 'up') r.k += a; OP.set(d, r);
  }
  for (const e of arr(st.daily)) {
    const d = String(e.d || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue; const sd = skip(d, 'day'), se = skip(d, 'exp'), st2 = skip(d, 'stx');
    const X = mbExList(e), at = d + 'T12:00:00', op = OP.get(d) || { k: 0, u: 0 };
    const expG = X.filter((x) => x.g).reduce((t, x) => t + x.v, 0) + okv(e.sm).filter((m) => m.pm === 'g').reduce((t, m) => t + Number(m.v), 0);
    // MB जैसी नकद बिक्री (ऊपर रखे नोट) — ऑर्डर का पैसा डायरी में अलग दिखता है, इसलिए वो हिस्सा घटाया
    const cash0 = e.gm ? (e.gc === '' || e.gc == null ? 0 : Number(e.gc) || 0) : (Number(e.cash) || 0) + expG + (Number(e.out) || 0);
    const cash = Math.max(0, r2(cash0 - op.k)), upi = Math.max(0, r2((Number(e.upi) || 0) - op.u)), qs = [];
    if (cash > 0) qs.push({ id: `mb-qc-${d}`, at, amt: P(cash), mode: 'cash', note: 'MB से' });
    if (upi > 0) qs.push({ id: `mb-qu-${d}`, at, amt: P(upi), mode: 'upi', note: 'MB से' });
    if (!sd) out.days.push({ id: d, qs, closedAt: d + 'T21:00:00', src: 'mb' });
    if (!se) {
    X.forEach((x, i) => out.expenses.push({ id: `mb-x-${d}-${i}`, at, amt: P(x.v), note: x.n.slice(0, 60), kind: 'shop', from: x.g ? 'upper' : 'upi', src: 'mb' }));
    okv(e.hm).forEach((h, i) => out.expenses.push({ id: `mb-h-${d}-${i}`, at, amt: P(h.v), note: String(h.n || 'घर के लिए').slice(0, 60), kind: 'home', from: 'upper', src: 'mb' }));
    if (Number(e.out) > 0) out.expenses.push({ id: `mb-out-${d}`, at, amt: P(e.out), note: 'MB: निकाला', kind: 'up-out', src: 'mb' });
    if (Number(e.gin) > 0) out.expenses.push({ id: `mb-in-${d}`, at, amt: P(e.gin), note: 'MB: घर/बैंक से डाला', kind: 'up-in', src: 'mb' });
    }
    if (st2) continue;
    okv(e.sm).forEach((m, i) => {
      if (!sups.has(m.s)) return;
      out.stx.push({ id: `mb-sm-${d}-${i}`, sid: 'mb-' + m.s, kind: 'buy', amt: P(m.v), note: String(m.n || '').slice(0, 60), at, src: 'mb' });
      if (m.pm) out.stx.push({ id: `mb-smp-${d}-${i}`, sid: 'mb-' + m.s, kind: 'pay', amt: P(m.v), note: 'माल के साथ दिया', at, from: FROM[m.pm] || 'upper', src: 'mb' });
    });
    okv(e.sp).forEach((p, i) => { if (sups.has(p.s)) out.stx.push({ id: `mb-sp-${d}-${i}`, sid: 'mb-' + p.s, kind: 'pay', amt: P(p.v), note: String(p.nt || '').slice(0, 60), at, from: FROM[p.pm] || 'upper', src: 'mb' }); });
  }
  return out;
}

export function mbToDD(st, { today, milk = MB_MILK, now = new Date().toISOString(), skip } = {}) {
  if (!st || typeof st !== 'object' || (!Array.isArray(st.items) && !Array.isArray(st.orders) && !(st.khata && Array.isArray(st.khata.parties)))) throw new Error('not-mb');
  const out = { customers: [], entries: [], items: [], orders: [], suppliers: [], stx: [], skipped: 0 };
  const byKey = new Map(), idOf = new Map();
  const custFor = (src, name, phone, extra = {}) => {
    const p = ph10(phone), nm = String(name || '').trim().slice(0, 40) || 'ग्राहक', k = p ? 'p:' + p : 'n:' + nm.toLowerCase();
    let c = byKey.get(k);
    if (!c && p) { c = byKey.get('n:' + nm.toLowerCase()); if (c && c.phone && c.phone !== p) c = null; }
    if (!c) { c = { id: 'mb-' + src, name: nm, phone: p, createdAt: now, src: 'mb' }; out.customers.push(c); }
    if (p && !c.phone) c.phone = p;
    Object.assign(c, extra);
    byKey.set(k, c); byKey.set('n:' + nm.toLowerCase(), c); if (c.phone) byKey.set('p:' + c.phone, c);
    return c;
  };
  // सामान
  const itemId = new Map();
  for (const i of arr(st.items)) {
    if (!i.name || i.del) { out.skipped++; continue; }
    const u = mapUnit(i.unit, P(i.price)), m = Object.prototype.hasOwnProperty.call(i, 'milk') ? (i.milk === null || i.milk === '' ? null : Number(i.milk)) : Object.prototype.hasOwnProperty.call(milk, i.id) ? Number(milk[i.id]) : null;
    const it = { id: 'mb-' + i.id, name: String(i.name).slice(0, 40), unit: u.unit, per: u.per, rate: Math.max(0, u.rate), createdAt: now, src: 'mb', ...(m !== null && !Number.isNaN(m) ? { milk: m } : {}), ...(i.cat ? { mbcat: i.cat } : {}) };
    if (out.items.some((x) => x.name.toLowerCase() === it.name.toLowerCase())) { out.skipped++; continue; }
    out.items.push(it); itemId.set(i.id, it.id);
  }
  // ग्राहक (ऑर्डर वाले), उधारी वाले, पॉइंट वाले — फ़ोन/नाम से एक
  for (const c of arr(st.customers)) idOf.set('c:' + c.id, custFor(c.id, c.name, c.phone, c.address ? { addr: String(c.address).slice(0, 140) } : {}));
  const K = st.khata && typeof st.khata === 'object' ? st.khata : {};
  for (const p of arr(K.parties)) idOf.set('p:' + p.id, custFor(p.id, p.name, p.phone));
  const LYm = arr(st.loyal && st.loyal.m), LYb = arr(st.loyal && st.loyal.b);
  for (const m of LYm) { const c = custFor(m.id, m.name, m.phone); c.ptsOpen = mbPoints(LYb, m.id, today); }
  // उधारी की एंट्री
  for (const e of arr(K.entries)) {
    const c = idOf.get('p:' + e.partyId), amt = P(e.amount);
    if (!c || !(amt > 0) || (e.type !== 'u' && e.type !== 'j')) { out.skipped++; continue; }
    const at = dayAt(e.date) || msAt(e.createdAt) || now;
    out.entries.push({ id: 'mb-' + e.id, cid: c.id, kind: e.type === 'u' ? 'udhar' : 'jama', amt, note: String(e.note || '').slice(0, 80), at, createdAt: msAt(e.createdAt) || at, src: 'mb', ...(e.type === 'j' ? { mode: e.m === 'u' || /upi|ऑनलाइन|online|paytm|phone ?pe|g ?pay|यूपीआई/i.test(String(e.note || '')) ? 'upi' : 'cash' } : {}) });
  }
  // ऑर्डर / बिल
  let mbDue = 0;
  for (const o of arr(st.orders)) {
    const c = idOf.get('c:' + o.customerId) || custFor('oc-' + o.id, 'ग्राहक', '');
    const items = arr(o.items).map((l) => { const u = mapUnit(l.unit, P(l.rate)); return { iid: itemId.get(l.iid) || null, name: String(l.name || '').slice(0, 60), unit: u.unit, rate: u.rate, per: u.per, qty: Number(l.qty) || 0, ...(l.date ? { date: l.date } : {}), ...(l.delivered ? { done: true, doneAt: dayAt(l.deliveredAt) || now } : {}) }; });
    if (o.cpn && Number(o.cpn.amt) > 0) items.push({ iid: null, name: 'कूपन छूट', unit: '', rate: -P(o.cpn.amt), per: 1, qty: 1, done: true });
    const pays = arr(o.payments).map((p) => ({ id: 'mb-' + (p.id || Math.random().toString(36).slice(2)), at: dayAt(p.date) || now, amt: P(p.amount), mode: /उधार|khata/i.test(String(p.note || '')) ? 'khata' : p.m === 'u' ? 'upi' : p.g === 'up' ? 'up' : 'cash', ...(p.m !== 'u' && p.g === 'k' ? { k: 1 } : {}), note: String(p.note || '').slice(0, 60) }));
    const when = String(o.date || ''), day = /^\d{4}-\d{2}-\d{2}/.test(when) ? when.slice(0, 10) : (msAt(o.createdAt) || now).slice(0, 10);
    const dd = { id: 'mb-' + o.id, no: Number(o.no) || 0, cid: c.id, at: msAt(o.createdAt) || dayAt(day) || now, day, time: /T\d{2}:\d{2}/.test(when) ? when.slice(11, 16) : '', note: String(o.notes || '').slice(0, 200), items, pays, src: 'mb', ...(o.cancelled ? { cancel: true, cancelAt: now } : {}) };
    out.orders.push(dd);
    if (!o.cancelled) { const gross = arr(o.items).reduce((s, l) => s + r2((Number(l.qty) || 0) * (Number(l.rate) || 0)), 0), tot = Math.max(0, r2(gross - (o.cpn ? Number(o.cpn.amt) || 0 : 0))), paid = arr(o.payments).reduce((s, p) => s + (Number(p.amount) || 0), 0); mbDue += Math.max(0, r2(tot - paid)); }
  }
  // सप्लायर + पुराना बाकी/एडवांस (कल की तारीख़ में, ताकि आज का गल्ला साफ़ रहे)
  const yday = (() => { const d = new Date(today + 'T23:00:00'); d.setDate(d.getDate() - 1); return d.toISOString(); })();
  let supDue = 0, supAdv = 0;
  for (const s of arr(st.sup)) {
    if (!s.id) continue;
    const b = mbSupBal(st.daily, s.id), items = arr(s.it).filter((x) => x.n).map((x, i) => { const u = mapUnit(x.u, P(x.r)); return { id: 'mb-' + (x.id || s.id + '-' + i), name: String(x.n).slice(0, 40), unit: u.unit, rate: u.rate, cr: Number(x.cr) || 0 }; });
    if (s.on === false && !b.bal && !b.adv) { out.skipped++; continue; }
    out.suppliers.push({ id: 'mb-' + s.id, name: String(s.n || s.id).slice(0, 40), phone: ph10(s.ph || s.phone), items, createdAt: now, src: 'mb' });
    supDue += b.bal; supAdv += b.adv;
  }
  // पुराने "एक लाइन बाकी" की जगह पूरा इतिहास (बाकी उतना ही आता है)
  const H = mbDaily(st, new Set(out.suppliers.map((x) => x.id.slice(3))), skip);
  out.days = H.days; out.expenses = H.expenses; out.stx.push(...H.stx); out.hist = true;
  // MB के अपने कुल — डायरी के कुल से मिलाने के लिए
  const bal = new Map();
  const pids = new Set(arr(K.parties).map((x) => x.id));
  for (const e of arr(K.entries)) { if (!(Number(e.amount) > 0) || !pids.has(e.partyId)) continue; bal.set(e.partyId, (bal.get(e.partyId) || 0) + (e.type === 'u' ? 1 : e.type === 'j' ? -1 : 0) * Number(e.amount)); }
  const S0 = st.shop || {};
  return { ...out, shop: { name: S0.name || '', phone: ph10(S0.phone), addr: S0.addr || '', owner: S0.owner || '', vpa: S0.upi || S0.vpa || '', fssai: String(S0.fssai || '').replace(/\D/g, '') },
    loyalOn: LYm.length > 0,
    mb: { udhar: P([...bal.values()].filter((v) => v > 0).reduce((s, v) => s + v, 0)), advance: P(-[...bal.values()].filter((v) => v < 0).reduce((s, v) => s + v, 0)), orderDue: P(mbDue), supDue: P(supDue), supAdv: P(supAdv), points: out.customers.reduce((s, c) => s + (c.ptsOpen || 0), 0) } };
}

/** MB की catalog.js से दूध की तालिका (milk: { i1: 2, ... }) — फ़ाइल चलाए बिना, सिर्फ़ पढ़कर */
export function parseCatalogMilk(text) {
  const i = String(text || '').search(/\bmilk\s*:\s*\{/); if (i < 0) return null;
  const s = text.slice(i), a = s.indexOf('{'), b = s.indexOf('}', a); if (a < 0 || b < 0) return null;
  const body = s.slice(a + 1, b).replace(/\/\/[^\n]*/g, ''), out = {};
  for (const m of body.matchAll(/(\w+)\s*:\s*(-?\d+(?:\.\d+)?)/g)) out[m[1]] = Number(m[2]);
  return Object.keys(out).length ? out : null;
}
