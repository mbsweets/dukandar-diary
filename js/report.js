// महीने की रिपोर्ट और ग्राहक पॉइंट (लॉयल्टी)। सिर्फ़ शुद्ध फ़ंक्शन।
import { dayKey, lineAmt } from './shop.js';

/** month = 'YYYY-MM' */
export function monthReport(month, st) {
  const [y, m] = month.split('-').map(Number), n = new Date(y, m, 0).getDate();
  const days = [...Array(n)].map((_, i) => ({ key: `${month}-${String(i + 1).padStart(2, '0')}`, sales: 0, cash: 0, upi: 0, udhar: 0 }));
  const D = new Map(days.map((d) => [d.key, d])), inM = (iso) => dayKey(iso).startsWith(month);
  const r = { month, days, sales: 0, cash: 0, upi: 0, udhar: 0, bills: 0, collect: 0, orderIn: 0, shopExp: 0, homeExp: 0, buy: 0, supPaid: 0, gave: 0, newCust: 0, items: [] };
  const items = new Map();
  for (const b of st.bills || []) {
    if (b.del || !inM(b.at)) continue;
    const d = D.get(dayKey(b.at)), k = b.pay === 'upi' ? 'upi' : b.pay === 'udhar' ? 'udhar' : 'cash';
    d.sales += b.total; d[k] += b.total; r.sales += b.total; r[k] += b.total; r.bills++;
    for (const l of b.lines) { const key = l.iid || l.name, x = items.get(key) || { name: l.name, unit: l.unit, qty: 0, amt: 0 }; x.qty += Number(l.qty); x.amt += lineAmt(l); items.set(key, x); }
  }
  for (const x of st.days || []) if (x.id.startsWith(month)) for (const q of x.qs || []) {   // हाथ से लिखी रोज़ की बिक्री
    const d = D.get(x.id); if (!d || q.del) continue; const k = q.mode === 'upi' ? 'upi' : 'cash';
    d.sales += q.amt; d[k] += q.amt; r.sales += q.amt; r[k] += q.amt;
  }
  for (const x of st.days || []) {   // रात को गल्ला गिनकर निकली बिना बिल वाली बिक्री
    if (!x.closedAt || !x.id.startsWith(month) || !(x.xcash || x.xupi)) continue;
    const d = D.get(x.id); if (!d) continue;
    d.sales += (x.xcash || 0) + (x.xupi || 0); d.cash += x.xcash || 0; d.upi += x.xupi || 0; r.sales += (x.xcash || 0) + (x.xupi || 0); r.cash += x.xcash || 0; r.upi += x.xupi || 0;
  }
  for (const row of st.drows || []) {
    if (!row.dlv || !row.day.startsWith(month)) continue;
    const d = D.get(row.day); d.sales += row.dlv.amt; d.udhar += row.dlv.amt; r.sales += row.dlv.amt; r.udhar += row.dlv.amt; r.bills++;
    for (const l of row.dlv.lines) { const key = l.iid || l.name, x = items.get(key) || { name: l.name, unit: l.unit, qty: 0, amt: 0 }; x.qty += Number(l.qty); x.amt += lineAmt(l); items.set(key, x); }
  }
  for (const e of st.entries || []) {
    if (e.del || e.open || !inM(e.at)) continue;
    if (e.ret) { r.sales -= e.amt; r.ret = (r.ret || 0) + e.amt; const dd = D.get(dayKey(e.at)); if (dd) dd.sales -= e.amt; continue; } // माल वापसी: पैसा नहीं, बिक्री घटती है
    if (e.kind === 'jama') r.collect += e.amt;
    else if (!e.billId && !e.drow) r.gave += e.amt;
  }
  for (const o of st.orders || []) if (!o.del) for (const p of o.pays || []) if (p.mode !== 'khata' && inM(p.at)) r.orderIn += p.amt;
  for (const x of st.expenses || []) if (!x.del && inM(x.at)) { if (x.kind === 'home') r.homeExp += x.amt; else if (x.kind === 'shop' || !x.kind) r.shopExp += x.amt; }
  for (const t of st.stx || []) if (!t.del && !t.open && inM(t.at)) { if (t.kind === 'buy') r.buy += t.amt; else r.supPaid += t.amt; }
  for (const c of st.customers || []) if (!c.del && c.createdAt && inM(c.createdAt)) r.newCust++;
  r.items = [...items.values()].sort((a, b) => b.amt - a.amt).slice(0, 10);
  r.avg = r.bills ? Math.round(r.sales / r.bills) : 0;
  r.best = days.reduce((a, d) => (d.sales > (a ? a.sales : 0) ? d : a), null);
  r.activeDays = days.filter((d) => d.sales > 0).length;
  return r;
}

/** पॉइंट: हर ₹per की ख़रीद पर 1 पॉइंट; बिल में इस्तेमाल हुए पॉइंट घटते हैं */
export function points(cid, bills, per = 100, open = 0) {
  let earned = 0, used = 0;
  for (const b of bills) { if (b.del || b.cid !== cid) continue; earned += Math.floor(b.total / (per * 100)); used += b.redeem || 0; }
  return { earned: earned + open, used, bal: earned + open - used };
}
