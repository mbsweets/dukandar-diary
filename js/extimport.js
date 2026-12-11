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
/** CSV की बाइट → टेक्स्ट (UTF-8 / UTF-16 BOM पहचानकर; टूटे अक्षर हों तो warn) */
export function decodeText(buf) {
  const b = new Uint8Array(buf);
  if (b[0] === 0xFF && b[1] === 0xFE) return { text: new TextDecoder('utf-16le').decode(b.subarray(2)), bad: false };
  if (b[0] === 0xFE && b[1] === 0xFF) return { text: new TextDecoder('utf-16be').decode(b.subarray(2)), bad: false };
  const body = b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF ? b.subarray(3) : b;
  try { return { text: new TextDecoder('utf-8', { fatal: true }).decode(body), bad: false }; } catch { return { text: new TextDecoder('utf-8').decode(body), bad: true }; }
}
/** .xlsx की हर शीट → [{ name, rows }] (वर्कबुक के क्रम में) */
export async function parseXLSXBook(buf) {
  const b = new Uint8Array(buf), dv = new DataView(buf instanceof ArrayBuffer ? buf : b.buffer), files = {}, dec = new TextDecoder();
  let e = b.length - 22; while (e > 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  let p = dv.getUint32(e + 16, true); const n = dv.getUint16(e + 10, true);
  for (let k = 0; k < n; k++) {
    const m = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    if (!/^xl\/(sharedStrings\.xml|workbook\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/.test(name)) continue;
    const ds = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), raw = b.subarray(ds, ds + cs);
    files[name] = dec.decode(m === 8 ? await inflate(raw) : raw);
  }
  const un = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const ss = [...(files['xl/sharedStrings.xml'] || '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => un([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join('')));
  const rel = new Map([...(files['xl/_rels/workbook.xml.rels'] || '').matchAll(/<Relationship\b[^>]*>/g)].map((m) => [(/Id="([^"]+)"/.exec(m[0]) || [])[1], (/Target="([^"]+)"/.exec(m[0]) || [])[1]]));
  let order = [...(files['xl/workbook.xml'] || '').matchAll(/<sheet\b[^>]*>/g)].map((m) => ({ name: un((/name="([^"]*)"/.exec(m[0]) || [])[1] || ''), path: 'xl/' + String(rel.get((/r:id="([^"]+)"/.exec(m[0]) || [])[1]) || '').replace(/^\/?xl\//, '') }));
  if (!order.some((o) => files[o.path])) order = Object.keys(files).filter((f) => /^xl\/worksheets\//.test(f)).sort((x, y) => (parseInt(x.replace(/\D/g, ''), 10) || 0) - (parseInt(y.replace(/\D/g, ''), 10) || 0)).map((f) => ({ name: '', path: f }));
  const sheet = (xml) => {
    const rows = [];
    for (const r of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
      const row = [];
      for (const c of r[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const col = [...c[1]].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1, v = /<v>([\s\S]*?)<\/v>/.exec(c[3] || ''), is = /<t[^>]*>([\s\S]*?)<\/t>/.exec(c[3] || '');
        row[col] = / t="s"/.test(c[2]) ? ss[Number(v && v[1])] || '' : un(v ? v[1] : is ? is[1] : '');
      }
      rows.push([...row].map((x) => String(x ?? '').trim()));
    }
    return rows.filter((x) => x.some(Boolean));
  };
  return order.filter((o) => files[o.path]).map((o) => ({ name: o.name, rows: sheet(files[o.path]) }));
}
/** पुराना तरीका: सिर्फ़ पहली शीट */
export async function parseXLSX(buf) { const bk = await parseXLSXBook(buf); return bk.length ? bk[0].rows : []; }

const num = (s) => { const t = String(s || '').replace(/[₹,\s]|rs\.?|inr/gi, ''), neg = /^\(.*\)$|^-|cr$|dr$/i.test(t) && !/dr$/i.test(t) ? /^\(|^-/.test(t) : false, v = parseFloat(t.replace(/[()a-z-]/gi, '')); return Number.isFinite(v) ? (neg ? -v : v) : NaN; };
/** मोबाइल: Excel का 9.87654321E9, +91, 0 वगैरह साफ़ → 10 अंक; ग़लत हो तो bad */
export function normPhone(v) {
  let t = String(v ?? '').trim(); if (!t) return { phone: '', bad: false };
  if (/^\d+(\.\d+)?e\+?\d+$/i.test(t)) t = BigInt(Math.round(Number(t))).toString();
  let d = t.replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2); else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? { phone: d, bad: false } : { phone: '', bad: true };
}
const NAME_H = /^(customer|party|supplier|ग्राहक|पार्टी|सप्लायर)?\s*(name|नाम|का नाम)$|^(customer|party|supplier|ग्राहक|पार्टी|सप्लायर)$/i;
const PHONE_H = /mobile|phone|contact|मोबाइल|फ़ोन|फोन|नंबर|number/i, AMT_H = /balance|बाकी|बैलेंस|outstanding|amount|net|रकम|due|advance|get|give|receiv|लेना|देना|dr\b|cr\b|debit|credit/i;
const isTitle = (r) => r.filter(Boolean).length <= 2 && /backup\s*report|बैकअप/i.test(r.join(' '));
const supTitle = (r) => /supplier|सप्लायर/i.test(r.join(' '));
/** बैकअप (एक या कई शीट) → { customers, suppliers, checks, warn }
 *  bal रुपये में: ग्राहक + = लेना है, − = एडवांस; सप्लायर + = देना है, − = एडवांस दिया।
 *  OkCredit में "Balance" का − मतलब बाकी (Due) — ऊपर के सार (Due Amount) से पहचानते हैं। */
export function readBackup(sheets) {
  const out = { customers: [], suppliers: [], checks: [], warn: [] };
  for (const sh of sheets) {
    let sec = /supplier|सप्लायर/i.test(sh.name || '') ? 'suppliers' : 'customers', hdr = null, sum = null, sumH = null, cols = null;
    const done = () => { if (hdr) out.checks.push({ sec, file: sum, ...tally(out[sec].filter((x) => x._t === tbl)) }); };
    let tbl = 0;
    sh.rows.forEach((r, i) => {
      const line = i + 1;
      if (isTitle(r)) { done(); sec = supTitle(r) ? 'suppliers' : 'customers'; hdr = null; sum = null; sumH = null; return; }
      if (!hdr) {
        const low = r.map((c) => String(c || '').toLowerCase().trim());
        if (low.some((c) => /due\s*count|advance\s*count/.test(c))) { sumH = low; return; }
        if (sumH && !sum) { const g = (re) => { const k = sumH.findIndex((c) => re.test(c)); return k < 0 ? NaN : num(r[k]); }; sum = { dueCount: g(/due\s*count/), dueAmt: g(/due\s*amount/), advCount: g(/advance\s*count/), advAmt: g(/advance\s*amount/) }; return; }
        const cn = low.findIndex((c) => NAME_H.test(c)), loose = cn < 0 ? low.findIndex((c) => c.length <= 25 && /name|नाम/.test(c)) : cn;
        if (loose >= 0 && low.some((c, k) => k !== loose && (PHONE_H.test(c) || AMT_H.test(c)))) {
          const f = (re) => low.findIndex((c, k) => k !== loose && re.test(c));
          hdr = true; tbl++;
          cols = { cn: loose, cp: f(PHONE_H), cg: f(/\bget\b|receiv|लेना|मिलना|^due$|\bdr\b|debit/), cv: f(/\bgive\b|payable|देना|\bcr\b|credit|^advance$/), cb: f(/balance|बाकी|बैलेंस|outstanding|amount|net|रकम/) };
          cols.neg = !!(sum && sum.dueAmt < 0);
        }
        return;
      }
      const { cn, cp, cg, cv, cb } = cols, name = String(r[cn] || '').replace(/\s+/g, ' ').trim();
      if (/^(grand\s*)?total|^कुल/i.test(name)) return;
      if (!name) { if (r.some((c) => Number.isFinite(num(c)) && num(c) !== 0)) out.warn.push(`पंक्ति ${line}: नाम नहीं है, छोड़ी`); return; }
      let bal = cg >= 0 || cv >= 0 ? (num(r[cg]) || 0) - (num(r[cv]) || 0) : num(r[cb]);
      if (cb >= 0 && cg < 0 && cv < 0 && /cr|advance|देना/i.test(r[cb] || '')) bal = -Math.abs(bal);
      if (!Number.isFinite(bal)) { out.warn.push(`पंक्ति ${line} (${name}): रकम समझ नहीं आई, 0 मानी`); bal = 0; }
      if (cols.neg) bal = -bal;
      const ph = cp >= 0 ? normPhone(r[cp]) : { phone: '', bad: false };
      if (ph.bad) out.warn.push(`पंक्ति ${line} (${name}): मोबाइल नंबर ठीक नहीं, ख़ाली छोड़ा`);
      if (name.length > 40) out.warn.push(`पंक्ति ${line}: नाम 40 अक्षर तक छोटा किया`);
      const x = { name: name.slice(0, 40), phone: ph.phone, bal: Math.round(bal * 100) / 100, _t: tbl, line };
      const dup = out[sec].find((y) => y.name.toLowerCase() === x.name.toLowerCase() && y.phone === x.phone);
      if (dup && dup.bal === x.bal) { out.warn.push(`पंक्ति ${line} (${name}): दोहराई पंक्ति, एक बार ली`); return; }
      if (out[sec].some((y) => y.name.toLowerCase() === x.name.toLowerCase())) out.warn.push(`"${name}" नाम दो बार है${x.phone ? ' (अलग नंबर)' : ''}, दोनों अलग ग्राहक माने`);
      out[sec].push(x);
    });
    done();
  }
  for (const k of ['customers', 'suppliers']) out[k] = out[k].map(({ _t, ...x }) => x);
  return out;
}
/** बाकी / एडवांस का जोड़ (पैसे में) और फ़ाइल के सार से मिलान */
function tally(list) {
  const P = (v) => Math.round(Math.abs(v) * 100), due = list.filter((x) => x.bal > 0), adv = list.filter((x) => x.bal < 0);
  return { got: { dueCount: due.length, dueAmt: due.reduce((s, x) => s + P(x.bal), 0), advCount: adv.length, advAmt: adv.reduce((s, x) => s + P(x.bal), 0) } };
}
export function checkOk(c) {
  if (!c.file) return null;
  const P = (v) => Math.round(Math.abs(v) * 100), f = c.file, g = c.got;
  return (!Number.isFinite(f.dueCount) || f.dueCount === g.dueCount) && (!Number.isFinite(f.dueAmt) || P(f.dueAmt) === g.dueAmt) && (!Number.isFinite(f.advCount) || f.advCount === g.advCount) && (!Number.isFinite(f.advAmt) || P(f.advAmt) === g.advAmt);
}
/** पुराना तरीका (एक टेबल, + = लेना है) — पहली सूची */
export function toParties(rows) {
  const r = readBackup([{ name: '', rows }]);
  const list = r.customers.length ? r.customers : r.suppliers;
  return list.length || r.checks.length ? list.map(({ line, ...x }) => x) : null;
}

/** PDF (OkCredit / Khatabook वगैरह की "Backup Report") → { customers: [...], suppliers: [...] }
 *  हर रकम किस कॉलम (ADVANCE / DUE) के नीचे है, ये x-जगह से पहचानते हैं। */
export async function parsePDF(buf, lib) {
  const pdfjs = lib || (await import('./vendor/pdf.min.mjs'));
  if (!lib) pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs', import.meta.url).href;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise, out = { customers: [], suppliers: [] };
  let sec = 'customers', col = null;
  for (let pn = 1; pn <= doc.numPages; pn++) {
    const tc = await (await doc.getPage(pn)).getTextContent(), L = new Map();
    for (const it of tc.items) { if (!it.str || !it.str.trim()) continue; const y = Math.round(it.transform[5] / 3); (L.get(y) || L.set(y, []).get(y)).push({ x: it.transform[4], s: it.str }); }
    for (const y of [...L.keys()].sort((a, b) => b - a)) {
      const its = L.get(y).sort((a, b) => a.x - b.x), t = its.map((i) => i.s).join(' ').replace(/\s+/g, ' ').trim();
      if (/SUPPLIER\s+BACKUP|सप्लायर/i.test(t)) { sec = 'suppliers'; col = null; continue; }
      if (/CUSTOMER\s+BACKUP/i.test(t)) { sec = 'customers'; col = null; continue; }
      const ha = its.find((i) => /^\s*(ADVANCE|एडवांस)\s*$/i.test(i.s)), hd = its.find((i) => /^\s*(DUE|बाकी)\s*$/i.test(i.s));
      if (ha && hd) { col = { a: ha.x, d: hd.x }; continue; }
      if (!col) continue;
      const am = its.filter((i) => /₹\s*[\d,]+(\.\d+)?/.test(i.s));
      if (!am.length || /BALANCE|Advance\s+\d|Due$/i.test(t)) continue;
      const a = am[am.length - 1], v = parseFloat(a.s.replace(/[^\d.]/g, '')), adv = Math.abs(a.x - col.a) < Math.abs(a.x - col.d);
      const left = its.filter((i) => i.x < Math.min(col.a, col.d) - 5 && !/₹/.test(i.s)).map((i) => i.s).join(' ').replace(/\s+/g, ' ').trim();
      const ph = /(\+?91[\s-]?)?([6-9]\d{9})\s*$/.exec(left), name = (ph ? left.slice(0, ph.index) : left).trim();
      if (name && Number.isFinite(v)) out[sec].push({ name: fixHindi(name.replace(/[\x00-\x1F]/g, '')).slice(0, 40), phone: ph ? ph[2] : '', bal: adv ? -v : v });
    }
  }
  return out;
}
/** PDF से हिंदी: "ि" की मात्रा अक्सर अक्षर से पहले आ जाती है (िकशन → किशन)। सिर्फ़ वही ठीक करें जो सही हिंदी में हो ही नहीं सकता,
 *  ताकि सही लिखे नाम (रमेश, तरुण, करुणा) कभी न बिगड़ें। */
export function fixHindi(s) {
  return String(s).replace(/(^|[^\u0915-\u0939\u093C\u094D\u0958-\u095F])\u093F([\u0915-\u0939\u0958-\u095F]\u093C?(?:\u094D[\u0915-\u0939\u0958-\u095F]\u093C?)*)/g, '$1$2\u093F');
}
