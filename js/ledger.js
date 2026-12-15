// उधार खाते का पूरा हिसाब — सिर्फ़ शुद्ध फ़ंक्शन, कोई स्क्रीन या स्टोरेज नहीं (टेस्ट आसान)।
// entry: { id, cid, kind: 'udhar' | 'jama', amt (पैसे), note, at (ISO), del?: true }
// बैलेंस > 0 = ग्राहक से लेना है; < 0 = ग्राहक का एडवांस जमा है।

import { upiAmount, fmt } from './money.js';
import { nameMatches } from './names.js';

const DAY = 86400000;
export const live = (list) => list.filter((x) => !x.del);

export function byTime(a, b) {
  return a.at < b.at ? -1 : a.at > b.at ? 1 : (a.id < b.id ? -1 : 1);
}

/**
 * एक ग्राहक का हिसाब। पुराना उधार पहले चुकता माना जाता है (FIFO),
 * ताकि "कब से बकाया" सही निकले।
 */
export function account(entries, now = Date.now()) {
  const list = live(entries).slice().sort(byTime);
  let bal = 0, lastAt = null;
  const queue = []; // बिना चुकाया उधार: {at, left}
  let credit = 0; // एडवांस
  for (const e of list) {
    lastAt = e.at;
    if (e.kind === 'udhar') {
      bal += e.amt;
      let left = e.amt;
      if (credit > 0) { const use = Math.min(credit, left); credit -= use; left -= use; }
      if (left > 0) queue.push({ at: e.at, left });
    } else {
      bal -= e.amt;
      let pay = e.amt;
      while (pay > 0 && queue.length) {
        const q = queue[0];
        const use = Math.min(q.left, pay);
        q.left -= use; pay -= use;
        if (q.left === 0) queue.shift();
      }
      credit += pay;
    }
  }
  const dueSince = bal > 0 && queue.length ? queue[0].at : null;
  const dueDays = dueSince ? Math.max(0, Math.floor((now - Date.parse(dueSince)) / DAY)) : 0;
  return { bal, lastAt, dueSince, dueDays, count: list.length };
}

/** हर लेन-देन के बाद का बाकी (नया सबसे ऊपर)। */
export function timeline(entries) {
  let bal = 0;
  const out = live(entries).slice().sort(byTime).map((e) => {
    bal += e.kind === 'udhar' ? e.amt : -e.amt;
    return { ...e, after: bal };
  });
  return out.reverse();
}

/** पूरी दुकान का सार। */
export function summary(customers, entries, now = Date.now()) {
  const by = new Map();
  for (const e of live(entries)) {
    if (!by.has(e.cid)) by.set(e.cid, []);
    by.get(e.cid).push(e);
  }
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const t0 = today.getTime();
  let lena = 0, advance = 0, dueCount = 0, oldCount = 0, todayGot = 0, todayGave = 0;
  const rows = live(customers).map((c) => {
    const acc = account(by.get(c.id) || [], now);
    if (acc.bal > 0) { lena += acc.bal; dueCount++; if (acc.dueDays >= 30) oldCount++; }
    if (acc.bal < 0) advance += -acc.bal;
    return { ...c, ...acc };
  });
  for (const e of live(entries)) {
    if (!e.open && !e.ret && Date.parse(e.at) >= t0) { if (e.kind === 'jama') todayGot += e.amt; else todayGave += e.amt; }
  }
  return { rows, lena, advance, dueCount, oldCount, todayGot, todayGave, advCount: rows.filter((r) => r.bal < 0).length };
}

/** सूची की छँटाई और खोज। */
export function filterRows(rows, { q = '', tab = 'all' } = {}) {
  const s = q.trim().toLowerCase();
  let r = rows.filter((x) => !s || nameMatches(x.name, s) || (x.phone || '').includes(s));
  if (tab === 'old') r = r.filter((x) => x.bal > 0 && x.dueDays >= 30);
  if (tab === 'adv') r = r.filter((x) => x.bal < 0);
  if (tab === 'due') r = r.filter((x) => x.bal > 0);
  return r.sort((a, b) => (b.bal > 0) - (a.bal > 0) || b.dueDays - a.dueDays || b.bal - a.bal || (b.lastAt || '').localeCompare(a.lastAt || ''));
}

/** UPI भुगतान लिंक (कोई भी UPI ऐप खोलता है)। */
export function upiLink({ vpa, payee, paise, note }) {
  if (!vpa) return '';
  const p = new URLSearchParams({ pa: vpa, ...(payee ? { pn: payee } : {}), cu: 'INR' });
  if (paise > 0) p.set('am', upiAmount(paise));
  if (note) p.set('tn', note);
  return 'upi://pay?' + p.toString();
}

