// याद / सूचनाएँ: किस दिन, कितने बजे, क्या याद दिलाना है। सिर्फ़ शुद्ध फ़ंक्शन — फ़ोन की घंटी app.js और sw.js में।
import { fmt } from './money.js';
import { dayKey, addDays, dayCash, stockOf, isLow } from './shop.js';
import { buckets, nextDay, itemDay, oDue, supBal, catOf, timeTxt } from './orders.js';
import { summary } from './ledger.js';
import { rowEmpty, collectList } from './dist.js';
import { festOn } from './days.js';
import { promiseState, eventsOn, festSoon } from './pro.js';
import { milkNeed } from './milk.js';

const PREP_CATS = ['sweets', 'dairy', 'bakery', 'restaurant'];
/** शुरुआती सेटिंग — दुकानदार "और → सूचनाएँ" में बदल सकता है */
export const remDefaults = (cat) => ({
  galla: { on: true, t: '20:40' },
  orders: { on: true, t: '09:00' },
  prep: { on: true, t: '10:00', days: PREP_CATS.includes(cat) ? 2 : 1 },
  sup: { on: true, t: '10:00' },
  udhar: { on: true, t: '10:00', day: 0 },
  backup: { on: true, t: '21:00', day: 0 },
  stock: { on: true, t: '09:30' },
  status: { on: true, t: '08:00' },
  promise: { on: true, t: '09:30' }, bday: { on: true, t: '09:00' }, fest: { on: true, t: '10:00' },
  milkneed: { on: true, t: '14:00' }, week: { on: true, t: '21:30' }, month: { on: true, t: '09:15' },
  dorder: { on: true, t: '14:00' }, dsend: { on: true, t: '16:00' }, dlv: { on: true, t: '06:30' }, collect: { on: true, t: '19:00' }
});
export const remCfg = (set) => { const d = remDefaults(set.cat); if (set.xsale === true) d.orders.t = '14:00'; const r = set.rem || {}; for (const k in d) d[k] = { ...d[k], ...(r[k] || {}) }; return d; };

const at = (key, t) => { const [y, m, d] = key.split('-').map(Number), [h, mi] = (t || '09:00').split(':').map(Number); return new Date(y, m - 1, d, h, mi).getTime(); };
const rel = (key, D) => (key === D ? 'आज' : key === addDays(D, 1) ? 'कल' : key === addDays(D, 2) ? 'परसों' : key.split('-').reverse().slice(0, 2).join('/'));
const qty = (q) => (Number.isInteger(q) ? q : Math.round(q * 1000) / 1000);

/**
 * एक दिन (D) की सारी याद: [{ id, kind, at (ms), title, body, url }]
 * st = { set, customers, entries, bills, expenses, days, orders, suppliers, stx }
 */
