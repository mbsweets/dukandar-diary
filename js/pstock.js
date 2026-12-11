// वितरक: कैटेगरी (दूध-डेयरी / पनीर / सब) और ग्राम वाला स्टॉक। सिर्फ़ शुद्ध फ़ंक्शन (टेस्ट आसान)।
// settings.dcat: 'dairy' | 'paneer' | 'all'   (न हो = 'all', ताकि पुराने खाते में कुछ न छिपे)
// item.dc: 'dairy' | 'paneer' | 'other'        (न हो = नाम में पनीर हो तो 'paneer', नहीं तो 'dairy')
// स्टॉक का ढेर (pool) = एक सामान जिस पर gp: true (unit kg या ग्राम)। हिसाब हमेशा ग्राम में।
//   pool.gm: [{ id, at, k, g, note?, cost? }]   k: 'in' माल आया | 'ret' वापसी | 'waste' बर्बादी | 'adj' ± सुधार | 'count' गिनती (g = उस समय कुल)
// पैकेट वाला सामान: { pool: <pool id>, g: 200 }  → 1 पीस = 200 ग्राम उसी ढेर से घटेगा। खुला पनीर = ढेर वाला सामान ख़ुद (kg/ग्राम में)।
// बिक्री = डिलीवरी हो चुकी पंक्तियाँ (drow.dlv) + बिल। इसलिए पैकेट और खुला कभी अलग-अलग नहीं गिने जाते।

export const DCATS = ['dairy', 'paneer', 'all'];
export const catOf = (it) => (it && ['dairy', 'paneer', 'other'].includes(it.dc) ? it.dc : /पनीर|paneer/i.test((it && it.name) || '') ? 'paneer' : 'dairy');
/** इस कैटेगरी में यह सामान दिखे? 'अन्य' (बाज़ार का सामान) हर कैटेगरी में दिखता है */
export const showCat = (it, dcat) => !dcat || dcat === 'all' || catOf(it) === 'other' || catOf(it) === dcat;

const r3 = (x) => Math.round(x * 1000) / 1000;
/** सामान की मात्रा → ग्राम (ढेर से कितना घटेगा); ढेर से न जुड़ा हो तो 0 */
export function gramsOf(it, qty) {
  const q = Number(qty) || 0;
  if (!it) return 0;
  if (it.gp) return it.unit === 'kg' ? r3(q * 1000) : it.unit === 'ग्राम' ? q : 0;
  if (it.pool) return it.g > 0 ? r3(q * it.g) : it.unit === 'kg' ? r3(q * 1000) : it.unit === 'ग्राम' ? q : 0;
  return 0;
}
/** यह सामान किस ढेर से घटता है */
export const poolOf = (it) => (it ? (it.gp ? it.id : it.pool || null) : null);
export const isPool = (it) => !!(it && it.gp && !it.del);

/** एक ढेर की हर बिक्री (ग्राम में) — [{ at, g, cid?, iid, src }] */
export function salesOf(poolId, items, drows = [], bills = []) {
  const by = new Map(items.map((i) => [i.id, i])), out = [];
  const add = (l, at, cid, src) => { const it = by.get(l.iid); if (it && poolOf(it) === poolId) { const g = gramsOf(it, l.qty); if (g) out.push({ at, g, cid, iid: it.id, src }); } };
  for (const r of drows) if (r.dlv && !r.del) for (const l of r.dlv.lines || []) add(l, r.dlv.at, r.cid, r.id);
  for (const b of bills) if (!b.del) for (const l of b.lines || []) add(l, b.at, b.cid, b.id);
  return out;
}

/** ढेर का हिसाब [from, to) समय में (ISO, '' = शुरू से / अब तक)।
 *  लौटाता है ग्राम में: { open, in, ret, waste, adj, sold, close } — close = open + in + ret + adj − waste − sold */
export function poolLedger(pool, items, drows, bills, from = '', to = '') {
  const mv = [...(pool.gm || [])].filter((m) => !m.del).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  const sales = salesOf(pool.id, items, drows, bills);
  const upto = (t) => { // t से पहले तक का कुल (t = '' → सब)
    let s = 0, lastCount = '';
    for (const m of mv) if (m.k === 'count' && (!t || m.at < t)) lastCount = m.at;
    for (const m of mv) {
      if (t && m.at >= t) break;
      if (m.at < lastCount) continue;
      if (m.k === 'count') { if (m.at === lastCount) s = Number(m.g) || 0; }
      else s += sign(m) * (Number(m.g) || 0);
    }
    for (const x of sales) if (x.at >= lastCount && (!t || x.at < t)) s -= x.g;
    return r3(s);
  };
  const open = from ? upto(from) : 0, close = upto(to), r = { open, in: 0, ret: 0, waste: 0, adj: 0, sold: 0, close };
  const inR = (at) => (!from || at >= from) && (!to || at < to);
  for (const m of mv) if (inR(m.at)) { if (m.k === 'count') r.adj += 0; else if (m.k in r) r[m.k] += Number(m.g) || 0; }
  for (const x of sales) if (inR(x.at)) r.sold += x.g;
  // गिनती से आया फ़र्क़ भी "सुधार" में दिखे, ताकि जोड़ हमेशा मिले
  r.adj = r3(close - (open + r.in + r.ret - r.waste - r.sold));
  for (const k of ['in', 'ret', 'waste', 'sold']) r[k] = r3(r[k]);
  return r;
}
const sign = (m) => (m.k === 'waste' ? -1 : 1); // in, ret, adj (adj का g ख़ुद ± होता है)

export const poolNow = (pool, items, drows, bills) => poolLedger(pool, items, drows, bills).close;

/** नई डिलीवरी से कौन-सा ढेर माइनस में जाएगा? old/new = [{ iid, qty }] → [{ pool, need, have }] */
export function shortFor(oldLines, newLines, items, drows, bills) {
  const by = new Map(items.map((i) => [i.id, i])), diff = new Map();
  const put = (ls, s) => { for (const l of ls || []) { const it = by.get(l.iid), p = poolOf(it); if (p) diff.set(p, (diff.get(p) || 0) + s * gramsOf(it, l.qty)); } };
  put(oldLines, -1); put(newLines, 1);
  const out = [];
  for (const [p, extra] of diff) {
    const pool = by.get(p); if (!pool || !(extra > 0)) continue;
    const have = poolNow(pool, items, drows, bills);
    if (have - extra < 0) out.push({ pool, need: r3(extra), have });
  }
  return out;
}

/** "18.5 kg" / "750 ग्राम" */
export const gTxt = (g) => { const v = Number(g) || 0, a = Math.abs(v); return a >= 1000 ? `${r3(v / 1000)} kg` : `${r3(v)} ग्राम`; };
