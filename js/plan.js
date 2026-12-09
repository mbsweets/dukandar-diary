// Pro प्लान का ढांचा। अभी लॉन्च ऑफ़र — सब मुफ़्त (FREE_NOW)। Play Store + Razorpay के बाद FREE_NOW = false।
export const FREE_NOW = true;
export const TRIAL_DAYS = 7;
export const PRO_FEATURES = { logo: 'लोगो और डिज़ाइन', poster: 'स्टेटस पोस्टर', report: 'महीने की रिपोर्ट', loyal: 'ग्राहक पॉइंट', dist: 'वितरक मोड', cloud: 'क्लाउड बैकअप', scan: 'कॉपी की फ़ोटो से खाता (AI)', online: 'ऑनलाइन दुकान', gst: 'GST बिल', excel: 'Excel फ़ाइल', kot: 'KOT / टेबल', milk: 'दूध रजिस्टर', print: 'ब्लूटूथ प्रिंट', fest: 'त्योहार की तैयारी', promise: 'वादे वाली वसूली', bday: 'जन्मदिन/सालगिरह पोस्टर', slow: 'न बिकने वाले माल पर ऑफ़र', voice: 'बोलकर सवाल-जवाब' };
/** set = settings; pro = { until: ISO } (भुगतान के बाद सर्वर से) */
export function proState(set, now = Date.now()) {
  if (FREE_NOW) return { pro: true, why: 'launch' };
  const until = set.pro && Date.parse(set.pro.until);
  if (until && until > now) return { pro: true, why: 'paid', left: Math.ceil((until - now) / 86400e3) };
  const since = Date.parse(set.since || '') || now, left = TRIAL_DAYS - Math.floor((now - since) / 86400e3);
  return left > 0 ? { pro: true, why: 'trial', left } : { pro: false, why: 'free' };
}
