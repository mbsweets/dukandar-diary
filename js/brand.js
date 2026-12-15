// दुकान की पहचान: लोगो बनाना, सिग्नेचर साफ़ करना, और लोगो-सिग्नेचर वाली बिल की फ़ोटो (canvas)।
import { fmt } from './money.js';
import { lineAmt, rateTxt } from './shop.js';
import { drawQR } from './qr.js';

const HEAD = "Baloo, 'Baloo 2', Mukta, 'Noto Sans Devanagari', sans-serif";
const BODY = "Mukta, 'Noto Sans Devanagari', 'Nirmala UI', sans-serif";
const font = (ctx, w, px, head) => { ctx.font = `${w} ${px}px ${head ? HEAD : BODY}`; };
const text = (ctx, s, x, y, align, color) => { ctx.textAlign = align || 'left'; ctx.fillStyle = color; ctx.fillText(String(s), x, y); };

export function fontsReady() {
  try {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all(['400 30px Mukta', '600 30px Mukta', '700 30px Mukta', '700 40px Baloo', '800 40px Baloo'].map((f) => document.fonts.load(f, 'अA₹'))).then(() => {}, () => {});
  } catch (e) { return Promise.resolve(); }
}
export const loadImg = (src) => new Promise((res) => { if (!src) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });

function round(ctx, x, y, w, h, r, fill, stroke, lw = 2) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
function fit(ctx, s, maxW) {
  s = String(s ?? '');
  if (ctx.measureText(s).width <= maxW) return s;
  const a = Array.from(s);
  while (a.length > 1 && ctx.measureText(a.join('') + '…').width > maxW) a.pop();
  return a.join('') + '…';
}
function wrap(ctx, s, maxW) {
  const words = [], lines = []; let cur = '';
  String(s ?? '').split(' ').forEach((w) => {
    if (!w || ctx.measureText(w).width <= maxW) { words.push(w); return; }
    let part = ''; for (const ch of Array.from(w)) { if (part && ctx.measureText(part + ch).width > maxW) { words.push(part); part = ''; } part += ch; }
    if (part) words.push(part);
  });
  for (const w of words) { if (!w) continue; const t = cur ? cur + ' ' + w : w; if (!cur || ctx.measureText(t).width <= maxW) cur = t; else { lines.push(cur); cur = w; } }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

// ---------- लोगो ----------
export const LOGO_COLORS = {
  maroon: ['#7A1F1F', '#FFF4DC', '#F4C46B'], blue: ['#1C3D6E', '#FFFFFF', '#F4C46B'], green: ['#14633A', '#FFFFFF', '#BFE3C9'],
  saffron: ['#D9601A', '#FFFFFF', '#FFE2A8'], purple: ['#5B2A86', '#FFFFFF', '#F4C46B'], black: ['#1D1D1F', '#F4C46B', '#F4C46B']
};
export const LOGO_DESIGNS = ['circle', 'square', 'ring', 'awning', 'diamond', 'hex'];

/** दुकान के नाम से 1-2 अक्षर: "MB Sweets" → "MB", "Gupta General Store" → "GG", "गुप्ता स्टोर" → "गु" */
export function defaultLetters(name) {
  const w = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!w.length) return 'D';
  if (/^[A-Za-z]/.test(w[0])) return /^[A-Z]{2,3}$/.test(w[0]) ? w[0] : w.slice(0, 2).map((x) => x[0].toUpperCase()).join('');
  try { return [...new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment(w[0])][0].segment; } catch (e) { return Array.from(w[0]).slice(0, 2).join(''); }
}

function poly(ctx, pts) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }

export function drawLogo(cv, { design = 'circle', color = 'maroon', text: t = 'D' }) {
  const ctx = cv.getContext('2d'), s = cv.width, c = s / 2, [bg, fg, ac] = LOGO_COLORS[color] || LOGO_COLORS.maroon;
  ctx.clearRect(0, 0, s, s);
  let tc = fg, maxW = s * 0.62, cy = c;
  if (design === 'circle') {
    ctx.beginPath(); ctx.arc(c, c, s * 0.48, 0, Math.PI * 2); ctx.fillStyle = bg; ctx.fill();
    ctx.beginPath(); ctx.arc(c, c, s * 0.41, 0, Math.PI * 2); ctx.strokeStyle = ac; ctx.lineWidth = s * 0.018; ctx.stroke();
  } else if (design === 'square') {
    round(ctx, s * 0.03, s * 0.03, s * 0.94, s * 0.94, s * 0.22, bg);
    ctx.fillStyle = ac; ctx.fillRect(c - s * 0.14, s * 0.76, s * 0.28, s * 0.035); cy = c - s * 0.03;
  } else if (design === 'ring') {
    ctx.beginPath(); ctx.arc(c, c, s * 0.45, 0, Math.PI * 2); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = bg; ctx.lineWidth = s * 0.07; ctx.stroke();
    ctx.beginPath(); ctx.arc(c, c, s * 0.355, 0, Math.PI * 2); ctx.strokeStyle = ac; ctx.lineWidth = s * 0.012; ctx.stroke();
    tc = bg; maxW = s * 0.56;
  } else if (design === 'awning') {
    round(ctx, s * 0.04, s * 0.1, s * 0.92, s * 0.86, s * 0.12, bg);
    const n = 6, w = (s * 0.92) / n, top = s * 0.1, h = s * 0.2;
    for (let i = 0; i < n; i++) {
      const x = s * 0.04 + i * w;
      ctx.fillStyle = i % 2 ? fg : ac;
      ctx.beginPath(); ctx.moveTo(x, top + (i === 0 ? s * 0.12 : 0)); ctx.lineTo(x + w, top + (i === n - 1 ? s * 0.12 : 0));
      ctx.lineTo(x + w, top + h); ctx.arc(x + w / 2, top + h, w / 2, 0, Math.PI); ctx.closePath(); ctx.fill();
    }
    cy = s * 0.63; maxW = s * 0.7;
  } else if (design === 'diamond') {
    ctx.save(); ctx.translate(c, c); ctx.rotate(Math.PI / 4); round(ctx, -s * 0.33, -s * 0.33, s * 0.66, s * 0.66, s * 0.08, bg); ctx.restore();
    ctx.save(); ctx.translate(c, c); ctx.rotate(Math.PI / 4); round(ctx, -s * 0.28, -s * 0.28, s * 0.56, s * 0.56, s * 0.06, null, ac, s * 0.012); ctx.restore();
    maxW = s * 0.48;
  } else {
    const r = s * 0.48, pts = [...Array(6)].map((_, i) => [c + r * Math.cos(Math.PI / 6 + (i * Math.PI) / 3), c + r * Math.sin(Math.PI / 6 + (i * Math.PI) / 3)]);
    poly(ctx, pts); ctx.fillStyle = bg; ctx.fill();
    const r2 = s * 0.41; poly(ctx, [...Array(6)].map((_, i) => [c + r2 * Math.cos(Math.PI / 6 + (i * Math.PI) / 3), c + r2 * Math.sin(Math.PI / 6 + (i * Math.PI) / 3)]));
    ctx.strokeStyle = ac; ctx.lineWidth = s * 0.014; ctx.stroke(); maxW = s * 0.56;
  }
  let px = s * (Array.from(t).length <= 2 ? 0.44 : 0.34);
  font(ctx, 800, px, true);
  while (px > 10 && ctx.measureText(t).width > maxW) { px -= 2; font(ctx, 800, px, true); }
  const m = ctx.measureText(t), asc = m.actualBoundingBoxAscent || px * 0.7, desc = m.actualBoundingBoxDescent || 0;
  text(ctx, t, c, cy + (asc - desc) / 2, 'center', tc);
}