/** ग्राहक को भेजने वाला https लिंक: दबाने पर ऐप का भुगतान पेज खुलता है (QR + UPI ऐप वाला बटन)। WhatsApp में upi:// दबता नहीं, यह दबता है। */
export function payPageLink({ base, vpa, payee, paise, note, shop }) {
  if (!vpa || !base) return '';
  const p = new URLSearchParams({ pa: vpa, ...(payee ? { pn: payee } : {}) });
  if (paise > 0) p.set('am', upiAmount(paise));
  if (note) p.set('tn', note);
  if (shop && shop !== payee) p.set('sn', shop.slice(0, 60)); // पेज पर दिखने वाला दुकान का नाम (हिंदी भी); UPI में नहीं जाता
  return base + '?' + p.toString();
}

/** भुगतान पेज के लिंक को पढ़कर जाँचता है; ग़लत हो तो null। upi = UPI ऐप खोलने वाला लिंक। */
/** छोटा भुगतान लिंक: https://…/pay?9608276093/upi/780 — सिर्फ़ UPI ID और रकम (WhatsApp में छोटा दिखे, दबने पर पेज रकम भरकर UPI ऐप खोले)। */
export function shortPayLink({ base, vpa, paise }) {
  const m = /^([A-Za-z0-9._-]{2,256})@([A-Za-z][A-Za-z0-9.-]{1,64})$/.exec(String(vpa || '').trim());
  if (!m || !base || !(paise > 0)) return '';
  return `${base}?${m[1]}/${m[2]}/${upiAmount(paise)}`;
}
/** ग्राहक के संदेश के नीचे: ऐप की लाइन (Play पर खुलने तक ऐप की वेबसाइट)। */
export const APP_URL = 'https://mbsweets.github.io/dukandar-diary/';
export const appLine = (lang = 'hi', url = APP_URL) => (lang === 'en' ? `📲 Get the Dukandar Diary app: ${url}` : `📲 दुकानदार डायरी ऐप डाउनलोड करें: ${url}`);
const payLine = (link, lang) => (lang === 'en' ? `👉 Pay: ${link}` : `👉 पे करें: ${link}`);
/** संदेश की पहली लाइन: बाकी रकम मोटे अक्षर में (WhatsApp में *…* = मोटा), ताकि ग्राहक को सबसे पहले रकम दिखे। */
export const dueHead = (paise, lang = 'hi', label = '') => (paise > 0 ? `💰 *${label || (lang === 'en' ? 'Total due' : 'कुल बाकी')}: ${fmt(paise)}*\n\n` : '');

export function payParams(search) {
  const sh = /^\??([A-Za-z0-9._-]{2,256})\/([A-Za-z][A-Za-z0-9.-]{1,64})\/(\d{1,7}(?:\.\d{1,2})?)$/.exec(search || '');
  if (sh) search = '?' + new URLSearchParams({ pa: sh[1] + '@' + sh[2], am: sh[3] }).toString(); // छोटा लिंक
  const q = new URLSearchParams(search || ''), pa = (q.get('pa') || '').trim(), am = (q.get('am') || '').trim();
  if (!/^[A-Za-z0-9._-]{2,256}@[A-Za-z][A-Za-z0-9.-]{1,64}$/.test(pa)) return null;
  if (am && !/^\d{1,7}(\.\d{1,2})?$/.test(am)) return null;
  const pn = (q.get('pn') || '').slice(0, 80), tn = (q.get('tn') || '').slice(0, 80), sn = (q.get('sn') || '').slice(0, 60);
  const u = new URLSearchParams({ pa, ...(pn ? { pn } : {}), cu: 'INR' });
  if (am) u.set('am', am);
  if (tn) u.set('tn', tn);
  return { pa, pn, am, tn, sn, upi: 'upi://pay?' + u.toString() };
}

