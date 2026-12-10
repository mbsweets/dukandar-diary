// बोली गई बात से एंट्री: "रमेश को 250 का उधार", "सुनीता ने ढाई सौ जमा किए"।
// ऑफ़लाइन, बिना AI — सिर्फ़ नियम। शक हो तो खाली छोड़ता है, दुकानदार भर देता है।
import { skel, skelFirst, skelNear } from './names.js';

const UNITS = {
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पाँच': 5, 'पांच': 5, 'छह': 6, 'छः': 6, 'छे': 6, 'सात': 7, 'आठ': 8, 'नौ': 9,
  'दस': 10, 'ग्यारह': 11, 'बारह': 12, 'तेरह': 13, 'चौदह': 14, 'पंद्रह': 15, 'पन्द्रह': 15, 'सोलह': 16, 'सत्रह': 17,
  'अठारह': 18, 'उन्नीस': 19, 'बीस': 20, 'पच्चीस': 25, 'तीस': 30, 'पैंतीस': 35, 'चालीस': 40, 'पैंतालीस': 45,
  'पचास': 50, 'पचपन': 55, 'साठ': 60, 'पैंसठ': 65, 'सत्तर': 70, 'पचहत्तर': 75, 'अस्सी': 80, 'पचासी': 85, 'नब्बे': 90, 'पंचानबे': 95
};
const MULT = { 'सौ': 100, 'हज़ार': 1000, 'हजार': 1000, 'लाख': 100000 };
const FRACT = { 'डेढ़': 1.5, 'डेढ': 1.5, 'ढाई': 2.5, 'सवा': 1.25, 'पौने': 0.75 };

const UDHAR = /(उधार|उधारी|ले\s?गए|ले\s?गया|ले\s?गयी|ले\s?गई|लिया|लिखो|बाकी)/;
const JAMA = /(जमा|मिला|मिले|मिली|दे\s?गए|दे\s?गया|दे\s?गई|चुका|लौटा|वापस|पेमेंट|भुगतान)/;

/** बोले गए शब्दों से रकम (रुपये)। न मिले तो null. */
export function parseAmount(text) {
  const t = String(text).replace(/,/g, '');
  const dig = t.match(/(\d+(?:\.\d{1,2})?)\s*(सौ|हज़ार|हजार|लाख)?/);
  if (dig) {
    let n = parseFloat(dig[1]);
    if (dig[2]) n *= MULT[dig[2]];
    return n;
  }
  // "दो हज़ार पाँच सौ" = 2×1000 + 5×100; "ढाई सौ" = 250; "साढ़े तीन सौ" = 350
  let total = 0, cur = 0, seen = false, frac = null, half = false;
  for (const w of t.split(/\s+/)) {
    if (w === 'साढ़े' || w === 'साढे') { half = true; seen = true; continue; }
    if (FRACT[w] !== undefined) { frac = FRACT[w]; seen = true; continue; }
    if (UNITS[w] !== undefined) { cur += UNITS[w]; seen = true; continue; }
    if (MULT[w] !== undefined) {
      let base = frac ?? (cur || 1);
      if (half) base += 0.5;
      total += base * MULT[w];
      cur = 0; frac = null; half = false; seen = true;
    }
  }
  if (!seen) return null;
  return total + cur || null;
}

/** नाम मिलाना: पूरे नाम, पहले शब्द या शुरुआती अक्षरों से — हिंदी ↔ English दोनों तरफ़।
 *  दो ग्राहक बराबर मिलें तो कोई नहीं चुनता (दुकानदार ख़ुद चुने)। */
export function matchCustomer(spoken, customers) {
  const s = spoken.trim();
  if (!s) return null;
  const sk = skel(s), sf = skelFirst(s);
  let best = null, score = 0, tie = false;
  for (const c of customers) {
    const n = c.name.trim();
    const first = n.split(/\s+/)[0];
    const ck = skel(n), cf = skelFirst(n);
    let sc = 0;
    if (s === n) sc = 100;
    else if (s.startsWith(n) || n.startsWith(s)) sc = 80;
    else if (sk && sk === ck) sc = 78;
    else if (sk.length >= 2 && (sk.startsWith(ck) || ck.startsWith(sk))) sc = 72;
    else if (s.includes(first) || first === s.split(/\s+/)[0]) sc = 60;
    else if (sf.length >= 2 && sf === cf) sc = 60;
    else if (skelNear(sk, ck)) sc = 65;   // English में लिखा, हिंदी में बोला: "गाड़ी वाला" ↔ "Gadi wala"
    else if (skelNear(sf, cf) || skelNear(sk, cf)) sc = 60;
    if (sc > score) { score = sc; best = c; tie = false; } else if (sc && sc === score) tie = true;
  }
  return score >= 60 && !tie ? best : null;
}

/**
 * पूरा वाक्य → { name, cid, rupees, kind, note, sure }
 * "को" = दुकान ने दिया (उधार); "ने/से" + दिया = ग्राहक ने दिया (जमा)।
 */
export function parseSpeech(text, customers = []) {
  const t = String(text || '').replace(/[।.!?]/g, ' ').replace(/\s+/g, ' ').trim();
  const out = { name: '', cid: null, rupees: parseAmount(t), kind: null, note: '', sure: false };
  const m = t.match(/^(.+?)\s+(को|ने|से|का|की)\s+(.*)$/);
  let rest = t;
  if (m) {
    out.name = m[1];
    rest = m[3];
    if (m[2] === 'को') out.kind = JAMA.test(rest) && !/दिया|दिए/.test(rest) ? 'jama' : 'udhar';
    if (m[2] === 'ने' || m[2] === 'से') out.kind = UDHAR.test(rest) && !JAMA.test(rest) ? 'udhar' : 'jama';
  }
  if (!out.kind) out.kind = JAMA.test(t) ? 'jama' : UDHAR.test(t) ? 'udhar' : null;
  const c = matchCustomer(out.name || t, customers);
  if (c) { out.cid = c.id; out.name = c.name; }
  const note = rest
    .replace(/(\d+(?:\.\d{1,2})?)\s*(रुपये|रुपए|रुपया|₹)?/g, ' ')
    .replace(/(का|की|के)?\s*(उधार|उधारी|जमा|किए|किये|किया|दिया|दिए|मिला|मिले|लिखो|ले\s?गए|ले\s?गया|दे\s?गए|दे\s?गया|रुपये|रुपए)/g, ' ')
    .replace(/(^|\s)और(?=\s|$)/g, ',')
    .replace(/\s*,\s*/g, ', ')
    .replace(/^[\s,]+|[\s,]+$/g, '')
    .replace(/\s+/g, ' ');
  out.note = /\p{L}/u.test(note) && note.length <= 60 ? note : '';
  out.sure = !!(out.cid && out.rupees && out.kind);
  return out;
}
