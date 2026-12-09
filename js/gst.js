// GST (भारत, 22 सितंबर 2025 से — GST 2.0): 0%, 5%, 18%, 40%। दुकान के राज्य के अंदर बिक्री = CGST + SGST आधा-आधा।
// सब रकम पैसे में। incl = दाम में GST शामिल (खुदरा/MRP), नहीं तो दाम के ऊपर GST जुड़ता है (थोक)।
export const GST_RATES = [0, 5, 18, 40];
export const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const half = (tax) => { const c = Math.floor(tax / 2); return { cgst: c, sgst: tax - c }; };

/** lines: [{ amt, g }] छूट से पहले; disc = पूरे बिल की छूट (हर लाइन पर बराबर हिस्से में) */
export function gstCalc(lines, disc = 0, incl = true) {
  const sub = lines.reduce((s, l) => s + l.amt, 0), net = Math.max(0, sub - (disc || 0)), k = sub > 0 ? net / sub : 1, by = new Map();
  for (const l of lines) { const g = GST_RATES.includes(Number(l.g)) ? Number(l.g) : 0; by.set(g, (by.get(g) || 0) + l.amt * k); }
  const rows = []; let tax = 0, taxable = 0;
  for (const [g, a] of [...by.entries()].sort((x, y) => x[0] - y[0])) {
    const tb = incl ? Math.round((a * 100) / (100 + g)) : Math.round(a), tx = incl ? Math.round(a) - tb : Math.round((a * g) / 100);
    rows.push({ g, taxable: tb, tax: tx }); tax += tx; taxable += tb;
  }
  return { rows, tax, taxable, total: incl ? Math.round(net) : Math.round(net) + tax };
}

/** महीने का GST सार (GSTR-1 / 3B भरने में मदद): दर के हिसाब से कर योग्य, CGST, SGST */
export function gstMonth(bills, month) {
  const by = new Map(); let n = 0, sales = 0;
  for (const b of bills) {
    if (b.del || !b.gst || !String(b.at).startsWith(month)) continue;
    n++; sales += b.total;
    for (const r of b.gst.rows) { const x = by.get(r.g) || { g: r.g, taxable: 0, tax: 0 }; x.taxable += r.taxable; x.tax += r.tax; by.set(r.g, x); }
  }
  const rows = [...by.values()].sort((a, b) => a.g - b.g).map((r) => ({ ...r, ...half(r.tax) }));
  return { n, sales, rows, taxable: rows.reduce((s, r) => s + r.taxable, 0), tax: rows.reduce((s, r) => s + r.tax, 0) };
}

/** Excel में खुलने वाली CSV (UTF-8 BOM के साथ, ताकि हिंदी ठीक दिखे) */
export function csv(rows) {
  const cell = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
export const rup = (p) => (Math.round(p) / 100).toFixed(2);
