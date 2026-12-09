// लोगो मेकर v2: दुकान का पूरा नाम + छोटी लाइन + कैटेगरी का निशान, 12 लेआउट × 10 रंग, 3D जैसा असर।
// सब फ़ोन में ही canvas पर बनता है — इंटरनेट/चाबी नहीं चाहिए।
const HEAD = "Baloo, 'Baloo 2', Mukta, 'Noto Sans Devanagari', sans-serif";
const BODY = "Mukta, 'Noto Sans Devanagari', sans-serif";

export const PALS = [
  { id: 'maroon', a: '#8E2626', b: '#5A1419', ac: '#F4C46B', ink: '#FFF4DC', side: '#3A0B0E' },
  { id: 'royal', a: '#2A55A8', b: '#14306A', ac: '#F4C46B', ink: '#FFFFFF', side: '#0B1C40' },
  { id: 'emerald', a: '#1E8A52', b: '#0F5130', ac: '#F4D27A', ink: '#FFFFFF', side: '#08301C' },
  { id: 'saffron', a: '#F08A24', b: '#C2410C', ac: '#FFF1C2', ink: '#FFFFFF', side: '#7A2A06' },
  { id: 'purple', a: '#7C3AED', b: '#4C1D95', ac: '#F4C46B', ink: '#FFFFFF', side: '#2A0E57' },
  { id: 'black', a: '#3A3A3F', b: '#111114', ac: '#E9C46A', ink: '#F7E7B4', side: '#000000' },
  { id: 'pink', a: '#E8457A', b: '#A3174A', ac: '#FFE08A', ink: '#FFFFFF', side: '#5E0B2A' },
  { id: 'teal', a: '#14A3A0', b: '#0B6563', ac: '#FFB547', ink: '#FFFFFF', side: '#053B3A' },
  { id: 'red', a: '#E53935', b: '#9E1B18', ac: '#FFD54F', ink: '#FFFFFF', side: '#5A0C0A' },
  { id: 'brown', a: '#8D5A35', b: '#5B3518', ac: '#F6D7A7', ink: '#FFF6E6', side: '#2E1A0A' }
];
export const LAYOUTS = ['badge', 'shield', 'board', 'awning', 'seal', 'ribbon', 'hex', 'tile', 'emblem', 'monogram', 'diamond', 'arch'];
export const ICON_FOR = { sweets: 'sweets', kirana: 'basket', restaurant: 'plate', dairy: 'milk', bakery: 'cake', veg: 'leaf', medical: 'cross', cloth: 'shirt', hardware: 'wrench', mobile: 'phone', dist: 'truck', other: 'shop' };

