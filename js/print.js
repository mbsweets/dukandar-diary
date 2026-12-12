// ब्लूटूथ थर्मल प्रिंटर (58mm = 384 बिंदु, 80mm = 576 बिंदु)। Android के Chrome में Web Bluetooth से।
// हिंदी के लिए पूरा बिल फ़ोटो (raster, ESC/POS "GS v 0") की तरह छपता है — प्रिंटर में हिंदी फ़ॉन्ट की ज़रूरत नहीं।
// कुछ सस्ते प्रिंटर सिर्फ़ "Classic Bluetooth" वाले होते हैं — वे ब्राउज़र से नहीं जुड़ते; उनके लिए फ़ोटो शेयर करके RawBT जैसे ऐप से छापें।
const SVCS = ['000018f0-0000-1000-8000-00805f9b34fb', 'e7810a71-73ae-499d-8c15-faa9aef0c3f2', '49535343-fe7d-4ae5-8fa9-9fafd205e455', '0000ff00-0000-1000-8000-00805f9b34fb', '0000ffe0-0000-1000-8000-00805f9b34fb', '0000fee7-0000-1000-8000-00805f9b34fb'];
let DEV = null, CHR = null;
export const btOk = () => typeof navigator !== 'undefined' && !!navigator.bluetooth;
export const btName = () => (DEV && DEV.name) || '';

async function connect() {
  if (CHR && DEV && DEV.gatt.connected) return CHR;
  if (!DEV) DEV = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SVCS });
  const srv = await DEV.gatt.connect();
  for (const s of await srv.getPrimaryServices()) {
    for (const c of await s.getCharacteristics()) if (c.properties.writeWithoutResponse || c.properties.write) { CHR = c; return c; }
  }
  throw new Error('nochar');
}
export function forget() { try { if (DEV && DEV.gatt.connected) DEV.gatt.disconnect(); } catch (e) { /* कुछ नहीं */ } DEV = null; CHR = null; }

/** कैनवास → ESC/POS बाइट (काला/सफ़ेद, हल्का dithering) */
export function raster(src, dots) {
  const k = dots / src.width, h = Math.max(1, Math.round(src.height * k)), cv = document.createElement('canvas');
  cv.width = dots; cv.height = h;
  const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, dots, h); x.drawImage(src, 0, 0, dots, h);
  const px = x.getImageData(0, 0, dots, h).data, g = new Float32Array(dots * h);
  for (let i = 0; i < dots * h; i++) g[i] = px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114;
  const bw = Math.ceil(dots / 8), out = [0x1b, 0x40];
  for (let y0 = 0; y0 < h; y0 += 128) {                 // 128 लाइन के टुकड़ों में (प्रिंटर का बफ़र न भरे)
    const hh = Math.min(128, h - y0);
    out.push(0x1d, 0x76, 0x30, 0, bw & 255, bw >> 8, hh & 255, hh >> 8);
    for (let y = y0; y < y0 + hh; y++) for (let b = 0; b < bw; b++) {
      let v = 0;
      for (let bit = 0; bit < 8; bit++) {
        const xx = b * 8 + bit; if (xx >= dots) continue;
        const i = y * dots + xx, old = g[i], on = old < 150, err = old - (on ? 0 : 255);
        if (on) v |= 0x80 >> bit;
        if (xx + 1 < dots) g[i + 1] += (err * 7) / 16;
        if (y + 1 < h) { if (xx > 0) g[i + dots - 1] += (err * 3) / 16; g[i + dots] += (err * 5) / 16; if (xx + 1 < dots) g[i + dots + 1] += err / 16; }
      }
      out.push(v);
    }
  }
  out.push(0x1b, 0x64, 4, 0x1d, 0x56, 0x42, 0);           // 4 लाइन आगे + कटर (हो तो)
  return new Uint8Array(out);
}
export async function printBlob(blob, mm) {
  const bmp = await createImageBitmap(blob), cv = document.createElement('canvas');
  cv.width = bmp.width; cv.height = bmp.height; cv.getContext('2d').drawImage(bmp, 0, 0);
  const data = raster(cv, mm === '80' ? 576 : 384), c = await connect();
  for (let i = 0; i < data.length; i += 180) {
    const part = data.slice(i, i + 180);
    if (c.properties.writeWithoutResponse) await c.writeValueWithoutResponse(part); else await c.writeValue(part);
    if (i % 3600 === 0) await new Promise((r) => setTimeout(r, 20));
  }
}

/** किचन की पर्ची (KOT) — बड़े अक्षर, सिर्फ़ सामान और मात्रा */
export function kotCanvas({ table, no, lines, at, note, shop }) {
  const W = 576, rowH = 70, H = 260 + lines.length * rowH + (note ? 70 : 0), cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#000'; x.textBaseline = 'alphabetic';
  const f = (w, s) => { x.font = `${w} ${s}px Mukta, sans-serif`; };
  f(800, 44); x.textAlign = 'center'; x.fillText(`KOT #${no} · ${table ? 'टेबल ' + table : 'काउंटर'}`, W / 2, 60);
  f(400, 26); x.fillText(`${shop || ''} · ${new Date(at).toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit' })}`, W / 2, 100);
  x.fillRect(20, 122, W - 40, 4);
  let y = 180; x.textAlign = 'left';
  for (const l of lines) { f(700, 40); x.fillText(l.name.slice(0, 22), 24, y); x.textAlign = 'right'; f(800, 44); x.fillText('× ' + l.qty, W - 24, y); x.textAlign = 'left'; y += rowH; }
  if (note) { f(600, 30); x.fillText('नोट: ' + note.slice(0, 34), 24, y); y += 70; }
  x.fillRect(20, y - 30, W - 40, 3);
  return cv;
}
export const canvasBlob = (cv) => new Promise((res) => cv.toBlob(res, 'image/png'));
/** सादी सूची वाली पर्ची (लोडिंग शीट जैसी): rows = [[बायाँ, दायाँ, मोटा?]] */
export function listCanvas({ title, sub, rows }) {
  const W = 576, rowH = 46, H = 170 + rows.length * rowH, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#000'; x.textBaseline = 'alphabetic';
  const f = (w, s) => { x.font = `${w} ${s}px Mukta, sans-serif`; };
  f(800, 40); x.textAlign = 'center'; x.fillText(String(title || '').slice(0, 26), W / 2, 56);
  f(400, 26); x.fillText(String(sub || '').slice(0, 40), W / 2, 96);
  x.fillRect(20, 116, W - 40, 4);
  let y = 166;
  for (const [l, r, b] of rows) {
    x.textAlign = 'left'; f(b ? 800 : 500, b ? 34 : 30); x.fillText(String(l || '').slice(0, r ? 24 : 34), 24, y);
    if (r) { x.textAlign = 'right'; f(800, 32); x.fillText(String(r), W - 24, y); }
    y += rowH;
  }
  return cv;
}
