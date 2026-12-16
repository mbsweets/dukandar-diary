// बिल की फ़ोटो → स्टॉक / सप्लायर का माल / ग्राहक का उधार।
// दो हिस्से: (1) शुद्ध फ़ंक्शन (इकाई बदलना, नाम मिलाना, AI का जवाब जाँचना) — टेस्ट आसान
//            (2) फ़ोटो साफ़ करना (canvas): किनारे काटना, घुमाना, रोशनी बराबर, लिखावट गहरी और तीखी, ज़ूम वाले टुकड़े

// ---------- (1) शुद्ध फ़ंक्शन ----------
const r3 = (x) => Math.round(x * 1000) / 1000;
const num = (v) => { const n = Number(String(v ?? '').replace(/,/g, '').replace(/[^\d.\-]/g, '')); return Number.isFinite(n) ? n : 0; };

/** बिल पर लिखी इकाई → ऐप की इकाई ('kg' | 'ग्राम' | 'लीटर' | 'ml' | 'पीस' | 'दर्जन' | '') */
export function normUnit(u) {
  const s = String(u || '').trim().toLowerCase().replace(/\./g, '');
  if (!s) return '';
  if (/^(kg|kgs|kilo|किलो|कि\s?ग्रा|किग्रा|केजी)/.test(s)) return 'kg';
  if (/^(g|gm|gms|gram|grams|ग्राम|ग्रा)$/.test(s)) return 'ग्राम';
  if (/^(l|lt|ltr|ltrs|litre|liter|लीटर|ली)$/.test(s)) return 'लीटर';
  if (/^(ml|मिली|एमएल)$/.test(s)) return 'ml';
  if (/^(dz|doz|dozen|दर्जन)$/.test(s)) return 'दर्जन';
  if (/^(pc|pcs|piece|pieces|nos|no|n|नग|पीस|pkt|pkts|packet|पैकेट|box|डिब्बा|bottle|बोतल|unit|units)$/.test(s)) return 'पीस';
  return '';
}
const KIND = (u) => (u === 'kg' || u === 'ग्राम' ? 'g' : u === 'लीटर' || u === 'ml' ? 'ml' : u === 'पीस' || u === 'दर्जन' ? 'pc' : '');
const BASE = (u) => (u === 'kg' || u === 'लीटर' ? 1000 : u === 'दर्जन' ? 12 : 1);

/** बिल की मात्रा को सामान की इकाई में: 2 kg → 2000 (ग्राम वाले सामान में)। इकाई न मिले तो ok: false (मात्रा वैसी ही) */
export function convQty(qty, billUnit, itemUnit) {
  const q = num(qty), bu = normUnit(billUnit) || '', iu = itemUnit || 'पीस';
  if (!bu) return { q: r3(q), ok: true, same: true }; // बिल पर इकाई नहीं — सामान वाली मान लो
  if (bu === iu) return { q: r3(q), ok: true, same: true };
  const a = KIND(bu), b = KIND(iu);
  if (!a || !b || a !== b) return { q: r3(q), ok: false };
  return { q: r3((q * BASE(bu)) / BASE(iu)), ok: true };
}