export function remindersFor(D, st, now = Date.now()) {
  const cfg = remCfg(st.set), out = [], full = st.set.mode === 'full' || !st.set.mode, cust = (id) => (st.customers || []).find((c) => c.id === id);
  const add = (kind, id, t, title, body, url) => out.push({ id: `${kind}:${id}`, kind, at: at(D, t), title, body, url });
  const live = (st.orders || []).filter((o) => !o.del && !o.cancel);

  if (full && cfg.galla.on) {
    const g = dayCash(D, st);
    if (!g.closed) add('galla', D, cfg.galla.t, 'दिन बंद करें — गल्ला मिलाएँ', `आज की बिक्री ${fmt(g.sales)} · गल्ले में होना चाहिए ${fmt(g.expected)}`, '#/galla');
  }
  if (full && cfg.stock.on) {
    const low = (st.items || []).filter((i) => !i.del && isLow(i, stockOf(i, st.bills || [], st.orders || [])));
    if (low.length) add('stock', D, cfg.stock.t, `कम स्टॉक: ${low.length} सामान`, low.slice(0, 6).map((i) => `• ${i.name}: ${stockOf(i, st.bills || [], st.orders || [])} ${i.unit || ''}`).join('\n'), '#/stock');
  }
  if (full && cfg.orders.on) {
    const b = buckets(live, D), list = [...b.missed, ...b.today, ...b.tomorrow, ...b.later.filter((o) => nextDay(o) === addDays(D, 2))];
    if (list.length) {
      const lines = list.slice(0, 6).map((o) => { const nd = nextDay(o), c = cust(o.cid); return `• ${nd < D ? 'छूटा' : rel(nd, D)}${o.time && nd === o.day ? ' ' + timeTxt(o.time) : ''}: ${o.items.filter((i) => !i.done && itemDay(o, i) === nd).map((i) => `${i.name} ${qty(i.qty)}${i.unit ? ' ' + i.unit : ''}`).join(', ')} — ${c ? c.name : ''}`; });
      add('orders', D, cfg.orders.t, `ऑर्डर की डिलीवरी (${list.length})${b.missed.length ? ' — ' + b.missed.length + ' छूटी' : ''}`, lines.join('\n') + (list.length > 6 ? `\n+ ${list.length - 6} और` : ''), b.missed.length ? '#/orders?t=missed' : '#/orders');
    }
  }
  if (full) {
    for (const o of live) {
      const days = o.prep && Number.isFinite(o.prep.days) ? o.prep.days : cfg.prep.on ? cfg.prep.days : 0;
      if (!days) continue;
      const pend = [...new Set(o.items.filter((i) => !i.done).map((i) => itemDay(o, i)))];
      for (const nd of pend) {
        if (addDays(nd, -days) !== D) continue;
        const c = cust(o.cid), items = o.items.filter((i) => !i.done && itemDay(o, i) === nd).map((i) => `${i.name} ${qty(i.qty)}${i.unit ? ' ' + i.unit : ''}`).join(', ');
        add('prep', `${o.id}:${nd}`, cfg.prep.t, `तैयारी: ऑर्डर #${o.no} ${rel(nd, D)} है`, (o.prep && o.prep.note ? o.prep.note + '\n' : '') + `${c ? c.name + ' — ' : ''}${items}`, `#/o/${o.id}`);
      }
    }
  }
  if (cfg.sup.on) {
    for (const s of (st.suppliers || []).filter((x) => !x.del)) {
      const tx = (st.stx || []).filter((t) => t.sid === s.id), bal = supBal(tx).bal;
      if (bal <= 0) continue;
      const due = tx.filter((t) => !t.del && t.kind === 'buy' && t.dueDay && (t.dueDay === D || addDays(t.dueDay, -1) === D || (t.dueDay < D && addDays(t.dueDay, 3) >= D)));
      if (!due.length) continue;
      const dd = due.map((t) => t.dueDay).sort()[0];
      add('sup', `${s.id}:${D}`, cfg.sup.t, `सप्लायर को भुगतान: ${s.name}`, `देना बाकी ${fmt(bal)} · ${dd < D ? 'तारीख़ निकल गई (' + dd.split('-').reverse().slice(0, 2).join('/') + ')' : rel(dd, D) + ' तक देना है'}`, `#/s/${s.id}`);
    }
  }
  if (st.set.mode === 'dist') {
    const tm = addDays(D, 1), shops = (st.customers || []).filter((c) => !c.del), rows = st.drows || [];
    const has = (day, cid) => !rowEmpty(rows.find((r) => r.day === day && r.cid === cid));
    if (cfg.dorder.on && shops.length) { const n = shops.filter((x) => has(tm, x.id)).length; if (n < shops.length) add('dorder', D, cfg.dorder.t, 'ऑर्डर लेने का समय (कल के लिए)', `${n}/${shops.length} दुकानों का ऑर्डर भरा`, '#/dorder'); }
    if (cfg.dsend.on) for (const c of st.set.cos || []) if (!(st.set.dsent || {})[tm + '|' + c.id] && rows.some((r) => r.day === tm && !rowEmpty(r))) add('dsend', `${c.id}:${D}`, cfg.dsend.t, `${c.name} को ऑर्डर भेजें`, 'कल की डिलीवरी का कुल ऑर्डर तैयार है', '#/dorder');
    if (cfg.dlv.on) { const n = rows.filter((r) => r.day === D && !rowEmpty(r) && !r.dlv).length; if (n) add('dlv', D, cfg.dlv.t, `आज की डिलीवरी: ${n} दुकानें`, 'रूट के हिसाब से लिस्ट तैयार है', '#/deliver'); }
    if (cfg.collect.on) { const c = collectList(shops, st.entries || [], at(D, cfg.collect.t)); if (c.length) add('collect', D, cfg.collect.t, `वसूली: ${c.length} दुकानें`, `कुल ${fmt(c.reduce((t, x) => t + x.bal, 0))} बाकी — रोज़/हफ़्ता/महीना के हिसाब से`, '#/collect'); }
  }
  const dow = new Date(at(D, '12:00')).getDay();
  if (cfg.udhar.on && dow === Number(cfg.udhar.day)) {
    const s = summary(st.customers || [], st.entries || [], now), old = s.rows.filter((r) => r.bal > 0 && r.dueDays >= 30);
    if (old.length) add('udhar', D, cfg.udhar.t, `पुराना उधार: ${old.length} ग्राहक`, `30 दिन से ज़्यादा पुराना ${fmt(old.reduce((t, r) => t + r.bal, 0))} बाकी — WhatsApp पर याद दिलाएँ`, '#/khata');
  }
  if (cfg.status.on) {
    const f = festOn(D)[0], k = festOn(addDays(D, 1)).find((x) => !['day', 'nat'].includes(x.kind));
    if (f) add('status', D, cfg.status.t, `आज ${f.hi} — शुभकामना स्टेटस लगाएँ`, 'दुकान के नाम-लोगो वाला पोस्टर एक टैप में तैयार — WhatsApp स्टेटस पर लगाएँ', '#/poster?k=greet');
    else if (k) add('status', D, cfg.status.t, `कल ${k.hi} — आज ही स्टेटस और ऑर्डर की तैयारी`, 'शुभकामना या ऑफ़र पोस्टर लगाएँ — ग्राहक पहले से ऑर्डर देंगे', '#/poster?k=greet');
    else add('status', D, cfg.status.t, 'आज का सुविचार स्टेटस लगाएँ', 'दुकान के नाम-लोगो वाला सुविचार पोस्टर तैयार — WhatsApp स्टेटस पर लगाएँ', '#/poster?k=quote');
  }
  if (cfg.promise.on) {
    const ps = (st.customers || []).filter((c) => !c.del).map((c) => promiseState(c, st.entries || [], D)).filter((p) => p && p.state === 'today');
    if (ps.length) add('promise', D, cfg.promise.t, `आज ${ps.length} ग्राहकों का पैसा देने का वादा`, `${ps.some((p) => p.amt) ? fmt(ps.reduce((s2, p) => s2 + (p.amt || 0), 0)) + ' — ' : ''}एक टैप में याद दिलाएँ`, '#/promises');
  }
  if (cfg.bday.on) {
    const ev = eventsOn(st.customers || [], D);
    if (ev.length) add('bday', D, cfg.bday.t, ev.length === 1 ? `आज ${ev[0].c.name} जी का ${ev[0].k === 'bday' ? 'जन्मदिन' : 'सालगिरह'} 🎂` : `आज ${ev.length} ग्राहकों का जन्मदिन/सालगिरह 🎂`, 'शुभकामना पोस्टर और छोटा ऑफ़र भेजें', '#/');
  }
  if (cfg.fest.on && st.set.mode === 'full') {
    const f = festSoon(D, 7).find((x) => [7, 3, 1].includes(Math.round((Date.parse(x.d) - Date.parse(D)) / 86400e3)));
    if (f) add('fest', D, cfg.fest.t, `${f.hi} ${Math.round((Date.parse(f.d) - Date.parse(D)) / 86400e3)} दिन में 🎆`, 'क्या-कितना बनाना/मँगाना है — तैयारी सूची देखें', '#/fest');
  }
  if (cfg.milkneed.on && st.set.mode === 'full' && (st.items || []).some((i) => !i.del && Number(i.milk) > 0)) {
    const iday = (o, it) => it.date || o.day, a = milkNeed(st.orders || [], st.items || [], addDays(D, 1), iday).l, b = milkNeed(st.orders || [], st.items || [], addDays(D, 2), iday).l;
    if (a + b > 0) add('milkneed', D, cfg.milkneed.t, `ऑर्डर के लिए दूध: कल ${a} L · परसों ${b} L`, 'दूध वाले को बता दें — मिठाई वार हिसाब देखें', '#/milkneed');
  }
  if (cfg.week.on && dow === 0) add('week', D, cfg.week.t, 'हफ़्ते की रिपोर्ट तैयार', 'इस हफ़्ते की बिक्री, उधार और खर्च — एक नज़र में', '#/report');
  if (cfg.month.on && D.endsWith('-01')) { const pm = new Date(at(D, '12:00')); pm.setMonth(pm.getMonth() - 1); add('month', D, cfg.month.t, 'पिछले महीने की रिपोर्ट तैयार', 'बिक्री, मुनाफ़ा, GST — PDF भी बना सकते हैं', '#/report?m=' + dayKey(pm).slice(0, 7)); }
  if (cfg.backup.on && dow === Number(cfg.backup.day)) {
    const last = st.set.lastBackup ? dayKey(st.set.lastBackup) : '';
    if (!last || last < addDays(D, -6)) add('backup', D, cfg.backup.t, 'बैकअप फ़ाइल बना लें', 'और → बैकअप फ़ाइल बनाएँ → Google Drive या WhatsApp पर खुद को भेज दें', '#/more');
  }
  // MB जैसी घंटी: "देख लिया" न दबाने तक दोहराए (सिर्फ़ MB तरीके में)
  if (st.set.xsale === true) for (const r of [...out]) for (const t of REP[r.kind] || []) { const a = at(D, t); if (a > r.at) out.push({ ...r, id: r.id + '@' + t, at: a }); }
  return out.sort((a, b) => a.at - b.at);
}

/** अभी दिखाने लायक: समय हो गया, 6 घंटे से पुरानी नहीं (गल्ला/डिलीवरी रात में बेमतलब न बजे) */
const REP = { orders: ['14:40', '15:40', '17:10', '19:10'], milkneed: ['14:40', '15:40', '17:10', '19:10'], galla: ['21:40'] };
export const dueNow = (list, now, ack = []) => {
  const m = new Map();   // दोहराव में से सिर्फ़ सबसे नया
  for (const r of list) { const b = r.id.split('@')[0]; if (r.at <= now && now - r.at < 6 * 3600e3 && !ack.includes(b) && (!m.has(b) || m.get(b).at < r.at)) m.set(b, r); }
  return list.filter((r) => m.get(r.id.split('@')[0]) === r);
};
