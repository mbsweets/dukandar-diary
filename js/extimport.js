// दूसरे ऐप (Khatabook / Vyapar / OkCredit…) की Excel या CSV से ग्राहक + पुराना बाकी
export function parseCSV(t) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === ',' || c === '\t' || c === ';') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some(Boolean));
}
async function inflate(u8) { const s = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw')); return new Uint8Array(await new Response(s).arrayBuffer()); }
export async function parseXLSX(buf) {
  const b = new Uint8Array(buf), dv = new DataView(buf), files = {}, dec = new TextDecoder();
  let e = b.length - 22; while (e > 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  let p = dv.getUint32(e + 16, true); const n = dv.getUint16(e + 10, true);
  for (let k = 0; k < n; k++) {
    const m = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    if (!/^xl\/(sharedStrings|worksheets\/sheet1)\.xml$/.test(name)) continue;
    const ds = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), raw = b.subarray(ds, ds + cs);
    files[name] = dec.decode(m === 8 ? await inflate(raw) : raw);
  }
  const un = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const ss = [...(files['xl/sharedStrings.xml'] || '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => un([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join('')));
  const rows = [];
  for (const r of (files['xl/worksheets/sheet1.xml'] || '').matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const row = [];
    for (const c of r[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const col = [...c[1]].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1, v = /<v>([\s\S]*?)<\/v>/.exec(c[3] || ''), is = /<t[^>]*>([\s\S]*?)<\/t>/.exec(c[3] || '');
      row[col] = / t="s"/.test(c[2]) ? ss[Number(v && v[1])] || '' : un(v ? v[1] : is ? is[1] : '');
    }
    rows.push([...row].map((x) => String(x ?? '').trim()));
  }
  return rows.filter((r) => r.some(Boolean));
}
const num = (s) => { const t = String(s || '').replace(/[₹,\s]|rs\.?|inr/gi, ''), neg = /^\(.*\)$|^-|cr$|dr$/i.test(t) && !/dr$/i.test(t) ? /^\(|^-/.test(t) : false, v = parseFloat(t.replace(/[()a-z-]/gi, '')); return Number.isFinite(v) ? (neg ? -v : v) : NaN; };
/** हेडर पहचान → [{ name, phone, bal (₹, + = लेना है) }] */
export function toParties(rows) {
  const hi = rows.findIndex((r) => r.some((c) => /name|नाम|party|customer|ग्राहक/i.test(c)));
  if (hi < 0) return null;
  const H = rows[hi].map((c) => c.toLowerCase()), f = (re) => H.findIndex((c) => re.test(c));
  const cn = f(/name|नाम|party|customer|ग्राहक/), cp = f(/mobile|phone|contact|मोबाइल|फ़ोन|फोन|नंबर|number/);
  const cg = f(/get|receiv|लेना|मिलना|due|dr\b|debit/), cv = f(/give|pay(able)?\b|देना|cr\b|credit|advance/), cb = f(/balance|बाकी|बैलेंस|outstanding|amount|net|रकम/);
  const out = [];
  for (const r of rows.slice(hi + 1)) {
    const name = (r[cn] || '').trim(); if (!name || /^(total|कुल)/i.test(name)) continue;
    let bal = cg >= 0 || cv >= 0 ? (num(r[cg]) || 0) - (num(r[cv]) || 0) : num(r[cb]);
    if (cb >= 0 && cg < 0 && cv < 0 && /cr|advance|देना/i.test(r[cb] || '')) bal = -Math.abs(bal);
    out.push({ name: name.slice(0, 40), phone: String(r[cp] || '').replace(/\D/g, '').slice(-10), bal: Number.isFinite(bal) ? Math.round(bal * 100) / 100 : 0 });
  }
  return out;
}
