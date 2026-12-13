// रोज़ का पोस्टर: आज कौन सी फ़ोटो, कौन सी लाइनें। बिना DOM के, ताकि टेस्ट हो सके।
// फ़ोटो दो जगह से: photos/poster/index.json (असली मुफ़्त फ़ोटो, ऐप के साथ) और दुकानदार की अपनी फ़ोटो।
import { festOn, greetFor, QUOTES, quoteIndex } from './days.js';

const DAY0 = Date.UTC(2026, 0, 1);
export const dayNo = (key) => Math.round((Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10)) - DAY0) / 86400e3);

const WEEK = [
  ['शुभ रविवार', 'Happy Sunday', 'आराम का दिन, अपनों के साथ मीठा कुछ हो जाए!', 'A day to relax, treat your family to something sweet!'],
  ['शुभ सोमवार', 'Happy Monday', 'नए हफ़्ते की शुरुआत, भरोसे और मिठास के साथ।', 'A fresh week, with trust and sweetness.'],
  ['शुभ मंगलवार', 'Happy Tuesday', 'हनुमान जी की कृपा आप पर बनी रहे।', 'May your Tuesday be full of strength.'],
  ['शुभ बुधवार', 'Happy Wednesday', 'आधा हफ़्ता पार, ताज़ा सामान आपके इंतज़ार में।', 'Half the week done, fresh stock is waiting for you.'],
  ['शुभ गुरुवार', 'Happy Thursday', 'आपका दिन मंगलमय हो, घर में सुख-समृद्धि रहे।', 'Wishing you a blessed and prosperous day.'],
  ['शुभ शुक्रवार', 'Happy Friday', 'माँ लक्ष्मी की कृपा आप पर बनी रहे।', 'May prosperity be with you.'],
  ['शुभ शनिवार', 'Happy Saturday', 'हफ़्ते के आख़िर में घर ले जाइए कुछ ख़ास।', 'Take something special home this weekend.']
];
const MONTHS = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dateTxt = (key, en) => { const d = new Date(key + 'T12:00:00'), w = WEEK[d.getDay()][en ? 1 : 0].replace(en ? 'Happy ' : 'शुभ ', ''); return en ? `${w}, ${d.getDate()} ${MONTHS_EN[d.getMonth()]}` : `${w}, ${d.getDate()} ${MONTHS[d.getMonth()]}`; };

// सामान के नाम से फ़ोटो का प्रकार
export function itemCat(name) {
  const n = String(name || '').toLowerCase();
  if (/दूध|दही|पनीर|घी|मक्खन|छाछ|लस्सी|मलाई|milk|curd|paneer|ghee|butter|dahi|lassi/.test(n)) return 'dairy';
  if (/समोसा|कचौड़ी|नमकीन|भुजिया|चाय|पकौड़|मठरी|चिप्स|समोसे|samosa|kachori|namkeen|bhujia|chai|tea|pakod|snack/.test(n)) return 'snacks';
  if (/लड्डू|बर्फी|जलेबी|रसगुल्ला|गुलाब|पेड़ा|पेडा|काजू|मिठाई|हलवा|सोन|रबड़ी|खीर|घेवर|बालूशाही|इमरती|मावा|खोया|ladoo|laddu|barfi|burfi|jalebi|rasgulla|gulab|peda|kaju|mithai|halwa|sweet|rabri|kheer/.test(n)) return 'sweets';
  return 'grocery';
}
// दुकान का ज़्यादातर सामान किस प्रकार का है
export function shopCat(items) {
  const c = {}; for (const i of items || []) { const k = itemCat(i.name); c[k] = (c[k] || 0) + 1; }
  const best = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
  return best ? best[0] : 'sweets';
}

// एक जैसा "बेतरतीब" क्रम: तारीख़ से हर बार वही नतीजा
const mix = (n) => { let x = (n + 0x9e3779b9) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0; x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0; return (x ^ (x >>> 16)) >>> 0; };
const hash = (s) => { let h = 7; for (const ch of String(s)) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0; return h; };
// पूल को एक तय क्रम में घुमाओ: हर फ़ोटो एक बार आए, तब दोहराए
export function rotate(pool, n) { if (!pool || !pool.length) return null; const s = [...pool].sort((a, b) => mix(hash(a.f || a.id || a.name)) - mix(hash(b.f || b.id || b.name))); return s[((n % s.length) + s.length) % s.length]; }

/**
 * आज का पोस्टर।
 * o = { key: 'YYYY-MM-DD', variant: 0.., index: { cats: { morning: [{f}], ... } }, own: [id..], price: 'दुकानदार की डाली कीमत (चाहें तो)', en }
 * लौटाता है: { kind: 'quote'|'week'|'greet', tag, title, sub, by, fk, price, photo: { src: 'stock'|'own', f|id } | null }
 */
export function dailyPlan(o) {
  const key = o.key, v = o.variant || 0, base = dayNo(key), en = !!o.en, L = (h, e) => (en ? e : h);
  const fest = festOn(key)[0], cats = (o.index && o.index.cats) || {}, own = o.own || [];
  // अपने-आप बनने वाले पोस्टर में रेट/कीमत कभी नहीं (दुकानदार चाहे तो ख़ुद डाल सकता है: o.price)।
  // बारी: सुविचार → दिन की शुभकामना; त्योहार या ख़ास दिवस हो तो पहले वही
  const slots = ['quote', 'week'];
  const order = fest ? ['greet', ...slots] : slots, start = fest ? 0 : base;
  const kind = order[(((start + v) % order.length) + order.length) % order.length];
  const turn = Math.floor(base / slots.length) + v; // उसी प्रकार की अगली फ़ोटो
  const plan = { kind, tag: dateTxt(key, en), title: '', sub: '', by: '', fk: '', price: o.price ? String(o.price) : '', photo: null };
  let pool = [];
  if (kind === 'greet') {
    plan.title = en ? fest.en : fest.hi; plan.sub = en ? `Warm wishes on ${fest.en}!` : greetFor(fest); plan.fk = fest.kind;
    plan.tag = L('शुभकामनाएँ', 'Best wishes') + ' · ' + plan.tag;
    pool = (cats.fest || []).map((p) => ({ src: 'stock', f: p.f }));
  } else if (kind === 'quote') {
    const q = QUOTES[((quoteIndex(key) + v) % QUOTES.length + QUOTES.length) % QUOTES.length];
    plan.title = L('सुप्रभात', 'Good morning'); plan.sub = q.t; plan.by = q.by;
    pool = (cats.morning || []).map((p) => ({ src: 'stock', f: p.f }));
  } else {
    const w = WEEK[new Date(key + 'T12:00:00').getDay()];
    plan.title = en ? w[1] : w[0]; plan.sub = en ? w[3] : w[2];
    pool = [...(cats.morning || []), ...(cats.fest || [])].map((p) => ({ src: 'stock', f: p.f }));
    if (own.length) pool = own.map((id) => ({ src: 'own', id })); // दुकान की अपनी फ़ोटो हों तो दिन वाले पोस्टर में वही
  }
  if (!pool.length && own.length && kind !== 'greet') pool = own.map((id) => ({ src: 'own', id }));
  plan.photo = rotate(pool, turn + (kind === 'week' ? 3 : 0));
  return plan;
}

export const PHOTO_BASE = 'photos/poster/';