// ---------- फ़ोटो से लोगो / सिग्नेचर ----------
const fileImg = (file) => new Promise((res, rej) => { const u = URL.createObjectURL(file); const im = new Image(); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('img')); }; im.src = u; });

/** कोई भी फ़ोटो → 256×256 लोगो (पूरी तस्वीर अंदर, कटे नहीं)। */
export async function logoFromFile(file) {
  const im = await fileImg(file), s = 256, cv = document.createElement('canvas'); cv.width = cv.height = s;
  const k = Math.min(s / im.width, s / im.height), w = im.width * k, h = im.height * k;
  cv.getContext('2d').drawImage(im, (s - w) / 2, (s - h) / 2, w, h);
  return cv.toDataURL('image/png');
}

/** खाली किनारे काटो (पारदर्शी हिस्सा)। */
export function trimCanvas(cv, pad = 12) {
  const ctx = cv.getContext('2d'), { width: W, height: H } = cv, d = ctx.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
  const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d').drawImage(cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

/** काग़ज़ पर किए साइन की फ़ोटो → सफ़ेद हिस्सा हटाकर साफ़ नीली स्याही। */
export async function signFromFile(file) {
  const im = await fileImg(file), k = Math.min(1, 900 / im.width, 400 / im.height);
  const cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
  const ctx = cv.getContext('2d'); ctx.drawImage(im, 0, 0, cv.width, cv.height);
  const img = ctx.getImageData(0, 0, cv.width, cv.height), d = img.data;
  let sum = 0; for (let i = 0; i < d.length; i += 4) sum += 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
  const paper = sum / (d.length / 4), cut = Math.min(200, paper - 45);
  for (let i = 0; i < d.length; i += 4) {
    const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
    if (l > cut) d[i + 3] = 0; else { d[i] = 16; d[i + 1] = 32; d[i + 2] = 74; d[i + 3] = Math.min(255, Math.round((cut - l) * 4)); }
  }
  ctx.putImageData(img, 0, 0);
  const t = trimCanvas(cv);
  if (!t) throw new Error('empty');
  return t.toDataURL('image/png');
}

// ---------- बिल की फ़ोटो: 6 डिज़ाइन ----------
export const BILL_THEMES = {
  maroon: { hi: 'महरून', en: 'Maroon', head: '#5C1620', headText: '#FBEEDD', acc: '#5C1620', soft: '#FAF3E7', line: '#E6D9C6', ink: '#2B1712', muted: '#7A6556', style: 'band' },
  blue: { hi: 'नीला', en: 'Blue', head: '#1C3D6E', headText: '#FFFFFF', acc: '#1C3D6E', soft: '#EEF3FA', line: '#D5DFEC', ink: '#14213D', muted: '#5B6B85', style: 'gold', stripe: '#F4C46B' },
  green: { hi: 'हरा', en: 'Green', head: '#14633A', headText: '#FFFFFF', acc: '#14633A', soft: '#EAF5EE', line: '#CFE5D7', ink: '#123222', muted: '#557063', style: 'gold', stripe: '#BFE3C9' },
  saffron: { hi: 'केसरिया', en: 'Saffron', head: '#B4410E', head2: '#E8891C', headText: '#FFFFFF', acc: '#B4410E', soft: '#FFF3E6', line: '#F1DCC5', ink: '#3A1E0B', muted: '#81604A', style: 'gradient' },
  purple: { hi: 'बैंगनी', en: 'Purple', head: '#4C1D95', head2: '#7C3AED', headText: '#FFFFFF', acc: '#5B2A86', soft: '#F3EEFA', line: '#E0D5EF', ink: '#231433', muted: '#6E5C82', style: 'card' },
  plain: { hi: 'सादा (प्रिंट)', en: 'Plain (print)', head: '#FFFFFF', headText: '#111111', acc: '#111111', soft: '#F4F4F4', line: '#D9D9D9', ink: '#111111', muted: '#555555', style: 'plain' }
};

const W = 1080, P = 56, QX = 650, RX = 838;
/** फ़ोटो का ऊपरी हिस्सा: लोगो, दुकान का नाम, पता, फ़ोन, FSSAI। लौटाता है अगली y */
function drawHead(ctx, T, o, logo, L) {
  const card = T.style === 'card', plain = T.style === 'plain';
  const inset = card ? 28 : 0, lx = P + inset, tx = logo ? lx + 182 : lx, tw = W - tx - P - inset;
  font(ctx, 700, 50, true); const nameL = wrap(ctx, o.shop.name, tw);
  font(ctx, 400, 29); const addrL = o.shop.addr ? wrap(ctx, o.shop.addr, tw) : [];
  const blockH = nameL.length * 58 + addrL.length * 40 + (o.shop.phone ? 40 : 0) + (o.shop.fssai ? 38 : 0) + (o.shop.gstin ? 38 : 0);
  const hh = Math.max(logo ? 230 : 0, blockH + 80);
  if (plain) { ctx.fillStyle = '#111111'; ctx.fillRect(P, hh - 6, W - 2 * P, 5); }
  else if (card) {
    const g = ctx.createLinearGradient(0, 0, W, hh); g.addColorStop(0, T.head); g.addColorStop(1, T.head2);
    round(ctx, inset, inset, W - 2 * inset, hh - inset, 34, g);
  } else if (T.style === 'gradient') {
    const g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, T.head); g.addColorStop(1, T.head2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, hh);
  } else { ctx.fillStyle = T.head; ctx.fillRect(0, 0, W, hh); if (T.stripe) { ctx.fillStyle = T.stripe; ctx.fillRect(0, hh, W, 10); } }
  if (logo) {
    const ls = 156, ly = Math.round((hh + inset - ls) / 2);
    if (!plain) { ctx.beginPath(); ctx.arc(lx + ls / 2, ly + ls / 2, ls / 2 + 8, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fill(); }
    const k = Math.min(ls / logo.width, ls / logo.height); ctx.drawImage(logo, lx + (ls - logo.width * k) / 2, ly + (ls - logo.height * k) / 2, logo.width * k, logo.height * k);
  }
  let y = Math.round((hh + inset - blockH) / 2) + 46;
  font(ctx, 700, 50, true); nameL.forEach((l) => { text(ctx, l, tx, y, 'left', T.headText); y += 58; });
  y -= 14; font(ctx, 400, 29);
  addrL.forEach((l) => { text(ctx, l, tx, y, 'left', T.headText); y += 40; });
  if (o.shop.phone) { text(ctx, L('फ़ोन: ', 'Phone: ') + o.shop.phone, tx, y, 'left', T.headText); y += 38; }
  if (o.shop.fssai) { font(ctx, 400, 26); text(ctx, 'FSSAI: ' + o.shop.fssai, tx, y, 'left', T.headText); y += 36; }
  if (o.shop.gstin) { font(ctx, 600, 26); text(ctx, 'GSTIN: ' + o.shop.gstin, tx, y, 'left', T.headText); }
  return hh + (T.stripe ? 10 : 0) + 34;

}

const fmtDate = (iso) => { const d = new Date(iso); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}, ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`; };
const qtyTxt = (q) => (Number.isInteger(q) ? String(q) : String(Math.round(q * 1000) / 1000));

/**
 * बिल → PNG Blob.
 * o = { bill, shop: {name, owner, phone, addr, vpa}, cust: {name, phone}|null, bal (उधार के बाद कुल बाकी), logo, sign (dataURL), theme, en, sample }
 */
export async function billImage(o) {
  const T = BILL_THEMES[o.theme] || BILL_THEMES.maroon, b = o.bill, en = !!o.en, L = (h, e) => (en ? e : h);
  const [, logo, sign] = await Promise.all([fontsReady(), loadImg(o.logo), loadImg(o.sign)]);
  const mc = document.createElement('canvas').getContext('2d'), nameW = QX - 190 - P;
  font(mc, 600, 32);
  const est = 1700 + (o.qr ? 340 : 0) + (b.disc ? 110 : 0) + (b.gst ? 60 + b.gst.rows.length * 46 : 0) + b.lines.reduce((h, l, i) => h + 110 + (l.sub ? 36 : 0) + (wrap(mc, `${i + 1}. ${l.name}`, nameW).length - 1) * 42, 0) + (sign ? 200 : 0);
  const H = Math.min(15000, est);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'); ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);

  let y = drawHead(ctx, T, o, logo, L);
  const plain = T.style === 'plain';

  // बिल नं., तारीख़
  font(ctx, 700, 48, true); text(ctx, o.title || (o.sample ? L('बिल (नमूना)', 'Bill (sample)') : b.gst ? L('कर बिल', 'Tax invoice') : L('बिल', 'Bill')), P, y + 50, 'left', T.acc);
  font(ctx, 700, 30); text(ctx, (o.noLabel || L('बिल नं. ', 'Bill no. ')) + b.no, W - P, y + 32, 'right', T.ink);
  font(ctx, 400, 26); text(ctx, fmtDate(b.at), W - P, y + 68, 'right', T.muted);
  y += 96;

  // ग्राहक
  if (o.cust) {
    round(ctx, P, y, W - 2 * P, o.extra ? 156 : 118, 18, T.soft, T.line);
    font(ctx, 600, 24); text(ctx, L('ग्राहक', 'Customer'), P + 26, y + 40, 'left', T.muted);
    let phW = 0;
    if (o.cust.phone) { font(ctx, 400, 28); phW = ctx.measureText(o.cust.phone).width + 30; text(ctx, o.cust.phone, W - P - 26, y + 86, 'right', T.ink); }
    font(ctx, 700, 36); text(ctx, fit(ctx, o.cust.name, W - 2 * P - 52 - phW), P + 26, y + 86, 'left', T.ink);
    if (o.extra) { font(ctx, 600, 28); text(ctx, o.extra, P + 26, y + 132, 'left', T.acc); }
    y += o.extra ? 186 : 148;
  } else if (o.extra) { font(ctx, 600, 30); text(ctx, o.extra, P, y + 20, 'left', T.acc); y += 50; }

  // सामान की सूची
  font(ctx, 700, 26);
  text(ctx, L('सामान', 'Item'), P, y + 30, 'left', T.acc); text(ctx, L('मात्रा', 'Qty'), QX, y + 30, 'right', T.acc);
  text(ctx, L('रेट', 'Rate'), RX, y + 30, 'right', T.acc); text(ctx, L('राशि', 'Amount'), W - P, y + 30, 'right', T.acc);
  ctx.fillStyle = T.acc; ctx.fillRect(P, y + 46, W - 2 * P, 3); y += 49;
  b.lines.forEach((l, i) => {
    const fy = y + 50; let yy = fy;
    font(ctx, 600, 32); wrap(ctx, `${i + 1}. ${l.name}`, nameW).forEach((s, j) => { if (j) yy += 42; text(ctx, s, P, yy, 'left', T.ink); });
    font(ctx, 400, 30); text(ctx, `${qtyTxt(l.qty)}${l.unit ? ' ' + l.unit : ''}`, QX, fy, 'right', T.ink);
    const per = l.per || 1; font(ctx, 400, per === 100 ? 23 : 28); text(ctx, per === 100 ? rateTxt(l.rate, l.unit, 100) : fmt(l.rate), RX, fy, 'right', T.muted);
    font(ctx, 700, 31); text(ctx, fmt(lineAmt(l)), W - P, fy, 'right', T.ink);
    if (l.sub) { yy += 36; font(ctx, 600, 24); text(ctx, l.sub, P + 30, yy, 'left', l.subColor || T.muted); }
    y = yy + 24; ctx.fillStyle = T.line; ctx.fillRect(P, y, W - 2 * P, 2); y += 2;
  });

  // कुल और भुगतान
  y += 30; const bx = W - P - 540;
  if (b.disc) {
    font(ctx, 600, 30); text(ctx, L('जोड़', 'Subtotal'), bx, y + 32, 'left', T.ink); text(ctx, fmt(b.sub), W - P, y + 32, 'right', T.ink); y += 52;
    text(ctx, L('छूट', 'Discount'), bx, y + 32, 'left', '#2F6F4E'); text(ctx, '− ' + fmt(b.disc), W - P, y + 32, 'right', '#2F6F4E'); y += 58;
  }
  font(ctx, 600, 26); text(ctx, `${b.lines.length} ${L('सामान', 'items')}`, P, y + 34, 'left', T.muted);
  font(ctx, 700, 38, true); text(ctx, L('कुल', 'Total'), bx, y + 36, 'left', T.ink);
  font(ctx, 800, 46, true); text(ctx, fmt(b.total), W - P, y + 38, 'right', T.ink); y += 66;
  if (b.gst) {
    font(ctx, 600, 25);
    for (const r of b.gst.rows) { const c = Math.floor(r.tax / 2); text(ctx, `GST ${r.g}% · ${L('कर योग्य', 'Taxable')} ${fmt(r.taxable)} · CGST ${fmt(c)} · SGST ${fmt(r.tax - c)}`, W - P, y + 28, 'right', T.muted); y += 44; }
    if (b.gst.incl) { text(ctx, L('(दाम में GST शामिल है)', '(prices include GST)'), W - P, y + 26, 'right', T.muted); y += 40; }
  }
  if (Number.isFinite(o.paid)) {
    font(ctx, 600, 31); text(ctx, L('जमा', 'Paid'), bx, y + 32, 'left', T.ink); text(ctx, fmt(o.paid), W - P, y + 32, 'right', '#2F6F4E'); y += 58;
    if (o.khata) { text(ctx, L('उधार खाते में', 'Added to credit'), bx, y + 32, 'left', T.ink); text(ctx, fmt(o.khata), W - P, y + 32, 'right', '#A6332E'); y += 58; }
    const due = b.total - o.paid - (o.khata || 0);
    round(ctx, bx - 22, y, W - P - bx + 22, 88, 16, due > 0 ? '#F6E1DD' : '#E3F1E8');
    font(ctx, 700, 36, true); text(ctx, due > 0 ? L('बाकी', 'Balance') : L('पूरा भुगतान ✓', 'Fully paid ✓'), bx, y + 58, 'left', due > 0 ? '#A6332E' : '#2F6F4E');
    if (due > 0) { font(ctx, 800, 42, true); text(ctx, fmt(due), W - P - 22, y + 60, 'right', '#A6332E'); }
    y += 100;
  } else {
    const ud = b.pay === 'udhar';
    const pl = ud ? L('उधार — खाते में जुड़ा', 'On credit — added to account') : b.pay === 'upi' ? L('UPI से मिला ✓', 'Paid by UPI ✓') : L('नकद मिला ✓', 'Paid in cash ✓');
    round(ctx, bx - 22, y, W - P - bx + 22, 84, 16, ud ? '#F6E1DD' : '#E3F1E8');
    font(ctx, 700, 32, true); text(ctx, pl, bx, y + 54, 'left', ud ? '#A6332E' : '#2F6F4E'); y += 96;
  }
  if (b.pay === 'udhar' && Number.isFinite(o.bal)) { font(ctx, 600, 28); text(ctx, L('खाते में कुल बाकी: ', 'Total due in account: ') + fmt(o.bal), W - P, y + 30, 'right', '#A6332E'); y += 48; }
  if (o.qr) y = qrBlock(ctx, T, y, o.qr, L);
  else if (o.shop.vpa && b.pay !== 'cash') { font(ctx, 600, 27); text(ctx, 'UPI: ' + o.shop.vpa, W - P, y + 30, 'right', T.muted); y += 46; }

  // सिग्नेचर
  if (sign) {
    y += 20; const sw = 300, sh = 110, k = Math.min(sw / sign.width, sh / sign.height), dw = sign.width * k, dh = sign.height * k, sx = W - P - sw;
    ctx.drawImage(sign, sx + (sw - dw) / 2, y + (sh - dh), dw, dh);
    ctx.fillStyle = T.line; ctx.fillRect(sx, y + sh + 8, sw, 2);
    font(ctx, 600, 24); text(ctx, o.shop.owner ? o.shop.owner : L('हस्ताक्षर', 'Signature'), sx + sw / 2, y + sh + 42, 'center', T.muted);
    y += sh + 56;
  }

  // नीचे
  y += 36; font(ctx, 700, 40, true); text(ctx, L('धन्यवाद, फिर पधारें!', 'Thank you, visit again!'), W / 2, y + 38, 'center', T.acc); y += 58;
  if (o.shop.owner && !sign) { font(ctx, 400, 26); text(ctx, L('प्रोप्राइटर: ', 'Proprietor: ') + o.shop.owner, W / 2, y + 28, 'center', T.muted); y += 42; }
  y += 18; font(ctx, 400, 22); text(ctx, L('दुकानदार डायरी ऐप से बना बिल', 'Made with Dukandar Diary app'), W / 2, y + 24, 'center', '#9A9AA2'); y += 44;
  ctx.fillStyle = plain ? '#111111' : T.head; ctx.fillRect(0, y, W, 16); y += 16;

  const out = document.createElement('canvas'); out.width = W; out.height = Math.min(Math.ceil(y), H);
  out.getContext('2d').drawImage(cv, 0, 0);
  return new Promise((res, rej) => out.toBlob((bl) => (bl ? res(bl) : rej(new Error('blob'))), 'image/png'));
}

/** UPI QR वाला डिब्बा: q = { link, amt, vpa } */
function qrBlock(ctx, T, y, q, L) {
  y += 24; const h = 300, qs = 256;
  round(ctx, P, y, W - 2 * P, h, 22, T.soft, T.line);
  drawQR(ctx, q.link, P + 22, y + 22, qs);
  const tx = P + 22 + qs + 30;
  font(ctx, 700, 34, true); text(ctx, L('स्कैन करके पैसे भेजें', 'Scan to pay'), tx, y + 70, 'left', T.acc);
  if (q.amt > 0) { font(ctx, 800, 50, true); text(ctx, fmt(q.amt), tx, y + 136, 'left', T.ink); }
  font(ctx, 600, 26); text(ctx, fit(ctx, 'UPI: ' + q.vpa, W - P - tx - 20), tx, y + 190, 'left', T.muted);
  font(ctx, 400, 23); text(ctx, 'PhonePe · Google Pay · Paytm · BHIM', tx, y + 236, 'left', T.muted);
  font(ctx, 700, 22); text(ctx, L('दुकानदार डायरी ऐप', 'Dukandar Diary app'), tx, y + 274, 'left', T.acc);
  return y + h + 10;
}

/** ग्राहक के उधार खाते की फ़ोटो। o = { shop, cust: {name, phone}, rows: [{ at, kind, amt, note, after }] (पुराने→नए), carry, bal, logo, sign, theme, en, qr } */
export async function statementImage(o) {
  const T = BILL_THEMES[o.theme] || BILL_THEMES.maroon, en = !!o.en, L = (h, e) => (en ? e : h);
  const [, logo, sign] = await Promise.all([fontsReady(), loadImg(o.logo), loadImg(o.sign)]);
  const H = Math.min(15000, 1500 + o.rows.length * 96 + (o.qr ? 340 : 0) + (sign ? 200 : 0));
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'); ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
  let y = drawHead(ctx, T, o, logo, L);
  font(ctx, 700, 46, true); text(ctx, L('उधार का हिसाब', 'Account statement'), P, y + 50, 'left', T.acc);
  font(ctx, 400, 26); text(ctx, fmtDate(new Date().toISOString()), W - P, y + 50, 'right', T.muted); y += 86;
  round(ctx, P, y, W - 2 * P, 118, 18, T.soft, T.line);
  font(ctx, 600, 24); text(ctx, L('ग्राहक', 'Customer'), P + 26, y + 40, 'left', T.muted);
  let phW = 0; if (o.cust.phone) { font(ctx, 400, 28); phW = ctx.measureText(o.cust.phone).width + 30; text(ctx, o.cust.phone, W - P - 26, y + 86, 'right', T.ink); }
  font(ctx, 700, 36); text(ctx, fit(ctx, o.cust.name, W - 2 * P - 52 - phW), P + 26, y + 86, 'left', T.ink); y += 148;
  const C1 = P, C2 = P + 150, C3 = 700, C4 = 860, C5 = W - P;
  font(ctx, 700, 25);
  text(ctx, L('तारीख़', 'Date'), C1, y + 30, 'left', T.acc); text(ctx, L('विवरण', 'Details'), C2, y + 30, 'left', T.acc);
  text(ctx, L('उधार', 'Credit'), C3, y + 30, 'right', T.acc); text(ctx, L('जमा', 'Paid'), C4, y + 30, 'right', T.acc); text(ctx, L('बाकी', 'Balance'), C5, y + 30, 'right', T.acc);
  ctx.fillStyle = T.acc; ctx.fillRect(P, y + 46, W - 2 * P, 3); y += 49;
  const dm = (iso) => { const d = new Date(iso); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`; };
  if (o.carry) { y += 46; font(ctx, 600, 27); text(ctx, L('पिछला बाकी', 'Previous balance'), C2, y, 'left', T.muted); text(ctx, fmt(o.carry), C5, y, 'right', T.ink); y += 22; ctx.fillStyle = T.line; ctx.fillRect(P, y, W - 2 * P, 2); }
  for (const r of o.rows) {
    y += 46; font(ctx, 400, 26); text(ctx, dm(r.at), C1, y, 'left', T.muted);
    font(ctx, 600, 27); text(ctx, fit(ctx, r.note || (r.kind === 'udhar' ? L('सामान', 'Goods') : L('पैसा मिला', 'Payment')), C3 - 150 - C2), C2, y, 'left', T.ink);
    font(ctx, 700, 28); text(ctx, r.kind === 'udhar' ? fmt(r.amt) : '', C3, y, 'right', '#A6332E'); text(ctx, r.kind === 'jama' ? fmt(r.amt) : '', C4, y, 'right', '#2F6F4E');
    font(ctx, 600, 27); text(ctx, fmt(r.after), C5, y, 'right', T.ink);
    y += 22; ctx.fillStyle = T.line; ctx.fillRect(P, y, W - 2 * P, 2);
  }
  y += 30; const bx = W - P - 540, due = o.bal;
  round(ctx, bx - 22, y, W - P - bx + 22, 92, 16, due > 0 ? '#F6E1DD' : '#E3F1E8');
  font(ctx, 700, 36, true); text(ctx, due > 0 ? L('कुल बाकी', 'Total due') : due < 0 ? L('एडवांस जमा', 'Advance') : L('हिसाब बराबर ✓', 'Settled ✓'), bx, y + 60, 'left', due > 0 ? '#A6332E' : '#2F6F4E');
  if (due) { font(ctx, 800, 44, true); text(ctx, fmt(Math.abs(due)), W - P - 22, y + 62, 'right', due > 0 ? '#A6332E' : '#2F6F4E'); }
  y += 104;
  if (o.qr) y = qrBlock(ctx, T, y, o.qr, L);
  if (sign) { y += 20; const sw = 300, sh = 110, k = Math.min(sw / sign.width, sh / sign.height), sx = W - P - sw; ctx.drawImage(sign, sx + (sw - sign.width * k) / 2, y + (sh - sign.height * k), sign.width * k, sign.height * k); ctx.fillStyle = T.line; ctx.fillRect(sx, y + sh + 8, sw, 2); font(ctx, 600, 24); text(ctx, o.shop.owner || L('हस्ताक्षर', 'Signature'), sx + sw / 2, y + sh + 42, 'center', T.muted); y += sh + 56; }
  y += 36; font(ctx, 700, 36, true); text(ctx, L('धन्यवाद — समय पर भुगतान के लिए आभार', 'Thank you for paying on time'), W / 2, y + 36, 'center', T.acc); y += 64;
  font(ctx, 400, 22); text(ctx, L('दुकानदार डायरी ऐप से बना हिसाब', 'Made with Dukandar Diary app'), W / 2, y + 24, 'center', '#9A9AA2'); y += 44;
  ctx.fillStyle = T.style === 'plain' ? '#111111' : T.head; ctx.fillRect(0, y, W, 16); y += 16;
  const out = document.createElement('canvas'); out.width = W; out.height = Math.min(Math.ceil(y), H); out.getContext('2d').drawImage(cv, 0, 0);
  return new Promise((res, rej) => out.toBlob((bl) => (bl ? res(bl) : rej(new Error('blob'))), 'image/png'));
}