const font = (ctx, w, px, head = true) => { ctx.font = `${w} ${px}px ${head ? HEAD : BODY}`; };
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function poly(ctx, pts) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
const ngon = (cx, cy, r, n, rot = 0) => [...Array(n)].map((_, i) => [cx + r * Math.cos(rot + (i * 2 * Math.PI) / n), cy + r * Math.sin(rot + (i * 2 * Math.PI) / n)]);
function grad(ctx, y0, y1, c0, c1) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, c0); g.addColorStop(1, c1); return g; }
/** 3D जैसी भराई: ऊपर रोशनी, नीचे गहरा, नीचे-दाएँ परछाईं */
function fill3d(ctx, P, path, y0, y1, shadow = true) {
  ctx.save();
  if (shadow) { ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 10; }
  path(); ctx.fillStyle = grad(ctx, y0, y1, P.a, P.b); ctx.fill(); ctx.restore();
  ctx.save(); path(); ctx.clip(); ctx.globalAlpha = 0.22; ctx.fillStyle = '#FFFFFF';
  ctx.beginPath(); ctx.ellipse((ctx.canvas.width) / 2, y0 + (y1 - y0) * 0.18, ctx.canvas.width * 0.42, (y1 - y0) * 0.26, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
function ring(ctx, path, color, w) { ctx.save(); path(); ctx.lineWidth = w; const g = grad(ctx, 0, ctx.canvas.height, '#FFF3C4', color); ctx.strokeStyle = g; ctx.stroke(); ctx.restore(); }

/** नाम को 1-2 लाइन में फ़िट करो */
function fitLines(ctx, s, maxW, maxPx, minPx, weight = 800) {
  const words = String(s).trim().split(/\s+/);
  for (let px = maxPx; px >= minPx; px -= 2) {
    font(ctx, weight, px);
    if (ctx.measureText(s).width <= maxW) return { lines: [s], px };
    if (words.length > 1) {
      let best = null;
      for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(' '), b = words.slice(i).join(' '), w = Math.max(ctx.measureText(a).width, ctx.measureText(b).width); if (w <= maxW && (!best || w < best.w)) best = { w, lines: [a, b] }; }
      if (best) return { lines: best.lines, px };
    }
  }
  font(ctx, weight, minPx); return { lines: [s], px: minPx, squeeze: true };
}
/** 3D उभरे अक्षर */
function text3d(ctx, s, x, y, px, face, side, maxW, stroke, flat) {
  font(ctx, 800, px); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const w = ctx.measureText(s).width, k = maxW && w > maxW ? maxW / w : 1;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, 1);
  const d = Math.max(2, Math.round(px * 0.07));
  ctx.fillStyle = side; for (let i = d; i > 0; i--) ctx.fillText(s, i * 0.5, i);
  ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = px * 0.12;
  ctx.fillStyle = flat ? face : grad(ctx, -px * 0.85, 0, '#FFFFFF', face); ctx.fillText(s, 0, 0);
  ctx.shadowBlur = 0;
  if (stroke) { ctx.lineWidth = Math.max(1.5, px * 0.035); ctx.strokeStyle = stroke; ctx.strokeText(s, 0, 0); ctx.fillStyle = grad(ctx, -px * 0.85, 0, '#FFFFFF', face); ctx.fillText(s, 0, 0); }
  ctx.restore();
}
function nameBlock(ctx, o, cx, cy, maxW, maxPx, face, side, stroke, flat) {
  const f = fitLines(ctx, o.name, maxW, maxPx, Math.max(14, Math.round(maxPx * 0.38)));
  const lh = f.px * 1.08, top = cy - ((f.lines.length - 1) * lh) / 2;
  f.lines.forEach((l, i) => text3d(ctx, l, cx, top + i * lh + f.px * 0.36, f.px, face, side, maxW, stroke, flat));
  return top + (f.lines.length - 1) * lh + f.px * 0.36;
}
function tagLine(ctx, s, cx, y, maxW, px, color) {
  if (!s) return; font(ctx, 600, px, false); ctx.textAlign = 'center'; ctx.fillStyle = color;
  let t = s; while (t.length > 3 && ctx.measureText(t).width > maxW) t = t.slice(0, -2);
  ctx.fillText(t === s ? s : t + '…', cx, y);
}