/** ग्राहक का खाता लिंक: उसी ग्राहक का हिसाब URL के # हिस्से में (सर्वर तक नहीं जाता)। rows = timeline (नया पहले)। */
const b64e = (str) => { const by = new TextEncoder().encode(str); let s = ''; for (const x of by) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const b64d = (t) => { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')); return new TextDecoder().decode(Uint8Array.from(s, (c) => c.charCodeAt(0))); };
const locDay = (x) => { const d = new Date(x); if (isNaN(d)) return String(x || '').slice(0, 10); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export function khataPack({ name, bal, rows, at = new Date().toISOString(), max = 30 }) {
  const r = rows.slice(0, max).map((e) => [locDay(e.at), (e.kind === 'udhar' ? 'उधार' : 'जमा') + (e.note ? ' — ' + String(e.note).slice(0, 40) : ''), e.kind === 'udhar' ? e.amt : -e.amt, e.after]);
  return b64e(JSON.stringify({ v: 1, n: String(name || '').slice(0, 60), b: bal, t: locDay(at), m: rows.length > max ? 1 : 0, r }));
}
export function khataUnpack(hash) {
  const m = /^#?k=([A-Za-z0-9_-]{4,20000})$/.exec(hash || '');
  if (!m) return null;
  try {
    const o = JSON.parse(b64d(m[1])), int = (x) => (Number.isInteger(x) && Math.abs(x) < 1e12 ? x : 0);
    if (!o || o.v !== 1 || !Array.isArray(o.r)) return null;
    const day = (d) => (/^\d{4}-\d\d-\d\d$/.test(d) ? d : '');
    return { n: String(o.n || '').slice(0, 60), b: int(o.b), t: day(o.t), more: !!o.m, r: o.r.slice(0, 60).filter(Array.isArray).map((x) => ({ d: day(x[0]), l: String(x[1] || '').slice(0, 60), a: int(x[2]), af: int(x[3]) })) };
  } catch (e) { return null; }
}

/** विनम्र रिमाइंडर संदेश। */
export function reminderText({ shop, name, bal, lang = 'hi', link = '', app = '' }) {
  const amt = fmt(bal), tail = (link ? `\n${payLine(link, lang)}` : '') + (lang === 'en' ? '\nThank you.' : '\nधन्यवाद।') + (link && app ? `\n\n${appLine(lang, app)}` : '');
  if (lang === 'en') return dueHead(bal, lang) + `Namaste ${name} ji, your balance of ${amt} is pending at ${shop}. Please pay when convenient.` + tail;
  return dueHead(bal, lang) + `नमस्ते ${name} जी, ${shop} में आपका ${amt} बकाया है। सुविधा हो तो चुका दीजिए।` + tail;
}

/** QR फ़ोटो के साथ जाने वाला संदेश: रकम और UPI ID, पर कच्चा upi:// लिंक नहीं (WhatsApp में वह दबता नहीं)। */
export function qrCaption({ shop, paise, vpa, lang = 'hi', link = '', app = '' }) {
  const tail = (link ? `\n${payLine(link, lang)}` : '') + (link && app ? `\n\n${appLine(lang, app)}` : '');
  return dueHead(paise, lang, lang === 'en' ? 'Amount to pay' : 'भुगतान की रकम') + (lang === 'en'
    ? `${shop}\nPayment: ${fmt(paise)}\nScan the QR in the photo with any UPI app.${vpa ? `\nUPI ID: ${vpa}` : ''}`
    : `${shop}\nभुगतान: ${fmt(paise)}\nफ़ोटो वाला QR किसी भी UPI ऐप से स्कैन करें।${vpa ? `\nUPI ID: ${vpa}` : ''}`) + tail;
}

/** हर एंट्री के बाद ग्राहक को जाने वाला छोटा संदेश। */
export function entryText({ shop, name, kind, amt, after, lang = 'hi', link = '', app = '' }) {
  const pay = link && after > 0, tail = pay ? `\n${payLine(link, lang)}` + (lang === 'en' ? '\nThank you.' : '\nधन्यवाद।') + (app ? `\n\n${appLine(lang, app)}` : '') : '';
  if (lang === 'en') {
    return dueHead(after, lang) + `${shop}: ${kind === 'udhar' ? 'Credit given' : 'Payment received'} ${fmt(amt)}. Balance now ${after > 0 ? fmt(after) + ' due' : after < 0 ? fmt(-after) + ' advance' : 'settled'}. — ${name}` + tail;
  }
  const what = kind === 'udhar' ? `${fmt(amt)} का उधार लिखा गया` : `${fmt(amt)} जमा हो गए`;
  const now = after > 0 ? `अब बाकी ${fmt(after)}` : after < 0 ? `आपका ${fmt(-after)} एडवांस जमा है` : 'हिसाब बराबर';
  return dueHead(after, lang) + `नमस्ते ${name} जी, ${shop} में आज ${what}। ${now}।` + (pay ? tail : ' धन्यवाद।');
}

/** भारतीय मोबाइल नंबर: 10 अंक, 6–9 से शुरू (+91 / 0 हटाकर)। */
export function cleanPhone(s) {
  const d = String(s || '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(d) ? d : '';
}