/** नाम की तुलना के लिए साफ़: छोटे अक्षर, मात्रा/वज़न हटाओ, नुक़्ता और चंद्रबिंदु बराबर */
export function normName(s) {
  return String(s || '').toLowerCase()
    .replace(/[़ँ]/g, '').replace(/ं/g, 'न')
    .replace(/\d+(\.\d+)?\s*(kg|g|gm|ml|l|ltr|किलो|ग्राम|लीटर)\b/g, ' ')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
}
function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length; if (!m || !n) return m || n;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
/** दो नाम कितने मिलते हैं: 0 से 1 */
export function nameScore(a, b) {
  const x = normName(a), y = normName(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  const wx = x.split(' '), wy = y.split(' '), [sm, bg] = wx.length <= wy.length ? [wx, new Set(wy)] : [wy, new Set(wx)];
  const common = sm.filter((w) => w.length > 1 && bg.has(w)).length;
  if (common && common === sm.length) return 0.75 + 0.2 * (sm.length / bg.size); // छोटे नाम के सारे शब्द बड़े में ("आटा" ↔ "आटा आशीर्वाद")
  if (x.includes(y) || y.includes(x)) return 0.85 * Math.min(x.length, y.length) / Math.max(x.length, y.length) + 0.1;
  const byWord = common / Math.max(wx.length, wy.length);
  const byChar = 1 - lev(x, y) / Math.max(x.length, y.length);
  return Math.max(byWord * 0.9, byChar);
}
/** सूची में सबसे मिलता नाम (कम से कम min अंक) — { x, s } या null */
export function bestMatch(name, list, key = (x) => x.name, min = 0.72) {
  let best = null;
  for (const x of list) { const s = nameScore(name, key(x)); if (s >= min && (!best || s > best.s)) best = { x, s }; }
  return best;
}
/** मिलते नामों की क्रम से सूची (ड्रॉपडाउन के लिए) */
export function rankByName(name, list, key = (x) => x.name) {
  return list.map((x) => ({ x, s: nameScore(name, key(x)) })).sort((a, b) => b.s - a.s).map((r) => r.x);
}

const FIELDS = ['name', 'qty', 'rate', 'amt'];
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
/** AI का जवाब → साफ़ बिल। हर लाइन में mismatch (मात्रा × रेट ≠ रकम) और शक वाले खाने अलग से। */
export function cleanBill(raw, today = '') {
  const r = raw && typeof raw === 'object' ? raw : {};
  const lines = (Array.isArray(r.lines) ? r.lines : []).slice(0, 80).map((l) => {
    const name = String((l && l.name) || '').trim().slice(0, 60);
    let qty = num(l && l.qty), rate = num(l && l.rate), amt = num(l && l.amt);
    const uns = new Set((Array.isArray(l && l.unsure) ? l.unsure : []).filter((f) => FIELDS.includes(f)));
    if (!amt && qty && rate) amt = r3(qty * rate);
    if (!rate && qty && amt) rate = r3(amt / qty);
    if (!qty && rate && amt) qty = r3(amt / rate);
    if (!qty && amt && !rate) qty = 1, rate = amt;
    const off = qty && rate && amt ? Math.abs(qty * rate - amt) > Math.max(1, amt * 0.02) : false;
    if (off) { uns.add('amt'); uns.add('qty'); uns.add('rate'); }
    return { name, qty: r3(qty), unit: normUnit(l && l.unit) || String((l && l.unit) || '').trim().slice(0, 12), rate: r3(rate), amt: r3(amt), uns: [...uns], off };
  }).filter((l) => l.name || l.amt > 0);
  const sum = r3(lines.reduce((t, l) => t + l.amt, 0));
  let total = num(r.total), paid = Math.max(0, num(r.paid));
  if (!total) total = sum;
  if (paid > total) paid = total;
  const date = isDate(r.date) && (!today || r.date <= today) ? r.date : '';
  const uns = new Set((Array.isArray(r.unsure) ? r.unsure : []).filter((f) => ['party', 'date', 'total', 'paid'].includes(f)));
  if (r.date && !date) uns.add('date');
  return {
    kind: r.kind === 'cust' ? 'cust' : r.kind === 'sup' ? 'sup' : '',
    party: String(r.party || '').trim().slice(0, 40), billNo: String(r.billNo || '').trim().slice(0, 20), date,
    lines, total: r3(total), paid: r3(paid), uns: [...uns], note: String(r.note || '').trim().slice(0, 120),
  };
}
/** जाँच: लाइनों का जोड़ बनाम कुल (रुपये में) */
export function billCheck(b) {
  const on = b.lines.filter((l) => l.on !== false);
  const sum = r3(on.reduce((t, l) => t + num(l.amt), 0)), total = num(b.total);
  return { sum, total, diff: r3(total - sum), ok: !on.length || Math.abs(total - sum) <= Math.max(1, total * 0.01) };
}
/** एक ही पार्टी, उसी दिन, उसी रकम का कोई रिकॉर्ड पहले से? */
export const isDup = (recs, { pid, field, amt, day, kind, dayOf }) => recs.some((x) => !x.del && x[field] === pid && x.kind === kind && x.amt === amt && dayOf(x.at) === day);
/** नोट: "आटा 10 kg, चीनी 5 kg …" (80 अक्षर तक) */
export const linesNote = (lines, max = 80) => {
  const s = lines.map((l) => `${l.name}${l.qty ? ' ' + l.qty + (l.unit ? ' ' + l.unit : '') : ''}`).join(', ');
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
};

// ---------- (2) फ़ोटो साफ़ करना (सिर्फ़ ब्राउज़र में) ----------
/** फ़ाइल → canvas (फ़ोन की दिशा सही, लंबी तरफ़ max px) */
export async function fileToCanvas(file, max = 2400) {
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) {
    const url = URL.createObjectURL(file);
    try { src = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; }); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
  const w = src.width || src.naturalWidth, h = src.height || src.naturalHeight, k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c;
}
const mkC = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
/** 90° घुमाना (rot = 0..3) */
export function rotate(c, rot) {
  rot = ((rot % 4) + 4) % 4; if (!rot) return c;
  const o = rot % 2 ? mkC(c.height, c.width) : mkC(c.width, c.height), x = o.getContext('2d');
  x.translate(o.width / 2, o.height / 2); x.rotate((rot * Math.PI) / 2); x.drawImage(c, -c.width / 2, -c.height / 2);
  return o;
}
export function cropTo(c, f) {
  if (!f) return c;
  const x = Math.round(f.x * c.width), y = Math.round(f.y * c.height), w = Math.round(f.w * c.width), h = Math.round(f.h * c.height);
  if (w < 40 || h < 40) return c;
  const o = mkC(w, h); o.getContext('2d').drawImage(c, x, y, w, h, 0, 0, w, h); return o;
}
/** काग़ज़ के किनारे ढूँढो (काग़ज़ आसपास से ज़्यादा उजला) → { x, y, w, h } (0-1) या null */
export function autoCrop(c) {
  const k = 240 / Math.max(c.width, c.height), s = mkC(c.width * k, c.height * k), x = s.getContext('2d', { willReadFrequently: true });
  x.drawImage(c, 0, 0, s.width, s.height);
  const d = x.getImageData(0, 0, s.width, s.height).data, W = s.width, H = s.height, L = new Uint8Array(W * H), hist = new Array(256).fill(0);
  for (let i = 0; i < W * H; i++) { const v = (d[i * 4] * 299 + d[i * 4 + 1] * 587 + d[i * 4 + 2] * 114) / 1000 | 0; L[i] = v; hist[v]++; }
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, th = 128; // Otsu
  for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = W * H - wB; if (!wF) break; sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; th = t; } }
  const rowOk = (y) => { let n = 0; for (let i = 0; i < W; i++) if (L[y * W + i] > th) n++; return n / W > 0.45; };
  const colOk = (i) => { let n = 0; for (let y = 0; y < H; y++) if (L[y * W + i] > th) n++; return n / H > 0.45; };
  let y0 = 0, y1 = H - 1, x0 = 0, x1 = W - 1;
  while (y0 < H && !rowOk(y0)) y0++; while (y1 > y0 && !rowOk(y1)) y1--;
  while (x0 < W && !colOk(x0)) x0++; while (x1 > x0 && !colOk(x1)) x1--;
  const area = ((x1 - x0 + 1) * (y1 - y0 + 1)) / (W * H);
  if (area < 0.3 || area > 0.94) return null; // पक्का नहीं — पूरी फ़ोटो रहने दो
  const p = 0.015;
  const fx = Math.max(0, x0 / W - p), fy = Math.max(0, y0 / H - p);
  return { x: fx, y: fy, w: Math.min(1 - fx, (x1 - x0 + 1) / W + 2 * p), h: Math.min(1 - fy, (y1 - y0 + 1) / H + 2 * p) };
}
/** रोशनी बराबर (छाया हटाओ) + कंट्रास्ट + लिखावट तीखी। रंग बने रहते हैं (नीली/लाल स्याही अलग दिखे) */
export function clean(c) {
  const W = c.width, H = c.height, x = c.getContext('2d', { willReadFrequently: true }), img = x.getImageData(0, 0, W, H), d = img.data;
  // 1) पृष्ठभूमि: छोटी फ़ोटो पर सबसे उजला पड़ोसी (स्याही हटे), फिर धुंधला
  const sw = Math.max(8, Math.round(W / 20)), sh = Math.max(8, Math.round(H / 20)), s = mkC(sw, sh), sx = s.getContext('2d', { willReadFrequently: true });
  sx.drawImage(c, 0, 0, sw, sh);
  const sd = sx.getImageData(0, 0, sw, sh).data; let bg = new Float32Array(sw * sh);
  for (let i = 0; i < sw * sh; i++) bg[i] = Math.max(sd[i * 4], sd[i * 4 + 1], sd[i * 4 + 2]);
  const pass = (src, f) => { const o = new Float32Array(sw * sh); for (let y = 0; y < sh; y++) for (let i = 0; i < sw; i++) { let a = f === 'max' ? 0 : 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = Math.min(sh - 1, Math.max(0, y + dy)), xx = Math.min(sw - 1, Math.max(0, i + dx)), v = src[yy * sw + xx]; if (f === 'max') a = Math.max(a, v); else { a += v; n++; } } o[y * sw + i] = f === 'max' ? a : a / n; } return o; };
  bg = pass(pass(bg, 'max'), 'max'); bg = pass(pass(bg, 'avg'), 'avg');
  const bgAt = (px, py) => { const fx = Math.min(sw - 1.001, Math.max(0, (px + 0.5) * sw / W - 0.5)), fy = Math.min(sh - 1.001, Math.max(0, (py + 0.5) * sh / H - 0.5)), x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0;
    const a = bg[y0 * sw + x0], b = bg[y0 * sw + x0 + 1], cc = bg[(y0 + 1) * sw + x0], dd = bg[(y0 + 1) * sw + x0 + 1];
    return Math.max(40, (a * (1 - ax) + b * ax) * (1 - ay) + (cc * (1 - ax) + dd * ax) * ay); };
  const hist = new Uint32Array(256);
  for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) {
    const p = (y * W + i) * 4, k = 255 / bgAt(i, y);
    const r = Math.min(255, d[p] * k), g = Math.min(255, d[p + 1] * k), b = Math.min(255, d[p + 2] * k);
    d[p] = r; d[p + 1] = g; d[p + 2] = b; hist[(r * 299 + g * 587 + b * 114) / 1000 | 0]++;
  }
  // 2) कंट्रास्ट: सबसे गहरे 1% को काला, उजले काग़ज़ को सफ़ेद; बीच का थोड़ा गहरा (हल्की पेंसिल/पेन उभरे)
  const N = W * H; let acc = 0, lo = 0, hi = 255;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= N * 0.01) { lo = v; break; } }
  acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= N * 0.3) { hi = v; break; } }
  if (hi - lo < 40) { lo = Math.max(0, hi - 40); }
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) { const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); lut[v] = 255 * Math.pow(t, 1.35); }
  for (let p = 0; p < d.length; p += 4) { d[p] = lut[d[p] | 0]; d[p + 1] = lut[d[p + 1] | 0]; d[p + 2] = lut[d[p + 2] | 0]; }
  // 3) तीखापन (unsharp, आधी ताक़त)
  const o = new Uint8ClampedArray(d.length);
  for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) {
    const p = (y * W + i) * 4, up = y > 0 ? p - W * 4 : p, dn = y < H - 1 ? p + W * 4 : p, lf = i > 0 ? p - 4 : p, rt = i < W - 1 ? p + 4 : p;
    for (let ch = 0; ch < 3; ch++) { const v = d[p + ch]; o[p + ch] = v + 0.5 * (4 * v - d[up + ch] - d[dn + ch] - d[lf + ch] - d[rt + ch]); }
    o[p + 3] = 255;
  }
  img.data.set(o); x.putImageData(img, 0, 0);
  return c;
}
export const toJpeg = (c, max, q) => { const k = Math.min(1, max / Math.max(c.width, c.height)), o = k < 1 ? mkC(c.width * k, c.height * k) : c; if (o !== c) o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); return o.toDataURL('image/jpeg', q); };
/** ज़ूम वाले टुकड़े: लंबे पन्ने के 3 आड़े टुकड़े (थोड़ा-थोड़ा ऊपर-नीचे मिले हुए), चौड़े के 2 खड़े — हर टुकड़ा बड़ा करके AI को */
export function zoomParts(c) {
  const tall = c.height >= c.width * 1.15, n = tall ? 3 : c.width >= c.height * 1.15 ? 2 : 2, ov = 0.08, out = [];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i / n - ov), b = Math.min(1, (i + 1) / n + ov);
    out.push(tall || c.height > c.width ? cropTo(c, { x: 0, y: a, w: 1, h: b - a }) : cropTo(c, { x: a, y: 0, w: b - a, h: 1 }));
  }
  return out;
}
/** तैयार: { view (स्क्रीन पर दिखाने को), ai: [पूरा पन्ना, ज़ूम टुकड़े…] (base64), keep (सेव होने वाली छोटी फ़ोटो) } */
export function prepare(src, { rot = 0, crop = null, auto = true, cleanOn = true } = {}) {
  let c = rotate(src, rot);
  const cr = crop || (auto ? autoCrop(c) : null);
  c = cropTo(c, cr);
  if (c === src) { const o = mkC(c.width, c.height); o.getContext('2d').drawImage(c, 0, 0); c = o; }
  if (cleanOn) clean(c);
  const b64 = (u) => u.split(',')[1];
  return {
    crop: cr, view: toJpeg(c, 1100, 0.8),
    ai: [b64(toJpeg(c, 2000, 0.86)), ...zoomParts(c).map((p) => b64(toJpeg(p, 1600, 0.86)))],
    keep: toJpeg(c, 1300, 0.66),
  };
}