// ---------- निशान (कैटेगरी के हिसाब से) ----------
export function drawIcon(ctx, kind, cx, cy, s, c, c2) {
  ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = c; ctx.strokeStyle = c; ctx.lineWidth = s * 0.08; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const dot = (x, y, r, col) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = col || c; ctx.fill(); };
  if (kind === 'sweets') {
    ctx.beginPath(); ctx.ellipse(0, s * 0.32, s * 0.48, s * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    for (const [x, y] of [[-s * 0.22, s * 0.12], [s * 0.22, s * 0.12], [0, -s * 0.16]]) { dot(x, y, s * 0.2); ctx.fillStyle = c2; for (const [a, b] of [[-0.06, -0.05], [0.05, 0.02], [-0.02, 0.07]]) dot(x + a * s, y + b * s, s * 0.025, c2); ctx.fillStyle = c; }
  } else if (kind === 'basket') {
    ctx.beginPath(); ctx.arc(0, -s * 0.05, s * 0.3, Math.PI, 0); ctx.stroke();
    poly(ctx, [[-s * 0.48, -s * 0.05], [s * 0.48, -s * 0.05], [s * 0.36, s * 0.42], [-s * 0.36, s * 0.42]]); ctx.fill();
    ctx.strokeStyle = c2; ctx.lineWidth = s * 0.05; for (const x of [-0.18, 0, 0.18]) { ctx.beginPath(); ctx.moveTo(x * s, s * 0.05); ctx.lineTo(x * s * 0.85, s * 0.34); ctx.stroke(); }
  } else if (kind === 'milk') {
    rr(ctx, -s * 0.3, -s * 0.12, s * 0.6, s * 0.56, s * 0.12); ctx.fill(); rr(ctx, -s * 0.16, -s * 0.42, s * 0.32, s * 0.32, s * 0.06); ctx.fill();
    rr(ctx, -s * 0.2, -s * 0.5, s * 0.4, s * 0.1, s * 0.04); ctx.fill(); ctx.fillStyle = c2; rr(ctx, -s * 0.22, s * 0.06, s * 0.44, s * 0.16, s * 0.05); ctx.fill();
  } else if (kind === 'cake') {
    rr(ctx, -s * 0.44, s * 0.08, s * 0.88, s * 0.34, s * 0.06); ctx.fill(); rr(ctx, -s * 0.3, -s * 0.18, s * 0.6, s * 0.28, s * 0.06); ctx.fill();
    ctx.fillStyle = c2; rr(ctx, -s * 0.04, -s * 0.42, s * 0.08, s * 0.22, s * 0.03); ctx.fill(); dot(0, -s * 0.47, s * 0.06, c2);
  } else if (kind === 'plate') {
    ctx.beginPath(); ctx.arc(0, 0, s * 0.36, 0, Math.PI * 2); ctx.fill(); dot(0, 0, s * 0.24, c2); dot(0, 0, s * 0.18, c);
    ctx.lineWidth = s * 0.07; ctx.beginPath(); ctx.moveTo(-s * 0.5, -s * 0.36); ctx.lineTo(-s * 0.5, s * 0.4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(s * 0.5, -s * 0.36); ctx.lineTo(s * 0.5, s * 0.4); ctx.stroke();
  } else if (kind === 'cross') {
    rr(ctx, -s * 0.14, -s * 0.44, s * 0.28, s * 0.88, s * 0.06); ctx.fill(); rr(ctx, -s * 0.44, -s * 0.14, s * 0.88, s * 0.28, s * 0.06); ctx.fill();
  } else if (kind === 'shirt') {
    poly(ctx, [[-s * 0.16, -s * 0.42], [-s * 0.48, -s * 0.24], [-s * 0.36, 0], [-s * 0.26, -s * 0.06], [-s * 0.26, s * 0.44], [s * 0.26, s * 0.44], [s * 0.26, -s * 0.06], [s * 0.36, 0], [s * 0.48, -s * 0.24], [s * 0.16, -s * 0.42], [0, -s * 0.3]]); ctx.fill();
  } else if (kind === 'wrench') {
    ctx.rotate(-Math.PI / 4); rr(ctx, -s * 0.08, -s * 0.2, s * 0.16, s * 0.62, s * 0.08); ctx.fill(); dot(0, -s * 0.28, s * 0.18); dot(0, -s * 0.34, s * 0.08, c2);
  } else if (kind === 'phone') {
    rr(ctx, -s * 0.24, -s * 0.44, s * 0.48, s * 0.88, s * 0.08); ctx.fill(); ctx.fillStyle = c2; rr(ctx, -s * 0.18, -s * 0.34, s * 0.36, s * 0.62, s * 0.03); ctx.fill(); dot(0, s * 0.36, s * 0.035, c2);
  } else if (kind === 'leaf') {
    ctx.beginPath(); ctx.moveTo(-s * 0.4, s * 0.4); ctx.quadraticCurveTo(-s * 0.4, -s * 0.4, s * 0.42, -s * 0.42); ctx.quadraticCurveTo(s * 0.4, s * 0.38, -s * 0.4, s * 0.4); ctx.fill();
    ctx.strokeStyle = c2; ctx.lineWidth = s * 0.04; ctx.beginPath(); ctx.moveTo(-s * 0.36, s * 0.36); ctx.lineTo(s * 0.3, -s * 0.3); ctx.stroke();
  } else if (kind === 'truck') {
    rr(ctx, -s * 0.48, -s * 0.24, s * 0.56, s * 0.44, s * 0.04); ctx.fill(); poly(ctx, [[s * 0.1, -s * 0.1], [s * 0.34, -s * 0.1], [s * 0.48, s * 0.06], [s * 0.48, s * 0.2], [s * 0.1, s * 0.2]]); ctx.fill();
    dot(-s * 0.28, s * 0.26, s * 0.11); dot(s * 0.3, s * 0.26, s * 0.11); dot(-s * 0.28, s * 0.26, s * 0.05, c2); dot(s * 0.3, s * 0.26, s * 0.05, c2);
  } else {
    const n = 5, w = s * 0.96 / n; for (let i = 0; i < n; i++) { ctx.fillStyle = i % 2 ? c2 : c; ctx.fillRect(-s * 0.48 + i * w, -s * 0.44, w + 0.5, s * 0.18); dot(-s * 0.48 + i * w + w / 2, -s * 0.26, w / 2, i % 2 ? c2 : c); }
    ctx.fillStyle = c; rr(ctx, -s * 0.38, -s * 0.12, s * 0.76, s * 0.56, s * 0.04); ctx.fill(); ctx.fillStyle = c2; rr(ctx, -s * 0.12, s * 0.08, s * 0.24, s * 0.36, s * 0.03); ctx.fill();
  }
  ctx.restore();
}

/** एक लोगो: o = { name, tag, layout, pal, icon, letters } */
export function drawLogo2(cv, o) {
  const ctx = cv.getContext('2d'), S = cv.width, c = S / 2, P = PALS.find((p) => p.id === o.pal) || PALS[0];
  ctx.clearRect(0, 0, S, S); ctx.save(); ctx.scale(S / 512, S / 512);
  const W = 512, C = 256, icon = o.icon || 'shop';
  const ico = (x, y, s, col = P.ac, col2 = P.b) => drawIcon(ctx, icon, x, y, s, col, col2);
  const L = o.layout;
  if (L === 'badge' || L === 'seal') {
    const path = () => { ctx.beginPath(); ctx.arc(C, C, 236, 0, Math.PI * 2); };
    fill3d(ctx, P, path, 20, 492); ring(ctx, () => { ctx.beginPath(); ctx.arc(C, C, 220, 0, Math.PI * 2); }, P.ac, 10);
    if (L === 'seal') { ctx.save(); ctx.strokeStyle = P.ac; ctx.lineWidth = 3; ctx.setLineDash([3, 9]); ctx.beginPath(); ctx.arc(C, C, 200, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); for (const a of [-0.5, 0.5]) { ctx.save(); ctx.translate(C + Math.sin(a) * 170, C - Math.cos(a) * 170 + 18); ctx.fillStyle = P.ac; poly(ctx, ngon(0, 0, 13, 5, -Math.PI / 2).flatMap((p, i) => [p, ngon(0, 0, 5.5, 5, -Math.PI / 2 + Math.PI / 5)[i]])); ctx.fill(); ctx.restore(); } }
    ico(C, 150, 120);
    nameBlock(ctx, o, C, 300, 360, 70, P.ink, P.side, null);
    tagLine(ctx, o.tag, C, 410, 300, 26, P.ac);
  } else if (L === 'shield') {
    const path = () => { ctx.beginPath(); ctx.moveTo(C, 18); ctx.lineTo(470, 80); ctx.quadraticCurveTo(470, 380, C, 496); ctx.quadraticCurveTo(42, 380, 42, 80); ctx.closePath(); };
    fill3d(ctx, P, path, 18, 496); ring(ctx, path, P.ac, 12);
    ico(C, 140, 120);
    nameBlock(ctx, o, C, 290, 330, 66, P.ink, P.side, null);
    tagLine(ctx, o.tag, C, 395, 260, 24, P.ac);
  } else if (L === 'board' || L === 'awning') {
    if (L === 'awning') {
      const n = 6, w = 440 / n;
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6;
      for (let i = 0; i < n; i++) { ctx.fillStyle = i % 2 ? '#FFFFFF' : P.a; ctx.fillRect(36 + i * w, 40, w + 0.5, 70); ctx.beginPath(); ctx.arc(36 + i * w + w / 2, 110, w / 2, 0, Math.PI); ctx.fill(); }
      ctx.restore(); ctx.fillStyle = P.b; rr(ctx, 26, 26, 460, 22, 10); ctx.fill();
    }
    const y0 = L === 'awning' ? 170 : 90, h = L === 'awning' ? 250 : 330;
    const path = () => rr(ctx, 30, y0, 452, h, 34);
    fill3d(ctx, P, path, y0, y0 + h); ring(ctx, () => rr(ctx, 46, y0 + 16, 420, h - 32, 24), P.ac, 7);
    if (L === 'board') { ctx.strokeStyle = P.b; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(120, y0); ctx.lineTo(C, 30); ctx.lineTo(392, y0); ctx.stroke(); ctx.fillStyle = P.ac; ctx.beginPath(); ctx.arc(C, 30, 14, 0, Math.PI * 2); ctx.fill(); ico(C, y0 + 70, 86); }
    const nb = nameBlock(ctx, o, C, L === 'board' ? y0 + 190 : y0 + 105, 400, 72, P.ink, P.side, null);
    tagLine(ctx, o.tag, C, Math.min(y0 + h - 26, nb + 44), 380, 26, P.ac);
    if (L === 'awning') ico(C, 462, 64, P.a, P.ac);
  } else if (L === 'ribbon') {
    const path = () => { ctx.beginPath(); ctx.arc(C, 210, 180, 0, Math.PI * 2); };
    fill3d(ctx, P, path, 30, 390); ring(ctx, () => { ctx.beginPath(); ctx.arc(C, 210, 166, 0, Math.PI * 2); }, P.ac, 8);
    ico(C, 190, 150);
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 8;
    ctx.fillStyle = P.b; poly(ctx, [[10, 330], [70, 330], [70, 440], [10, 440], [40, 385]]); ctx.fill(); poly(ctx, [[502, 330], [442, 330], [442, 440], [502, 440], [472, 385]]); ctx.fill();
    ctx.fillStyle = grad(ctx, 320, 450, P.ac, '#C9932F'); rr(ctx, 50, 318, 412, 112, 18); ctx.fill(); ctx.restore();
    nameBlock(ctx, o, C, 372, 370, 58, P.side, 'rgba(255,255,255,.45)', null, true);
    tagLine(ctx, o.tag, C, 482, 400, 26, P.b);
  } else if (L === 'hex' || L === 'diamond') {
    const pts = L === 'hex' ? ngon(C, C, 240, 6, Math.PI / 6) : [[C, 10], [502, C], [C, 502], [10, C]];
    const path = () => poly(ctx, pts);
    fill3d(ctx, P, path, 10, 502); ring(ctx, () => poly(ctx, L === 'hex' ? ngon(C, C, 222, 6, Math.PI / 6) : [[C, 34], [478, C], [C, 478], [34, C]]), P.ac, 9);
    ico(C, L === 'hex' ? 150 : 165, L === 'hex' ? 110 : 90);
    nameBlock(ctx, o, C, L === 'hex' ? 292 : 285, L === 'hex' ? 330 : 270, L === 'hex' ? 64 : 52, P.ink, P.side, null);
    tagLine(ctx, o.tag, C, L === 'hex' ? 392 : 365, L === 'hex' ? 280 : 200, 24, P.ac);
  } else if (L === 'tile' || L === 'monogram') {
    const path = () => rr(ctx, 16, 16, 480, 480, 110);
    fill3d(ctx, P, path, 16, 496);
    if (L === 'monogram') {
      const m = o.letters || o.name.trim().slice(0, 1);
      ctx.save(); ctx.globalAlpha = 0.16; font(ctx, 800, 360); ctx.textAlign = 'center'; ctx.fillStyle = '#FFFFFF'; ctx.fillText(m, C, 390); ctx.restore();
      text3d(ctx, m, C, 250, 190, P.ac, P.side, 380, null);
      nameBlock(ctx, o, C, 345, 410, 52, P.ink, P.side, null);
      tagLine(ctx, o.tag, C, 440, 380, 24, P.ac);
    } else {
      ico(C, 140, 130);
      ctx.fillStyle = P.ac; rr(ctx, 150, 232, 212, 8, 4); ctx.fill();
      nameBlock(ctx, o, C, 320, 420, 70, P.ink, P.side, null);
      tagLine(ctx, o.tag, C, 430, 400, 26, P.ac);
    }
  } else if (L === 'arch') {
    const path = () => { ctx.beginPath(); ctx.moveTo(40, 496); ctx.lineTo(40, 220); ctx.arc(C, 220, 216, Math.PI, 0); ctx.lineTo(472, 496); ctx.closePath(); };
    fill3d(ctx, P, path, 4, 496); ring(ctx, () => { ctx.beginPath(); ctx.moveTo(58, 480); ctx.lineTo(58, 220); ctx.arc(C, 220, 198, Math.PI, 0); ctx.lineTo(454, 480); }, P.ac, 7);
    ico(C, 150, 120);
    nameBlock(ctx, o, C, 310, 370, 66, P.ink, P.side, null);
    tagLine(ctx, o.tag, C, 420, 340, 26, P.ac);
  } else {
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8; ctx.beginPath(); ctx.arc(C, 170, 140, 0, Math.PI * 2); ctx.fillStyle = grad(ctx, 30, 310, P.a, P.b); ctx.fill(); ctx.restore();
    ring(ctx, () => { ctx.beginPath(); ctx.arc(C, 170, 128, 0, Math.PI * 2); }, P.ac, 7);
    ico(C, 170, 140);
    nameBlock(ctx, o, C, 382, 470, 74, P.b, P.ac, null, true);
    tagLine(ctx, o.tag, C, 482, 440, 28, P.b);
  }
  ctx.restore();
}

/** n विकल्प: page बढ़ाओ तो नए मेल */
export function variants(o, page = 0, n = 20) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const k = page * n + i;
    out.push({ ...o, layout: LAYOUTS[(k * 5 + page) % LAYOUTS.length], pal: PALS[(k * 3 + Math.floor(k / LAYOUTS.length)) % PALS.length].id });
  }
  return out;
}
