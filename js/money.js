// पैसे का हिसाब हमेशा पैसे (paise) में, पूरे अंक में — दशमलव की गलती कभी नहीं।

/** रुपये (संख्या या "1,250.50" जैसा टेक्स्ट) → पैसे (integer). गलत हो तो NaN. */
export function toPaise(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) : NaN;
  const s = String(v ?? '').replace(/[₹,\s]/g, '').trim();
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return NaN;
  const [r, p = ''] = s.split('.');
  return Number(r) * 100 + Number((p + '00').slice(0, 2));
}

/** पैसे → "₹1,250" या "₹1,250.50" (भारतीय तरीके से कॉमा). */
export function fmt(paise, { sign = false } = {}) {
  if (!Number.isFinite(paise)) return '—';
  const neg = paise < 0;
  const a = Math.abs(Math.round(paise));
  const rupees = Math.floor(a / 100);
  const p = a % 100;
  let s = rupees.toLocaleString('en-IN');
  if (p) s += '.' + String(p).padStart(2, '0');
  const pre = neg ? '− ' : sign && paise > 0 ? '+ ' : '';
  return pre + '₹' + s;
}

/** UPI ऐप के लिए रकम: "250" या "250.50". */
export function upiAmount(paise) {
  const a = Math.max(0, Math.round(paise));
  const r = Math.floor(a / 100), p = a % 100;
  return p ? `${r}.${String(p).padStart(2, '0')}` : String(r);
}