/** उधार रिमाइंडर की फ़ोटो (OkCredit जैसी): ऊपर बड़ी रकम, फिर QR (UPI ID और नाम के साथ), दुकान का नाम-नंबर, कितने दिन से बाकी।
 *  o = { shop: {name, phone, ...}, cust: {name}, bal, age (जैसे "30 दिन से ज़्यादा"), qr: {link, amt, vpa}|null, payee, logo, theme, en } */
export async function remindImage(o) {
  const T = BILL_THEMES[o.theme] || BILL_THEMES.maroon, en = !!o.en, L = (h, e) => (en ? e : h);
  const [, logo] = await Promise.all([fontsReady(), loadImg(o.logo)]);
  const H = 1900, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'); ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
  // ऊपर: बड़ी रकम
  // रकम सबसे बड़ी: ऊपर छोटा शीर्षक, फिर "कुल बाकी" जैसा लेबल, फिर बहुत बड़ी रकम (लंबी रकम हो तो थोड़ी छोटी), फिर पट्टी
  const big = fmt(o.big !== undefined ? o.big : o.bal), lbl = o.lbl !== undefined ? o.lbl : L('कुल बाकी', 'Total due'), bandH = lbl ? 430 : 360;
  ctx.fillStyle = T.head; ctx.fillRect(0, 0, W, bandH);
  font(ctx, 600, 32); text(ctx, fit(ctx, o.head || `${o.cust.name} · ${L('बाकी भुगतान', 'Payment due')}`, W - 2 * P), W / 2, 76, 'center', 'rgba(255,255,255,.88)');
  let by = 150;
  if (lbl) { font(ctx, 700, 44, true); text(ctx, fit(ctx, lbl, W - 2 * P), W / 2, by, 'center', '#FFE3A3'); by += 20; }
  let px = 172; font(ctx, 800, px, true); while (px > 96 && ctx.measureText(big).width > W - 2 * P) { px -= 8; font(ctx, 800, px, true); }
  text(ctx, big, W / 2, by + px * 0.82, 'center', '#FFFFFF'); by += px * 0.82;
  if (o.age) { font(ctx, 700, 32); const a = fit(ctx, o.age, W - 2 * P - 60), w = ctx.measureText(a).width + 64; round(ctx, (W - w) / 2, by + 34, w, 58, 29, 'rgba(255,255,255,.2)'); text(ctx, a, W / 2, by + 74, 'center', '#FFFFFF'); }
  let y = bandH + 50;
  if (o.qr) {
    const qs = 520, qx = (W - qs) / 2;
    round(ctx, qx - 30, y, qs + 60, qs + 60, 28, '#FFFFFF', T.line, 4);
    drawQR(ctx, o.qr.link, qx, y + 30, qs); y += qs + 100;
    font(ctx, 700, 36, true); text(ctx, fit(ctx, o.payee || o.shop.name, W - 2 * P), W / 2, y, 'center', T.ink); y += 50;
    font(ctx, 600, 28); text(ctx, fit(ctx, 'UPI ID: ' + o.qr.vpa, W - 2 * P), W / 2, y, 'center', T.muted); y += 56;
    font(ctx, 700, 28); text(ctx, 'BHIM · PhonePe · Paytm · Google Pay', W / 2, y, 'center', T.acc); y += 30;
    font(ctx, 400, 24); text(ctx, L('किसी भी UPI ऐप से स्कैन करके भुगतान करें', 'Scan with any UPI app to pay'), W / 2, y + 30, 'center', T.muted); y += 62;
    font(ctx, 700, 26); text(ctx, L('दुकानदार डायरी ऐप', 'Dukandar Diary app'), W / 2, y + 10, 'center', T.acc); y += 40;
  } else { font(ctx, 600, 30); text(ctx, fit(ctx, o.noQr || L('भुगतान के लिए दुकान से संपर्क करें', 'Please contact the shop to pay'), W - 2 * P), W / 2, y + 40, 'center', T.muted); y += 90; }
  // दुकान
  ctx.fillStyle = T.line; ctx.fillRect(P, y, W - 2 * P, 2); y += 30;
  if (logo) { const s = 120, k = Math.min(s / logo.width, s / logo.height); ctx.drawImage(logo, (W - logo.width * k) / 2, y, logo.width * k, logo.height * k); y += 140; }
  font(ctx, 700, 44, true); text(ctx, fit(ctx, o.shop.name, W - 2 * P), W / 2, y + 40, 'center', T.ink); y += 64;
  if (o.shop.phone) { font(ctx, 600, 30); text(ctx, '📞 ' + o.shop.phone, W / 2, y + 30, 'center', T.ink); y += 50; }
  y += 20; round(ctx, P, y, W - 2 * P, 100, 22, T.soft, T.line);
  font(ctx, 700, 36, true); text(ctx, o.foot || L('कृपया जल्द भुगतान करें 🙏', 'Kindly pay soon 🙏'), W / 2, y + 64, 'center', T.acc); y += 140;
  font(ctx, 400, 22); text(ctx, L('दुकानदार डायरी ऐप से भेजा गया', 'Sent with Dukandar Diary app'), W / 2, y, 'center', '#9A9AA2'); y += 30;
  ctx.fillStyle = T.head; ctx.fillRect(0, y, W, 16); y += 16;
  const out = document.createElement('canvas'); out.width = W; out.height = Math.min(Math.ceil(y), H); out.getContext('2d').drawImage(cv, 0, 0);
  return new Promise((res, rej) => out.toBlob((bl) => (bl ? res(bl) : rej(new Error('blob'))), 'image/png'));
}

