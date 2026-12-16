// नई शुरुआत (पहली बार ऐप खोलने पर): भाषा → मोबाइल → Google बैकअप → दुकान का नाम → दुकान का प्रकार → ऐप कैसे चलाएँगे → तैयार।
// सिर्फ़ शुद्ध फ़ंक्शन, ताकि बिना ब्राउज़र के जाँचे जा सकें।
export const OB_STEPS = 5;
/** टाइल का क्रम; 'dist' का मतलब वितरक (कैटेगरी नहीं, तरीका), 'other' हमेशा आख़िर में और हमेशा दिखे */
export const OB_CATS = ['kirana', 'sweets', 'restaurant', 'dairy', 'bakery', 'veg', 'medical', 'cloth', 'mobile', 'hardware', 'dist', 'other'];
/** टाइल का अक्षर, पृष्ठभूमि, रंग */
export const OB_ICON = {
  kirana: ['कि', '#FDF0DA', '#B26A00'], sweets: ['मि', '#FBE9E7', '#B3261E'], restaurant: ['हो', '#E6F2EA', '#14633A'], dairy: ['दू', '#E6ECF6', '#1C3D6E'],
  bakery: ['बे', '#FFF6E6', '#8A5200'], veg: ['स', '#E6F2EA', '#14633A'], medical: ['द', '#FBE9E7', '#B3261E'], cloth: ['क', '#EFE6F7', '#5B2A86'],
  mobile: ['मो', '#E6ECF6', '#1C3D6E'], hardware: ['हा', '#FDF0DA', '#B26A00'], dist: ['वि', '#EFE6F7', '#5B2A86'], other: ['+', '#EFE9DC', '#5B6170']
};
export const MODES = ['udhar', 'full', 'dist'];
/** दुकान के प्रकार से सुझाया तरीका */
export const suggestMode = (cat) => (cat === 'dist' ? 'dist' : 'full');
/** ?s= से कदम (1-5) */
export const obStep = (s) => Math.min(OB_STEPS, Math.max(1, Math.floor(Number(s)) || 1));
/** पहला अधूरा ज़रूरी कदम: 3 = नाम नहीं, 4 = प्रकार नहीं, 0 = सब ठीक। मोबाइल और बैकअप ज़रूरी नहीं। */
export function firstGap(ob) {
  if (!ob || !String(ob.name || '').trim()) return 3;
  if (!ob.cat) return 4;
  return 0;
}
/** खोज: नाम (हिंदी या English) में लिखा शब्द हो; 'other' हमेशा दिखे */
export function obMatch(k, text, q) {
  const s = String(q || '').trim().toLowerCase();
  if (!s || k === 'other') return true;
  return String(text || '').toLowerCase().includes(s);
}
/** आख़िरी कदम: सेटिंग में दुकान, तरीका और कैटेगरी लिखें। पुरानी सेटिंग (भाषा वगैरह) बनी रहे। */
export function finishSetup(set, ob, mode, now) {
  const m = MODES.includes(mode) ? mode : 'full';
  const shop = { ...(set.shop || {}), name: String(ob.name || '').trim(), owner: String(ob.owner || '').trim(), phone: ob.phone || '' };
  const cat = m === 'dist' ? 'dist' : !ob.cat || ob.cat === 'dist' ? 'other' : ob.cat;
  const out = { ...set, shop, onboarded: true, mode: m, cat, since: set.since || now };
  if (m === 'dist') out.dcat = ob.dcat || 'all';
  return out;
}
