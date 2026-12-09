// डेयरी का रोज़ का दूध रजिस्टर। ग्राहक पर: milk = { on, hist: [{ from, am, pm, rate }], ex: { 'YYYY-MM-DD': [am, pm] }, billed: { 'YYYY-MM': entryId } }
// रोज़ जितना तय है वही माना जाता है; छुट्टी/ज़्यादा सिर्फ़ ex में लिखा जाता है। सब लीटर में, rate पैसे/लीटर।
import { addDays } from './shop.js';
export const ml = (x) => Math.round(Number(x || 0) * 1000) / 1000;
export function planOn(m, day) {
  let p = null;
  for (const h of (m && m.hist) || []) if (h.from <= day && (!p || h.from >= p.from)) p = h;
  return p;
}
export function milkDay(m, day) {
  const p = planOn(m, day);
  if (!p) return { am: 0, pm: 0, rate: 0, ex: false };
  const e = m.ex && m.ex[day];
  return e ? { am: ml(e[0]), pm: ml(e[1]), rate: p.rate, ex: true } : { am: ml(p.am), pm: ml(p.pm), rate: p.rate, ex: false };
}
/** month = 'YYYY-MM'; upto = आज (आगे के दिन नहीं गिनते) */
export function milkMonth(m, month, upto) {
  const days = []; let liters = 0, amt = 0;
  const [y, mo] = month.split('-').map(Number), last = new Date(y, mo, 0).getDate();
  for (let d = 1; d <= last; d++) {
    const day = `${month}-${String(d).padStart(2, '0')}`;
    if (upto && day > upto) break;
    const x = milkDay(m, day), l = ml(x.am + x.pm);
    days.push({ day, ...x, l }); liters = ml(liters + l); amt += Math.round(l * x.rate);
  }
  return { days, liters, amt };
}
/** पुराने (13 महीने से पहले) बदलाव हटाओ ताकि रिकॉर्ड छोटा रहे */
export function pruneEx(m, today) {
  const cut = addDays(today, -400), ex = {};
  for (const [k, v] of Object.entries((m && m.ex) || {})) if (k >= cut) ex[k] = v;
  return { ...m, ex };
}