// ---------- बिल की फ़ोटो फ़ोन में (अलग जगह — क्लाउड बैकअप में नहीं जाती, ताकि बैकअप हल्का रहे) ----------
const PDB = 'dd-photos';
let pdb = null; const pmem = new Map();
async function popen() {
  if (pdb) return pdb;
  try { pdb = await new Promise((res, rej) => { const r = indexedDB.open(PDB, 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('p')) r.result.createObjectStore('p', { keyPath: 'id' }); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); } catch (e) { pdb = null; }
  return pdb;
}
export async function photoPut(rec) {
  const db = await popen(); if (!db) { pmem.set(rec.id, rec); return; }
  await new Promise((res, rej) => { const t = db.transaction('p', 'readwrite'); t.objectStore('p').put(rec); t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
}
export async function photoGet(id) {
  const db = await popen(); if (!db) return pmem.get(id) || null;
  return new Promise((res) => { try { const q = db.transaction('p').objectStore('p').get(id); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); } catch (e) { res(null); } });
}
export async function photoDel(id) {
  const db = await popen(); if (!db) { pmem.delete(id); return; }
  await new Promise((res) => { try { const t = db.transaction('p', 'readwrite'); t.objectStore('p').delete(id); t.oncomplete = res; t.onerror = res; } catch (e) { res(); } });
}
