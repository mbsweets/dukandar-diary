// होम पर "आज की सलाह" — सिर्फ़ फ़ोन के हिसाब से, कहीं कुछ नहीं भेजा जाता।
import { dayKey, addDays, lineAmt } from './shop.js';
const live = (a) => a.filter((x) => !x.del);
/** लौटाता है [{ icon, t, href? }] (ज़्यादा से ज़्यादा 3) */
export function insights({ bills, items, today, oldDue, slow }) {
  const out = [], B = live(bills), wk = addDays(today, -6);
  const sum = (from, to) => B.filter((b) => { const d = dayKey(b.at); return d >= from && d <= to; }).reduce((s, b) => s + b.total, 0);
  const a = sum(addDays(today, -7), addDays(today, -1)), p = sum(addDays(today, -14), addDays(today, -8)); // पूरे दिन ही (आज अधूरा है)
  const ch = a > 0 && p > 0 ? Math.round(((a - p) / p) * 100) : 0;
  const by = new Map();
  for (const b of B) { if (dayKey(b.at) < wk) continue; for (const l of b.lines) { const k = l.iid || l.name; const x = by.get(k) || { name: l.name, amt: 0, profit: 0, cost: false }; x.amt += lineAmt(l); const it = l.iid && items.find((i) => i.id === l.iid); if (it && it.cost > 0) { x.profit += lineAmt(l) - Math.round((Number(l.qty) * it.cost) / (l.per || 1)); x.cost = true; } by.set(k, x); } }
  const top = [...by.values()].sort((x, y) => y.amt - x.amt)[0];
  if (top) out.push({ icon: '🏆', k: 'top', name: top.name, amt: top.amt });
  const pr = [...by.values()].filter((x) => x.cost).sort((x, y) => y.profit - x.profit)[0];
  if (pr && pr.profit > 0 && (!top || pr.name !== top.name)) out.push({ icon: '💰', k: 'profit', name: pr.name, amt: pr.profit });
  if (oldDue && oldDue.n) out.push({ icon: '⏰', k: 'due', n: oldDue.n, amt: oldDue.amt });
  if (slow && slow.length) out.push({ icon: '📦', k: 'slow', n: slow.length, names: slow.slice(0, 2).map((x) => x.i.name) });
  if (Math.abs(ch) >= 5) out.push({ icon: ch > 0 ? '📈' : '📉', k: 'trend', ch, a, p });
  return out.slice(0, 3);
}