// त्योहार के हिसाब से रंग
const FEST_BG = {
  holi: ['#E8457A', '#7C3AED', '#FFE08A'], diwali: ['#1B1446', '#4C1D95', '#F4C46B'], chhath: ['#F59E0B', '#C2410C', '#FFF1C2'],
  eid: ['#1E8A52', '#0F5130', '#F4D27A'], xmas: ['#B91C1C', '#7F1D1D', '#FDE68A'], ny: ['#111827', '#4C1D95', '#F4C46B'],
  nat: ['#FF9933', '#138808', '#0B3D91'], day: ['#14A3A0', '#1C3D6E', '#FFE08A'], fest: ['#B4410E', '#7A1F1F', '#F4C46B']
};
/** रोज़ के स्टेटस: त्योहार/दिवस की बधाई या सुविचार। o = { kind: 'greet'|'quote', title, sub, by, fk, shop, logo, theme, en } */
export async function statusImage(o) {
  const H = 1920, [, logo] = await Promise.all([fontsReady(), loadImg(o.logo)]);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'); ctx.textBaseline = 'alphabetic';
  const T = BILL_THEMES[o.theme] || BILL_THEMES.maroon, [c1, c2, ac] = o.kind === 'greet' ? FEST_BG[o.fk] || FEST_BG.fest : [T.style === 'plain' ? '#2A2A2E' : T.head, T.head2 || '#1D1D1F', '#F4C46B'];
  const nat = o.kind === 'greet' && o.fk === 'nat', ink = nat ? '#0B3D91' : '#FFFFFF';
  if (nat) {
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = grd(ctx, 0, 0, 0, 520, '#FF9933', '#FFC58A'); ctx.fillRect(0, 0, W, 520);
    ctx.fillStyle = grd(ctx, 0, H - 600, 0, H, '#7FD07F', '#138808'); ctx.fillRect(0, H - 600, W, 600);
    ctx.strokeStyle = '#0B3D91'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(W / 2, 700, 90, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; ctx.beginPath(); ctx.moveTo(W / 2, 700); ctx.lineTo(W / 2 + Math.cos(a) * 90, 700 + Math.sin(a) * 90); ctx.lineWidth = 3; ctx.stroke(); }
  } else {
    ctx.fillStyle = grd(ctx, 0, 0, W, H, c1, c2); ctx.fillRect(0, 0, W, H);
    let seed = 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    if (o.fk === 'holi') { for (let i = 0; i < 26; i++) { ctx.globalAlpha = 0.35; ctx.fillStyle = ['#FFE08A', '#22D3EE', '#4ADE80', '#F472B6', '#FB923C'][i % 5]; ctx.beginPath(); ctx.arc(rnd() * W, rnd() * H, 30 + rnd() * 110, 0, Math.PI * 2); ctx.fill(); } }
    else if (o.fk === 'diwali' || o.fk === 'ny') { for (let i = 0; i < 60; i++) { ctx.globalAlpha = 0.25 + rnd() * 0.5; ctx.fillStyle = ac; ctx.beginPath(); ctx.arc(rnd() * W, rnd() * H * 0.6, 2 + rnd() * 6, 0, Math.PI * 2); ctx.fill(); } }
    else if (o.fk === 'chhath') { ctx.globalAlpha = 0.9; ctx.fillStyle = grd(ctx, 0, 380, 0, 900, '#FFF1C2', '#FDBA74'); ctx.beginPath(); ctx.arc(W / 2, 640, 230, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 0.25; ctx.fillStyle = '#7C2D12'; for (let i = 0; i < 4; i++) ctx.fillRect(0, 900 + i * 40, W, 14); }
    else if (o.fk === 'eid') { ctx.globalAlpha = 0.95; ctx.fillStyle = ac; ctx.beginPath(); ctx.arc(W / 2, 620, 170, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = c1; ctx.beginPath(); ctx.arc(W / 2 + 70, 580, 160, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.globalAlpha = 0.1; ctx.strokeStyle = '#FFFFFF'; for (let r = 80; r < 700; r += 60) { ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(W / 2, 640, r, 0, Math.PI * 2); ctx.stroke(); } }
    ctx.globalAlpha = 1;
  }
  const L = (h, e) => (o.en ? e : h);
  let y;
  if (o.kind === 'greet') {
    font(ctx, 700, 46, true); text(ctx, L('शुभकामनाएँ', 'Best wishes'), W / 2, nat ? 140 : 170, 'center', nat ? '#7A3A00' : ac);
    y = nat ? 930 : 1000;
    font(ctx, 800, 118, true); const tl = wrap(ctx, o.title, W - 2 * P).slice(0, 3); if (tl.length > 1) { font(ctx, 800, 96, true); }
    const tl2 = wrap(ctx, o.title, W - 2 * P).slice(0, 3);
    ctx.save(); ctx.shadowColor = nat ? 'rgba(0,0,0,.15)' : 'rgba(0,0,0,.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
    tl2.forEach((l) => { text(ctx, l, W / 2, y, 'center', nat ? '#0B3D91' : ac); y += tl2.length > 1 ? 110 : 130; }); ctx.restore();
    y += 30; font(ctx, 600, 50); wrap(ctx, o.sub || '', W - 2 * P - 40).slice(0, 5).forEach((l) => { text(ctx, l, W / 2, y, 'center', nat ? '#1F2937' : ink); y += 70; });
  } else {
    font(ctx, 800, 300, true); ctx.globalAlpha = 0.35; text(ctx, '“', W / 2, 560, 'center', ac); ctx.globalAlpha = 1;
    font(ctx, 700, 46, true); text(ctx, L('आज का सुविचार', "Today's thought"), W / 2, 230, 'center', ac);
    font(ctx, 700, 66); const ql = wrap(ctx, o.title, W - 2 * P - 60).slice(0, 8), lh = 92;
    y = Math.max(620, Math.round(1050 - (ql.length * lh) / 2));
    ql.forEach((l) => { text(ctx, l, W / 2, y, 'center', '#FFFFFF'); y += lh; });
    if (o.by) { y += 20; font(ctx, 600, 42); text(ctx, '— ' + o.by, W / 2, y, 'center', ac); }
  }
  // नीचे दुकान की पहचान
  const fy = H - 330; ctx.fillStyle = nat ? 'rgba(255,255,255,.92)' : 'rgba(0,0,0,.28)'; round(ctx, P, fy, W - 2 * P, 250, 36, ctx.fillStyle);
  let tx = W / 2, al = 'center';
  if (logo) { const s = 170, k = Math.min(s / logo.width, s / logo.height); ctx.drawImage(logo, P + 40 + (s - logo.width * k) / 2, fy + 40 + (s - logo.height * k) / 2, logo.width * k, logo.height * k); tx = P + 40 + s + 36; al = 'left'; }
  const tw = W - P - 40 - (al === 'left' ? tx : P + 40);
  font(ctx, 800, 56, true); text(ctx, fit(ctx, o.shop.name, al === 'left' ? tw : W - 2 * P - 80), tx, fy + 105, al, nat ? '#0B3D91' : '#FFFFFF');
  font(ctx, 600, 36); text(ctx, fit(ctx, [o.shop.phone ? '📞 ' + o.shop.phone : '', o.shop.addr || ''].filter(Boolean).join(' · ') || L('आपकी अपनी दुकान', 'Your neighbourhood shop'), al === 'left' ? tw : W - 2 * P - 80), tx, fy + 165, al, nat ? '#374151' : 'rgba(255,255,255,.9)');
  font(ctx, 400, 24); text(ctx, L('दुकानदार डायरी ऐप से बना', 'Made with Dukandar Diary'), W / 2, H - 40, 'center', nat ? '#0F5D0F' : 'rgba(255,255,255,.6)');
  return new Promise((res, rej) => cv.toBlob((bl) => (bl ? res(bl) : rej(new Error('blob'))), 'image/png'));
}
const grd = (ctx, x0, y0, x1, y1, a, b) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };

/** WhatsApp स्टेटस पोस्टर (1080×1920): रेट लिस्ट या ऑफ़र। o = { kind: 'rate'|'offer', title, lines: [{ name, price }], sub, valid, shop, logo, theme, en } */
export async function posterImage(o) {
  const T = BILL_THEMES[o.theme] || BILL_THEMES.maroon, L = (h, e) => (o.en ? e : h), H = 1920;
  const [, logo] = await Promise.all([fontsReady(), loadImg(o.logo)]);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'); ctx.textBaseline = 'alphabetic';
  const dark = T.style === 'plain' ? '#1D1D1F' : T.head, g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, dark); g.addColorStop(1, T.head2 || dark); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.09; ctx.fillStyle = '#FFFFFF';
  for (const [x, y, r] of [[980, 140, 260], [60, 1500, 300], [900, 1780, 180]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
  let y = 110;
  if (logo) { const s = 190, k = Math.min(s / logo.width, s / logo.height); ctx.beginPath(); ctx.arc(W / 2, y + s / 2, s / 2 + 16, 0, Math.PI * 2); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.drawImage(logo, W / 2 - (logo.width * k) / 2, y + (s - logo.height * k) / 2, logo.width * k, logo.height * k); y += s + 70; }
  font(ctx, 800, 70, true); wrap(ctx, o.shop.name, W - 2 * P).forEach((l) => { text(ctx, l, W / 2, y, 'center', '#FFFFFF'); y += 82; });
  if (o.shop.addr) { font(ctx, 400, 34); text(ctx, fit(ctx, o.shop.addr, W - 2 * P), W / 2, y, 'center', 'rgba(255,255,255,.85)'); y += 50; }
  y += 40;
  if (o.kind === 'rate') {
    round(ctx, P, y, W - 2 * P, 120, 60, '#F4C46B'); font(ctx, 800, 58, true); text(ctx, o.title || L('आज का रेट', "Today's rates"), W / 2, y + 80, 'center', '#3A2600'); y += 170;
    const rows = o.lines.slice(0, 14), rh = Math.min(84, Math.floor((H - y - 330) / Math.max(1, rows.length)));
    round(ctx, P, y - 20, W - 2 * P, rows.length * rh + 40, 30, 'rgba(255,255,255,.96)');
    rows.forEach((r, i) => {
      const yy = y + i * rh + rh * 0.68; font(ctx, 600, Math.min(44, rh * 0.55)); text(ctx, fit(ctx, r.name, W - 2 * P - 330), P + 40, yy, 'left', T.ink);
      font(ctx, 800, Math.min(46, rh * 0.58), true); text(ctx, r.price, W - P - 40, yy, 'right', T.acc);
      if (i < rows.length - 1) { ctx.fillStyle = T.line; ctx.fillRect(P + 40, y + (i + 1) * rh, W - 2 * P - 80, 2); }
    });
    y += rows.length * rh + 60;
  } else {
    font(ctx, 800, 110, true); const hl = wrap(ctx, o.title || L('ख़ास ऑफ़र', 'Special offer'), W - 2 * P).slice(0, 4);
    font(ctx, 600, 54); const sl = o.sub ? wrap(ctx, o.sub, W - 2 * P - 40).slice(0, 5) : [];
    const bh = hl.length * 128 + (sl.length ? 20 + sl.length * 72 : 0) + (o.valid ? 120 : 0);
    y = Math.max(y + 60, Math.round((y + H - 230) / 2 - bh / 2) + 90); // ऑफ़र बीच में
    font(ctx, 800, 110, true); hl.forEach((l) => { text(ctx, l, W / 2, y, 'center', '#F4C46B'); y += 128; });
    if (sl.length) { y += 20; font(ctx, 600, 54); sl.forEach((l) => { text(ctx, l, W / 2, y, 'center', '#FFFFFF'); y += 72; }); }
    if (o.valid) { y += 40; round(ctx, W / 2 - 330, y - 62, 660, 92, 46, 'rgba(255,255,255,.16)'); font(ctx, 700, 42); text(ctx, o.valid, W / 2, y, 'center', '#FFFFFF'); y += 80; }
  }
  const fy = H - 230; ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(0, fy, W, 230);
  font(ctx, 700, 50, true); text(ctx, o.shop.phone ? L('ऑर्डर करें: ', 'Order: ') + o.shop.phone : L('आज ही आएँ!', 'Visit today!'), W / 2, fy + 95, 'center', '#FFFFFF');
  font(ctx, 400, 30); text(ctx, o.shop.vpa ? 'UPI: ' + o.shop.vpa : '', W / 2, fy + 150, 'center', 'rgba(255,255,255,.85)');
  font(ctx, 400, 24); text(ctx, L('दुकानदार डायरी ऐप से बना', 'Made with Dukandar Diary'), W / 2, fy + 200, 'center', 'rgba(255,255,255,.6)');
  return new Promise((res, rej) => cv.toBlob((bl) => (bl ? res(bl) : rej(new Error('blob'))), 'image/png'));
}

/** रोज़ का पोस्टर, पूरी असली फ़ोटो के साथ (1080×1920)।
 * o = { photo: url|dataURL|null, kind, tag, title, sub, by, price, fk, shop: { name, phone, vpa, addr }, logo, qr: upi link|'', en } */
// लिखे हुए हिस्से की पहली लाइन कहाँ से शुरू हो, ताकि सब कुछ नीचे वाले दुकान-कार्ड (fy) के ऊपर ही रहे।
// नीचे से ऊपर गिनती: कीमत की पट्टी, लेखक, संदेश की लाइनें, फिर बड़ी लाइनें।
export function posterTextTop({ fy, lines, hs, subs, by, price }) {
  const end = fy - 10 - (price ? 130 : 0); // कीमत हो तो पट्टी (104) और जगह छोड़ो
  return end - (by ? 64 : 0) - subs * 70 - 4 - lines * (hs + 6);
}
export async function photoPoster(o) {
  const H = 1920, L = (h, e) => (o.en ? e : h);
  const [, logo, ph] = await Promise.all([fontsReady(), loadImg(o.logo), loadImg(o.photo)]);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'); ctx.textBaseline = 'alphabetic';
  if (ph) { // फ़ोटो को पूरा भरो (cover), बीच से काटो
    const k = Math.max(W / ph.width, H / ph.height), w = ph.width * k, h = ph.height * k;
    ctx.drawImage(ph, (W - w) / 2, (H - h) / 2, w, h);
  } else { // फ़ोटो न हो तो रंगीन पृष्ठभूमि
    drawScene(ctx, o, H);
  }
  // ऊपर और नीचे हल्का अँधेरा, ताकि लिखा साफ़ पढ़ा जाए
  let g = ctx.createLinearGradient(0, 0, 0, 380); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, 380);
  g = ctx.createLinearGradient(0, 820, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.35, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,.88)'); ctx.fillStyle = g; ctx.fillRect(0, 820, W, H - 820);
  // ऊपर तारीख़ वाली पट्टी
  font(ctx, 700, 38); const tw = Math.min(W - 2 * P, ctx.measureText(o.tag || '').width + 64);
  round(ctx, P, 70, tw, 76, 38, 'rgba(255,255,255,.2)', 'rgba(255,255,255,.45)', 2); text(ctx, fit(ctx, o.tag || '', tw - 50), P + 32, 121, 'left', '#FFFFFF');
  // बड़ी लाइन और संदेश
  const gold = '#FFD27A', fy = H - 330;
  font(ctx, 600, 50); const sl = o.sub ? wrap(ctx, o.sub, W - 2 * P - 20).slice(0, o.kind === 'quote' ? 5 : 3) : [];
  let hs = 128; font(ctx, 800, hs, true); let hl = wrap(ctx, o.title || '', W - 2 * P);
  if (hl.length > 1) { hs = 104; font(ctx, 800, hs, true); hl = wrap(ctx, o.title || '', W - 2 * P).slice(0, 2); }
  let y = posterTextTop({ fy, lines: hl.length, hs, subs: sl.length, by: !!o.by, price: !!o.price });
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 4;
  font(ctx, 800, hs, true); hl.forEach((l) => { text(ctx, l, P, y, 'left', gold); y += hs + 6; });
  y += 4; font(ctx, 600, 50); sl.forEach((l) => { text(ctx, l, P, y, 'left', '#FFFFFF'); y += 70; });
  if (o.by) { font(ctx, 600, 40); text(ctx, '— ' + o.by, P, y + 4, 'left', 'rgba(255,255,255,.85)'); y += byH; }
  ctx.restore();
  if (o.price) { font(ctx, 800, 64, true); const pw = ctx.measureText(o.price).width + 80; round(ctx, P, y + 4, pw, 100, 26, gold); text(ctx, o.price, P + 40, y + 78, 'left', '#3A2600'); }
  // नीचे दुकान की पहचान: लोगो, नाम, नंबर, UPI QR
  round(ctx, P - 16, fy, W - 2 * P + 32, 240, 34, 'rgba(255,255,255,.96)');
  const qs = o.qr ? 196 : 0; let tx = P + 16;
  if (logo) { const s = 150, k = Math.min(s / logo.width, s / logo.height); ctx.drawImage(logo, tx + (s - logo.width * k) / 2, fy + 45 + (s - logo.height * k) / 2, logo.width * k, logo.height * k); tx += s + 28; }
  const rw = W - P + 16 - 22 - (qs ? qs + 22 : 0) - tx;
  font(ctx, 800, 54, true); text(ctx, fit(ctx, o.shop.name, rw), tx, fy + 92, 'left', '#2A0F0F');
  font(ctx, 600, 36); text(ctx, fit(ctx, o.shop.phone ? '📞 ' + o.shop.phone : (o.shop.addr || L('आपकी अपनी दुकान', 'Your neighbourhood shop')), rw), tx, fy + 148, 'left', '#3F3F46');
  font(ctx, 400, 30); text(ctx, fit(ctx, o.qr ? L('QR से UPI पेमेंट करें', 'Pay by UPI: scan the QR') : (o.shop.addr && o.shop.phone ? o.shop.addr : ''), rw), tx, fy + 198, 'left', '#6B7280');
  if (qs) drawQR(ctx, o.qr, W - P + 16 - 22 - qs, fy + 22, qs);
  font(ctx, 400, 26); text(ctx, L('दुकानदार डायरी ऐप से बना', 'Made with Dukandar Diary'), W / 2, H - 34, 'center', 'rgba(255,255,255,.75)');
  return new Promise((res, rej) => cv.toBlob((bl) => (bl ? res(bl) : rej(new Error('blob'))), 'image/jpeg', 0.9));
}
// फ़ोटो न हो तो कोड से बना दृश्य: सुविचार = सूर्योदय, दिन/त्योहार = मंडला और चमक, आज की ख़ास = गरम रोशनी
function drawScene(ctx, o, H) {
  let seed = 11 + (o.title || '').length; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const cx = W / 2;
  if (o.kind === 'quote') {
    ctx.fillStyle = grd(ctx, 0, 0, 0, H, '#FF8A3D', '#FFD9A0'); ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalAlpha = 0.22; ctx.strokeStyle = '#FFF4D6'; ctx.lineWidth = 6;
    for (let i = 0; i < 18; i++) { const a = Math.PI + (i * Math.PI) / 17; ctx.beginPath(); ctx.moveTo(cx, 720); ctx.lineTo(cx + Math.cos(a) * 900, 720 + Math.sin(a) * 900); ctx.stroke(); }
    ctx.restore();
    const sg = ctx.createRadialGradient(cx, 720, 40, cx, 720, 260); sg.addColorStop(0, '#FFF6C9'); sg.addColorStop(0.55, '#FFD45E'); sg.addColorStop(1, 'rgba(255,212,94,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(cx, 720, 260, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFE58A'; ctx.beginPath(); ctx.arc(cx, 720, 150, 0, Math.PI * 2); ctx.fill();
    const hill = (y, amp, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, y); for (let x = 0; x <= W; x += 60) ctx.lineTo(x, y - Math.sin(x / 170 + amp) * 70); ctx.lineTo(W, H); ctx.closePath(); ctx.fill(); };
    hill(900, 1, '#E0763A'); hill(1000, 3, '#C25A2C'); hill(1110, 5, '#8E3B1E');
    ctx.strokeStyle = 'rgba(90,40,20,.6)'; ctx.lineWidth = 4; for (let i = 0; i < 5; i++) { const x = 160 + rnd() * 760, y = 300 + rnd() * 200; ctx.beginPath(); ctx.arc(x - 14, y, 14, Math.PI * 1.1, Math.PI * 1.9); ctx.arc(x + 14, y, 14, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
  } else if (o.kind === 'item') {
    ctx.fillStyle = grd(ctx, 0, 0, W, H, '#8A3B12', '#2B0E06'); ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 22; i++) { const x = rnd() * W, y = rnd() * H * 0.75, r = 40 + rnd() * 160, g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,200,110,.35)'); g.addColorStop(1, 'rgba(255,200,110,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,215,140,.18)'; ctx.beginPath(); ctx.ellipse(cx, 980, 420, 120, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,230,180,.28)'; ctx.beginPath(); ctx.ellipse(cx, 960, 330, 80, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    const [c1, c2, ac] = FEST_BG[o.fk] || (o.kind === 'week' ? ['#6B1238', '#2A0718', '#F4C46B'] : FEST_BG.fest);
    const bg = ctx.createRadialGradient(cx, 700, 60, cx, 800, 1300); bg.addColorStop(0, c1); bg.addColorStop(1, c2); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(cx, 700);
    for (let ring = 0; ring < 3; ring++) { const n = 12 + ring * 6, R = 200 + ring * 150; ctx.globalAlpha = 0.18 - ring * 0.04; ctx.fillStyle = ac;
      for (let i = 0; i < n; i++) { ctx.rotate((Math.PI * 2) / n); ctx.beginPath(); ctx.ellipse(0, -R, 34 + ring * 10, 110 + ring * 30, 0, 0, Math.PI * 2); ctx.fill(); } }
    ctx.globalAlpha = 0.9; ctx.fillStyle = ac; ctx.beginPath(); ctx.arc(0, 0, 120, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(0, 0, 92, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    for (let i = 0; i < 70; i++) { ctx.globalAlpha = 0.2 + rnd() * 0.6; ctx.fillStyle = ac; ctx.beginPath(); ctx.arc(rnd() * W, rnd() * H * 0.62, 2 + rnd() * 5, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 5; i++) { const x = 140 + i * 200, y = 1040; // दीये (बड़ी लाइन से ऊपर)
      ctx.fillStyle = '#B4541C'; ctx.beginPath(); ctx.ellipse(x, y, 62, 26, 0, 0, Math.PI); ctx.fill();
      const fl = ctx.createRadialGradient(x, y - 40, 2, x, y - 40, 60); fl.addColorStop(0, 'rgba(255,240,180,.95)'); fl.addColorStop(1, 'rgba(255,170,60,0)'); ctx.fillStyle = fl; ctx.beginPath(); ctx.arc(x, y - 40, 60, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFD45E'; ctx.beginPath(); ctx.ellipse(x, y - 30, 12, 26, 0, 0, Math.PI * 2); ctx.fill(); }
  }
}
/** अपनी फ़ोटो → 1080 चौड़ी JPEG (data URL), पोस्टर के लिए। */
export async function photoFromFile(file) {
  const im = await fileImg(file), k = Math.min(1, 1080 / im.width, 1920 / im.height), cv = document.createElement('canvas');
  cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
  cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/jpeg', 0.82);
}

/** फ़ाइल शेयर (WhatsApp वगैरह); न हो सके तो डाउनलोड। */
export async function shareFile(blob, name, title, text) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    // text = फ़ोटो के साथ जाने वाला संदेश (WhatsApp में फ़ोटो के नीचे caption बनकर जाता है)
    const data = text && navigator.canShare({ files: [file], text }) ? { files: [file], title, text } : { files: [file], title };
    try { await navigator.share(data); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'download';
}
