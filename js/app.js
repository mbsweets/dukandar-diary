import * as db from './store.js';
import { toPaise, fmt } from './money.js';
import { summary, account, timeline, filterRows, reminderText, entryText, cleanPhone, live, upiLink, qrCaption, payPageLink, khataPack, shortPayLink, APP_URL, appLine, dueHead } from './ledger.js';
import { qrSvg } from './qr.js';
import * as cloud from './cloud.js';
import { GST_RATES, GSTIN_RE, gstCalc, gstMonth, csv, rup, half } from './gst.js';
import { milkDay, milkMonth, planOn, pruneEx, ml, milkNeed } from './milk.js';
import { insights } from './insight.js';
import { proState, PRO_FEATURES } from './plan.js';
import * as prn from './print.js';
import { festSoon, festPrep, promiseState, eventsOn, slowItems, askIntent } from './pro.js';
import { mbToDD, parseCatalogMilk, MB_MILK } from './mbimport.js';
import { monthReport, points } from './report.js';
import { rowId, rowLines, rowAmt, rateFor, baseRate, PGROUPS, payOf, dupPay, dueAge, ageTxt, creditAlerts, dayReport, rowEmpty, coTotals, coOrderText, coSum, itemOrderTxt, pkName, packsFor, crateBal, prevQ, collectList, shopSort, delivText, loadSheet } from './dist.js';
import { parseSpeech } from './voice.js';
import { OB_STEPS, OB_CATS, OB_ICON, suggestMode, obStep, firstGap, obMatch, finishSetup } from './onboard.js';
import { catOf as dcOf, showCat, gramsOf, isPool, poolLedger, poolNow, shortFor, gTxt, baseOf, toBase, expAlerts } from './pstock.js';
import { parseCSV, parseXLSXBook, readBackup, checkOk, decodeText, parsePDF } from './extimport.js';
import { demoData } from './demo.js';
import { nameMatches } from './names.js';
import { billTotal, lineAmt, dayKey, addDays, dayCash, topItems, billText, parseBillSpeech, dayIndex, UNIT_LIST, perOf, stepOf, startQty, rateTxt, upperBal, stockOf, isLow, profitOf } from './shop.js';
import { oTotal, oPaid, oDue, oState, itemDay, dueOrders, splitPay, nextDay, buckets, orderText, timeTxt, supBal, CATS, catOf, unitsFor, buyLines, buyNote } from './orders.js';
import { remindersFor, dueNow, remCfg } from './remind.js';
import { drawLogo2, drawIcon, variants, ICON_FOR } from './logogen.js';
import { BILL_THEMES, LOGO_COLORS, LOGO_DESIGNS, defaultLetters, drawLogo, fontsReady, logoFromFile, signFromFile, trimCanvas, billImage, remindImage, statementImage, posterImage, statusImage, shareFile, photoPoster, photoFromFile } from './brand.js';
import { festOn, upcoming, greetFor, QUOTES, quoteIndex } from './days.js';
import { dailyPlan, PHOTO_BASE } from './dposter.js';
import { normUnit, convQty, normName as bsNorm, bestMatch, rankByName, cleanBill, billCheck, isDup, linesNote, fileToCanvas, prepare, photoPut, photoGet, photoDel } from './billscan.js';

const VERSION = '1.9.0';
const DEF = { lang: 'hi', mode: 'full', shop: { name: '', owner: '', phone: '', vpa: '', addr: '', fssai: '' }, large: false, demo: false, onboarded: false, wa: true, billTheme: 'maroon', welcome: 0, cash: null, cat: '' };
const S = { brand: { logo: '', sign: '', logoCfg: null }, set: structuredClone(DEF), customers: [], entries: [], items: [], bills: [], expenses: [], days: [], orders: [], suppliers: [], stx: [], drows: [], ui: { q: '', tab: 'all' }, entry: null, bill: null, galla: {}, sheet: null, pickMode: 'full' };
const $app = document.getElementById('app');
const $sheet = document.getElementById('sheet');
const $toast = document.getElementById('toast');

const L = (hi, en) => (S.set.lang === 'en' && en ? en : hi);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const shopName = () => S.set.shop.name || L('मेरी दुकान', 'My shop');
const ini = (n) => (n || '?').trim().replace(/^(मो\.|श्री|डॉ\.)\s*/, '').slice(0, 1);
const cust = (id) => S.customers.find((c) => c.id === id);
const entriesOf = (cid) => S.entries.filter((e) => e.cid === cid);
const dateLabel = (iso) => {
  const d = new Date(iso), now = new Date();
  const t = d.toLocaleTimeString(S.set.lang === 'en' ? 'en-IN' : 'hi-IN', { hour: 'numeric', minute: '2-digit' });
  const days = Math.round((new Date(now.toDateString()) - new Date(d.toDateString())) / 86400000);
  if (days === 0) return L('आज, ', 'Today, ') + t;
  if (days === 1) return L('कल, ', 'Yesterday, ') + t;
  return d.toLocaleDateString(S.set.lang === 'en' ? 'en-IN' : 'hi-IN', { day: 'numeric', month: 'long' });
};

const I = {
  home: '<path d="M3 11l9-7 9 7v9H3z"/><path d="M9 20v-6h6v6"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2z"/><path d="M8 8h6M8 12h6"/>',
  bookplus: '<path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2z"/><path d="M12 8v8M8 12h8"/>',
  bill: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  galla: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M3 11h18M8 7V4h8v3"/>',
  more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  cam: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  wa: '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/>',
  sms: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  call: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  upi: '<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18h2"/>',
  doc: '<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h6M9 17h6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  shield: '<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/><path d="M9 12l2 2 4-4"/>',
  diary: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/><path d="M9 8h6"/>',
  store: '<path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M3 9h18"/><path d="M9 20v-6h6v6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  spark: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1"/><circle cx="12" cy="12" r="3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  order: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.8h6V4M9 12.5l2 2 4-4"/>',
  truck: '<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
};
const ic = (n, s = 22, c = 'currentColor', w = 2) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

// ---------- डेटा ----------
async function load() {
  await db.open();
  const kv = await db.all('kv');
  const set = kv.find((x) => x.k === 'settings');
  if (set) S.set = { ...structuredClone(DEF), ...set.v, shop: { ...DEF.shop, ...(set.v.shop || {}) } };
  const br = kv.find((x) => x.k === 'brand'); if (br) S.brand = { ...S.brand, ...br.v };
  for (const k of db.DATA) S[k] = await db.all(k);
  normalize();
}
/** पुराना/टूटा डेटा ठीक करो ताकि कोई स्क्रीन न अटके (MB ऐप के normalizeState जैसा) */
function normalize() {
  const n = (x) => (Number.isFinite(Number(x)) ? Math.round(Number(x)) : 0), obj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  for (const k of db.DATA) S[k] = (Array.isArray(S[k]) ? S[k] : []).filter((x) => obj(x) && x.id);
  for (const e of S.entries) { e.amt = Math.abs(n(e.amt)); if (e.kind !== 'jama') e.kind = 'udhar'; if (!e.at) e.at = e.createdAt || new Date(0).toISOString(); }
  for (const c of S.customers) c.name = String(c.name || '?');
  for (const i of S.items) { i.name = String(i.name || '?'); i.rate = n(i.rate); i.unit = i.unit || 'पीस'; if (!i.per) i.per = 1; if (!Array.isArray(i.ins)) delete i.ins; }
  for (const b of S.bills) { if (!Array.isArray(b.lines)) b.lines = []; b.lines = b.lines.filter(obj); b.total = n(b.total); if (!['cash', 'upi', 'udhar'].includes(b.pay)) b.pay = 'cash'; }
  for (const o of S.orders) { o.items = (Array.isArray(o.items) ? o.items : []).filter(obj); o.pays = (Array.isArray(o.pays) ? o.pays : []).filter(obj); o.pays.forEach((p) => { p.amt = n(p.amt); if (!p.id) p.id = db.newId(); }); if (!o.day) o.day = dayKey(o.at || Date.now()); }
  for (const x of S.expenses) x.amt = Math.abs(n(x.amt));
  for (const t of S.stx) { t.amt = Math.abs(n(t.amt)); if (t.kind !== 'pay') t.kind = 'buy'; }
  for (const r of S.drows) { if (!obj(r.q)) r.q = {}; if (!Array.isArray(r.sp)) r.sp = []; }
  for (const x of S.suppliers) if (x.items && !Array.isArray(x.items)) x.items = [];
  if (!Array.isArray(S.set.cos)) S.set.cos = [];
}
const ERRS = [];
function logErr(where, e) { try { ERRS.push({ at: new Date().toISOString(), where, msg: String((e && e.message) || e).slice(0, 200) }); if (ERRS.length > 20) ERRS.shift(); db.putLocal('errlog', ERRS); } catch (x) { /* कुछ नहीं */ } }
/** हर सेव यहीं से — गलती हो तो चुपचाप न खोए: लाल पट्टी + संदेश (MB ऐप जैसा) */
async function dbPut(store, o) {
  try { await db.put(store, o); if (S.saveErr) { S.saveErr = false; render(); } cloudSoon(); }
  catch (e) { S.saveErr = true; logErr('save ' + store, e); toast(L('सेव नहीं हुआ — फ़ोन में जगह कम है या ब्राउज़र रोक रहा है। बैकअप फ़ाइल बना लें।', 'Could not save — storage full or blocked. Make a backup file.')); render(); }
}
async function putRec(store, o) { const a = S[store]; const i = a.findIndex((x) => x.id === o.id); if (i >= 0) a[i] = o; else a.push(o); await dbPut(store, o); return o; }
const timeOf = (iso) => new Date(iso).toLocaleTimeString(S.set.lang === 'en' ? 'en-IN' : 'hi-IN', { hour: 'numeric', minute: '2-digit' });
const payName = (k) => ({ cash: L('💵 काउंटर', '💵 Counter'), up: L('🔝 ऊपर', '🔝 Aside'), upi: '📱 UPI', udhar: L('उधार', 'Credit') }[k]);
const qtyTxt = (q) => (Number.isInteger(q) ? String(q) : String(Math.round(q * 1000) / 1000));
const todayKey = () => dayKey(Date.now());
function dateTitle(key) {
  const [y, m, d] = key.split('-').map(Number);
  const t = new Date(y, m - 1, d).toLocaleDateString(S.set.lang === 'en' ? 'en-IN' : 'hi-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  return key === todayKey() ? t + L(' (आज)', ' (today)') : t;
}
function dayNav(base, key) {
  const next = key < todayKey();
  return `<div class="row between card" style="padding:.3rem"><a class="icon-btn plain" href="${base}?d=${addDays(key, -1)}" aria-label="${L('पिछला दिन', 'Previous day')}">${ic('back', 22)}</a><b style="font-size:.95rem">${esc(dateTitle(key))}</b>${next ? `<a class="icon-btn plain" href="${base}?d=${addDays(key, 1)}" aria-label="${L('अगला दिन', 'Next day')}" style="transform:rotate(180deg)">${ic('back', 22)}</a>` : '<span style="width:2.75rem"></span>'}</div>`;
}
const saveSet = () => dbPut('kv', { k: 'settings', v: S.set });
// QR छोटा और साफ़ रहे: नाम/नोट में सिर्फ़ अंग्रेज़ी अक्षर (हिंदी अक्षर QR को बहुत घना कर देते हैं)
const ascii = (t) => { const x = String(t || '').replace(/[^\x20-\x7E]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30); return /[A-Za-z0-9]/.test(x) ? x : ''; };
const upiFor = (paise, note) => (S.set.shop.vpa ? upiLink({ vpa: S.set.shop.vpa, payee: ascii(shopName()), paise, note: ascii(note) }) : '');
// भुगतान पेज: ऐप जिस साइट से चल रहा है वहीं का pay.html (APK या लोकल में चलने पर live साइट वाला)
const PAY_PAGE = location.protocol === 'https:' && !/^(localhost|127\.)/.test(location.hostname) ? new URL('pay.html', location.href).href : 'https://mbsweets.github.io/dukandar-diary/pay.html';
// संदेशों के लिए छोटा लिंक: …/pay?UPI-ID/रकम (pay.html बिना .html के खुलता है)
const payShort = (paise) => (S.set.shop.vpa && paise > 0 ? shortPayLink({ base: PAY_PAGE.replace(/\.html$/, ''), vpa: S.set.shop.vpa, paise }) : '');
// वितरक का डिलीवरी संदेश: बाकी हो तो छोटा पे लिंक और ऐप की लाइन
const dlvMsg = (row, sc) => { const bal = account(entriesOf(sc.id)).bal, pl = payShort(bal); return { pl, t: dueHead(bal, S.set.lang) + delivText(row, S.items, { sc, shop: shopName(), name: sc.name, bal, day: row.day }) + (pl ? `\n\n${L('👉 पे करें: ', '👉 Pay: ')}${pl}\n\n${appLine(S.set.lang)}` : '') }; };
// फ़ोटो वाली खिड़की किस ग्राहक की है (सीधी चैट के लिए)
const sheetCust = (sh) => (sh.eid ? cust((S.entries.find((x) => x.id === sh.eid) || {}).cid) : sh.rcid ? cust(sh.rcid) : sh.did ? cust((S.drows.find((x) => x.id === sh.did) || {}).cid) : null);
const payLink = (paise, note) => (S.set.shop.vpa && paise > 0 ? payPageLink({ base: PAY_PAGE, vpa: S.set.shop.vpa, payee: ascii(shopName()), paise, note: ascii(note), shop: shopName() }) : '');
const qrFor = (paise, note) => (S.set.shop.vpa && paise > 0 ? { link: upiFor(paise, note), amt: paise, vpa: S.set.shop.vpa } : null);
const PM3 = [['cash', () => L('💵 काउंटर', '💵 Counter')], ['up', () => L('🔝 ऊपर गल्ला', '🔝 Kept-aside')], ['upi', () => '📱 UPI']];
const ordMode0 = () => 'cash';
const pm3 = (m) => (m === 'upi' || m === 'up' ? { mode: m } : { mode: 'cash', k: 1 });
const XCS = ['गैस', 'बिजली', 'मज़दूरी', 'किराया', 'दूध', 'चीनी', 'डिब्बा/पैकिंग', 'चाय-नाश्ता', 'भाड़ा'], XCH = ['राशन', 'सब्ज़ी', 'दवा', 'फ़ीस', 'घर का खर्च'];
function needVpa() { if (S.set.shop.vpa) return false; toast(L('पहले अपनी UPI ID डालें', 'Add your UPI ID first')); openSheet({ type: 'shop' }); return true; }
async function putCust(c) { await putRec('customers', c); }
// रोज़ की बिक्री (बिना बिल) — दिन के रिकॉर्ड में; दिन बंद हो चुका हो तो रात वाला हिसाब दोबारा निकालो ताकि दोहराव न हो
async function qsSave(day, qs) {
  await putRec('days', { ...day, qs });
  const nd = S.days.find((x) => x.id === day.id);
  if (nd && nd.closedAt && xs()) { const x = xsCalc(nd.id, nd.moved || 0, nd.paytm || 0); await putRec('days', { ...nd, xcash: x.xcash, xupi: x.xupi }); }
}
// ज़्यादा पैसा = एडवांस, पर पहले पूछो
// MB के जिस दिन का हिसाब डायरी में पहले से है (दिन, खर्च, बिल, सप्लायर) — वो दिन MB से नहीं आएगा, ताकि दोहराव न हो
function mbSkip() {
  const T = todayKey(), D = { day: new Set(), exp: new Set(), stx: new Set() };
  for (const x of S.days) if (x.src !== 'mb' && (x.closedAt || (x.qs || []).length)) D.day.add(x.id);
  for (const x of S.expenses) if (!x.del && x.src !== 'mb') D.exp.add(dayKey(x.at));
  for (const t of S.stx) if (!t.del && !/^mb-/.test(t.id)) D.stx.add(dayKey(t.at));
  return (d, k = 'day') => d >= T || D[k].has(d);
}
const advAsk = (name, due, extra, run) => openSheet({ type: 'confirm', title: `${fmt(extra)} ${L('ज़्यादा है', 'extra')}`, text: `${esc(name)}: ${L('बाकी', 'due')} ${fmt(due)}${L('। ज़्यादा', '. Keep the extra')} ${fmt(extra)} ${L('एडवांस में जमा करें? अगली बार के हिसाब में अपने-आप कटेगा।', 'as advance? It adjusts automatically next time.')}`, yes: L('हाँ, एडवांस में', 'Yes, as advance'), run });
async function putEntry(e) { await putRec('entries', e); }

// ---------- रास्ता ----------
function route() {
  const h = location.hash.slice(1) || '';
  const [path, qs] = h.split('?');
  const p = path.split('/').filter(Boolean);
  return { name: p[0] || '', id: decodeURIComponent(p[1] || ''), q: new URLSearchParams(qs || ''), raw: h };
}
const NAV = [];
function trackNav() { const h = location.hash || '#/'; if (NAV.length > 1 && NAV[NAV.length - 2] === h) NAV.pop(); else if (NAV[NAV.length - 1] !== h) NAV.push(h); }
const go = (h, replace) => {
  if (replace) { history.replaceState(null, '', h); NAV[NAV.length ? NAV.length - 1 : 0] = h; render(); }
  else if (location.hash === h) render(); else location.hash = h;
};
const homeRoute = () => (S.set.mode === 'udhar' ? '#/khata' : '#/home');

let lastRaw = null;
function render() {
  setTimeout(armGuard, 0);
  try { ordAlertSync(); } catch (e) { logErr('alert', e); }
  try { renderInner(); } catch (e) {
    logErr('render ' + location.hash, e);
    $app.innerHTML = `<main class="screen no-tabs"><div class="card gold"><b>${L('यह स्क्रीन नहीं खुल पाई', 'This screen could not open')}</b><p class="sub" style="margin:.4rem 0 .8rem">${L('आपका हिसाब सुरक्षित है। होम पर जाएँ, या एहतियात के लिए बैकअप फ़ाइल बना लें।', 'Your data is safe. Go home, or make a backup file to be safe.')}</p><a class="btn primary block" href="#/" style="margin-bottom:.5rem">${L('होम पर जाएँ', 'Go home')}</a><button class="btn block" data-act="backup">${L('बैकअप फ़ाइल बनाएँ', 'Make backup file')}</button></div></main>`;
  }
}
function renderInner() {
  document.documentElement.classList.toggle('large', !!S.set.large);
  document.documentElement.lang = S.set.lang === 'en' ? 'en' : 'hi';
  if (locked()) { $app.innerHTML = vLock(); return; }
  const r = route();
  let html;
  if (!S.set.onboarded) html = r.name === 'setup' ? vSetup(r) : r.name === 'mbimport' ? vMbImport() : vStart();
  else if (staffOn() && (r.name === 'home' || r.name === '' || !STAFF_OK.has(r.name))) html = S.set.mode === 'udhar' ? vKhata() : vStaffHome(!!r.name && r.name !== 'home');
  else switch (r.name) {
    case 'home': html = S.set.mode === 'udhar' ? vKhata() : isDist() ? vDHome() : vHome(); break;
    case 'dorder': html = vDOrder(r); break;
    case 'deliver': html = vDeliver(r); break;
    case 'collect': html = vCollect(); break;
    case 'cos': html = vCos(); break;
    case 'report': html = vReport(r); break;
    case 'poster': html = vPoster(); break;
    case 'plan': html = vPlan(); break;
    case 'stock': html = vStock(); break;
    case 'dreport': html = vDReport(r); break;
    case 'dload': html = vDLoad(r); break;
    case 'khata': html = vKhata(); break;
    case 'c': html = cust(r.id) ? vCustomer(r.id) : vKhata(); break;
    case 'remlist': html = vRemList(); break;
    case 'entry': html = vEntry(r); break;
    case 'more': html = vMore(); break;
    case 'bill': html = S.set.mode === 'udhar' ? vKhata() : vBills(r); break;
    case 'billnew': html = vBillNew(); break;
    case 'galla': html = S.set.mode === 'udhar' ? vKhata() : vGalla(r); break;
    case 'items': html = vItems(); break;
    case 'welcome': html = vWelcome(r); break;
    case 'ready': html = vReady(); break;
    case 'orders': html = S.set.mode === 'udhar' ? vKhata() : vOrders(r); break;
    case 'o': html = S.orders.find((x) => x.id === r.id) ? vOrder(r.id) : vOrders(r); break;
    case 'onew': html = vOrderNew(r); break;
    case 'sup': html = vSup(); break;
    case 'notify': html = vNotify(); break;
    case 's': html = S.suppliers.find((x) => x.id === r.id) ? vSupOne(r.id) : vSup(); break;
    case 'brand': html = vBrand(); break;
    case 'logo': html = vLogo(); break;
    case 'trash': html = vTrash(); break;
    case 'soon': html = vSoon(r.id); break;
    case 'scan': html = vScan(); break;
    case 'online': html = vOnline(); break;
    case 'inbox': html = vInbox(); break;
    case 'milk': html = vMilk(r); break;
    case 'fest': html = vFest(r); break;
    case 'promises': html = vPromises(); break;
    case 'mbimport': html = vMbImport(); break;
    case 'milkneed': html = vMilkNeed(); break;
    default: history.replaceState(null, '', homeRoute()); html = S.set.mode === 'udhar' ? vKhata() : vHome();
  }
  const banner = S.set.onboarded && S.set.demo ? `<div class="banner" role="status">${ic('spark', 18)}<span class="grow">${L('यह डेमो दुकान है — नमूने का हिसाब।', 'This is a demo shop with sample data.')}</span><button class="btn small" data-act="demo-end">${L('असली हिसाब शुरू करें', 'Start real')}</button></div>` : '';
  const staffB = staffOn() ? `<div class="banner" role="status" style="background:#E8EEF8;color:#1C3D6E"><span style="font-size:1.1rem">👥</span><span class="grow"><b>${L('स्टाफ़ मोड', 'Staff mode')}</b></span><button class="btn small" data-act="staff-exit">🔓 ${L('मालिक', 'Owner')}</button></div>` : '';
  const memo = S.saveErr ? `<div class="banner" role="alert" style="background:#FBE3E0;color:#8A1C14">${L('पिछला बदलाव सेव नहीं हुआ — बैकअप फ़ाइल बनाएँ और फ़ोन में जगह ख़ाली करें।', 'Last change was not saved — make a backup and free up space.')}</div>` : db.isMemory() ? `<div class="banner" role="alert">${L('इस ब्राउज़र में डेटा सेव नहीं हो पा रहा। बैकअप फ़ाइल ज़रूर बनाएँ।', 'Data cannot be saved in this browser. Please make a backup file.')}</div>` : '';
  const bkB = S.set.onboarded && ['home', 'khata', ''].includes(r.name || '') ? backupBanner() : '';
  $app.innerHTML = banner + staffB + memo + bkB + html + (S.set.onboarded && !['entry', 'c', 'trash', 'billnew', 'items', 'welcome', 'brand', 'logo', 'o', 'onew', 'sup', 's', 'notify', 'collect', 'cos', 'report', 'poster', 'plan', 'stock', 'scan', 'online', 'inbox', 'milk', 'fest', 'promises', 'mbimport', 'milkneed'].includes(r.name) ? vTabs(r) : '');
  renderSheet();
  const f = $app.querySelector('[data-autofocus]'); if (f) f.focus();
  if (r.raw !== lastRaw) { window.scrollTo(0, 0); lastRaw = r.raw; }
  if (r.name === 'logo') drawLogos();
  if (r.name !== 'billnew' && S.bill && !S.bill.lines.length) S.bill = null;
  if (r.name !== 'onew' && S.ord && !S.ord.lines.length) S.ord = null;
  if (r.name === 'entry' && S.entry && S.entry.autoVoice) { S.entry.autoVoice = false; setTimeout(startMic, 250); }
}

// ---------- हिस्से ----------
function vTabs(r) {
  const cur = r.name || (S.set.mode === 'udhar' ? 'khata' : 'home');
  const T = isDist() ? [['home', 'home', L('होम', 'Home'), '#/home'], ['khata', 'book', L('दुकानें', 'Shops'), '#/khata'], ['dorder', 'order', L('ऑर्डर', 'Orders'), '#/dorder'], ['deliver', 'truck', L('डिलीवरी', 'Delivery'), '#/deliver'], ['more', 'more', L('और', 'More'), '#/more']]
    : S.set.mode === 'udhar'
    ? [['khata', 'book', L('उधार खाता', 'Khata'), '#/khata'], ['more', 'more', L('और', 'More'), '#/more']]
    : [['home', 'home', L('होम', 'Home'), '#/home'], ['khata', 'book', L('खाता', 'Khata'), '#/khata'], ['bill', 'bill', L('बिल', 'Bill'), '#/bill'], ['orders', 'order', L('ऑर्डर', 'Orders'), '#/orders'], ['galla', 'galla', L('हिसाब', 'Accounts'), '#/galla'], ['more', 'more', L('और', 'More'), '#/more']];
  const on = (k) => cur === k || (cur === 'soon' && route().id === k);
  return `<nav class="tabbar" aria-label="${L('मुख्य मेनू', 'Main menu')}"><div class="tabbar-in">${T.filter(([k]) => !staffOn() || (k !== 'more' && k !== 'galla')).map(([k, i, t, h]) => `<a class="tab ${on(k) ? 'on' : ''}" href="${h}" ${on(k) ? 'aria-current="page"' : ''}>${ic(i, 24, 'currentColor', on(k) ? 2.3 : 2)}${t}</a>`).join('')}</div></nav>`;
}

// नई शुरुआत: पहली स्क्रीन (भाषा) और कदम 1-4; सेटिंग तभी सेव होती है जब आख़िरी कदम पूरा हो
const obDraft = () => S.ob || (S.ob = { phone: S.set.shop.phone || '', name: S.set.shop.name || '', owner: S.set.shop.owner || '', cat: '', dcat: S.set.dcat || '', q: '' });
const obCatName = (k) => (k === 'dist' ? L('दूध-पनीर वितरक', 'Milk / paneer distributor') : k === 'other' ? L('दूसरी दुकान', 'Other shop') : L(catOf(k).hi, catOf(k).en));
function vStart() {
  const en = S.set.lang === 'en';
  const lc = (k, g, bg, col, t, d) => { const on = (k === 'en') === en; return `<button class="mode-card ${on ? 'on' : ''}" data-act="ob-lang" data-k="${k}" aria-pressed="${on}" lang="${k}">
    <span class="mode-ic" style="background:${bg}"><b class="num" style="font-size:1.35rem;color:${col}">${g}</b></span>
    <span class="grow"><span class="row between"><span class="h2">${t}</span><span class="dot"></span></span><span style="display:block;color:#4A5060;margin-top:.2rem">${d}</span></span></button>`; };
  return `<main class="screen no-tabs" style="padding-top:2rem">
  <div style="text-align:center"><img src="icons/logo.svg" alt="" style="width:4.6rem;height:4.6rem;border-radius:1.1rem">
  <div class="num" style="font-weight:800;font-size:1.75rem;line-height:1.15;color:var(--ink);margin-top:.5rem">${L('दुकानदार डायरी', 'Dukandar Diary')}</div><div class="sub">${L('हर दुकान का पक्का हिसाब', 'Every shop’s trusted ledger')}</div></div>
  <div style="margin-top:.8rem"><h1 class="h2" style="margin:0">अपनी भाषा चुनें</h1><div class="sub">Choose your language</div></div>
  ${lc('hi', 'अ', '#FDF0DA', '#B26A00', 'हिंदी', 'नमस्ते! ऐप हिंदी में चलेगा')}${lc('en', 'A', '#E6ECF6', '#1C3D6E', 'English', 'Hello! Use the app in English')}
  <div class="grow"></div>
  <a class="btn primary block" href="#/setup?s=1">${L('आगे बढ़ें', 'Continue')}</a>
  <button class="btn block" data-act="cloud-restore" style="border-color:var(--ink);color:var(--ink)">${L('पहले से हिसाब है? Google से वापस लाएँ', 'Already have data? Restore with Google')}</button>
  <div class="grid2"><button class="btn ghost" data-act="demo">${L('डेमो दुकान देखें', 'See demo shop')}</button><button class="btn ghost" data-act="restore">${L('बैकअप फ़ाइल से लाएँ', 'Restore backup file')}</button></div>
  <p class="sub" style="text-align:center;margin:0">${L('कोई विज्ञापन नहीं · हिसाब आपके फ़ोन में सुरक्षित', 'No ads · Your data stays safe on your phone')}</p>
  </main>`;
}

const DCAT_T = { dairy: [() => L('दूध और डेयरी', 'Milk & dairy'), () => L('दूध, दही, छाछ, खोआ', 'Milk, curd, buttermilk, khoa')], paneer: [() => L('सिर्फ़ पनीर', 'Only paneer'), () => L('पैकेट और खुला, स्टॉक ग्राम में', 'Packets and loose, stock in grams')], all: [() => L('सब सामान', 'All products'), () => L('दूध, पनीर और बाज़ार का सामान', 'Milk, paneer and market items')] };
const dcatPicker = (cur) => `<div style="display:flex;flex-direction:column;gap:.5rem">${Object.entries(DCAT_T).map(([k, [t, d]]) => `<label class="card" style="display:flex;gap:.6rem;align-items:center;padding:.7rem .8rem;cursor:pointer"><input type="radio" name="dcat" value="${k}" ${cur === k ? 'checked' : ''} style="width:1.2rem;height:1.2rem"><span><b style="display:block">${t()}</b><span class="sub">${d()}</span></span></label>`).join('')}</div>`;
const catPicker = (cur) => `<div class="cat-grid">${Object.entries(CATS).map(([k, c]) => `<label><input type="radio" name="cat" value="${k}" ${cur === k ? 'checked' : ''}><span>${esc(L(c.hi, c.en))}</span></label>`).join('')}</div>`;
function vSetup(r) {
  const ob = obDraft(), gap = firstGap(ob);
  let s = obStep(r.q.get('s')); if (gap && s > gap) s = gap;
  const head = `<div class="row" style="gap:.75rem"><a class="icon-btn" href="${s > 1 ? `#/setup?s=${s - 1}` : '#/start'}" aria-label="${L('वापस', 'Back')}">${ic('back', 22)}</a>
  <div class="grow"><div class="sub" style="font-weight:600">${L('कदम', 'Step')} ${s} / ${OB_STEPS}</div><div class="ob-bar" role="progressbar" aria-valuemin="1" aria-valuemax="${OB_STEPS}" aria-valuenow="${s}">${[...Array(OB_STEPS)].map((_, i) => `<i class="${i < s ? 'on' : ''}"></i>`).join('')}</div></div></div>`;
  const ttl = (h, sub) => `<div><h1 class="h1" style="margin:0">${h}</h1><p class="muted" style="margin:.25rem 0 0">${sub}</p></div>`;
  const err = `<p class="due" data-err style="margin:0;font-weight:600"></p>`;
  let body;
  if (s === 1) body = ttl(L('आपका मोबाइल नंबर', 'Your mobile number'), L('बिल और WhatsApp रिमाइंडर पर दिखेगा, ताकि ग्राहक आपको पहचानें।', 'Shown on bills and WhatsApp reminders so customers know it is you.')) +
    `<form data-form="ob1" class="ob-form"><div><label class="lbl" for="sp">${L('मोबाइल नंबर', 'Mobile number')}</label><div class="field"><span class="muted">+91</span><input id="sp" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="16" value="${esc(ob.phone)}" placeholder="98765 43210" data-autofocus></div></div>
    <div class="card got row" style="gap:.6rem"><b aria-hidden="true">✓</b><span style="font-size:.92rem;font-weight:600">${L('कोई OTP या लॉगिन नहीं। नंबर बाद में सेटिंग से बदल सकते हैं।', 'No OTP or login. You can change the number later in settings.')}</span></div>
    ${err}<div class="grow"></div><button class="btn primary block" type="submit">${L('आगे', 'Next')}</button><a class="btn ghost block" href="#/setup?s=2">${L('अभी नहीं, बाद में डालूँगा', 'Not now, I’ll add it later')}</a></form>`;
  else if (s === 2) body = ttl(L('हिसाब का बैकअप', 'Back up your data'), L('फ़ोन खोया, बदला या Chrome का डेटा मिटा, तब भी हिसाब सुरक्षित रहे। पहले से हिसाब है, तो यहीं वापस आ जाएगा।', 'Keep your data safe even if the phone is lost, changed or Chrome data is cleared. If you already have data, it comes back right here.')) +
    (CL.st ? `<div class="card got row" style="gap:.6rem"><b aria-hidden="true">✓</b><span style="font-size:.92rem;font-weight:600">${L('क्लाउड बैकअप चालू', 'Cloud backup on')}: ${esc(CL.st.email)}</span></div><div class="grow"></div><a class="btn primary block" href="#/setup?s=3">${L('आगे', 'Next')}</a>`
    : `<div class="card sand" style="font-size:.92rem;line-height:1.6"><div>☁️ ${L('हर बदलाव अपने-आप Google खाते में सेव', 'Every change saved to your Google account')}</div><div>📱 ${L('नए फ़ोन में इसी खाते से लॉगिन, सारा हिसाब वापस', 'Log in on a new phone, everything comes back')}</div><div>💸 ${L('मुफ़्त, कोई विज्ञापन नहीं', 'Free, no ads')}</div></div>
    ${err}<div class="grow"></div><button class="btn primary block" data-act="ob-google">${ic('user', 20)} ${L('Google से बैकअप चालू करें', 'Turn on backup with Google')}</button><a class="btn ghost block" href="#/setup?s=3">${L('अभी नहीं', 'Not now')}</a>`);
  else if (s === 3) {
    const nm = esc(ob.name.trim()) || L('आपकी दुकान', 'Your shop');
    body = ttl(L('दुकान का नाम क्या है?', 'What is your shop’s name?'), L('यही नाम बिल, रसीद और ग्राहक के संदेश पर छपेगा।', 'This name goes on bills, receipts and customer messages.')) +
    `<form data-form="ob2" class="ob-form"><div><label class="lbl" for="sn">${L('दुकान का नाम', 'Shop name')} *</label><div class="field"><input id="sn" name="name" required maxlength="40" value="${esc(ob.name)}" placeholder="${L('जैसे: गुप्ता जनरल स्टोर', 'e.g. Gupta General Store')}" data-in="obname" data-autofocus></div></div>
    <div><label class="lbl" for="so">${L('आपका नाम (ज़रूरी नहीं)', 'Your name (optional)')}</label><div class="field"><input id="so" name="owner" maxlength="40" value="${esc(ob.owner)}" placeholder="${L('जैसे: सुनील गुप्ता', 'e.g. Sunil Gupta')}"></div></div>
    <div class="card sand"><div class="sub" style="font-weight:600">${L('ग्राहक को ऐसा दिखेगा', 'Your customer will see')}</div><div class="ob-bubble">${L(`नमस्ते रमेश जी, <b data-obname>${nm}</b> में आपका ₹450 बाकी है। UPI से भेज दें।`, `Hello Ramesh ji, your ₹450 is due at <b data-obname>${nm}</b>. Please pay by UPI.`)}<div class="sub" style="margin-top:.2rem">— <span data-obname>${nm}</span>${ob.phone ? ', ' + esc(ob.phone) : ''}</div></div></div>
    ${err}<div class="grow"></div><button class="btn primary block" type="submit">${L('आगे', 'Next')}</button></form>`;
  } else if (s === 4) body = ttl(L('आपकी दुकान किस चीज़ की है?', 'What kind of shop is it?'), L('इसी से सामान की सूची, बिल और ऑर्डर तैयार होंगे।', 'We set up items, bills and orders from this.')) +
    `<div class="field">${ic('search', 20, '#5B6170')}<input type="search" value="${esc(ob.q)}" data-in="obq" placeholder="${L('खोजें: जैसे जूते, स्टेशनरी, गिफ़्ट', 'Search: e.g. shoes, stationery, gifts')}" aria-label="${L('दुकान का प्रकार खोजें', 'Search shop type')}"></div>
    <div class="ob-grid">${OB_CATS.filter((k) => obMatch(k, k === 'dist' ? 'दूध पनीर वितरक सप्लायर distributor supplier milk paneer' : `${catOf(k).hi} ${catOf(k).en}`, ob.q)).map((k) => { const [g, bg, col] = OB_ICON[k], on = ob.cat === k; return `<button class="ob-tile ${on ? 'on' : ''}" data-act="ob-cat" data-k="${k}" aria-pressed="${on}"><span class="ob-ic" style="background:${bg};color:${col}">${g}</span><span>${esc(obCatName(k))}</span></button>`; }).join('')}</div>
    ${err}<div class="grow"></div><button class="btn primary block" data-act="ob-next">${L('आगे', 'Next')}</button>`;
  else {
    const sug = suggestMode(ob.cat), m = S.pickMode;
    const card = (k, icon, bg, col, title, desc, tag, tagCls) => `<button class="mode-card ${m === k ? 'on' : ''}" data-act="pick-mode" data-k="${k}" aria-pressed="${m === k}">
    <span class="mode-ic" style="background:${bg}">${ic(icon, 26, col)}</span>
    <span class="grow"><span class="row between"><span class="h2">${title}</span><span class="dot"></span></span>
    <span style="display:block;color:#4A5060;margin-top:.2rem">${desc}</span><span class="row" style="gap:.35rem;flex-wrap:wrap;margin-top:.55rem"><span class="tag ${tagCls}">${tag}</span>${k === sug ? `<span class="tag gold">${L(`${esc(obCatName(ob.cat))} के लिए सुझाव`, `Suggested for ${esc(obCatName(ob.cat))}`)}</span>` : ''}</span></span></button>`;
    body = ttl(L('ऐप कैसे चलाएँगे?', 'How will you use the app?'), L('बाद में कभी भी बदल सकते हैं, कोई हिसाब नहीं खोएगा।', 'You can change this anytime, nothing is lost.')) +
    card('udhar', 'book', '#FDF0DA', '#B26A00', L('सिर्फ़ उधार खाता', 'Credit book only'), L('ग्राहकों का उधार-जमा, WhatsApp रिमाइंडर और UPI से वसूली', 'Customer credit, WhatsApp reminders, UPI collection'), L('हमेशा मुफ़्त', 'Always free'), 'got') +
    card('full', 'store', '#E6ECF6', '#1C3D6E', L('पूरी दुकान', 'Full shop'), L('बिल, गल्ला, स्टॉक, सप्लायर, रिपोर्ट और उधार खाता, सब एक जगह', 'Bills, cash, stock, suppliers, reports and the credit book'), L('बिल-गल्ला हमेशा मुफ़्त', 'Billing free forever'), 'got') +
    card('dist', 'truck', '#EFE6F7', '#5B2A86', L('वितरक / सप्लायर', 'Distributor / supplier'), L('दुकानों को रोज़ माल देने वाले: ऑर्डर, डिलीवरी, कैरेट और वसूली', 'Supply shops daily: orders, delivery, crates and collection'), L('नया', 'New'), 'gold') +
    `<form data-form="ob4" class="ob-form">${m === 'dist' ? `<div><span class="lbl">${L('आप क्या बाँटते हैं?', 'What do you distribute?')} *</span>${dcatPicker(ob.dcat)}</div>` : ''}${err}<div class="grow"></div><button class="btn primary block" type="submit">${L('शुरू करें', 'Start')}</button></form>`;
  }
  return `<main class="screen no-tabs ob">${head}${body}</main>`;
}
// सेटअप के बाद: पहला काम चुनें
function vReady() {
  const s = S.set, dist = isDist();
  const modeName = { udhar: L('सिर्फ़ उधार खाता', 'Credit book only'), full: L('पूरी दुकान', 'Full shop'), dist: L('वितरक / सप्लायर', 'Distributor / supplier') }[s.mode] || '';
  const row = (k, v, chg) => `<div class="sumrow" style="align-items:center;gap:.6rem"><span class="sub" style="min-width:4.2rem">${k}</span><b class="grow" style="min-width:0">${v}</b>${chg}</div>`;
  const chg = (attr) => `<${attr.startsWith('href') ? 'a' : 'button'} class="btn small plain" ${attr}>${L('बदलें', 'Change')}</${attr.startsWith('href') ? 'a' : 'button'}>`;
  const act = (href, actn, icon, bg, col, t, sub) => `<${actn ? `button data-act="${actn}"` : `a href="${href}"`} class="mode-card" style="align-items:center;text-decoration:none;color:inherit"><span class="mode-ic" style="background:${bg}">${ic(icon, 24, col)}</span><span class="grow"><span class="h2" style="display:block">${t}</span><span class="sub">${sub}</span></span>${ic('chev', 20, '#1C3D6E')}</${actn ? 'button' : 'a'}>`;
  const acts = dist
    ? act('#/welcome?s=2', '', 'box', '#E6ECF6', '#1C3D6E', L('कंपनी और सामान जोड़ें', 'Add companies & items'), L('जिनका माल देते हैं, दाम के साथ', 'Whose goods you supply, with rates')) +
      act('#/welcome?s=3', '', 'store', '#FDF0DA', '#B26A00', L('अपनी दुकानें जोड़ें', 'Add your shops'), L('रूट और पैसा कब देती हैं', 'Route and payment cycle'))
    : act('#/entry', '', 'bookplus', 'var(--due-soft)', '#B3261E', L('पहला उधार लिखें', 'Write first credit'), L('ग्राहक का नाम, नंबर और रकम, 10 सेकंड में', 'Name, number and amount in 10 seconds')) +
      (s.mode === 'full' ? act('#/billnew', '', 'bill', 'var(--ink-soft)', '#1C3D6E', L('पहला बिल बनाएँ', 'Make first bill'), catOf(s.cat).items.length ? L(`${esc(obCatName(s.cat))} का सामान पहले से सूची में`, `${esc(obCatName(s.cat))} items are ready to add`) : L('सामान का नाम और दाम डालें', 'Add item name and price')) : '');
  return `<main class="screen no-tabs" style="gap:.8rem">
  <div style="text-align:center;padding-top:1rem"><span class="ob-done" aria-hidden="true">✓</span><h1 class="h1" style="margin:.6rem 0 0">${L(`${esc(shopName())} तैयार है!`, `${esc(shopName())} is ready!`)}</h1><p class="muted" style="margin:.2rem 0 0">${L('अब पहला काम चुनें', 'Now pick your first task')}</p></div>
  <div class="card" style="padding:.4rem .9rem">${row(L('मोबाइल', 'Mobile'), s.shop.phone ? '+91 ' + esc(s.shop.phone) : `<span class="sub">${L('नहीं डाला', 'Not added')}</span>`, chg('data-act="shop-edit"'))}
  ${dist ? '' : row(L('दुकान', 'Shop'), esc(obCatName(s.cat)), chg('data-act="cat-open"'))}${row(L('तरीका', 'Mode'), modeName, chg(`href="#/more"`))}</div>
  ${acts}${act('', 'ext-imp', 'doc', 'var(--got-soft)', '#14633A', L('OkCredit / Khatabook से हिसाब लाएँ', 'Bring data from OkCredit / Khatabook'), L('उनकी बैकअप फ़ाइल (PDF / Excel) से ग्राहक और बकाया', 'Customers and dues from their backup file (PDF / Excel)'))}
  <div class="grow"></div><a class="btn ghost block" href="${homeRoute()}">${L('अभी होम पर जाएँ', 'Go to home now')}</a>
  ${s.mode === 'full' ? `<p class="sub" style="text-align:center;margin:0">${L('लोगो, गल्ले का पैसा और सामान बाद में होम के “सेटअप पूरा करें” से', 'Logo, cash in hand and items later from “Finish shop setup” on Home')}</p>` : ''}</main>`;
}

function vHome() {
  const s = summary(S.customers, S.entries), T = todayKey(), g = dayCash(T, S), en = S.set.lang === 'en';
  const old = filterRows(s.rows, { tab: 'old' })[0], low = liveItems().filter((i) => isLow(i, stk(i))), b = buckets(S.orders, T);
  const pr = profitOf(S.bills, S.items, (x) => dayKey(x.at) === T), avg = g.billCount ? Math.round(g.sales / g.billCount / 100) * 100 : 0;
  const nRem = dueNow(todayRems(), Date.now(), ackIds()).length;
  const pct = (v) => (g.sales ? Math.round((v * 100) / g.sales) : 0);
  const sec = (hi, enT, link) => `<div class="hv-sec"><div><b class="hv-t">${hi}</b><div class="sub">${enT}</div></div>${link || ''}</div>`;
  const chipI = (icon, bg, col) => `<span class="hv-chip" style="background:${bg}">${ic(icon, 22, col)}</span>`;
  const qa = (href, icon, bg, col, t, sub, act) => `${act ? `<button data-act="${act}" data-k="shop"` : `<a href="${href}"`}>${chipI(icon, bg, col)}<span>${t}</span><span class="sub" style="font-size:.72rem">${sub}</span>${act ? '</button>' : '</a>'}`;
  // मुनीम जी के सुझाव: पुराना उधार, कम स्टॉक, ऑर्डर
  const sug = [];
  if (old) sug.push(`<a class="hv-sug" href="#/c/${esc(old.id)}" style="background:var(--due-soft)"><i style="background:var(--due)"></i><span class="grow"><b>${esc(old.name)} ${L('का', '')} ${fmt(old.bal)} ${L('बाकी', 'due')}, ${old.dueDays} ${L('दिन से', 'days')}</b><span class="sub" style="display:block">${L('QR वाला WhatsApp रिमाइंडर', 'Send reminder with QR')}</span></span><span class="btn small">${L('भेजें', 'Send')}</span></a>`);
  if (low.length) sug.push(`<a class="hv-sug" href="#/stock" style="background:var(--gold-soft)"><i style="background:var(--gold-ink)"></i><span class="grow"><b>${L('कम स्टॉक', 'Low stock')}: ${low.slice(0, 2).map((i) => `${esc(i.name)} ${qtyTxt(stk(i))}`).join(', ')}</b><span class="sub" style="display:block">${low.length} ${L('सामान', 'items')}</span></span><span class="btn small">${L('देखें', 'View')}</span></a>`);
  if (b.missed.length || b.today.length) sug.push(`<a class="hv-sug" href="#/orders?t=${b.missed.length ? 'missed' : 'today'}" style="background:var(--ink-soft)"><i style="background:var(--ink)"></i><span class="grow"><b>${L('आज', 'Today')} ${b.today.length} ${L('डिलीवरी', 'deliveries')}${b.missed.length ? `, ${b.missed.length} ${L('छूटी', 'missed')}` : ''}</b><span class="sub" style="display:block">${[...b.missed, ...b.today].slice(0, 1).map((o) => `#${o.no} ${esc((cust(o.cid) || {}).name || '')}${o.time ? ' · ' + timeTxt(o.time) : ''}`).join('')}</span></span><span class="btn small">${L('देखें', 'View')}</span></a>`);
  // ग्राहक / सप्लायर
  const sups = S.suppliers.filter((x) => !x.del); let supDue = 0; for (const x of sups) { const v = supBal(stxOf(x.id)).bal; if (v > 0) supDue += v; }
  // हाल के लेन-देन
  const rec = [...S.entries.filter((e) => !e.del).map((e) => ({ at: e.at, e })), ...S.bills.filter((x) => !x.del).map((x) => ({ at: x.at, b: x }))].sort((x, y) => (x.at < y.at ? 1 : -1)).slice(0, 5);
  const recRow = ({ e, b: bl, at }) => { if (e) { const c = cust(e.cid) || {}, ud = e.kind === 'udhar'; return `<a class="item" href="#/c/${esc(e.cid)}"><span class="av ${ud ? 'due' : 'got'}">${esc(ini(c.name || '?'))}</span><span class="grow"><span class="name" style="display:block">${esc(c.name || '')}</span><span class="sub">${ud ? L('उधार दिया', 'Credit given') : L('पैसा मिला', 'Payment received')} · ${timeOf(at)}</span></span><b class="num ${ud ? 'due' : 'got'}">${ud ? '+' : '−'}${fmt(e.amt)}</b></a>`; }
    return `<a class="item" href="#/bill"><span class="av">#</span><span class="grow"><span class="name" style="display:block">${L('बिल', 'Bill')} #${esc(String(bl.no || ''))}</span><span class="sub">${bl.pay === 'udhar' ? L('उधार', 'Credit') : bl.pay === 'upi' ? 'UPI' : L('नकद बिल', 'Cash bill')} · ${timeOf(at)}</span></span><b class="num">${fmt(bl.total)}</b></a>`; };
  // महीने की झलक
  const idx = dayIndex(S), M = T.slice(0, 7), dsale = (k) => { const v = idx.get(k); return v ? v.cashSales + v.upiSales + v.udharSales : 0; };
  const days = []; for (let k = M + '-01'; k <= T; k = addDays(k, 1)) days.push([k, dsale(k)]);
  const mTot = days.reduce((t, [, v]) => t + v, 0), mMax = Math.max(1, ...days.map(([, v]) => v)), best = days.reduce((a, x) => (x[1] > a[1] ? x : a), ['', 0]);
  const pm = addDays(M + '-01', -1).slice(0, 7); let pTot = 0; for (let k = pm + '-01', i = 0; i < days.length && k.slice(0, 7) === pm; k = addDays(k, 1), i++) pTot += dsale(k);
  const up = pTot ? Math.round(((mTot - pTot) * 100) / pTot) : null;
  return `<main class="screen hv">
  <div class="row" style="gap:.6rem">${S.brand.logo ? `<img src="${S.brand.logo}" alt="" class="hv-logo" style="object-fit:contain;background:#fff">` : `<span class="hv-logo">${esc(ini(shopName()))}</span>`}
  <div class="grow" style="min-width:0"><h1 class="h1" style="font-size:1.3rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(shopName())}</h1><div class="sub">${new Date().toLocaleDateString(en ? 'en-IN' : 'hi-IN', { weekday: 'long', day: 'numeric', month: 'long' })} · <span class="got" style="font-weight:700">✓ ${CL.st ? L('सुरक्षित', 'Synced') : L('फ़ोन में सुरक्षित', 'Saved on phone')}</span></div></div>
  <button class="hv-lang" data-act="lang" aria-label="${L('भाषा बदलें', 'Change language')}"><b class="${en ? '' : 'on'}">हिं</b>|<b class="${en ? 'on' : ''}">EN</b></button>
  <button class="icon-btn" data-act="ask" aria-label="${L('बोलकर पूछें', 'Ask by voice')}">${ic('mic', 22)}</button>
  <a class="icon-btn" href="#/notify" aria-label="${L('सूचनाएँ', 'Notifications')}" style="position:relative">${ic('bell', 22)}${nRem ? `<span class="dot-n">${nRem}</span>` : ''}</a></div>
  ${remCard()}${dpCard()}
  <div class="card ink hv-hero"><div class="row between"><div><span style="color:#C9D6EA">${L('आज की बिक्री', 'Sales today')}</span><div style="color:#9FB2CF;font-size:.8rem">${en ? '' : "Today's sales · "}${g.billCount} ${L('बिल', 'bills')}</div></div><span class="hv-pill">${xs() && !g.closed ? L('रात को जुड़ेगी', 'Adds at night') : g.firstBillAt ? L('बोहनी ', 'First sale ') + timeOf(g.firstBillAt) : L('अभी बोहनी नहीं', 'No sale yet')}</span></div>
  <div class="big" style="font-size:2.3rem;margin:.2rem 0 .5rem">${fmt(g.sales)}</div>
  <div class="hv-3"><div><div class="hv-l">${L('खर्च', 'Expenses')}</div><b class="num">${fmt(g.shopExp)}</b></div><div><div class="hv-l">${L('मुनाफ़ा (अनुमान)', 'Profit (est.)')}</div><b class="num" style="color:var(--gold)">${pr.covered ? fmt(Math.round(pr.profit / 100) * 100) : '—'}</b></div><div><div class="hv-l">${L('औसत बिल', 'Avg bill')}</div><b class="num">${fmt(avg)}</b></div></div>
  ${g.sales ? `<div class="hv-bar" role="img" aria-label="${L('नकद', 'Cash')} ${pct(g.cashSales)}%, UPI ${pct(g.upiSales)}%, ${L('उधार', 'Credit')} ${pct(g.udharSales)}%"><i style="width:${pct(g.cashSales)}%;background:#6E9BE0"></i><i style="width:${pct(g.upiSales)}%;background:var(--gold)"></i><i style="width:${pct(g.udharSales)}%;background:#F08A80"></i></div>` : ''}
  <div class="hv-3" style="margin-top:.45rem"><div><div class="hv-l"><i class="hv-dot" style="background:#6E9BE0"></i>${L('नकद', 'Cash')}</div><b class="num">${fmt(g.cashSales)}</b></div><div><div class="hv-l"><i class="hv-dot" style="background:var(--gold)"></i>UPI</div><b class="num">${fmt(g.upiSales)}</b></div><div><div class="hv-l"><i class="hv-dot" style="background:#F08A80"></i>${L('उधार', 'Credit')}</div><b class="num">${fmt(g.udharSales)}</b></div></div>
  ${xs() && g.cashOrder + g.upOrder + g.upiOrder ? `<div class="row" style="gap:.9rem;color:#DDE6F3;font-size:.86rem;flex-wrap:wrap;margin-top:.4rem"><span>${L('ऑर्डर का पैसा', 'Order money')}:</span><span>💵 ${fmt(g.cashOrder)}</span><span>🔝 ${fmt(g.upOrder)}</span><span>📱 ${fmt(g.upiOrder)}</span></div>` : ''}
  <div style="height:1px;background:rgba(255,255,255,.18);margin:.7rem 0"></div>
  <div class="row between" style="gap:.6rem"><div><div class="hv-l">${xs() ? `🔝 ${L('ऊपर गल्ले में होना चाहिए', 'Kept-aside should have')}` : L('गल्ले में होना चाहिए', 'Cash in drawer')}</div><b class="num" style="font-size:1.25rem">${fmt(xs() ? upperBal(S) : g.expected)}</b></div>
  <a class="btn small" href="#/galla" style="background:var(--gold);border-color:var(--gold);color:#3A2600">${g.closed ? '✓ ' + L('दिन बंद', 'Day closed') : (new Date().getHours() >= 20 ? '🌙 ' : '') + L('दिन बंद करें', 'Close day')}</a></div>
  <button class="btn small block" data-act="qs-add" style="margin-top:.6rem;background:transparent;border-color:rgba(255,255,255,.4);color:#fff">+ ${L('बिक्री लिखो', 'Add sale')}</button></div>
  <div class="grid2"><a class="card" href="#/khata" style="text-decoration:none;color:inherit"><div class="sub">${L('लेना है', 'To collect')}</div><div class="big due">${fmt(s.lena)}</div><div class="sub">${s.dueCount} ${L('ग्राहक', 'customers')}${s.oldCount ? ` · ${s.oldCount} ${L('पुराने (30+ दिन)', 'old (30+ days)')}` : ''}</div></a>
  <div class="card"><div class="sub">${L('आज मिला', 'Received today')}</div><div class="big got">${fmt(s.todayGot)}</div><div class="sub">${L('आज उधार दिया', 'Given today')} ${fmt(s.todayGave)}</div></div></div>
  <a class="card row hv-voice" href="#/entry?voice=1">${chipI('mic', 'var(--gold-ink)', '#fff')}<span class="grow"><b style="display:block">${L('बोलकर लिखें', 'Speak to add')}</b><span class="sub">${L('जैसे: “रमेश को 250 का उधार”', 'e.g. “250 credit to Ramesh”')}</span></span>${ic('chev', 22, '#8A5200')}</a>
  <div class="card">${sec(L('जल्दी करें', 'Quick actions'), en ? '' : 'Quick actions')}<div class="hv-qa" style="margin-top:.6rem">
  ${qa('#/billnew', 'bill', 'var(--ink)', '#fff', L('बिल बनाओ', 'New bill'), en ? '' : 'New bill')}${qa('#/entry', 'bookplus', 'var(--due-soft)', '#B3261E', L('उधार लिखो', 'Add credit'), en ? '' : 'Add udhar')}${qa('#/entry?k=jama', 'plus', 'var(--got-soft)', '#14633A', L('पैसा मिला', 'Got payment'), en ? '' : 'Got payment')}${qa('', 'galla', 'var(--gold-soft)', '#8A5200', L('खर्च लिखो', 'Expense'), en ? '' : 'Expense', 'exp-add')}
  ${qa('#/onew', 'order', 'var(--got-soft)', '#14633A', L('ऑर्डर', 'Order'), en ? '' : 'New order')}${qa('#/stock', 'box', 'var(--ink-soft)', '#1C3D6E', L('सामान', 'Stock'), en ? '' : 'Stock')}${qa('#/sup', 'truck', '#EFE6F7', '#5B2A86', L('सप्लायर', 'Supplier'), en ? '' : 'Supplier')}${qa('#/scan', 'cam', 'var(--gold-soft)', '#8A5200', L('बिल / कॉपी फ़ोटो', 'Bill / book photo'), en ? '' : 'Bill photo')}</div></div>
  ${sug.length ? `<div class="card">${sec(L('मुनीम जी के सुझाव', 'Munim ji suggests'), `${en ? '' : 'Smart actions · '}${sug.length} ${L('काम', 'tasks')}`)}<div style="display:flex;flex-direction:column;gap:.5rem;margin-top:.6rem">${sug.join('')}</div></div>` : ''}
  ${statusCard()}${proCards()}${onlineCard()}${milkCard()}${insightCard()}
  ${(() => { const need = [!S.brand.logo && L('लोगो', 'Logo'), !S.set.cash && L('गल्ले का पैसा', 'Cash in hand'), !liveItems().length && L('सामान', 'Items')].filter(Boolean);
    return !S.set.welcome && !S.set.demo && need.length ? `<div class="card gold"><div class="row between"><b>${L('दुकान का सेटअप पूरा करें', 'Finish shop setup')}</b><button class="btn small plain" data-act="welcome-hide" aria-label="${L('छिपाएँ', 'Hide')}">✕</button></div><div class="sub" style="margin:.25rem 0 .6rem">${L('बाकी', 'Left')}: ${need.join(' · ')}</div><a class="btn primary block" href="#/welcome?s=1">${L('अभी पूरा करें', 'Finish now')}</a></div>` : ''; })()}
  <div class="grid2"><a class="card" href="#/khata" style="text-decoration:none;color:inherit"><div class="row" style="gap:.4rem">${ic('user', 20, '#1C3D6E')}<span class="sub">${L('ग्राहक', 'Customers')} · ${live(S.customers).length}</span></div><div class="num due" style="font-weight:800;font-size:1.1rem;margin-top:.3rem">${L('लेना', 'Get')} ${fmt(s.lena)}</div></a>
  <a class="card" href="#/sup" style="text-decoration:none;color:inherit"><div class="row" style="gap:.4rem">${ic('truck', 20, '#5B2A86')}<span class="sub">${L('सप्लायर', 'Suppliers')} · ${sups.length}</span></div><div class="num" style="font-weight:800;font-size:1.1rem;margin-top:.3rem;color:#5B2A86">${L('देना', 'Pay')} ${fmt(supDue)}</div></a></div>
  <div class="grid2"><a class="card" href="#/stock" style="text-decoration:none;color:inherit"><div class="row" style="gap:.4rem">${ic('box', 20, '#1C3D6E')}<b>${L('स्टॉक', 'Stock')}</b></div><div class="num" style="font-weight:800;font-size:1.2rem;margin-top:.3rem">${liveItems().length} ${L('सामान', 'items')}</div>${low.length ? `<span class="tag due" style="margin-top:.3rem;display:inline-block">${low.length} ${L('कम', 'low')}</span>` : `<div class="sub">${L('सब ठीक', 'All fine')}</div>`}</a>
  <a class="card" href="#/orders?t=${b.missed.length ? 'missed' : b.today.length ? 'today' : 'tomorrow'}" style="text-decoration:none;color:inherit"><div class="row" style="gap:.4rem">${ic('order', 20, '#14633A')}<b>${L('ऑर्डर', 'Orders')}</b></div><div class="row" style="gap:.8rem;margin-top:.3rem"><span><b class="num" style="font-size:1.2rem">${b.today.length}</b><span class="sub" style="display:block">${L('आज', 'Today')}</span></span><span><b class="num" style="font-size:1.2rem">${b.tomorrow.length}</b><span class="sub" style="display:block">${L('कल', 'Tmrw')}</span></span><span><b class="num due" style="font-size:1.2rem">${b.missed.length}</b><span class="sub" style="display:block">${L('छूटी', 'Missed')}</span></span></div>${nRem ? `<div class="sub" style="color:var(--gold-ink);margin-top:.2rem">🔔 ${nRem} ${L('याद आज', 'reminders')}</div>` : ''}</a></div>
  ${rec.length ? `<div class="card">${sec(L('हाल के लेन-देन', 'Recent transactions'), en ? '' : 'Recent transactions', `<a href="#/khata" class="sub" style="font-weight:700;color:var(--ink)">${L('सब देखें', 'See all')} →</a>`)}<div class="list" style="margin-top:.4rem">${rec.map(recRow).join('')}</div></div>` : ''}
  ${mTot ? `<div class="card">${sec(`${esc(monthName(M))} ${L('की झलक', 'so far')}`, en ? '' : 'This month so far', `<a href="#/report" class="sub" style="font-weight:700;color:var(--ink)">${L('रिपोर्ट', 'Report')} →</a>`)}
  <div class="row between" style="margin-top:.4rem;align-items:flex-end"><div><div class="big">${fmt(mTot)}</div><div class="sub">${L('बिक्री', 'Sales')} · ${days.length} ${L('दिन में', 'days')}</div></div>${up !== null ? `<span class="tag ${up >= 0 ? 'got' : 'due'}">${up >= 0 ? '▲' : '▼'} ${Math.abs(up)}% ${L('पिछले महीने से', 'vs last month')}</span>` : ''}</div>
  <div class="hv-bars" role="img" aria-label="${L('रोज़ की बिक्री', 'Daily sales')}">${days.map(([k, v]) => `<i class="${k === T ? 't' : ''}" style="height:${Math.round((v * 100) / mMax)}%" title="${k}: ${fmt(v)}"></i>`).join('')}</div>
  <div class="row between sub" style="font-size:.75rem"><span>1</span><span>${L('आज', 'Today')}</span></div>
  ${best[1] ? `<div class="sub" style="margin-top:.4rem">${L('सबसे अच्छा दिन', 'Best day')}: <b>${new Date(best[0] + 'T00:00').toLocaleDateString(en ? 'en-IN' : 'hi-IN', { day: 'numeric', month: 'short' })}</b> · ${fmt(best[1])}</div>` : ''}</div>` : ''}
  </main>`;
}

function vKhata() {
  const s = summary(S.customers, S.entries);
  const rows = filterRows(s.rows, S.ui);
  const chip = (k, t, n) => `<button class="chip ${S.ui.tab === k ? 'on' : ''}" data-act="ktab" data-k="${k}" aria-pressed="${S.ui.tab === k}">${t}${n !== undefined ? ' ' + n : ''}</button>`;
  const list = rows.map((r) => {
    const k = r.bal > 0 ? 'due' : r.bal < 0 ? 'got' : 'zero';
    const tag = r.bal > 0 ? (r.dueDays >= 30 ? `<span class="due" style="font-weight:700">${r.dueDays} ${L('दिन पुराना', 'days old')}</span>` : L('लेना है', 'to collect')) : r.bal < 0 ? L('एडवांस जमा', 'advance') : L('हिसाब बराबर', 'settled');
    return `<a class="item" href="#/c/${esc(r.id)}"><span class="av ${k}">${esc(ini(r.name))}</span><span class="grow"><span class="name" style="display:block">${esc(r.name)}</span><span class="sub">${r.lastAt ? dateLabel(r.lastAt) : L('कोई एंट्री नहीं', 'No entries')}</span></span>
    <span><span class="amt kamt ${k === 'due' ? 'due' : k === 'got' ? 'got' : 'muted'}" style="display:block">${fmt(Math.abs(r.bal))}</span><span style="font-size:.78rem;display:block;text-align:right" class="muted">${tag}</span></span></a>`;
  }).join('');
  const empty = S.customers.filter((c) => !c.del).length === 0;
  return `<main class="screen"><div class="row between"><h1 class="h1">${L('उधार खाता', 'Credit book')}</h1><button class="btn small" data-act="add-cust">${ic('plus', 18)} ${L('ग्राहक', 'Customer')}</button></div>
  ${empty ? `<div class="card empty"><div class="h2" style="color:var(--text)">${L('अभी कोई ग्राहक नहीं', 'No customers yet')}</div><p>${L('पहला ग्राहक जोड़िए या पुरानी कॉपी से सबको एक साथ लाइए।', 'Add your first customer or bring everyone from your old register.')}</p>
  <div class="grid2"><button class="btn primary" data-act="add-cust">${L('ग्राहक जोड़ें', 'Add customer')}</button><a class="btn" href="#/scan">${ic('cam', 20)} ${L('कॉपी से', 'From register')}</a></div></div>` : `
  <div class="card row between"><div><div class="sub" style="font-weight:700">${L('कुल लेना है', 'Total to collect')}</div><div class="big due" style="font-size:2.1rem">${fmt(s.lena)}</div></div><div style="text-align:right"><div class="sub">${L('आज मिला', 'Received today')}</div><div class="num got" style="font-weight:700;font-size:1.25rem">${fmt(s.todayGot)}</div></div></div>
  ${s.dueCount ? `<a class="btn block" href="#/remlist">📣 ${L('आज के रिमाइंडर', 'Today\'s reminders')} · ${rlSent().length}/${s.dueCount} ${L('भेजे', 'sent')}</a>` : ''}
  <label class="field">${ic('search', 20, '#6B7080')}<span class="sr">${L('ग्राहक खोजें', 'Search customers')}</span><input type="search" data-in="q" value="${esc(S.ui.q)}" placeholder="${L('नाम या नंबर से खोजें', 'Search by name or number')}"></label>
  <div class="chips">${chip('all', L('सब', 'All'), s.rows.length)}${chip('due', L('लेना है', 'To collect'), s.dueCount)}${chip('old', L('30+ दिन पुराना', '30+ days'), s.oldCount)}${chip('adv', L('एडवांस', 'Advance'), s.advCount)}</div>
  <div class="list" id="klist">${list || `<div class="empty">${L('कोई ग्राहक नहीं मिला', 'No customer found')}</div>`}</div>`}
  </main><a class="fab" href="#/entry">${ic('plus', 22, '#fff', 2.4)} ${L('उधार लिखो', 'Add credit')}</a>`;
}

function vCustomer(id) {
  const c = cust(id);
  const es = entriesOf(id);
  const a = account(es);
  const tl = timeline(es);
  const phone = c.phone ? `+91 ${c.phone.slice(0, 5)} ${c.phone.slice(5)}` : L('नंबर नहीं जोड़ा', 'No number');
  const k = a.bal > 0 ? 'due' : a.bal < 0 ? 'got' : 'zero';
  const act = (key, icon, t, style = '') => `<button class="card" data-act="${key}" style="display:flex;flex-direction:column;align-items:center;gap:.25rem;padding:.7rem .3rem;font-size:.82rem;font-weight:700;color:var(--ink);${style}">${ic(icon, 22)}${t}</button>`;
  const rows = tl.map((e) => `<button class="item" data-act="entry-open" data-id="${esc(e.id)}"><span class="grow"><span style="display:block;font-weight:600">${e.kind === 'udhar' ? L('उधार', 'Credit') : L('जमा', 'Paid')}${e.note ? ' — ' + esc(e.note) : ''}${e.att ? ' 📎' : ''}${e.edits ? ` <span class="tag gold">${L('बदला गया', 'edited')}</span>` : ''}${e.by === 'staff' ? ` <span class="tag">${L('स्टाफ़ ने लिखा', 'by staff')}</span>` : ''}</span>
    <span class="sub">${dateLabel(e.at)} · ${L('बाकी', 'bal')} ${fmt(e.after)}</span></span><span class="amt ${e.kind === 'udhar' ? 'due' : 'got'}">${e.kind === 'udhar' ? '+' : '−'} ${fmt(e.amt)}</span></button>`).join('');
  return `<main class="screen no-tabs" style="padding-bottom:6.5rem"><div class="row"><a class="icon-btn plain" data-act="back" href="#/khata" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a>
  <span class="av ${k}">${esc(ini(c.name))}</span><div class="grow"><h1 class="h2">${esc(c.name)}</h1><div class="sub">${esc(phone)}${isDist() ? ` · ${esc(cycleTxt(c.cycle))}${c.route ? ' · ' + esc(c.route) : ''}` : ''}</div></div>
  ${c.phone ? `<a class="icon-btn" href="tel:+91${esc(c.phone)}" aria-label="${L('कॉल करें', 'Call')}">${ic('call', 20)}</a>` : ''}<button class="icon-btn" data-act="cust-edit" aria-label="${L('ग्राहक बदलें', 'Edit customer')}">${ic('edit', 20)}</button></div>
  <div class="card cbal ${k}"><div class="row between"><span class="cbal-l">${a.bal > 0 ? L('कुल बाकी · लेना है', 'Total due · to collect') : a.bal < 0 ? L('एडवांस जमा है', 'Advance') : L('हिसाब बराबर', 'Settled')}</span>${a.dueDays >= 1 ? `<span class="tag ${a.dueDays >= 30 ? 'due' : 'gold'}">${a.dueDays} ${L('दिन से बकाया', 'days due')}</span>` : ''}</div>
  <div class="big cbal-a ${k === 'due' ? 'due' : k === 'got' ? 'got' : ''}">${fmt(Math.abs(a.bal))}</div>${loyalOn() ? `<div class="sub" style="margin-top:.2rem">⭐ ${points(id, S.bills, loyal().per, (cust(id) || {}).ptsOpen || 0).bal} ${L('पॉइंट', 'points')}</div>` : ''}${isDist() ? (() => { const cb = Object.entries(crateBal(S.drows, id)).filter(([, v]) => v); return cb.length ? `<div class="sub" style="margin-top:.3rem">${cb.map(([co, v]) => `${esc(coName(co))}: ${v} ${L('कैरेट दुकान पर', 'crates at shop')}`).join(' · ')}</div>` : ''; })() : ''}</div>
  ${a.bal > 0 ? `<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.5rem">${act('remind-wa', 'wa', 'WhatsApp', 'background:var(--got-soft);border-color:var(--got-soft);color:var(--got)')}${act('remind-sms', 'sms', 'SMS')}${act('qr-cust', 'upi', L('QR से लें', 'QR'))}${act('stmt-img', 'doc', L('पूरा खाता', 'Statement'))}</div>${S.set.shop.vpa ? act('rem-img-wa', 'upi', L('QR फ़ोटो WhatsApp पर भेजें', 'Send QR image on WhatsApp')) : ''}${isDist() ? `<div class="grid2">${act('dret-open', 'box', L('माल वापसी', 'Goods return'))}</div>${c.lim > 0 && a.bal > c.lim ? `<div class="card gold" style="margin:0">${L(`उधार सीमा ${fmt(c.lim)} से ${fmt(a.bal - c.lim)} ज़्यादा`, `${fmt(a.bal - c.lim)} over the ${fmt(c.lim)} limit`)}</div>` : ''}` : ''}
  <div class="card sand"><div class="sub" style="font-weight:700">${L('रिमाइंडर ऐसा जाएगा', 'Reminder preview')}</div><div style="font-size:.92rem;white-space:pre-line">${esc(reminder(c, a.bal)).replace(/\*([^*\n]+)\*/g, '<b>$1</b>')}</div></div>` : ''}
  ${promiseBox(c, a.bal)}
  ${tl.length ? `<button class="btn block" data-act="khata-link">🔗 ${L('खाता लिंक भेजें — ग्राहक अपना पूरा हिसाब देखे', 'Send account link — customer sees full account')}</button>` : ''}
  <button class="btn block" data-act="bs-pick" data-k="cust" data-pid="${esc(id)}">📷 ${L('बिल की फ़ोटो से उधार', 'Credit from bill photo')}</button>
  <div class="sub" style="font-weight:700">${L('लेन-देन', 'Transactions')} (${tl.length})</div>
  ${S.set.mode === 'full' ? (() => { const os = liveOrders().filter((o) => o.cid === id && !o.cancel && oState(o) !== 'done'); return `<div class="row between"><b>${L('ऑर्डर', 'Orders')}${os.length ? ' · ' + os.length : ''}</b><a class="btn small" href="#/onew?c=${esc(id)}">+ ${L('नया ऑर्डर', 'New order')}</a></div>${os.length ? `<div class="list">${os.map(orderRow).join('')}</div>` : ''}${lumpBtn(id)}`; })() : ''}
  <div class="list">${rows || `<div class="empty">${L('अभी कोई लेन-देन नहीं', 'No transactions yet')}</div>`}</div></main>
  <div style="position:fixed;left:0;right:0;bottom:0;z-index:20;background:var(--paper);border-top:1px solid var(--line);padding:.7rem 1.15rem calc(1rem + env(safe-area-inset-bottom))"><div class="grid2" style="max-width:490px;margin:0 auto">
  <a class="btn due" href="#/entry?c=${esc(id)}&k=udhar">${L('उधार दिया', 'Gave credit')}</a><a class="btn got" href="#/entry?c=${esc(id)}&k=jama">${L('पैसा मिला', 'Got payment')}</a></div></div>`;
}

// ग्राहक का खाता लिंक: उसका हिसाब लिंक के # में (सर्वर तक नहीं जाता); बाकी हो और UPI हो तो QR भी
function khataLink(c) {
  const es = entriesOf(c.id), bal = account(es).bal, pay = payLink(bal, 'Khata ' + c.name);
  const base = pay || PAY_PAGE + '?' + new URLSearchParams({ sn: shopName().slice(0, 60) }).toString();
  return base + '#k=' + khataPack({ name: c.name, bal, rows: timeline(es) });
}
// आज के रिमाइंडर: बाकी वाले ग्राहक, सबसे पुराना पहले; किसे भेजा — आज की तारीख़ के साथ सेटिंग में
const rlSent = () => (S.set.rls && S.set.rls.d === todayKey() ? S.set.rls.ids : []);
const rlList = () => summary(S.customers, S.entries).rows.filter((r) => r.bal > 0).map((r) => ({ r, c: cust(r.id) })).filter((x) => x.c).sort((a, b) => b.r.dueDays - a.r.dueDays || b.r.bal - a.r.bal);
async function rlSend(id) {
  const c = cust(id); if (!c || !c.phone) return;
  waOpen(c.phone, reminder(c, account(entriesOf(c.id)).bal));
  const ids = rlSent().slice(); if (!ids.includes(id)) ids.push(id);
  S.set.rls = { d: todayKey(), ids }; await saveSet(); render();
}
function vRemList() {
  const L2 = rlList(), sent = rlSent(), done = L2.filter((x) => sent.includes(x.c.id)).length, tot = L2.reduce((s2, x) => s2 + x.r.bal, 0), next = L2.find((x) => !sent.includes(x.c.id) && x.c.phone);
  const rows = L2.map(({ r, c }) => { const ok = sent.includes(c.id); return `<div class="item"><span class="grow"><span class="name" style="display:block">${esc(c.name)}</span><span class="sub">${fmt(r.bal)}${r.dueDays ? ' · ' + r.dueDays + L(' दिन', ' days') : ''}</span></span>${!c.phone ? `<span class="sub">${L('नंबर नहीं', 'No number')}</span>` : ok ? `<button class="tag got" data-act="rl-send" data-id="${esc(c.id)}" style="border:0">✓ ${L('भेजा', 'Sent')}</button>` : `<button class="btn small" data-act="rl-send" data-id="${esc(c.id)}" style="background:#25A162;border-color:#25A162;color:#fff">${L('भेजें', 'Send')}</button>`}</div>`; }).join('');
  return `<main class="screen no-tabs"><div class="row"><a class="icon-btn plain" data-act="back" href="${homeRoute()}" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1">${L('आज के रिमाइंडर', 'Today\'s reminders')}</h1></div>
  <p class="sub" style="margin:0">${L('एक-एक करके WhatsApp खुलेगा, भेजें आप दबाएँगे। हर मैसेज में बाकी रकम और भुगतान का लिंक।', 'WhatsApp opens one by one; you press send. Each message has the due amount and a pay link.')}</p>
  ${L2.length ? `<div class="card"><div class="row between"><span>${L2.length} ${L('ग्राहक · कुल बाकी', 'customers · total due')}</span><b class="due num">${fmt(tot)}</b></div><div style="height:.6rem;border-radius:.3rem;background:#EEF2FA;margin:.5rem 0 .3rem;overflow:hidden"><div style="height:100%;width:${Math.round((done / L2.length) * 100)}%;background:var(--brand)"></div></div><b style="font-size:.9rem;color:var(--brand)">${done} / ${L2.length} ${L('भेजे', 'sent')}</b></div>
  <div class="list">${rows}</div>${next ? `<button class="btn primary block" data-act="rl-next" style="background:#25A162;border-color:#25A162">${L('अगला', 'Next')}: ${esc(next.c.name)} ${L('को भेजें', '')} →</button>` : `<div class="card got" style="text-align:center;font-weight:700">✓ ${L2.some((x) => !x.c.phone && !sent.includes(x.c.id)) ? L('नंबर वाले सबको भेज दिया। बाकी का नंबर ग्राहक पेज पर जोड़ें।', 'Sent to everyone with a number. Add numbers for the rest.') : L('आज के सब रिमाइंडर भेज दिए', 'All reminders sent today')}</div>`}` : `<div class="card empty">${L('किसी का कुछ बाकी नहीं 🎉', 'Nobody owes anything 🎉')}</div>`}</main>`;
}
function reminder(c, bal) {
  return reminderText({ shop: shopName(), name: c.name.split(' ')[0], bal, lang: S.set.lang, link: payShort(bal), app: APP_URL });
}

function vEntry(r) {
  const key = r.raw;
  if (!S.entry || S.entry.key !== key) {
    S.entry = { key, cid: r.q.get('c') || null, kind: r.q.get('k') === 'jama' ? 'jama' : 'udhar', mode: 'cash', digits: '', note: '', date: todayStr(), q: '', heard: '', listening: false, autoVoice: r.q.get('voice') === '1' };
  }
  const E = S.entry;
  const c = E.cid ? cust(E.cid) : null;
  const amt = toPaise(E.digits || '0');
  const bal = c ? account(entriesOf(c.id)).bal : 0;
  const after = bal + (E.kind === 'udhar' ? amt : -amt);
  const col = E.kind === 'udhar' ? 'due' : 'got';
  const matches = !c ? live(S.customers).filter((x) => !E.q || nameMatches(x.name, E.q) || (x.phone || '').includes(E.q)).slice(0, 5) : [];
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', '⌫'];
  return `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="${c ? '#/c/' + esc(c.id) : homeRoute()}" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a>
  <div class="seg grow"><button class="${E.kind === 'udhar' ? 'on due' : ''}" data-act="kind" data-k="udhar" aria-pressed="${E.kind === 'udhar'}">${L('उधार दिया', 'Gave credit')}</button><button class="${E.kind === 'jama' ? 'on got' : ''}" data-act="kind" data-k="jama" aria-pressed="${E.kind === 'jama'}">${L('पैसा मिला', 'Got payment')}</button></div></div>
  <div class="card gold row" style="gap:.75rem"><button class="icon-btn ${E.listening ? 'listening' : ''}" style="width:3rem;height:3rem;background:#B26A00;border-color:#B26A00;color:#fff" data-act="mic" aria-label="${L('बोलकर लिखें', 'Speak')}">${ic('mic', 22, '#fff', 2.2)}</button>
  <div class="grow"><div style="font-size:.8rem;font-weight:700;color:var(--gold-ink)">${E.listening ? L('सुन रहा हूँ…', 'Listening…') : L('बोलकर लिखें', 'Speak to fill')}</div><div style="font-size:.95rem">${E.heard ? '“' + esc(E.heard) + '”' : L('जैसे: “रमेश को 250 का उधार, चीनी और तेल”', 'e.g. “Ramesh 250 credit, sugar and oil”')}</div></div></div>
  ${c ? `<div class="card row"><span class="av ${col}">${esc(ini(c.name))}</span><span class="grow"><span class="name" style="display:block">${esc(c.name)}</span><span class="sub">${L('बाकी', 'Balance')}: ${fmt(bal)} → <b style="color:var(--text)">${fmt(after)}</b></span></span><button class="btn small" data-act="cust-clear">${L('बदलें', 'Change')}</button></div>`
    : `<div><label class="field">${ic('search', 20, '#6B7080')}<span class="sr">${L('ग्राहक चुनें', 'Choose customer')}</span><input data-in="eq" value="${esc(E.q)}" placeholder="${L('ग्राहक का नाम लिखें', 'Type customer name')}" autocomplete="off"></label>
    <div class="list" style="margin-top:.4rem">${matches.map((m) => `<button class="item" data-act="cust-pick" data-id="${esc(m.id)}"><span class="av zero">${esc(ini(m.name))}</span><span class="grow name">${esc(m.name)}</span><span class="sub">${fmt(account(entriesOf(m.id)).bal)}</span></button>`).join('')}
    ${E.q.trim() ? `<button class="item" data-act="cust-new-q">${ic('plus', 20, '#1C3D6E')}<span class="grow name ink-t">${L('नया ग्राहक जोड़ें', 'Add new customer')}: “${esc(E.q.trim())}”</span></button>` : ''}</div></div>`}
  <div style="text-align:center"><div class="row" style="justify-content:center;gap:.5rem"><div class="big ${col}" style="font-size:2.2rem" aria-live="polite">${fmt(amt)}</div><button type="button" class="chip" data-act="ecalc" aria-label="${L('कैलकुलेटर', 'Calculator')}" style="height:1.9rem;padding:0 .55rem">🧮</button></div>${E.kind === 'jama' && c && bal > 0 ? `<div style="margin:.25rem 0"><button type="button" class="chip" data-act="ent-full" style="font-weight:700">💯 ${L('पूरा बाकी', 'Full due')} ${fmt(bal)}</button> <span class="sub">${L('या नीचे से रकम लिखें', 'or type below')}</span></div>` : ''}${E.kind === 'jama' ? `<div class="seg" style="max-width:22rem;margin:.3rem auto 0">${PM3.map(([k, t]) => `<button class="${(E.mode || 'cash') === k ? 'on got' : ''}" data-act="emode" data-k="${k}" aria-pressed="${(E.mode || 'cash') === k}">${t()}</button>`).join('')}</div>` : ''}</div>
  <div class="grid2"><label class="field">${ic('edit', 18, '#6B7080')}<span class="sr">${L('क्या सामान', 'Note')}</span><input data-in="note" value="${esc(E.note)}" maxlength="80" placeholder="${L('क्या सामान (ज़रूरी नहीं)', 'Items (optional)')}"></label>
  <label class="field"><span class="sr">${L('तारीख़', 'Date')}</span><input type="date" data-in="date" value="${esc(E.date)}" max="${todayStr()}"></label></div>
  <div class="keypad">${keys.map((k) => `<button data-act="key" data-k="${k}" aria-label="${k === '⌫' ? L('मिटाएँ', 'Delete') : k}">${k}</button>`).join('')}</div>
  <div class="foot-sticky"><div class="row between" style="padding:0 .2rem"><span style="font-weight:600;color:#3D4352">${L('ग्राहक को WhatsApp पर भी बताएँ', 'Also tell customer on WhatsApp')}</span><button class="toggle ${S.set.wa ? 'on' : ''}" data-act="wa-toggle" aria-pressed="${!!S.set.wa}" aria-label="${L('WhatsApp पर बताएँ', 'Tell on WhatsApp')}"></button></div>
  <button class="btn ${col} block" data-act="entry-save" ${c && amt > 0 ? '' : 'disabled'}>${L('सेव करें', 'Save')}</button></div></main>`;
}

// ---------- बिल ----------
const liveItems = () => S.items.filter((i) => !i.del);
const C = () => (route().name === 'onew' ? S.ord : S.bill); // बिल या ऑर्डर — जो अभी बन रहा है
const loyal = () => ({ on: false, per: 100, val: 1, min: 50, ...(S.set.loyal || {}) });
const loyalOn = () => S.set.mode === 'full' && loyal().on;
function billSum(B) {
  const sub = billTotal(B.lines), v = Number(String(B.disc || '').replace(',', '.'));
  let disc = !(v > 0) ? 0 : B.dtype === 'pct' ? Math.round((sub * Math.min(100, v)) / 100) : Math.min(sub, toPaise(String(v)));
  if (B.redeem) disc = Math.min(sub, disc + B.redeem * loyal().val * 100); // पॉइंट की छूट
  if (!gstOn()) return { sub, disc, total: sub - disc, gc: null };
  const gc = gstCalc(B.lines.map((l) => ({ amt: lineAmt(l), g: l.g })), disc, gstIncl());
  return { sub, disc, total: gc.total, gc };
}
const nextBillNo = () => S.bills.reduce((m, b) => Math.max(m, b.no || 0), 0) + 1;
const payTag = (k) => `<span class="tag ${k === 'udhar' ? 'due' : k === 'upi' ? 'gold' : 'got'}">${payName(k)}</span>`;
const lineRow = (l) => `<span class="sub">${esc(rateTxt(l.rate, l.unit, l.per || 1))} × ${qtyTxt(l.qty)}${l.unit ? ' ' + esc(l.unit) : ''}</span>`;

function vBills(r) {
  const key = r.q.get('d') || todayKey();
  const list = S.bills.filter((b) => !b.del && dayKey(b.at) === key).sort((a, b) => (a.at < b.at ? 1 : -1));
  const g = dayCash(key, S);
  return `<main class="screen"><div class="row between"><h1 class="h1">${L('बिल', 'Bills')}</h1><a class="btn small" href="#/items">${L('सामान की सूची', 'Item list')} (${liveItems().length})</a></div>
  ${dayNav('#/bill', key)}
  ${tablesCard()}
  <div class="card ink"><div class="row between"><span style="color:#C9D6EA">${g.billCount} ${L('बिल', 'bills')}</span><b class="big" style="font-size:1.6rem">${fmt(g.sales)}</b></div>
  <div class="row" style="gap:.9rem;color:#DDE6F3;font-size:.86rem;flex-wrap:wrap"><span>${L('नकद', 'Cash')} ${fmt(g.cashSales)}</span><span>UPI ${fmt(g.upiSales)}</span><span>${L('उधार', 'Credit')} ${fmt(g.udharSales)}</span></div></div>
  <div class="list">${list.map((b) => `<button class="item" data-act="bill-open" data-id="${esc(b.id)}"><span class="grow"><span class="name" style="display:block">#${b.no} · ${esc(b.cid && cust(b.cid) ? cust(b.cid).name : b.table ? L('टेबल ', 'Table ') + b.table : L('ग्राहक', 'Customer'))}</span><span class="sub">${timeOf(b.at)} · ${esc(b.lines.map((l) => l.name).join(', ').slice(0, 38))}</span></span><span style="text-align:right"><b class="num" style="display:block">${fmt(b.total)}</b>${payTag(b.pay)}</span></button>`).join('') || `<div class="empty">${L('इस दिन कोई बिल नहीं', 'No bills on this day')}</div>`}</div>
  </main><a class="fab" href="#/billnew">${ic('plus', 22, '#fff', 2.4)} ${L('नया बिल', 'New bill')}</a>`;
}

function vBillNew() {
  if (!S.bill) S.bill = { lines: [], pay: 'cash', cid: null, q: '', cq: '', heard: '', listening: false };
  const B = S.bill;
  const { sub, disc, total, gc } = billSum(B);
  const q = B.q.trim();
  const hits = q ? liveItems().filter((i) => nameMatches(i.name, q)).slice(0, 6) : [];
  const rupees = /^\d+(\.\d{1,2})?$/.test(q) ? toPaise(q) : 0;
  const quick = topItems(S.bills, S.items, 8);
  const c = B.cid ? cust(B.cid) : null;
  const bal = c ? account(entriesOf(c.id)).bal : 0;
  const wantC = B.pay === 'udhar' || loyalOn(), pts = c && loyalOn() ? points(c.id, S.bills, loyal().per, c.ptsOpen || 0) : null;
  const cm = wantC && !c ? live(S.customers).filter((x) => !B.cq || nameMatches(x.name, B.cq) || (x.phone || '').includes(B.cq)).slice(0, 4) : [];
  const custBox = c
    ? `<div class="card row"><span class="av ${B.pay === 'udhar' ? 'due' : 'zero'}">${esc(ini(c.name))}</span><span class="grow"><span class="name" style="display:block">${esc(c.name)}</span><span class="sub">${L('बाकी', 'Balance')}: ${fmt(bal)}${B.pay === 'udhar' ? ` → <b style="color:var(--text)">${fmt(bal + total)}</b>` : ''}${pts ? ` · ⭐ ${pts.bal} ${L('पॉइंट', 'pts')}` : ''}</span>${pts && pts.bal >= loyal().min && !B.redeem ? `<button class="btn small" data-act="redeem" data-n="${pts.bal}" style="margin-top:.3rem;border-color:var(--gold);color:var(--gold-ink)">⭐ ${pts.bal} ${L('पॉइंट से', 'pts =')} ${fmt(pts.bal * loyal().val * 100)} ${L('छूट', 'off')}</button>` : B.redeem ? `<span class="tag gold" style="margin-top:.3rem">⭐ ${B.redeem} ${L('पॉइंट की छूट लगी', 'pts redeemed')}</span>` : ''}</span><button class="btn small" data-act="bill-cust-clear">${L('बदलें', 'Change')}</button></div>`
    : wantC ? `<div><label class="field">${ic('search', 20, '#6B7080')}<span class="sr">${L('ग्राहक चुनें', 'Choose customer')}</span><input data-in="bcq" value="${esc(B.cq)}" placeholder="${B.pay === 'udhar' ? L('उधार किसके नाम? नाम लिखें', 'Credit to whom? Type name') : L('ग्राहक (पॉइंट के लिए, ज़रूरी नहीं)', 'Customer (for points, optional)')}" autocomplete="off"></label>
    <div class="list" style="margin-top:.4rem">${cm.map((m) => `<button class="item" data-act="bill-cust" data-id="${esc(m.id)}"><span class="av zero">${esc(ini(m.name))}</span><span class="grow name">${esc(m.name)}</span><span class="sub">${fmt(account(entriesOf(m.id)).bal)}</span></button>`).join('')}
    ${B.cq.trim() ? `<button class="item" data-act="bill-cust-new">${ic('plus', 20, '#1C3D6E')}<span class="grow name ink-t">${L('नया ग्राहक जोड़ें', 'Add new customer')}: “${esc(B.cq.trim())}”</span></button>` : ''}</div></div>` : '';
  return `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="#/bill" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1 grow">${L('नया बिल', 'New bill')} <span class="muted" style="font-size:1rem">#${nextBillNo()}</span></h1>${canScan() ? `<button class="icon-btn" data-act="scan-open" aria-label="${L('बारकोड स्कैन करें', 'Scan barcode')}">${ic('cam', 22)}</button>` : ''}
  <button class="icon-btn ${B.listening ? 'listening' : ''}" style="background:#B26A00;border-color:#B26A00;color:#fff" data-act="bill-mic" aria-label="${L('बोलकर सामान जोड़ें', 'Speak items')}">${ic('mic', 22, '#fff', 2.2)}</button></div>
  ${B.listening || B.heard ? `<div class="card gold" style="font-size:.92rem" data-heard>${B.listening && !B.heard ? L('सुन रहा हूँ… जैसे “चीनी डेढ़ किलो, आटा 2 पैकेट”', 'Listening… e.g. “sugar 2 kg, bread 1”') : '“' + esc(B.heard) + '”'}</div>` : ''}
  <div><label class="field">${ic('search', 20, '#6B7080')}<span class="sr">${L('सामान खोजें', 'Search item')}</span><input data-in="bq" value="${esc(B.q)}" placeholder="${L('सामान खोजें या रकम लिखें', 'Search item or type amount')}" autocomplete="off"></label>
  ${q ? `<div class="list" style="margin-top:.4rem">${hits.map((i) => `<button class="item" data-act="bill-add" data-id="${esc(i.id)}"><span class="grow name">${esc(i.name)}</span><span class="sub">${esc(rateTxt(i.rate, i.unit, i.per || 1))}${(() => { const x = stk(i); return x === null ? '' : ` · <b class="${isLow(i, x) ? 'due' : ''}">${L('स्टॉक', 'stock')} ${qtyTxt(x)}</b>`; })()}</span>${ic('plus', 20, '#1C3D6E')}</button>`).join('')}
    ${rupees > 0 ? `<button class="item" data-act="bill-amt">${ic('plus', 20, '#1C3D6E')}<span class="grow name ink-t">${L('खुला सामान', 'Loose item')} ${fmt(rupees)}</span></button>` : `<button class="item" data-act="item-new-q">${ic('plus', 20, '#1C3D6E')}<span class="grow name ink-t">${L('नया सामान जोड़ें', 'Add new item')}: “${esc(q)}”</span></button>`}</div>`
    : quick.length ? `<div class="chips" style="margin-top:.5rem;flex-wrap:wrap">${quick.map((i) => `<button class="chip" data-act="bill-add" data-id="${esc(i.id)}">${esc(i.name)}</button>`).join('')}</div>`
    : `<p class="sub" style="margin:.5rem 0 0">${L('सामान का नाम लिखें — दाम डालते ही सूची में जुड़ जाएगा। या सीधे रकम लिखें।', 'Type an item name to add it with its price, or just type an amount.')}</p>`}</div>
  <div class="list">${B.lines.map((l, i) => `<div class="line"><button data-act="line-edit" data-i="${i}" style="all:unset;flex:1;cursor:pointer;min-width:0"><span class="name" style="display:block">${esc(l.name)}</span>${lineRow(l)} ✎</button>
    <span class="step"><button data-act="qty" data-i="${i}" data-d="-1" aria-label="${L('कम करें', 'Less')}">−</button><span>${qtyTxt(l.qty)}</span><button data-act="qty" data-i="${i}" data-d="1" aria-label="${L('बढ़ाएँ', 'More')}">+</button></span><b class="num" style="min-width:4.3rem;text-align:right">${fmt(lineAmt(l))}</b></div>`).join('') || `<div class="empty" style="padding:1rem">${L('अभी कोई सामान नहीं', 'No items yet')}</div>`}</div>
  ${B.lines.length ? `<div class="row" style="gap:.5rem"><label class="field grow"><span class="muted" style="font-weight:600">${L('छूट', 'Discount')}</span><input data-in="bdisc" inputmode="decimal" maxlength="7" value="${esc(B.disc || '')}" placeholder="0"></label>
    <div class="seg" style="width:6.5rem;flex:none"><button class="${B.dtype !== 'pct' ? 'on' : ''}" data-act="bdisc-type" data-k="rs">₹</button><button class="${B.dtype === 'pct' ? 'on' : ''}" data-act="bdisc-type" data-k="pct">%</button></div></div>` : ''}
  <div class="seg three" style="flex-wrap:wrap">${['cash', 'up', 'upi', 'udhar'].map((k) => `<button class="${B.pay === k ? 'on' + (k === 'udhar' ? ' due' : '') : ''}" data-act="bill-pay" data-k="${k}" aria-pressed="${B.pay === k}">${payName(k)}</button>`).join('')}</div>
  ${catOf(S.set.cat).table ? `<label class="field"><span class="muted" style="font-weight:600">${L('टेबल नं.', 'Table no.')}</span><input data-in="btable" inputmode="numeric" maxlength="4" value="${esc(B.table || '')}" placeholder="${L('ज़रूरी नहीं', 'Optional')}"></label>` : ''}
  ${catOf(S.set.cat).table && B.table && B.lines.length ? `<div class="grid2"><button class="btn" data-act="kot">🧾 ${L('KOT भेजें', 'Send KOT')}</button><button class="btn" data-act="tbl-hold">🍽 ${L('टेबल पर रखें', 'Keep on table')}</button></div>` : ''}
  ${gc && B.lines.length ? `<div class="sub" style="text-align:right">GST ${gstIncl() ? L('(दाम में शामिल)', '(included)') : L('(ऊपर से जुड़ा)', '(added)')}: <b>${fmt(gc.tax)}</b></div>` : ''}
  ${custBox}${B.pay === 'upi' && S.set.shop.vpa ? `<div class="sub" style="text-align:center">UPI ID: <b>${esc(S.set.shop.vpa)}</b></div>` : ''}
  <div class="foot-sticky"><div class="row between" style="padding:0 .2rem"><span style="font-weight:600;color:#3D4352">${L('कुल', 'Total')} · ${B.lines.length} ${L('सामान', 'items')}${disc ? ` · <span class="got">${L('छूट', 'off')} ${fmt(disc)}</span>` : ''}</span><span class="row" style="gap:.5rem">${B.pay === 'upi' && total > 0 ? `<button class="btn small" data-act="show-qr" data-amt="${total}">${ic('upi', 18)} QR</button>` : ''}<b class="big" data-total>${fmt(total)}</b></span></div>
  ${c && c.phone ? `<div class="row between" style="padding:0 .2rem"><span style="font-weight:600;color:#3D4352">${L('बिल WhatsApp पर भेजें', 'Send bill on WhatsApp')}</span><button class="toggle ${S.set.wa ? 'on' : ''}" data-act="wa-toggle" aria-pressed="${!!S.set.wa}" aria-label="WhatsApp"></button></div>` : ''}
  <button class="btn ${B.pay === 'udhar' ? 'due' : 'primary'} block" data-act="bill-save" ${B.lines.length && total > 0 && (B.pay !== 'udhar' || c) ? '' : 'disabled'}>${B.pay === 'udhar' && !c ? L('पहले ग्राहक चुनें', 'Choose customer first') : L('बिल सेव करें', 'Save bill')}</button></div></main>`;
}

function vItems() {
  const q = S.ui.iq || '';
  const list = liveItems().filter((i) => !q || nameMatches(i.name, q)).sort((a, b) => a.name.localeCompare(b.name));
  return `<main class="screen no-tabs"><div class="row"><a class="icon-btn plain" data-act="back" href="#/bill" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1 grow">${L('सामान की सूची', 'Item list')}</h1><button class="btn small primary" data-act="item-add">+ ${L('सामान', 'Item')}</button></div>
  <label class="field">${ic('search', 20, '#6B7080')}<span class="sr">${L('सामान खोजें', 'Search items')}</span><input type="search" data-in="iq" value="${esc(q)}" placeholder="${L('सामान खोजें', 'Search items')}"></label>
  <div class="list">${list.map((i) => `<button class="item" data-act="item-open" data-id="${esc(i.id)}"><span class="grow name">${esc(i.name)}</span><span class="num">${esc(rateTxt(i.rate, i.unit, i.per || 1))}</span></button>`).join('') || `<div class="empty">${L('अभी कोई सामान नहीं। ऊपर “+ सामान” दबाएँ, या बिल बनाते समय नाम लिखकर जोड़ें।', 'No items yet. Tap “+ Item”, or add while billing.')}</div>`}</div></main>`;
}

// ---------- MB जैसा रात का हिसाब: गल्ला गिनकर बिना बिल वाली बिक्री ----------
const xs = () => S.set.xsale === true;
function xsCalc(key, moved, paytm) {   // MB: नकद बिक्री = ऊपर रखे नोट + काउंटर से दिए − (बिल/वसूली/काउंटर ऑर्डर का नकद)
  const g = dayCash(key, S), spent = g.shopExp + g.homeExp - (g.expOff || 0) + (g.supCash || 0);
  const base = g.cashSales - (g.xcash || 0) + g.cashCollect + g.cashOrder - (g.upDirect || 0) - spent, appUpi = g.upiTotal - (g.xupi || 0);
  return { xcash: moved !== null && moved > base ? moved - base : 0, short: moved !== null && moved < base ? base - moved : 0, xupi: paytm > appUpi ? paytm - appUpi : 0, upiGap: paytm && paytm < appUpi ? appUpi - paytm : 0, appUpi };
}
function xsTxt(key, counted, paytmStr) {
  if (counted === null || Number.isNaN(counted)) return '';
  const x = xsCalc(key, counted, toPaise(paytmStr || '0') || 0);
  return x.xcash ? `<span class="got">+ ${L('बिना बिल की नकद बिक्री', 'Unbilled cash sales')}: ${fmt(x.xcash)}</span>` : x.short ? `<span class="due">${fmt(x.short)} ${L('कम है — कोई खर्च लिखना छूटा?', 'short — any expense not written?')}</span>` : `<span class="got">✓ ${L('बराबर है', 'Matches')}</span>`;
}
function upiTxt(key, paytmStr) {
  const p = toPaise(paytmStr || '0') || 0; if (!(p > 0)) return '';
  const x = xsCalc(key, null, p);
  return x.xupi ? `<span class="got">+ ${L('बिना बिल की UPI बिक्री', 'Unbilled UPI sales')}: ${fmt(x.xupi)}</span>` : x.upiGap ? `<span style="color:var(--gold-ink)">⚠️ ${L(`ऐप में UPI ${fmt(x.appUpi)} दर्ज है — Paytm से ${fmt(x.upiGap)} ज़्यादा। कोई UPI ग़लत लिखा गया?`, `App has ${fmt(x.appUpi)} UPI — ${fmt(x.upiGap)} more than Paytm.`)}</span>` : `<span class="got">✓ ${L('UPI बराबर', 'UPI matches')}</span>`;
}
const upExp = (key, movedStr) => { const day = S.days.find((x) => x.id === key); return upperBal(S) - (day && day.closedAt ? day.moved || 0 : 0) + (toPaise(movedStr || '0') || 0); };
const upTxt = (key, movedStr) => `🔝 ${L('ऊपर वाले गल्ले में होना चाहिए', 'Kept-aside should have')}: <b class="big" style="font-size:1.25rem">${fmt(upExp(key, movedStr))}</b>`;
function upcTxt(key, movedStr, upcStr) {
  if (!upcStr) return ''; const c = toPaise(upcStr); if (!(c >= 0)) return '';
  const df = c - upExp(key, movedStr);
  return df === 0 ? `<span class="got">✅ ${L('ऊपर वाला गल्ला बराबर है', 'Kept-aside matches')}</span>` : `<span class="due">⚠️ ${fmt(Math.abs(df))} ${df > 0 ? L('ज़्यादा है', 'extra') : L('कम है — कोई खर्च/पेमेंट लिखना छूटा?', 'short — any payment not entered?')}</span>`;
}
function xsForm(key, st) {
  const fld = (id, nm, lab, v, ph = '0') => `<div><label class="lbl" for="${id}">${lab}</label><div class="field"><span class="muted">₹</span><input id="${id}" name="${nm}" data-in="${id}" inputmode="decimal" maxlength="40" value="${esc(v || '')}" placeholder="${ph}">${calcBtn(id)}</div></div>`;
  return `${fld('gm', 'moved', '🔝 ' + L('आज ऊपर वाले गल्ले में कितने नोट रखे?', 'Notes moved to kept-aside today?'), st.moved)}
  <p data-diff style="margin:0;font-weight:700">${xsTxt(key, st.moved === '' ? null : toPaise(st.moved), st.paytm)}</p>
  ${fld('gp', 'paytm', '📱 ' + L('आज Paytm / UPI में कुल कितना आया?', 'Total Paytm / UPI today?'), st.paytm)}<p data-upi style="margin:0;font-weight:600">${upiTxt(key, st.paytm)}</p>
  <p data-next style="margin:0">${upTxt(key, st.moved)}</p>
  ${fld('gu', 'upc', '🔢 ' + L('ऊपर वाला गल्ला गिनकर मिलाएँ (ज़रूरी नहीं)', 'Count kept-aside to check (optional)'), st.upc, L('ज़रूरी नहीं', 'Optional'))}<p data-upc style="margin:0;font-weight:700">${upcTxt(key, st.moved, st.upc)}</p>`;
}
const xsDayCard = (g) => `<div class="card"><b>${L('आज का हिसाब', "Today's account")}</b>${[[L('💵 नकद बिक्री', 'Cash sales'), g.cashSales], [L('📱 UPI बिक्री', 'UPI sales'), g.upiSales], [L('📦 ऑर्डर का पैसा', 'Order money'), g.cashOrder + g.upOrder + g.upiOrder], [L('🧾 खर्च + घर', 'Expenses + home'), g.shopExp + g.homeExp], [L('🚚 सप्लायर को दिया', 'Paid suppliers'), g.supCash + g.supUpper + g.supUpi + (g.supHome || 0)]].map(([t, v]) => `<div class="sumrow"><span>${t}</span><b>${fmt(v)}</b></div>`).join('')}${g.closed ? '' : `<p class="sub" style="margin:.3rem 0 0">${L('नकद/UPI बिक्री रात को हिसाब भरते ही जुड़ जाएगी', 'Cash/UPI sales get added at the night close')}</p>`}</div>`;
function hubCard(key) {
  const B = (act, k, ico, t) => `<button class="btn" data-act="${act}" data-k="${k}" style="flex-direction:column;height:auto;min-height:3.6rem;padding:.5rem .2rem;font-size:.84rem;gap:.1rem;line-height:1.15"><span style="font-size:1.3rem">${ico}</span>${t}</button>`;
  const T = S.stx.filter((t) => !t.del && dayKey(t.at) === key), Q = ((S.days.find((x) => x.id === key) || {}).qs || []).filter((q) => !q.del);
  return `<div class="card"><b>${L('आज क्या हुआ? एक टैप में लिखें', 'What happened today?')}</b>
  <button class="btn block" data-act="qs-add" style="margin-top:.5rem;border-color:var(--got);color:var(--got);font-weight:700">💰 ${L('बिक्री लिखो (नकद / ऊपर / UPI)', 'Add sale (cash / aside / UPI)')}</button>
  ${Q.length ? `<div class="list" style="margin-top:.4rem">${Q.map((q) => `<button class="item" data-act="qs-open" data-id="${esc(q.id)}"><span class="grow"><span class="name" style="display:block">💰 ${L('बिक्री', 'Sale')} · ${q.mode === 'upi' ? '📱 UPI' : q.mode === 'up' ? '🔝 ' + L('ऊपर', 'Aside') : '💵 ' + L('काउंटर', 'Counter')}</span><span class="sub">${esc(q.note || timeOf(q.at))}</span></span><b class="got">${fmt(q.amt)}</b></button>`).join('')}<div class="row between sub" style="padding:.2rem .3rem"><span>${L('लिखी गई बिक्री', 'Sales entered')}</span><b>${fmt(Q.reduce((a, q) => a + q.amt, 0))}</b></div></div>` : ''}
  <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.4rem;margin-top:.5rem">
  ${B('hub-sup', 'buy', '🚚', L('माल आया', 'Goods came'))}${B('hub-sup', 'pay', '💸', L('बाकी चुकाओ', 'Pay dues'))}${B('exp-add', 'shop', '🧾', L('खर्च', 'Expense'))}${B('exp-add', 'home', '🏠', L('घर के लिए', 'For home'))}${B('exp-add', 'up-out', '⬇️', L('ऊपर से निकाला', 'Took out'))}${B('exp-add', 'up-in', '⬆️', L('ऊपर में डाला', 'Put in'))}</div>
  ${T.length ? `<div class="list" style="margin-top:.5rem">${T.map((t) => { const sp = S.suppliers.find((y) => y.id === t.sid); return `<a class="item" href="#/s/${esc(t.sid)}"><span class="grow"><span class="name" style="display:block">${t.kind === 'buy' ? '🚚 ' : '💸 '}${esc(sp ? sp.name : '')}</span><span class="sub">${esc(t.note || (t.kind === 'buy' ? L('माल आया', 'Goods') : L('पैसा दिया', 'Paid')))}</span></span><b class="${t.kind === 'buy' ? 'due' : 'got'}">${fmt(t.amt)}</b></a>`; }).join('')}</div>` : ''}</div>`;
}
const hisabNav = (on) => `<div class="chips" style="flex-wrap:nowrap;overflow-x:auto">${[['g', '#/galla', L('आज · गल्ला', 'Today')], ['b', '#/report', L('बिक्री', 'Sales')], ['s', '#/sup', L('सप्लायर', 'Suppliers')], ['r', '#/report?y=' + todayKey().slice(0, 4), L('साल · रिपोर्ट', 'Year')]].map(([k, h, t]) => `<a class="chip ${on === k ? 'on' : ''}" href="${h}">${t}</a>`).join('')}</div>`;
// ---------- गल्ला ----------
function diffTxt(diff) {
  if (diff === null || Number.isNaN(diff)) return '';
  if (diff === 0) return `<span class="got">✓ ${L('बराबर है', 'Matches')}</span>`;
  return diff > 0 ? `<span style="color:var(--gold-ink)">${fmt(diff)} ${L('ज़्यादा है', 'extra')}</span>` : `<span class="due">${fmt(-diff)} ${L('कम है', 'short')}</span>`;
}
function nextTxt(counted, movedStr) {
  if (counted === null || Number.isNaN(counted)) return '';
  const moved = movedStr ? toPaise(movedStr) : 0;
  return Number.isFinite(moved) && moved <= counted ? `${L('कल सुबह गल्ले में', 'Opening cash tomorrow')}: <b>${fmt(counted - moved)}</b>` : '';
}
function vGalla(r) {
  const key = r.q.get('d') || todayKey();
  const g = dayCash(key, S);
  const X = S.expenses.filter((x) => !x.del && dayKey(x.at) === key).sort((a, b) => (a.at < b.at ? 1 : -1));
  if (S.galla.key !== key) { const dd = S.days.find((x) => x.id === key) || {}; S.galla = { key, counted: g.counted === null ? '' : String(g.counted / 100), moved: g.moved ? String(g.moved / 100) : '', paytm: dd.paytm ? String(dd.paytm / 100) : '' }; }
  const st = S.galla;
  const counted = st.counted === '' ? null : toPaise(st.counted);
  const row = (t, v, cls = '') => `<div class="sumrow"><span>${t}</span><b class="${cls}">${v}</b></div>`;
  const X2 = X.filter((x) => x.kind === 'shop' || x.kind === 'home' || !x.kind), UP = X.filter((x) => x.kind === 'up-in' || x.kind === 'up-out');
  const night = xs() && key === todayKey() && new Date().getHours() >= 20 && !g.closed;   // रात 8 के बाद "दिन बंद करें" सबसे ऊपर
  const closeCard = `<div class="card ${g.closed ? 'got' : 'gold'}"><b>${g.closed ? L('दिन बंद हो गया ✓', 'Day closed ✓') : L('दिन बंद करें', 'Close the day')}</b>
  <form data-form="close" style="display:flex;flex-direction:column;gap:.6rem;margin-top:.5rem">
  ${xs() ? xsForm(key, S.galla) : `<div><label class="lbl" for="gc">${L('गल्ला गिनकर लिखें', 'Count the drawer and enter')}</label><div class="field"><span class="muted">₹</span><input id="gc" name="counted" data-in="gc" inputmode="decimal" maxlength="40" value="${esc(st.counted)}" placeholder="0">${calcBtn('gc')}</div></div>
  <p data-diff style="margin:0;font-weight:700">${xs() ? xsTxt(key, counted, st.paytm) : diffTxt(counted === null ? null : counted - g.expected)}</p>
  ${xs() ? `<div><label class="lbl" for="gp">${L('आज UPI / Paytm में कुल कितना आया? (Paytm ऐप में देखकर)', 'Total UPI / Paytm received today? (from the Paytm app)')}</label><div class="field"><span class="muted">₹</span><input id="gp" name="paytm" data-in="gp" inputmode="decimal" maxlength="40" value="${esc(st.paytm || '')}" placeholder="${L('ज़रूरी नहीं', 'Optional')}">${calcBtn('gp')}</div></div><p data-upi style="margin:0;font-weight:600">${upiTxt(key, st.paytm)}</p>` : ''}
  <div><label class="lbl" for="gm">${L('इसमें से ऊपर वाले गल्ले में रखा (ज़रूरी नहीं)', 'Of this, moved aside (optional)')}</label><div class="field"><span class="muted">₹</span><input id="gm" name="moved" data-in="gm" inputmode="decimal" maxlength="40" value="${esc(st.moved)}" placeholder="0">${calcBtn('gm')}</div></div>
  <p class="sub" data-next style="margin:0">${nextTxt(counted, st.moved)}</p>`}<p class="due" data-err style="margin:0;font-weight:600"></p>
  <button class="btn ${g.closed ? '' : 'primary'} block" type="submit">${g.closed ? L('बदलाव सेव करें', 'Save changes') : L('दिन बंद करें', 'Close day')}</button></form></div>`;
  const strip = xs() && key === todayKey() && g.closed ? `<div class="card got" style="padding:.6rem .8rem"><button type="button" data-act="gl-edit" style="all:unset;display:flex;width:100%;justify-content:space-between;align-items:center;gap:.5rem;cursor:pointer"><span>✓ <b>${L('दिन बंद', 'Day closed')}</b> · ${L('नकद', 'Cash')} ${fmt(g.cashSales)} · UPI ${fmt(g.upiSales)} · 🔝 ${fmt(upperBal(S))}</span><span class="sub">${L('बदलें', 'Edit')}</span></button></div>` : '';
  return `<main class="screen"><h1 class="h1">${L('हिसाब', 'Accounts')}</h1>${hisabNav('g')}${dayNav('#/galla', key)}${night ? closeCard : strip}${key === todayKey() ? hubCard(key) : ''}
  ${g.noBase && key === todayKey() ? `<div class="card gold"><b>${L('पहले एक बार अभी का पैसा लिखें', 'First, enter your cash in hand once')}</b><p style="margin:.3rem 0 .6rem;font-size:.92rem">${L('गल्ला गिनकर लिखें — तभी रोज़ का हिसाब बराबर मिलेगा।', 'Count the drawer and enter it, so the daily total matches.')}</p><button class="btn primary block" data-act="cash-open">${L('गल्ले का पैसा लिखें', 'Enter cash in hand')}</button></div>` : ''}
  ${xs() ? xsDayCard(g) : `<div class="card"><div class="sumrow" style="align-items:center"><span>${L('सुबह गल्ले में', 'Opening cash')}</span><button class="btn small" data-act="open-edit">${g.noBase ? L('— लिखें', '— set') : fmt(g.opening)} ✎</button></div>
  ${row('+ ' + L('नकद बिक्री', 'Cash sales') + (g.xcash ? ` <span class="sub">(${L('बिना बिल', 'unbilled')} ${fmt(g.xcash)})</span>` : ''), fmt(g.cashSales), 'got')}${row('+ ' + L('उधार वसूली (नकद)', 'Credit collected (cash)'), fmt(g.cashCollect), 'got')}${g.cashOrder ? row('+ ' + L('ऑर्डर का पैसा (नकद)', 'Order payments (cash)'), fmt(g.cashOrder), 'got') : ''}
  ${row('− ' + L('दुकान के खर्च', 'Shop expenses'), fmt(g.shopExp), 'due')}${row('− ' + L('घर के लिए निकाला', 'Taken for home'), fmt(g.homeExp), 'due')}${g.supCash ? row('− ' + L('सप्लायर को दिया', 'Paid to suppliers'), fmt(g.supCash), 'due') : ''}
  <div style="height:1px;background:var(--line-2);margin:.4rem 0"></div>
  <div class="sumrow" style="align-items:center"><b>${L('गल्ले में होना चाहिए', 'Should be in drawer')}</b><b class="big" style="font-size:1.5rem">${fmt(g.expected)}</b></div></div>`}
  <div class="card">${row(L('UPI से आया (बिक्री + वसूली + ऑर्डर)', 'UPI received (sales + collections + orders)'), fmt(g.upiTotal))}${row(L('उधार में गया (बिल से)', 'Given on credit (bills)'), fmt(g.udharSales), 'due')}${row(L('कुल बिक्री', 'Total sales') + ` · ${g.billCount} ${L('बिल', 'bills')}`, fmt(g.sales))}</div>
  <div class="card"><div class="row between"><b>${L('खर्च', 'Expenses')}</b><span class="row" style="gap:.4rem"><button class="btn small" data-act="exp-add" data-k="shop">+ ${L('खर्च', 'Expense')}</button><button class="btn small" data-act="exp-add" data-k="home">+ ${L('घर के लिए', 'For home')}</button></span></div>
  ${X2.length ? `<div class="list" style="margin-top:.5rem">${X2.map((x) => `<button class="item" data-act="exp-open" data-id="${esc(x.id)}"><span class="grow"><span class="name" style="display:block">${esc(x.note || (x.kind === 'home' ? L('घर के लिए', 'For home') : L('खर्च', 'Expense')))}</span><span class="sub">${timeOf(x.at)} · ${x.kind === 'home' ? L('घर', 'Home') : L('दुकान', 'Shop')}</span></span><b class="num due">${fmt(x.amt)}</b></button>`).join('')}</div>`
    : `<p class="sub" style="margin:.4rem 0 0">${L('चाय, भाड़ा, पल्लेदारी जैसे छोटे खर्च यहाँ लिखें। घर के लिए निकाला पैसा अलग लिखें, ताकि दुकान का असली हिसाब दिखे।', 'Note small expenses here. Keep money taken for home separate.')}</p>`}</div>
  <div class="card"><div class="row between"><span><b style="display:block">${L('ऊपर वाला गल्ला', 'Cash kept aside')}</b><span class="sub">${L('अभी कुल', 'Now')}</span></span><b class="big" style="font-size:1.4rem">${fmt(upperBal(S))}</b></div>
  <div class="grid2" style="margin-top:.5rem"><button class="btn small" data-act="exp-add" data-k="up-in">+ ${L('डाला', 'Put in')}</button><button class="btn small" data-act="exp-add" data-k="up-out">− ${L('निकाला', 'Took out')}</button></div>
  ${UP.length ? `<div class="list" style="margin-top:.5rem">${UP.map((x) => `<button class="item" data-act="exp-open" data-id="${esc(x.id)}"><span class="grow"><span class="name" style="display:block">${esc(x.note || (x.kind === 'up-in' ? L('डाला', 'Put in') : L('निकाला', 'Took out')))}</span><span class="sub">${timeOf(x.at)}</span></span><b class="num ${x.kind === 'up-in' ? 'got' : 'due'}">${x.kind === 'up-in' ? '+' : '−'} ${fmt(x.amt)}</b></button>`).join('')}</div>` : ''}
  ${g.moved && g.closed ? `<div class="sub" style="margin-top:.4rem">${L('आज दिन बंद पर ऊपर रखा', 'Moved up at close today')}: ${fmt(g.moved)}</div>` : ''}</div>
  ${g.upOrder ? `<div class="card">${row(L('ऑर्डर का नकद → ऊपर वाले गल्ले में', 'Order cash → kept-aside'), fmt(g.upOrder))}</div>` : ''}
  ${night ? '' : closeCard}
  <div class="card"><b>${L('गल्ले के नियम', 'Drawer rules')}</b>
  <div class="row between" style="padding:.35rem 0;gap:.6rem"><span style="font-size:.93rem">${L('बिना बिल वाली बिक्री रात को गल्ला गिनकर निकालें (MB जैसा)', 'Work out unbilled sales from the night count (MB style)')}</span><button class="toggle ${xs() ? 'on' : ''}" data-act="gl-set" data-k="xsale" aria-pressed="${xs()}" aria-label="${L('बिना बिल वाली बिक्री', 'Unbilled sales')}"></button></div>
</div></main>`;
}

// ---------- दुकान की पहचान, पहली बार का सेटअप, लोगो मेकर ----------
const saveBrand = () => dbPut('kv', { k: 'brand', v: S.brand });
const swatch = (k) => { const t = BILL_THEMES[k]; const bg = t.head2 ? `linear-gradient(90deg,${t.head},${t.head2})` : t.head; return `<button class="theme-sw ${S.set.billTheme === k ? 'on' : ''}" data-act="bill-theme" data-k="${k}" aria-pressed="${S.set.billTheme === k}"><span style="background:${bg};${k === 'plain' ? 'border-bottom:3px solid #111' : ''}"></span>${esc(L(t.hi, t.en))}${k === 'maroon' ? `<small>${L('क्लासिक', 'Classic')}</small>` : ''}</button>`; };
function brandCards() {
  const B = S.brand, s = S.set.shop;
  return `<div class="card"><div class="row between"><b>${L('दुकान का लोगो', 'Shop logo')}</b>${B.logo ? `<button class="btn small" data-act="logo-del" style="color:var(--due)">${L('हटाएँ', 'Remove')}</button>` : ''}</div>
  <div class="row" style="gap:.9rem;margin-top:.6rem">${B.logo ? `<img src="${B.logo}" alt="${L('लोगो', 'Logo')}" style="width:5rem;height:5rem;object-fit:contain">` : `<span class="ph-box">${L('लोगो नहीं', 'No logo')}</span>`}
  <div class="grow" style="display:flex;flex-direction:column;gap:.5rem"><a class="btn small primary" href="#/logo">${ic('spark', 18)} ${L('लोगो बनाएँ (मुफ़्त)', 'Make a logo (free)')}</a><button class="btn small" data-act="pick-file" data-k="logo-file">${L('अपनी फ़ोटो से लगाएँ', 'Use my own image')}</button></div></div></div>
  <div class="card"><div class="row between"><b>${L('सिग्नेचर (बिल पर)', 'Signature (on bills)')}</b>${B.sign ? `<button class="btn small" data-act="sign-del" style="color:var(--due)">${L('हटाएँ', 'Remove')}</button>` : ''}</div>
  <div class="row" style="gap:.9rem;margin-top:.6rem">${B.sign ? `<img src="${B.sign}" alt="${L('सिग्नेचर', 'Signature')}" style="width:7rem;height:3.5rem;object-fit:contain;background:#fff;border-radius:10px">` : `<span class="ph-box" style="width:7rem;height:3.5rem">${L('सिग्नेचर नहीं', 'None')}</span>`}
  <div class="grow" style="display:flex;flex-direction:column;gap:.5rem"><button class="btn small primary" data-act="sign-open">${ic('edit', 18)} ${L('उंगली से साइन करें', 'Sign with finger')}</button><button class="btn small" data-act="pick-file" data-k="sign-file">${L('काग़ज़ के साइन की फ़ोटो', 'Photo of paper signature')}</button></div></div></div>
  <div class="card"><b>${L('बिल का डिज़ाइन', 'Bill design')}</b><div class="theme-grid" style="margin-top:.6rem">${Object.keys(BILL_THEMES).map(swatch).join('')}</div>
  <button class="btn block" data-act="bill-sample" style="margin-top:.6rem">${L('नमूना बिल देखें', 'See sample bill')}</button></div>
  <div class="card row"><span class="grow"><b style="display:block">${esc(shopName())}</b><span class="sub">${[s.addr, s.phone ? '+91 ' + s.phone : '', s.vpa ? 'UPI ' + s.vpa : ''].filter(Boolean).map(esc).join(' · ') || L('पता, फ़ोन, UPI — बिल पर छपेंगे', 'Address, phone, UPI print on bills')}</span></span><button class="btn small" data-act="shop-edit">${L('बदलें', 'Edit')}</button></div>`;
}
function vBrand() {
  return `<main class="screen no-tabs"><div class="row"><a class="icon-btn plain" data-act="back" href="#/more" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1">${L('दुकान की पहचान', 'Shop identity')}</h1></div>${brandCards()}</main>`;
}
function vWelcome(r) {
  const full = S.set.mode === 'full', dist = isDist(), n = full || dist ? 3 : 1, st = Math.min(n, Math.max(1, +r.q.get('s') || 1));
  const dots = `<div class="row" style="gap:.35rem">${[...Array(n)].map((_, i) => `<span style="width:${i + 1 === st ? 1.6 : .55}rem;height:.55rem;border-radius:.3rem;background:${i + 1 <= st ? 'var(--ink)' : 'var(--line-2)'}"></span>`).join('')}</div>`;
  const head = (t, sub) => `<div class="row between"><span class="sub">${L('कदम', 'Step')} ${st}/${n}</span>${dots}</div><h1 class="h1" style="margin:.2rem 0 0">${t}</h1><p class="muted" style="margin:0">${sub}</p>`;
  const nextBtn = st < n ? `<a class="btn primary block" data-act="wgo" href="#/welcome?s=${st + 1}">${L('आगे', 'Next')}</a>` : `<button class="btn primary block" data-act="welcome-done">${L('शुरू करें', 'Start')}</button>`;
  let body;
  if (st === 1) body = head(L('दुकान की पहचान', 'Your shop identity'), L('लोगो और सिग्नेचर आपके हर बिल पर छपेंगे। अभी न करना हो तो “आगे” दबाएँ।', 'Logo and signature print on every bill. Tap Next to skip.')) + brandCards() + nextBtn;
  else if (st === 2 && dist) body = head(L('कंपनी और सामान', 'Companies & items'), L('जिन कंपनियों का माल देते हैं (जैसे अमृत, राज फ्रेश) और उनका सामान, दाम के साथ। बाकी माल (खोआ, मटर, क्रीम) “अन्य” में।', 'Companies you distribute and their items with rates. Other goods under “Other”.')) +
    `<div class="card">${cosList().map((c) => `<div class="sumrow"><b>${esc(c.name)}</b><span>${liveItems().filter((i) => i.co === c.id).length} ${L('सामान', 'items')} · ${c.pack === 'crate' ? L('कैरेट', 'Crate') : L('लीटर में', 'In litres')}</span></div>`).join('') || `<p class="sub" style="margin:0">${L('अभी कोई कंपनी नहीं', 'No companies yet')}</p>`}</div><a class="btn block" href="#/cos">${L('कंपनी और सामान जोड़ें', 'Add companies & items')}</a>` + nextBtn;
  else if (st === 3 && dist) body = head(L('अपनी दुकानें', 'Your shops'), L('हर दुकान का रूट और पैसा कब देती है (रोज़/हफ़्ता/महीना)। बाद में भी जोड़ सकते हैं।', 'Each shop with route and payment cycle. You can add more later.')) +
    `<button class="btn block" data-act="add-cust">+ ${L('दुकान जोड़ें', 'Add shop')}</button>${live(S.customers).length ? `<div class="list">${live(S.customers).sort(shopSort).map((c) => `<div class="item"><span class="grow name">${esc(c.name)}</span><span class="sub">${esc(c.route || '')} · ${esc(cycleTxt(c.cycle))}</span></div>`).join('')}</div>` : ''}` + nextBtn;
  else if (st === 2) {
    const g = S.set.cash ? dayCash(todayKey(), S) : null;
    body = head(L('गल्ले का पैसा', 'Cash in hand'), L('आज से हिसाब मिलाने के लिए एक बार अभी का पैसा लिखें। गिनकर लिखें, तभी रोज़ का गल्ला बराबर मिलेगा।', 'Enter the cash you have right now, once. Count it so the daily drawer matches.')) +
      `<form data-form="cashstart" style="display:flex;flex-direction:column;gap:.9rem">${cashFields(g)}<p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('सेव करके आगे', 'Save and next')}</button></form>`;
  } else {
    const items = liveItems();
    body = head(L('अपना सामान जोड़ें', 'Add your items'), L('नाम, दाम और यूनिट (पीस, kg, ग्राम, लीटर, ml) डालें — बिल बनाते समय एक टैप में जुड़ेगा। बाद में भी “बिल → सामान की सूची” से जोड़ सकते हैं।', 'Add name, price and unit. You can also add later from Bills → Item list.')) +
      (() => { const have = new Set(items.map((i) => i.name)), st = catOf(S.set.cat).items.filter(([n]) => !have.has(n)); return st.length ? `<div><div class="lbl">${L('जल्दी जोड़ें — टैप करके दाम डालें', 'Quick add — tap and enter price')}</div><div class="chips" style="flex-wrap:wrap">${st.map(([n, u]) => `<button class="chip" data-act="starter" data-n="${esc(n)}" data-u="${esc(u)}">+ ${esc(n)}</button>`).join('')}</div></div>` : ''; })() +
      `<button class="btn block" data-act="item-add">+ ${L('सामान जोड़ें', 'Add item')}</button>
      ${items.length ? `<div class="list">${items.slice(-8).reverse().map((i) => `<button class="item" data-act="item-open" data-id="${esc(i.id)}"><span class="grow name">${esc(i.name)}</span><span class="num">${rateTxt(i.rate, i.unit, i.per || 1)}</span></button>`).join('')}</div><p class="sub" style="margin:0;text-align:center">${items.length} ${L('सामान जुड़े', 'items added')}</p>` : ''}` + nextBtn;
  }
  return `<main class="screen no-tabs" style="gap:.8rem">${body}${st > 1 ? `<a class="btn plain block" data-act="wgo" href="#/welcome?s=${st - 1}">${L('पीछे', 'Back')}</a>` : ''}</main>`;
}
function cashFields(g) {
  return `<div><label class="lbl" for="cs">${L('काउंटर के गल्ले में अभी कितना नकद है?', 'Cash in the counter drawer now?')} *</label><div class="field"><span class="muted">₹</span><input id="cs" name="start" inputmode="decimal" maxlength="40" value="${g ? esc(String(g.expected / 100)) : ''}" placeholder="${L('गिनकर लिखें, जैसे 2500', 'Count and enter, e.g. 2500')}" data-autofocus>${calcBtn('cs')}</div></div>
  <div><label class="lbl" for="cu">${L('ऊपर वाले गल्ले / तिजोरी में कितना है?', 'Cash kept aside (safe)?')}</label><div class="field"><span class="muted">₹</span><input id="cu" name="upper" inputmode="decimal" maxlength="40" value="${S.set.cash ? esc(String(upperBal(S) / 100)) : ''}" placeholder="${L('ज़रूरी नहीं', 'Optional')}">${calcBtn('cu')}</div>
  <div class="sub" style="margin-top:.3rem">${L('दिन बंद करते समय जो पैसा ऊपर रखेंगे, वो इसमें अपने-आप जुड़ता जाएगा।', 'Money you move up at day close is added here automatically.')}</div></div>`;
}

// लोगो मेकर v2: पूरा नाम, छोटी लाइन, कैटेगरी का निशान, 10/15/20 विकल्प, 3D डिज़ाइन
const TAGS = { sweets: 'शुद्ध देसी घी की मिठाई', kirana: 'हर ज़रूरत का सामान', restaurant: 'स्वाद जो याद रहे', dairy: 'शुद्ध दूध, दही, पनीर', bakery: 'ताज़ा केक और बेकरी', veg: 'ताज़ी सब्ज़ी और फल', medical: 'आपकी सेहत, हमारी ज़िम्मेदारी', cloth: 'नए फ़ैशन के कपड़े', hardware: 'मज़बूत सामान, सही दाम', mobile: 'मोबाइल और रिपेयर', dist: 'समय पर सप्लाई' };
const ICONS = ['shop', 'sweets', 'basket', 'milk', 'cake', 'plate', 'leaf', 'cross', 'shirt', 'wrench', 'phone', 'truck'];
const LG = { name: '', tag: '', icon: '', n: 20, page: 0, sel: 0, init: false };
function lgOpts() { return variants({ name: LG.name || shopName(), tag: LG.tag, icon: LG.icon, letters: defaultLetters(LG.name || shopName()) }, LG.page, LG.n); }
function vLogo() {
  if (!LG.init) { const c = S.brand.logoCfg; Object.assign(LG, { name: (c && c.name) || shopName().replace(/\s*\((डेमो|demo)\)\s*$/i, ''), tag: c && c.tag !== undefined ? c.tag : TAGS[S.set.cat] || '', icon: (c && c.icon) || ICON_FOR[S.set.cat] || 'shop', init: true }); }
  const opts = lgOpts();
  return `<main class="screen no-tabs" style="gap:.7rem;padding-bottom:6rem"><div class="row"><a class="icon-btn plain" data-act="back" href="#/brand" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1">${L('लोगो बनाएँ', 'Make a logo')}</h1></div>
  <div><label class="lbl" for="lgn">${L('दुकान का पूरा नाम', 'Full shop name')}</label><div class="field"><input id="lgn" data-in="lgn" maxlength="40" value="${esc(LG.name)}"></div></div>
  <div><label class="lbl" for="lgt">${L('नीचे छोटी लाइन (ज़रूरी नहीं)', 'Small line below (optional)')}</label><div class="field"><input id="lgt" data-in="lgt" maxlength="30" value="${esc(LG.tag)}" placeholder="${L('जैसे: Since 2010', 'e.g. Since 2010')}"></div></div>
  <div><div class="lbl">${L('निशान', 'Symbol')}</div><div class="chips">${ICONS.map((k) => `<button class="chip icon-chip ${LG.icon === k ? 'on' : ''}" data-act="lg-icon" data-k="${k}" aria-label="${k}" aria-pressed="${LG.icon === k}"><canvas data-ico="${k}" width="64" height="64"></canvas></button>`).join('')}</div></div>
  <div class="row between"><span class="lbl" style="margin:0">${L('कितने लोगो', 'How many')}</span><div class="seg three" style="width:11rem">${[10, 15, 20].map((n) => `<button class="${LG.n === n ? 'on' : ''}" data-act="lg-n" data-k="${n}">${n}</button>`).join('')}</div></div>
  <div class="logo-grid">${opts.map((v, i) => `<button class="${LG.sel === i ? 'on' : ''}" data-act="lg-pick" data-i="${i}" aria-pressed="${LG.sel === i}" aria-label="${L('लोगो', 'Logo')} ${i + 1}"><canvas data-lg="${i}" width="240" height="240"></canvas></button>`).join('')}</div>
  <button class="btn block" data-act="lg-more">${ic('spark', 20)} ${L('और नए डिज़ाइन', 'More new designs')}</button>
  <p class="sub" style="margin:0;text-align:center">${L('फ़ोटो वाला AI लोगो — सर्वर जुड़ने के बाद।', 'AI photo logos — after the server is connected.')}</p>
  <div class="foot-sticky" style="position:fixed;left:0;right:0;bottom:0;padding:.7rem 1rem calc(.7rem + env(safe-area-inset-bottom));background:var(--paper);border-top:1px solid var(--line)"><button class="btn primary block" data-act="lg-save">${L('चुना हुआ लोगो लगाएँ', 'Use selected logo')}</button></div></main>`;
}
let LGT = 0;
function drawLogos(delay = 0) {
  clearTimeout(LGT);
  LGT = setTimeout(() => fontsReady().then(() => {
    const opts = lgOpts();
    $app.querySelectorAll('canvas[data-lg]').forEach((cv) => drawLogo2(cv, opts[Number(cv.dataset.lg)]));
    $app.querySelectorAll('canvas[data-ico]').forEach((cv) => { const x = cv.getContext('2d'); x.clearRect(0, 0, 64, 64); drawIcon(x, cv.dataset.ico, 32, 32, 46, '#1C3D6E', '#FFFFFF'); });
  }), delay);
}

// ---------- बिल की फ़ोटो ----------
let BIMG = { key: '', url: '', blob: null };
const SAMPLE_BILL = () => ({ no: 101, at: new Date().toISOString(), pay: 'udhar', cid: null, lines: [
  { name: L('चीनी', 'Sugar'), qty: 2, unit: 'kg', rate: 4600, per: 1 }, { name: L('सरसों तेल', 'Mustard oil'), qty: 1, unit: 'लीटर', rate: 17500, per: 1 },
  { name: L('बिस्कुट', 'Biscuits'), qty: 4, unit: 'पीस', rate: 1000, per: 1 }, { name: L('काजू', 'Cashew'), qty: 250, unit: 'ग्राम', rate: 10000, per: 100 }],
  get total() { return billTotal(this.lines); } });
// रसीद (एंट्री) और डिलीवरी बिल की फ़ोटो: खिड़की और "सेव होते ही चैट" दोनों यहीं से
function entryImg(e, rc, after) {
  // बाकी हो तो सबसे बड़ी रकम = कुल बाकी (ग्राहक को यही चुकाना है); आज की एंट्री नीचे पट्टी में। बाकी न हो तो आज की रकम बड़ी।
  const theme = S.set.billTheme || 'maroon', did = `${e.kind === 'udhar' ? L('आज उधार लिखा', 'Credit today') : L('✓ आज जमा किया', '✓ Paid today')} ${fmt(e.amt)}`;
  const top = after > 0 ? { big: after, lbl: L('कुल बाकी', 'Total due'), age: did }
    : { big: e.amt, lbl: e.kind === 'udhar' ? L('उधार लिखा', 'Credit') : L('✓ जमा किया', '✓ Paid'), age: after < 0 ? L('एडवांस जमा ', 'Advance ') + fmt(-after) : L('हिसाब साफ़ ✓', 'Settled ✓') };
  return remindImage({ shop: shopForImg(), cust: { name: rc.name }, head: `${L('रसीद', 'Receipt')} · ${rc.name} · ${dateLabel(e.at)}`, ...top,
    qr: after > 0 ? qrFor(after, 'Khata ' + ascii(rc.name)) : null, noQr: after < 0 ? L(`आपका ${fmt(-after)} एडवांस जमा है`, `${fmt(-after)} advance with us`) : L('हिसाब साफ़ है ✓', 'All settled ✓'), foot: L('धन्यवाद 🙏', 'Thank you 🙏'), payee: S.set.shop.owner || shopName(), logo: S.brand.logo, theme, en: S.set.lang === 'en' });
}
function dlvImg(row) {
  const dl = row.dlv, dc = cust(row.cid), P = payOf(dl), bal = account(entriesOf(dc.id)).bal, theme = S.set.billTheme || 'maroon', [, m, dd] = row.day.split('-');
  const gross = dl.lines.reduce((t, l) => t + lineAmt(l), 0);
  return billImage({ bill: { no: `${dd}/${m}`, at: dl.at, cid: dc.id, pay: 'udhar', lines: dl.lines, total: dl.amt, ...(dl.disc ? { sub: gross, disc: dl.disc } : {}) }, noLabel: L('तारीख़ ', 'Date '), paid: P.got,
        extra: P.upiPend ? L(`UPI ${fmt(P.upiPend)} की जाँच बाकी`, `UPI ${fmt(P.upiPend)} being checked`) : '', shop: shopForImg(), cust: { name: dc.name, phone: dc.phone ? '+91 ' + dc.phone : '' }, bal,
        qr: qrFor(bal, 'Bill ' + ascii(dc.name)), logo: S.brand.logo, sign: S.brand.sign, theme, en: S.set.lang === 'en' });
}
// Play वाला नया ऐप (versionCode 4+) ?ns=1 के साथ खुलता है: तब फ़ोटो + संदेश एक टैप में सीधे ग्राहक की चैट में जाते हैं
const NATIVE = (() => { try { if (window.DDNative) return true; if (!/Android/i.test(navigator.userAgent || '')) return false; if (/[?&]ns=1(&|$)/.test(location.search)) localStorage.setItem('dd-native', '1'); return localStorage.getItem('dd-native') === '1'; } catch (e) { return false; } })();
async function toJpegB64(blob) {
  try {
    const bmp = await createImageBitmap(blob), cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
    const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(bmp, 0, 0);
    const u = cv.toDataURL('image/jpeg', 0.85); if (u.startsWith('data:image/jpeg')) return u.slice(u.indexOf(',') + 1);
  } catch (e) { /* नीचे PNG ही */ }
  const b = new Uint8Array(await blob.arrayBuffer()); let t = ''; for (let i = 0; i < b.length; i += 0x8000) t += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(t);
}
/** ऐप का अपना हिस्सा फ़ोटो + संदेश सीधे ग्राहक की WhatsApp चैट में डाल देता है। ऐप न खुले (1.5 सेकंड में) तो false, फिर पुराना तरीका। */
async function nativeShare(phone, cap, blob) {
  if (!NATIVE || !blob) return false;
  try {
    const b64 = await toJpegB64(blob);
    if (window.DDNative && b64) { window.DDNative.share(phone || '', cap || '', b64); return true; }
    if (!b64 || b64.length > 2500000) return false;
    const gone = new Promise((r) => { const f = () => { if (document.visibilityState === 'hidden') { document.removeEventListener('visibilitychange', f); r(true); } }; document.addEventListener('visibilitychange', f); setTimeout(() => { document.removeEventListener('visibilitychange', f); r(false); }, 1500); });
    location.href = `intent://send#Intent;scheme=ddshare;package=io.github.mbsweets.dukandardiary;S.phone=${encodeURIComponent(phone || '')};S.text=${encodeURIComponent(cap || '')};S.img=${encodeURIComponent(b64)};end`;
    return await gone;
  } catch (e) { return false; }
}
/** सेव होते ही: QR फ़ोटो क्लिपबोर्ड में, फिर ग्राहक की चैट संदेश के साथ खुलती है (कोई और टैप नहीं)। फ़ोटो कॉपी न हो तो false। */
async function autoChat(phone, cap, mk) {
  let ok = false;
  if (NATIVE) {
    try { const nb = await Promise.race([mk(), new Promise((r) => setTimeout(() => r(null), 2500))]); if (await nativeShare(phone, cap, nb)) return true; } catch (e) { /* नीचे पुराना तरीका */ }
  }
  try {
    if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
      const blob = await Promise.race([mk(), new Promise((r) => setTimeout(() => r(null), 2500))]); // देर हो तो चैट रुके नहीं
      if (blob && blob.type === 'image/png') { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); ok = true; }
    }
  } catch (e) { ok = false; }
  waOpen(phone, cap);
  toast(ok ? L('QR फ़ोटो कॉपी है — चैट में कीबोर्ड के क्लिपबोर्ड से चिपकाएँ', 'QR image copied — paste it in the chat from the keyboard clipboard') : L('चैट खुल गई — संदेश के लिंक में QR है', 'Chat opened — the link in the message has the QR'));
  return ok;
}
async function billPreview() {
  const sh = S.sheet; if (!sh || sh.type !== 'billimg') return;
  if (sh.qamt) { // बिल/ऑर्डर का QR: रकम और QR वाली फ़ोटो (कच्चे upi:// टेक्स्ट की जगह)
    const theme = S.set.billTheme || 'maroon', img = $sheet.querySelector('#billprev');
    const key = `q${sh.qamt}|${sh.qnote}|${theme}|${S.set.lang}|${S.set.shop.vpa || ''}|${S.brand.logo.length}`;
    if (BIMG.key === key && BIMG.url) { if (img) img.src = BIMG.url; return; }
    BIMG.key = key; BIMG.blob = null; if (img) img.style.opacity = '.35';
    try {
      const blob = await remindImage({ shop: shopForImg(), cust: { name: '' }, head: shopName(), lbl: L('भुगतान की रकम', 'Amount to pay'), bal: sh.qamt, age: '', qr: qrFor(sh.qamt, sh.qnote), payee: S.set.shop.owner || shopName(), logo: S.brand.logo, theme, en: S.set.lang === 'en' });
      if (BIMG.key !== key) return;
      if (BIMG.url) URL.revokeObjectURL(BIMG.url);
      BIMG.blob = blob; BIMG.url = URL.createObjectURL(blob);
      const im = $sheet.querySelector('#billprev'); if (im) { im.src = BIMG.url; im.style.opacity = '1'; }
    } catch (e) { BIMG.key = ''; toast(L('फ़ोटो नहीं बन पाई', 'Could not make the image')); }
    return;
  }
  if (sh.eid) { // एंट्री की रसीद: रकम, अब का बाकी, बाकी हो तो QR
    const e = S.entries.find((x) => x.id === sh.eid), rc = e && cust(e.cid); if (!rc) return;
    const t = timeline(entriesOf(rc.id)).find((x) => x.id === e.id), after = t ? t.after : 0, theme = S.set.billTheme || 'maroon', img = $sheet.querySelector('#billprev');
    const key = `e${e.id}|${e.amt}|${after}|${theme}|${S.set.lang}|${S.set.shop.vpa || ''}|${S.brand.logo.length}`;
    if (BIMG.key === key && BIMG.url) { if (img) img.src = BIMG.url; return; }
    BIMG.key = key; BIMG.blob = null; if (img) img.style.opacity = '.35';
    try {
      const blob = await entryImg(e, rc, after);
      if (BIMG.key !== key) return;
      if (BIMG.url) URL.revokeObjectURL(BIMG.url);
      BIMG.blob = blob; BIMG.url = URL.createObjectURL(blob);
      const im = $sheet.querySelector('#billprev'); if (im) { im.src = BIMG.url; im.style.opacity = '1'; }
    } catch (e2) { BIMG.key = ''; toast(L('फ़ोटो नहीं बन पाई', 'Could not make the image')); }
    return;
  }
  if (sh.rcid) { // उधार रिमाइंडर फ़ोटो: बड़ी रकम, QR (UPI ID सेटिंग से), कितने दिन से बाकी
    const rc = cust(sh.rcid); if (!rc) return;
    const A = dueAge(entriesOf(rc.id)), theme = S.set.billTheme || 'maroon', img = $sheet.querySelector('#billprev');
    const key = `r${rc.id}|${A.bal}|${A.days}|${theme}|${S.set.lang}|${S.set.shop.vpa || ''}|${S.brand.logo.length}`;
    if (BIMG.key === key && BIMG.url) { if (img) img.src = BIMG.url; return; }
    BIMG.key = key; BIMG.blob = null; if (img) img.style.opacity = '.35';
    try {
      const blob = await remindImage({ shop: shopForImg(), cust: { name: rc.name }, bal: A.bal, age: A.bal > 0 ? ageTxt(A.days, S.set.lang === 'en') : '', qr: qrFor(A.bal, 'Dues ' + ascii(rc.name)), payee: S.set.shop.owner || shopName(), logo: S.brand.logo, theme, en: S.set.lang === 'en' });
      if (BIMG.key !== key) return;
      if (BIMG.url) URL.revokeObjectURL(BIMG.url);
      BIMG.blob = blob; BIMG.url = URL.createObjectURL(blob);
      const im = $sheet.querySelector('#billprev'); if (im) { im.src = BIMG.url; im.style.opacity = '1'; }
    } catch (e) { BIMG.key = ''; toast(L('फ़ोटो नहीं बन पाई', 'Could not make the image')); }
    return;
  }
  if (sh.did) { // वितरक: एक दुकान-एक दिन का बिल, कुल बाकी के QR के साथ (UPI ID सेटिंग से)
    const row = S.drows.find((x) => x.id === sh.did), dl = row && row.dlv, dc = row && cust(row.cid); if (!dl || !dc) return;
    const P = payOf(dl), bal = account(entriesOf(dc.id)).bal, theme = S.set.billTheme || 'maroon', [, m, dd] = row.day.split('-');
    const key = `d${row.id}|${dl.amt}|${P.got}|${P.upiPend}|${bal}|${theme}|${S.set.lang}|${S.set.shop.vpa || ''}|${S.brand.logo.length}`, img = $sheet.querySelector('#billprev');
    if (BIMG.key === key && BIMG.url) { if (img) img.src = BIMG.url; return; }
    BIMG.key = key; BIMG.blob = null; if (img) img.style.opacity = '.35';
    try {
      const blob = await dlvImg(row);
      if (BIMG.key !== key) return;
      if (BIMG.url) URL.revokeObjectURL(BIMG.url);
      BIMG.blob = blob; BIMG.url = URL.createObjectURL(blob);
      const im = $sheet.querySelector('#billprev'); if (im) { im.src = BIMG.url; im.style.opacity = '1'; }
    } catch (e) { BIMG.key = ''; toast(L('फ़ोटो नहीं बन पाई', 'Could not make the image')); }
    return;
  }
  const theme = S.set.billTheme || 'maroon', key = `${sc ? 'c' + sc.id + entriesOf(sc.id).length + account(entriesOf(sc.id)).bal : sh.oid ? 'o' + sh.oid + oTotal(o) + oPaid(o) + o.items.filter((i) => i.done).length : sh.id || 'sample'}|${theme}|${S.set.lang}|${S.brand.logo.length}|${S.brand.sign.length}|${JSON.stringify(S.set.shop)}`;
  const img = $sheet.querySelector('#billprev');
  if (BIMG.key === key && BIMG.url) { if (img) img.src = BIMG.url; return; }
  BIMG.key = key; BIMG.blob = null; if (img) img.style.opacity = '.35';
  if (sc) {
    try {
      const all = timeline(entriesOf(sc.id)).reverse(), rows = all.slice(-25), carry = all.length > 25 ? all[all.length - 26].after : 0, bal = account(entriesOf(sc.id)).bal;
      const blob = await statementImage({ shop: { ...S.set.shop, name: shopName() }, cust: { name: sc.name, phone: sc.phone ? '+91 ' + sc.phone : '' }, rows, carry, bal, logo: S.brand.logo, sign: S.brand.sign, theme, en: S.set.lang === 'en', qr: qrFor(bal, 'Khata ' + ascii(sc.name)) });
      if (BIMG.key !== key) return;
      if (BIMG.url) URL.revokeObjectURL(BIMG.url);
      BIMG.blob = blob; BIMG.url = URL.createObjectURL(blob);
      const im = $sheet.querySelector('#billprev'); if (im) { im.src = BIMG.url; im.style.opacity = '1'; }
    } catch (e) { BIMG.key = ''; toast(L('फ़ोटो नहीं बन पाई', 'Could not make the image')); }
    return;
  }
  const b = o ? { no: o.no, at: o.at, cid: o.cid, total: oTotal(o), lines: o.items.map((l) => ({ ...l, sub: [l.date && l.date !== o.day ? '📅 ' + dayAbs(l.date) : '', l.done ? L('✓ दिया गया', '✓ Delivered') : ''].filter(Boolean).join(' · '), subColor: l.done ? '#2F6F4E' : '#9C6B00' })) }
    : sh.id ? S.bills.find((x) => x.id === sh.id) : SAMPLE_BILL();
  const c = b.cid ? cust(b.cid) : null;
  try {
    const blob = await billImage({ bill: b.gst ? { ...b, lines: b.lines.map((l) => ({ ...l, sub: [l.hsn ? 'HSN ' + l.hsn : '', 'GST ' + (l.g || 0) + '%'].filter(Boolean).join(' · ') })) } : b, ...(o ? { title: L('ऑर्डर', 'Order'), noLabel: L('ऑर्डर नं. ', 'Order no. '), paid: (o.pays || []).filter((p) => p.mode !== 'khata').reduce((t, p) => t + p.amt, 0), khata: (o.pays || []).filter((p) => p.mode === 'khata').reduce((t, p) => t + p.amt, 0), extra: L('डिलीवरी: ', 'Delivery: ') + dayAbs(o.day) + (o.time ? ', ' + timeTxt(o.time) : '') + (o.note ? ' · ' + o.note : '') } : b.table ? { extra: L('टेबल नं. ', 'Table no. ') + b.table } : {}), shop: shopForImg(), cust: c ? { name: c.name, phone: c.phone ? '+91 ' + c.phone : '' } : sh.id ? null : { name: L('रमेश कुमार', 'Ramesh Kumar'), phone: '' },
      bal: c ? account(entriesOf(c.id)).bal : sh.id ? undefined : 82500, qr: o ? qrFor(oTotal(o) - oPaid(o), 'Order ' + o.no) : b.pay === 'cash' ? null : qrFor(b.total, 'Bill ' + b.no), logo: S.brand.logo, sign: S.brand.sign, theme, en: S.set.lang === 'en', sample: !sh.id });
    if (BIMG.key !== key) return;
    if (BIMG.url) URL.revokeObjectURL(BIMG.url);
    BIMG.blob = blob; BIMG.url = URL.createObjectURL(blob);
    const im = $sheet.querySelector('#billprev'); if (im) { im.src = BIMG.url; im.style.opacity = '1'; }
  } catch (e) { BIMG.key = ''; toast(L('फ़ोटो नहीं बन पाई', 'Could not make the image')); }
}

// ---------- ऑर्डर / बुकिंग ----------
const nextOrderNo = () => S.orders.reduce((m, o) => Math.max(m, o.no || 0), 0) + 1;
const liveOrders = () => S.orders.filter((o) => !o.del);
function dayLbl(key) {
  const t = todayKey();
  if (key === t) return L('आज', 'Today');
  if (key === addDays(t, 1)) return L('कल', 'Tomorrow');
  if (key === addDays(t, 2)) return L('परसों', 'Day after');
  if (key === addDays(t, -1)) return L('बीता कल', 'Yesterday');
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(S.set.lang === 'en' ? 'en-IN' : 'hi-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}
const dayAbs = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(S.set.lang === 'en' ? 'en-IN' : 'hi-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); };
const stateTag = (o) => {
  const st = oState(o), due = oDue(o);
  if (st === 'cancel') return `<span class="tag" style="background:#EEE;color:#666">${L('रद्द', 'Cancelled')}</span>`;
  if (st === 'done') return `<span class="tag got">${L('पूरा ✓', 'Done ✓')}</span>`;
  if (st === 'unpaid') return `<span class="tag due">${L('बाकी', 'Due')} ${fmt(due)}</span>`;
  return due > 0 ? `<span class="tag gold">${L('बाकी', 'Due')} ${fmt(due)}</span>` : `<span class="tag got">${L('पैसा पूरा', 'Paid')}</span>`;
};
function orderRow(o) {
  const c = cust(o.cid), nd = nextDay(o) || o.day;
  return `<a class="item" href="#/o/${esc(o.id)}"><span class="grow" style="min-width:0"><span class="name" style="display:block">#${o.no} · ${esc(c ? c.name : '?')}</span><span class="sub">${esc(dayLbl(nd))}${o.time ? ' ' + timeTxt(o.time) : ''} · ${esc(o.items.map((i) => i.name).join(', ').slice(0, 34))}</span></span><span style="text-align:right;flex:none"><b class="num" style="display:block">${fmt(oTotal(o))}</b>${stateTag(o)}</span></a>`;
}
function vOrders(r) {
  const b = buckets(S.orders, todayKey()), tab = r.q.get('t') || (b.missed.length && !b.today.length ? 'missed' : 'today');
  const T = [['missed', L('छूटी', 'Missed')], ['today', L('आज', 'Today')], ['tomorrow', L('कल', 'Tomorrow')], ['later', L('आगे', 'Later')], ['all', L('सारे', 'All')]];
  const list = tab === 'all' ? liveOrders().sort((a, x) => (a.day < x.day ? 1 : -1)).slice(0, 150) : b[tab];
  return `<main class="screen"><div class="row between"><div><h1 class="h1">${L('ऑर्डर', 'Orders')}</h1><div class="sub">${esc(L(...catOf(S.set.cat).order))}</div></div></div>
  <div class="chips">${T.map(([k, t]) => `<a class="chip ${tab === k ? 'on' : ''}" href="#/orders?t=${k}" ${k === 'missed' && b.missed.length ? 'style="border-color:var(--due);color:' + (tab === k ? '#fff;background:var(--due)' : 'var(--due)') + '"' : ''}>${t}${k !== 'all' ? ` ${b[k].length}` : ''}</a>`).join('')}</div>
  <div class="list">${list.map(orderRow).join('') || `<div class="empty">${tab === 'missed' ? L('कोई डिलीवरी नहीं छूटी ✓', 'No missed deliveries ✓') : L('कोई ऑर्डर नहीं', 'No orders')}</div>`}</div>
  </main><a class="fab" href="#/onew">${ic('plus', 22, '#fff', 2.4)} ${L('नया ऑर्डर', 'New order')}</a>`;
}
function vOrder(id) {
  const o = S.orders.find((x) => x.id === id), c = cust(o.cid), total = oTotal(o), paid = oPaid(o), due = total - paid, st = oState(o);
  const open = o.items.some((i) => !i.done) && !o.cancel;
  const modeTxt = (m) => ({ cash: L('नकद', 'Cash'), upi: 'UPI', khata: L('उधार खाते में डाला', 'Moved to khata'), up: L('🔝 ऊपर गल्ला', 'Kept-aside') }[m] || m);
  return `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="#/orders" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1 grow">${L('ऑर्डर', 'Order')} #${o.no}</h1>${stateTag(o)}</div>
  <div class="card row"><span class="av zero">${esc(ini(c ? c.name : '?'))}</span><a class="grow" href="#/c/${esc(o.cid)}" style="text-decoration:none;color:inherit"><span class="name" style="display:block">${esc(c ? c.name : '?')}</span><span class="sub">${c && c.phone ? '+91 ' + esc(c.phone) : L('नंबर नहीं', 'No number')}</span></a>
  ${c && c.phone ? `<a class="icon-btn" href="tel:+91${esc(c.phone)}" aria-label="${L('फ़ोन करें', 'Call')}">${ic('call', 20)}</a>` : ''}</div>
  <div class="card"><div class="row between"><span>${ic('order', 20, '#1C3D6E')} <b>${L('डिलीवरी', 'Delivery')}: ${esc(dayLbl(o.day))}${o.time ? ', ' + timeTxt(o.time) : ''}</b></span></div>${o.note ? `<div style="margin-top:.35rem">${esc(o.note)}</div>` : ''}${o.prep && (o.prep.note || o.prep.days) ? `<div class="sub" style="margin-top:.35rem">${ic('bell', 14)} ${o.prep.days ? o.prep.days + ' ' + L('दिन पहले याद', 'days before') : ''}${o.prep.note ? ' · ' + esc(o.prep.note) : ''}</div>` : ''}</div>
  ${o.src === 'web' && o.web && !o.cancel ? `<div class="card row between"><span>🌐 ${L('ग्राहक को दिख रहा है', 'Customer sees')}: <b>${esc(WST()[o.wst] || L('नया', 'New'))}</b></span>${o.wst !== 'out' && o.wst !== 'delivered' ? `<button class="btn small" data-act="web-out">🛵 ${L('रास्ते में', 'On the way')}</button>` : ''}</div>` : ''}
  <div class="list">${o.items.map((l, i) => `<div class="line" style="${l.done ? 'background:#F3FAF5' : ''}"><button class="tick ${l.done ? 'on' : ''}" data-act="o-done" data-i="${i}" ${o.cancel ? 'disabled' : ''} aria-pressed="${!!l.done}" aria-label="${l.done ? L('दिया गया', 'Delivered') : L('देना बाकी', 'Pending')}">${l.done ? '✓' : ''}</button>
    <span class="grow" style="min-width:0"><span class="name" style="display:block">${esc(l.name)}</span><span class="sub">${qtyTxt(l.qty)}${l.unit ? ' ' + esc(l.unit) : ''} × ${esc(rateTxt(l.rate, l.unit, l.per || 1))}${l.date && l.date !== o.day ? ` · <b style="color:var(--gold-ink)">${esc(dayLbl(l.date))}</b>` : ''}${l.done ? ` · <span class="got">${L('दिया', 'Given')}</span>` : ''}</span></span><b class="num">${fmt(lineAmt(l))}</b></div>`).join('')}</div>
  ${open ? `<button class="btn block" data-act="o-alldone">✓ ${L('सब दे दिया', 'All delivered')}</button>` : ''}
  <div class="card"><div class="sumrow"><span>${L('कुल', 'Total')}</span><b>${fmt(total)}</b></div>
  ${(o.pays || []).map((p) => `<button class="sumrow" data-act="pay-open" data-id="${esc(p.id)}" style="all:unset;display:flex;justify-content:space-between;padding:.35rem 0;width:100%;cursor:pointer;font-size:.92rem"><span class="sub">${esc(dateLabel(p.at))} · ${esc(modeTxt(p.mode))}</span><b class="${p.amt < 0 ? 'due' : 'got'}">${p.amt < 0 ? '−' : '+'} ${fmt(Math.abs(p.amt))}</b></button>`).join('')}
  <div style="height:1px;background:var(--line-2);margin:.4rem 0"></div>
  <div class="sumrow" style="align-items:center"><b>${due > 0 ? L('बाकी', 'Balance') : due < 0 ? L('ज़्यादा जमा', 'Extra paid') : L('पूरा भुगतान ✓', 'Fully paid ✓')}</b><b class="big ${due > 0 ? 'due' : 'got'}" style="font-size:1.5rem">${due ? fmt(Math.abs(due)) : ''}</b></div></div>
  ${o.cancel ? '' : `<div class="grid2"><button class="btn primary" data-act="o-pay">${ic('plus', 20)} ${L('पैसा लिया', 'Got payment')}</button><button class="btn" data-act="o-wa">${ic('wa', 20)} WhatsApp</button>
  <button class="btn" data-act="o-photo">${ic('doc', 20)} ${L('ऑर्डर की फ़ोटो', 'Order image')}</button>${due > 0 ? `<button class="btn" data-act="show-qr" data-amt="${due}" data-note="Order ${o.no}">${ic('upi', 20)} ${L('QR से लें', 'Take by QR')}</button>` : ''}<a class="btn" href="#/onew?id=${esc(o.id)}">${ic('edit', 20)} ${L('बदलें', 'Edit')}</a></div>
  ${due > 0 && st !== 'open' ? `<button class="btn block" data-act="o-khata" style="border-color:var(--due);color:var(--due)">${L('बाकी', 'Move')} ${fmt(due)} ${L('उधार खाते में डालें', 'to credit khata')}</button>` : ''}
  <button class="btn plain block" data-act="o-cancel" style="color:var(--due)">${L('ऑर्डर रद्द करें', 'Cancel order')}</button>`}</main>`;
}
function vOrderNew(r) {
  const id = r.q.get('id');
  if (!S.ord || S.ord.key !== r.raw) {
    const o = id && S.orders.find((x) => x.id === id);
    S.ord = o ? { key: r.raw, editId: id, lines: o.items.map((i) => ({ ...i })), cid: o.cid, cq: '', q: '', day: o.day, time: o.time || '', note: o.note || '', adv: '', mode: ordMode0(), heard: '', prepDays: o.prep && Number.isFinite(o.prep.days) ? String(o.prep.days) : '', prepNote: (o.prep && o.prep.note) || '' }
      : { key: r.raw, lines: [], cid: r.q.get('c') || null, cq: '', q: '', day: addDays(todayKey(), 1), time: '', note: '', adv: '', mode: ordMode0(), heard: '', prepDays: '', prepNote: '' };
  }
  const O = S.ord, total = billTotal(O.lines), c = O.cid ? cust(O.cid) : null, q = O.q.trim();
  const hits = q ? liveItems().filter((i) => nameMatches(i.name, q)).slice(0, 6) : [];
  const rupees = /^\d+(\.\d{1,2})?$/.test(q) ? toPaise(q) : 0;
  const cm = !c ? live(S.customers).filter((x) => !O.cq || nameMatches(x.name, O.cq) || (x.phone || '').includes(O.cq)).slice(0, 4) : [];
  const ok = c && O.lines.length && total > 0 && O.day;
  return `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="${O.editId ? '#/o/' + esc(O.editId) : '#/orders'}" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1 grow">${O.editId ? L('ऑर्डर बदलें', 'Edit order') : L('नया ऑर्डर', 'New order')}</h1>
  <button class="icon-btn ${O.listening ? 'listening' : ''}" style="background:#B26A00;border-color:#B26A00;color:#fff" data-act="bill-mic" aria-label="${L('बोलकर सामान जोड़ें', 'Speak items')}">${ic('mic', 22, '#fff', 2.2)}</button></div>
  ${O.listening || O.heard ? `<div class="card gold" style="font-size:.92rem" data-heard>${O.listening && !O.heard ? L('सुन रहा हूँ… जैसे “बूंदी 20 किलो, रसगुल्ला 200”', 'Listening…') : '“' + esc(O.heard) + '”'}</div>` : ''}
  ${c ? `<div class="card row"><span class="av zero">${esc(ini(c.name))}</span><span class="grow"><span class="name" style="display:block">${esc(c.name)}</span><span class="sub">${c.phone ? '+91 ' + esc(c.phone) : L('नंबर नहीं', 'No number')}</span></span><button class="btn small" data-act="bill-cust-clear">${L('बदलें', 'Change')}</button></div>`
    : `<div><label class="field">${ic('user', 20, '#6B7080')}<span class="sr">${L('ग्राहक', 'Customer')}</span><input data-in="bcq" value="${esc(O.cq)}" placeholder="${L('किसका ऑर्डर? नाम लिखें', 'Whose order? Type name')}" autocomplete="off"></label>
    <div class="list" style="margin-top:.4rem">${cm.map((m) => `<button class="item" data-act="bill-cust" data-id="${esc(m.id)}"><span class="av zero">${esc(ini(m.name))}</span><span class="grow name">${esc(m.name)}</span><span class="sub">${esc(m.phone || '')}</span></button>`).join('')}
    ${O.cq.trim() ? `<button class="item" data-act="bill-cust-new">${ic('plus', 20, '#1C3D6E')}<span class="grow name ink-t">${L('नया ग्राहक जोड़ें', 'Add new customer')}: “${esc(O.cq.trim())}”</span></button>` : ''}</div></div>`}
  <div class="grid2"><div><label class="lbl" for="od">${L('डिलीवरी की तारीख़', 'Delivery date')} *</label><div class="field"><input id="od" type="date" data-in="oday" value="${esc(O.day)}"></div></div>
  <div><label class="lbl" for="ot">${L('समय (ज़रूरी नहीं)', 'Time (optional)')}</label><div class="field"><input id="ot" type="time" data-in="otime" value="${esc(O.time)}"></div></div></div>
  <div><label class="field">${ic('search', 20, '#6B7080')}<span class="sr">${L('सामान खोजें', 'Search item')}</span><input data-in="bq" value="${esc(O.q)}" placeholder="${L('सामान खोजें या रकम लिखें', 'Search item or type amount')}" autocomplete="off"></label>
  ${q ? `<div class="list" style="margin-top:.4rem">${hits.map((i) => `<button class="item" data-act="bill-add" data-id="${esc(i.id)}"><span class="grow name">${esc(i.name)}</span><span class="sub">${esc(rateTxt(i.rate, i.unit, i.per || 1))}</span>${ic('plus', 20, '#1C3D6E')}</button>`).join('')}
    ${rupees > 0 ? `<button class="item" data-act="bill-amt">${ic('plus', 20, '#1C3D6E')}<span class="grow name ink-t">${L('खुला सामान', 'Loose item')} ${fmt(rupees)}</span></button>` : `<button class="item" data-act="item-new-q">${ic('plus', 20, '#1C3D6E')}<span class="grow name ink-t">${L('नया सामान जोड़ें', 'Add new item')}: “${esc(q)}”</span></button>`}</div>`
    : `<div class="chips" style="margin-top:.5rem;flex-wrap:wrap">${topItems(S.bills, S.items, 8).map((i) => `<button class="chip" data-act="bill-add" data-id="${esc(i.id)}">${esc(i.name)}</button>`).join('')}</div>`}</div>
  <div class="list">${O.lines.map((l, i) => `<div class="line"><button data-act="line-edit" data-i="${i}" style="all:unset;flex:1;cursor:pointer;min-width:0"><span class="name" style="display:block">${esc(l.name)}</span>${lineRow(l)}${l.date && l.date !== O.day ? ` · <b style="color:var(--gold-ink)">${esc(dayLbl(l.date))}</b>` : ''} ✎</button>
    <span class="step"><button data-act="qty" data-i="${i}" data-d="-1" aria-label="${L('कम करें', 'Less')}">−</button><span>${qtyTxt(l.qty)}</span><button data-act="qty" data-i="${i}" data-d="1" aria-label="${L('बढ़ाएँ', 'More')}">+</button></span><b class="num" style="min-width:4.3rem;text-align:right">${fmt(lineAmt(l))}</b></div>`).join('') || `<div class="empty" style="padding:1rem">${L('सामान जोड़ें। किसी सामान पर टैप करके उसकी अलग तारीख़ भी रख सकते हैं।', 'Add items. Tap an item to set a different date for it.')}</div>`}</div>
  <label class="field">${ic('edit', 18, '#6B7080')}<span class="sr">${L('नोट', 'Note')}</span><input data-in="onote" maxlength="120" value="${esc(O.note)}" placeholder="${L('नोट: जैसे शादी, 500 लोग, घर पर पहुँचाना', 'Note: e.g. wedding, 500 guests, home delivery')}"></label>
  <div class="card"><div class="row between" style="gap:.5rem"><b>${ic('bell', 18)} ${L('तैयारी की याद', 'Prep reminder')}</b><select data-in="oprep" aria-label="${L('कितने दिन पहले', 'Days before')}" style="border:1px solid var(--line-2);border-radius:10px;padding:.35rem;font:inherit;background:#fff">
    <option value="" ${O.prepDays === '' ? 'selected' : ''}>${remCfg(S.set).prep.on ? remCfg(S.set).prep.days + ' ' + L('दिन पहले (सामान्य)', 'days before (default)') : L('सामान्य (बंद)', 'Default (off)')}</option>${[1, 2, 3, 5, 7].map((n) => `<option value="${n}" ${O.prepDays === String(n) ? 'selected' : ''}>${n} ${L('दिन पहले', 'day(s) before')}</option>`).join('')}<option value="0" ${O.prepDays === '0' ? 'selected' : ''}>${L('याद नहीं', 'No reminder')}</option></select></div>
  <label class="field" style="margin-top:.5rem"><span class="sr">${L('क्या तैयारी', 'What to prepare')}</span><input data-in="oprepnote" maxlength="80" value="${esc(O.prepNote)}" placeholder="${L('क्या करना है? जैसे: दूध 40 लीटर मँगवाना', 'What to do? e.g. order 40 L milk')}"></label></div>
  ${O.editId ? '' : `<div class="card"><div class="row between" style="gap:.6rem"><label class="lbl" for="oa" style="margin:0">${L('एडवांस मिला', 'Advance received')}</label><div class="field" style="max-width:9rem"><span class="muted">₹</span><input id="oa" data-in="oadv" inputmode="decimal" maxlength="9" value="${esc(O.adv)}" placeholder="0"></div></div>
  <div class="seg" style="margin-top:.5rem">${PM3.map(([k, t]) => `<button class="${O.mode === k ? 'on' : ''}" data-act="oadv-mode" data-k="${k}">${t()}</button>`).join('')}</div></div>`}
  <div class="foot-sticky"><div class="row between" style="padding:0 .2rem"><span style="font-weight:600;color:#3D4352">${L('कुल', 'Total')} · ${O.lines.length} ${L('सामान', 'items')}</span><b class="big">${fmt(total)}</b></div>
  ${c && c.phone && !O.editId ? `<div class="row between" style="padding:0 .2rem"><span style="font-weight:600;color:#3D4352">${L('ग्राहक को WhatsApp पर भेजें', 'Send to customer on WhatsApp')}</span><button class="toggle ${S.set.wa ? 'on' : ''}" data-act="wa-toggle" aria-pressed="${!!S.set.wa}" aria-label="WhatsApp"></button></div>` : ''}
  <button class="btn primary block" data-act="o-save" ${ok ? '' : 'disabled'}>${!c ? L('पहले ग्राहक चुनें', 'Choose customer first') : O.editId ? L('बदलाव सेव करें', 'Save changes') : L('ऑर्डर बुक करें', 'Book order')}</button></div></main>`;
}

// ---------- सप्लायर ----------
const liveSup = () => S.suppliers.filter((x) => !x.del);
const stxOf = (sid) => S.stx.filter((t) => t.sid === sid);
function vSup() {
  const rows = liveSup().map((x) => ({ x, ...supBal(stxOf(x.id)) })).sort((a, b) => b.bal - a.bal);
  const total = rows.reduce((s, r) => s + Math.max(0, r.bal), 0);
  return `<main class="screen no-tabs"><div class="row"><a class="icon-btn plain" data-act="back" href="#/more" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1 grow">${L('सप्लायर', 'Suppliers')}</h1><button class="btn small primary" data-act="sup-add">+ ${L('सप्लायर', 'Supplier')}</button></div>
  <div class="card"><div class="sub">${L('सबको कुल देना है', 'Total to pay')}</div><div class="big due">${fmt(total)}</div></div>
  <div class="list">${rows.map((r) => `<a class="item" href="#/s/${esc(r.x.id)}"><span class="av ${r.bal > 0 ? 'due' : 'zero'}">${esc(ini(r.x.name))}</span><span class="grow"><span class="name" style="display:block">${esc(r.x.name)}</span><span class="sub">${r.lastAt ? esc(dateLabel(r.lastAt)) : ''}</span></span><span style="text-align:right"><b class="num ${r.bal > 0 ? 'due' : 'got'}" style="display:block">${fmt(Math.abs(r.bal))}</b><span class="sub">${r.bal > 0 ? L('देना है', 'To pay') : r.bal < 0 ? L('एडवांस', 'Advance') : L('बराबर', 'Settled')}</span></span></a>`).join('') || `<div class="empty">${L('माल देने वाले सप्लायर/एजेंसी जोड़ें — ख़रीदा, दिया और बाकी का हिसाब रहेगा।', 'Add your suppliers to track purchases and payments.')}</div>`}</div></main>`;
}
function supExtra(x, list, bal) {
  let paid = list.filter((t) => t.kind !== 'buy').reduce((a, t) => a + t.amt, 0), since = null;
  for (const t of list) if (t.kind === 'buy') { if (paid >= t.amt) paid -= t.amt; else { since = t.at; break; } }
  const M = new Map(); for (const t of list) { const k = dayKey(t.at).slice(0, 7), r = M.get(k) || { b: 0, p: 0 }; r[t.kind === 'buy' ? 'b' : 'p'] += t.amt; M.set(k, r); }
  const days = since ? Math.round((new Date(todayKey()) - new Date(dayKey(since))) / 864e5) : 0;
  const txt = `${shopName()} — ${x.name} ${L('का हिसाब', 'account')}\n` + list.slice(-12).map((t) => `${dateLabel(t.at)}: ${t.kind === 'buy' ? L('माल', 'Goods') : L('दिया', 'Paid')} ${fmt(t.amt)}`).join('\n') + `\n${L('कुल बाकी', 'Total due')}: ${fmt(Math.max(0, bal))}`;
  return `${bal > 0 && since ? `<div class="card gold" style="padding:.6rem .8rem">⏳ ${L(`${dateLabel(since)} से बाकी (${days} दिन)`, `Due since ${dateLabel(since)} (${days} days)`)}</div>` : ''}
  <div class="card"><details><summary style="cursor:pointer"><b>${L('महीने-वार हिसाब', 'Month-wise')}</b></summary><div class="list" style="margin-top:.3rem">${[...M].reverse().map(([k, r]) => `<div class="line"><span class="grow">${esc(monthName(k))}</span><span class="sub">${L('माल', 'Goods')} <b class="due">${fmt(r.b)}</b> · ${L('दिया', 'Paid')} <b class="got">${fmt(r.p)}</b></span></div>`).join('') || `<div class="empty">—</div>`}</div></details>
  <a class="btn block" style="margin-top:.5rem;background:#25D366;color:#fff;border-color:#25D366" href="https://wa.me/${x.phone ? '91' + esc(x.phone) : ''}?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">📤 ${L('हिसाब WhatsApp पर भेजो', 'Send account on WhatsApp')}</a></div>`;
}
function vSupOne(id) {
  const x = S.suppliers.find((s) => s.id === id), list = stxOf(id).filter((t) => !t.del).sort((a, b) => (a.at < b.at ? -1 : 1));
  let run = 0; const rows = list.map((t) => { run += t.kind === 'buy' ? t.amt : -t.amt; return { t, after: run }; }).reverse();
  const bal = run, fromTxt = (f) => ({ galla: L('गल्ले से', 'from drawer'), upper: L('ऊपर वाले गल्ले से', 'from kept-aside'), upi: L('UPI / बैंक', 'UPI / bank') }[f] || '');
  return `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="#/sup" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1 grow">${esc(x.name)}</h1>${x.dcode ? `<a class="btn small primary" href="order.html?s=${esc(x.dcode)}&n=${encodeURIComponent(shopName())}&p=${encodeURIComponent(S.set.shop.phone || '')}" target="_blank" rel="noopener">📲 ${L('माल मँगाएँ', 'Order stock')}</a>` : ''}
  ${x.phone ? `<a class="icon-btn" href="tel:+91${esc(x.phone)}" aria-label="${L('फ़ोन करें', 'Call')}">${ic('call', 20)}</a>` : ''}<button class="icon-btn" data-act="sup-edit" aria-label="${L('बदलें', 'Edit')}">${ic('edit', 20)}</button></div>
  <div class="card ${bal > 0 ? '' : 'got'}"><div class="sub">${bal > 0 ? L('इनको देना है', 'You owe') : bal < 0 ? L('आपने एडवांस दिया है', 'You paid advance') : L('हिसाब बराबर', 'Settled')}</div><div class="big ${bal > 0 ? 'due' : 'got'}">${fmt(Math.abs(bal))}</div></div>
  <button class="card row between" data-act="srate-open" style="width:100%;text-align:left"><span><b style="display:block">${L('रेट लिस्ट', 'Rate list')} (${(x.items || []).length})</b><span class="sub">${(x.items || []).length ? (x.items || []).map((i) => `${i.name} ${fmt(i.rate)}/${i.unit}${i.cr ? ` · ${i.cr}/${L('कैरेट', 'crate')}` : ''}`).join(' · ').slice(0, 90) : L('सामान और दाम डालें — फिर माल लेते समय बस कैरेट/मात्रा भरें, रकम अपने-आप', 'Add items & rates — then just enter crates, amount is automatic')}</span></span><span aria-hidden="true">✎</span></button>
  ${supExtra(x, list, bal)}
  <div class="grid2"><button class="btn" data-act="stx-add" data-k="buy" style="border-color:var(--due);color:var(--due)">${ic('bookplus', 20)} ${L('माल लिया', 'Bought goods')}</button><button class="btn" data-act="stx-add" data-k="pay" style="border-color:var(--got);color:var(--got)">${ic('galla', 20)} ${L('पैसा दिया', 'Paid')}</button></div>
  <button class="btn block" data-act="bs-pick" data-k="sup" data-pid="${esc(x.id)}">📷 ${L('बिल की फ़ोटो से माल', 'Goods from bill photo')}</button>
  <div class="list">${rows.map(({ t, after }) => `<button class="item" data-act="stx-open" data-id="${esc(t.id)}"><span class="grow"><span class="name" style="display:block">${t.kind === 'buy' ? L('माल लिया', 'Bought') : L('पैसा दिया', 'Paid')}${t.note ? ' · ' + esc(t.note) : ''}${t.att ? ' 📎' : ''}</span>${t.lines && t.lines.length ? `<span class="sub" style="display:block">${esc(buyNote(t.lines))}</span>` : ''}<span class="sub">${esc(dateLabel(t.at))}${t.kind === 'pay' ? ' · ' + fromTxt(t.from) : ''}${t.dueDay ? ' · ' + L('देना है', 'due') + ' ' + esc(dayLbl(t.dueDay)) : ''} · ${L('बाकी', 'Bal')} ${fmt(after)}</span></span><b class="num ${t.kind === 'buy' ? 'due' : 'got'}">${t.kind === 'buy' ? '+' : '−'} ${fmt(t.amt)}</b></button>`).join('') || `<div class="empty">${L('अभी कोई लेन-देन नहीं', 'No entries yet')}</div>`}</div></main>`;
}

// ---------- सूचनाएँ / याद ----------
const NOTE = { shown: [], ack: { day: '', ids: [] }, planStr: '' };
const todayRems = () => remindersFor(todayKey(), S, Date.now());
const ackIds = () => (NOTE.ack.day === todayKey() ? NOTE.ack.ids : []);
const notifOK = () => 'Notification' in window && Notification.permission === 'granted';
const DOW = () => [L('रविवार', 'Sunday'), L('सोमवार', 'Monday'), L('मंगलवार', 'Tuesday'), L('बुधवार', 'Wednesday'), L('गुरुवार', 'Thursday'), L('शुक्रवार', 'Friday'), L('शनिवार', 'Saturday')];
function remCard() {
  const due = dueNow(todayRems(), Date.now(), ackIds());
  if (!due.length) return '';
  return `<div class="card gold"><div class="row between"><b>${ic('bell', 20)} ${L('आज की याद', 'Reminders')} (${due.length})</b><button class="btn small" data-act="rem-ack">✓ ${L('देख लिया', 'Seen')}</button></div>
  ${due.map((r) => `<a href="${esc(r.url)}" style="display:block;text-decoration:none;color:inherit;margin-top:.55rem"><b style="font-size:.95rem">${esc(r.title)}</b><div class="sub" style="white-space:pre-line">${esc(r.body)}</div></a>`).join('')}</div>`;
}
function vNotify() {
  const c = remCfg(S.set), perm = 'Notification' in window ? Notification.permission : 'none';
  const row = (k, title, sub, extra = '') => `<div class="card"><div class="row between" style="gap:.6rem"><span class="grow"><b style="display:block">${title}</b><span class="sub">${sub}</span></span><button class="toggle ${c[k].on ? 'on' : ''}" data-act="rem-toggle" data-k="${k}" aria-pressed="${c[k].on}" aria-label="${title}"></button></div>
    ${c[k].on ? `<div class="row" style="gap:.5rem;margin-top:.55rem;flex-wrap:wrap"><label class="field" style="flex:1 1 8rem"><span class="muted">${L('समय', 'Time')}</span><input type="time" data-in="rem" data-k="${k}" data-f="t" value="${esc(c[k].t)}"></label>${extra}</div>` : ''}</div>`;
  const daySel = (k) => `<label class="field" style="flex:1 1 9rem"><select data-in="rem" data-k="${k}" data-f="day" style="border:0;background:none;width:100%;font:inherit">${DOW().map((d, i) => `<option value="${i}" ${Number(c[k].day) === i ? 'selected' : ''}>${L('हर ', 'Every ')}${d}</option>`).join('')}</select></label>`;
  const list = todayRems().filter((r) => !r.id.includes('@')), now = Date.now();
  return `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="#/more" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1">${L('सूचनाएँ और याद', 'Notifications')}</h1></div>
  <div class="card ${perm === 'granted' ? 'got' : 'gold'}"><b>${perm === 'granted' ? L('फ़ोन पर सूचना चालू ✓', 'Phone notifications on ✓') : perm === 'denied' ? L('फ़ोन पर सूचना बंद है', 'Notifications are blocked') : L('फ़ोन पर सूचना पाएँ', 'Get phone notifications')}</b>
  <p class="sub" style="margin:.3rem 0 .6rem">${perm === 'denied' ? L('फ़ोन की Settings → Apps → Chrome (या दुकानदार डायरी) → Notifications में जाकर चालू करें।', 'Allow notifications in phone Settings → Apps → Chrome.') : L('ऐप खुला हो या खोलते ही, चुने हुए समय पर घंटी बजेगी। ऐप पूरी तरह बंद हो तो फ़ोन अपने हिसाब से बीच-बीच में जाँचता है, इसलिए हर बार ठीक समय पर नहीं।', 'Rings at your chosen time while the app is open or when you open it. When fully closed, the phone checks now and then.')}</p>
  ${perm === 'granted' ? `<button class="btn block" data-act="rem-test">${ic('bell', 20)} ${L('टेस्ट सूचना भेजें', 'Send a test notification')}</button>` : perm === 'denied' ? '' : `<button class="btn primary block" data-act="rem-perm">${ic('bell', 20)} ${L('सूचना चालू करें', 'Turn on notifications')}</button>`}</div>
  ${pushCard()}
  ${S.set.mode === 'full' ? row('galla', L('गल्ला मिलान / दिन बंद', 'Cash drawer / day close'), L('रोज़ — आज की बिक्री और गल्ले में कितना होना चाहिए', 'Daily — sales and expected cash')) +
    row('orders', L('ऑर्डर की डिलीवरी', 'Order deliveries'), L('रोज़ — आज, कल, परसों की डिलीवरी और छूटी हुई', 'Daily — today, tomorrow, day after, and missed')) +
    row('stock', L('कम स्टॉक', 'Low stock'), L('रोज़ — जो सामान सीमा से कम बचा है', 'Daily — items below their limit')) +
    row('prep', L('ऑर्डर की तैयारी', 'Order preparation'), L('डिलीवरी से पहले — जैसे दूध, मावा, माल मँगवाना। हर ऑर्डर में अलग भी रख सकते हैं।', 'Before delivery — e.g. order milk or stock. Can be set per order too.'), `<label class="field" style="flex:1 1 9rem"><select data-in="rem" data-k="prep" data-f="days" style="border:0;background:none;width:100%;font:inherit">${[1, 2, 3, 5, 7].map((n) => `<option value="${n}" ${Number(c.prep.days) === n ? 'selected' : ''}>${n} ${L('दिन पहले', 'day(s) before')}</option>`).join('')}</select></label>`) : ''}
  ${isDist() ? row('dorder', L('ऑर्डर लेने का समय', 'Order-taking time'), L('रोज़ — कल के लिए दुकानों का ऑर्डर भरें', 'Daily — fill shop orders for tomorrow')) +
    row('dsend', L('कंपनी को ऑर्डर भेजें', 'Send order to company'), L('रोज़ — हर कंपनी के लिए, अगर अभी नहीं भेजा', 'Daily — for each company, if not sent')) +
    row('dlv', L('आज की डिलीवरी', "Today's delivery"), L('सुबह — रूट के हिसाब से लिस्ट', 'Morning — route-wise list')) +
    row('collect', L('वसूली', 'Collection'), L('रोज़ — रोज़/हफ़्ता/महीना वाली जिन दुकानों से पैसा लेना है', 'Daily — shops due by their payment cycle')) : ''}
  ${row('status', L('रोज़ का स्टेटस', 'Daily status'), L('सुबह — आज का सुविचार या त्योहार की शुभकामना, दुकान के नाम-लोगो के साथ', 'Morning — thought of the day or festival greeting with your shop name'))}
  ${row('promise', L('पैसे का वादा', 'Payment promises'), L('जिस दिन ग्राहक ने पैसा देने का वादा किया, उस सुबह', 'On the morning a customer promised to pay'))}
  ${row('bday', L('ग्राहक का जन्मदिन / सालगिरह', 'Customer birthdays'), L('उस दिन — शुभकामना पोस्टर + ऑफ़र', 'On the day — greeting poster + offer'))}
  ${S.set.mode === 'full' ? row('milkneed', L('ऑर्डर के लिए दूध', 'Milk for orders'), L('रोज़ — कल और परसों के ऑर्डर के लिए कितना दूध', 'Daily — milk needed for the next two days')) : ''}
  ${row('week', L('हफ़्ते की रिपोर्ट', 'Weekly report'), L('हर रविवार रात', 'Every Sunday night'))}
  ${row('month', L('महीने की रिपोर्ट', 'Monthly report'), L('हर महीने की 1 तारीख़', 'On the 1st of every month'))}
  ${S.set.mode === 'full' ? row('fest', L('त्योहार की तैयारी', 'Festival prep'), L('बड़े त्योहार से 7, 3 और 1 दिन पहले', '7, 3 and 1 day before big festivals')) : ''}
  ${row('sup', L('सप्लायर का भुगतान', 'Supplier payments'), L('माल लिखते समय “कब तक देना है” डालें — एक दिन पहले और उसी दिन याद', 'Set “pay by” date on purchases — reminder a day before and on the day'))}
  ${row('udhar', L('पुराना उधार', 'Old credit'), L('हफ़्ते में एक बार — 30 दिन से पुराने उधार वाले ग्राहक', 'Weekly — customers with credit older than 30 days'), daySel('udhar'))}
  ${row('backup', L('बैकअप फ़ाइल', 'Backup file'), L('हफ़्ते में एक बार, अगर 7 दिन से बैकअप नहीं बना', 'Weekly, if no backup in 7 days'), daySel('backup'))}
  <div class="card"><b>${L('आज की सारी याद', 'All of today')}</b>${list.length ? `<div class="list" style="margin-top:.5rem">${list.map((r) => `<a class="item" href="${esc(r.url)}"><span class="grow"><span class="name" style="display:block">${esc(r.title)}</span><span class="sub">${esc(timeOf(new Date(r.at).toISOString()))}</span></span><span class="tag ${r.at <= now ? 'got' : 'gold'}">${r.at <= now ? L('समय हो गया', 'Due') : L('आने वाली', 'Upcoming')}</span></a>`).join('')}</div>` : `<p class="sub" style="margin:.4rem 0 0">${L('आज कोई याद नहीं', 'Nothing today')}</p>`}</div></main>`;
}
async function notifyTick() {
  try {
    const plan = currentPlan().map(({ id, at, title, body, url }) => ({ id, at, title, body, url }));
    const str = JSON.stringify(plan);
    if (str !== NOTE.planStr) { NOTE.planStr = str; await db.putLocal('plan', plan); if (window.DDNative && S.set.onboarded) try { window.DDNative.plan(str); } catch (e) { /* कुछ नहीं */ } }
    if (S.set.onboarded) { pushSync(plan); driveAuto(); }
    if (!notifOK() || !S.set.onboarded) return;
    let due = dueNow(plan, Date.now(), NOTE.shown);
    if (!due.length) return;
    try { const kv = await db.all('kv'), sh = (kv.find((x) => x.k === 'shown') || {}).v; if (Array.isArray(sh)) { NOTE.shown = [...new Set([...NOTE.shown, ...sh])]; due = dueNow(plan, Date.now(), NOTE.shown); } } catch (e) { /* कुछ नहीं */ }
    if (!due.length) return;
    const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
    for (const r of due) {
      const opt = { body: r.body, tag: r.id, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: r.url } };
      if (reg && reg.showNotification) await reg.showNotification(r.title, opt); else new Notification(r.title, opt);
    }
    NOTE.shown = [...NOTE.shown, ...due.map((r) => r.id)].slice(-300);
    await db.putLocal('shown', NOTE.shown);
  } catch (e) { /* सूचना न जा सके तो ऐप चलता रहे */ }
}
async function periodicOn() {
  try {
    const reg = await navigator.serviceWorker.ready;
    if (!reg.periodicSync) return;
    const st = await navigator.permissions.query({ name: 'periodic-background-sync' });
    if (st.state === 'granted') await reg.periodicSync.register('dd-remind', { minInterval: 3600e3 });
  } catch (e) { /* हर फ़ोन/ब्राउज़र में नहीं होता */ }
}

// ---------- वितरक मोड ----------
const isDist = () => S.set.mode === 'dist';
const cosList = () => S.set.cos || [];
const coName = (id) => (cosList().find((c) => c.id === id) || {}).name || L('अन्य', 'Other');
const qn = (q) => (Number.isInteger(q) ? q : Math.round(q * 1000) / 1000);
const shortName = (n) => (n.length > 14 ? n.slice(0, 13) + '…' : n);
const dRow = (day, cid) => S.drows.find((x) => x.id === rowId(day, cid));
const dSum = (row) => (rowEmpty(row) ? L('अभी ऑर्डर नहीं', 'No order yet') : rowLines(row, S.items, cust(row.cid)).map((l) => `${shortName(l.name)} ${qn(l.qty)}`).join(' · ') + ' · ' + fmt(rowAmt(row, S.items)));
const cycleTxt = (c) => ({ day: L('रोज़', 'Daily'), week: L('हफ़्ता', 'Weekly'), month: L('महीना', 'Monthly') }[c || 'day']);
function dayNav2(base, key) {
  return `<div class="row between card" style="padding:.3rem"><a class="icon-btn plain" href="${base}?d=${addDays(key, -1)}" aria-label="${L('पिछला दिन', 'Previous day')}">${ic('back', 22)}</a><b style="font-size:.95rem">${esc(dayLbl(key))} · ${esc(dayAbs(key))}</b><a class="icon-btn plain" href="${base}?d=${addDays(key, 1)}" aria-label="${L('अगला दिन', 'Next day')}" style="transform:rotate(180deg)">${ic('back', 22)}</a></div>`;
}
function vDHome() {
  const s = summary(S.customers, S.entries), tm = addDays(todayKey(), 1), shops = live(S.customers), cos = cosList();
  const tRows = S.drows.filter((x) => x.day === tm), filled = shops.filter((x) => !rowEmpty(dRow(tm, x.id))).length, tot = coTotals(tRows, S.items.filter((i) => !i.del), cos);
  const today = S.drows.filter((x) => x.day === todayKey() && !rowEmpty(x)), done = today.filter((x) => x.dlv), got = today.reduce((t, x) => t + (x.dlv ? payOf(x.dlv).got : 0), 0);
  const pend = S.drows.filter((x) => x.dlv && payOf(x.dlv).upiPend).sort((a, b) => (a.day < b.day ? 1 : -1));
  const alerts = creditAlerts(shops, S.entries), expd = liveItems().filter(isPool).flatMap((p) => expAlerts(p, poolNow(p, S.items, S.drows, S.bills), todayKey(), addDays(todayKey(), 1)).map((b) => ({ p, ...b })));
  const col = collectList(shops, S.entries), cr = {};
  for (const sh of shops) for (const [k, v] of Object.entries(crateBal(S.drows, sh.id))) cr[k] = (cr[k] || 0) + v;
  const tile = (href, icon, color, t) => `<a class="card" href="${href}" style="text-decoration:none;color:inherit;display:flex;flex-direction:column;gap:.5rem">${ic(icon, 26, color)}<span style="font-weight:700">${t}</span></a>`;
  return `<main class="screen"><div class="row between"><div><div class="sub">${esc(dayAbs(todayKey()))} · ${L('वितरक', 'Distributor')}</div><h1 class="h1">${esc(shopName())}</h1></div>
  <button class="icon-btn" data-act="ask" aria-label="${L('बोलकर पूछें', 'Ask by voice')}">${ic('mic', 22)}</button><a class="icon-btn" href="#/notify" aria-label="${L('सूचनाएँ', 'Notifications')}" style="position:relative">${ic('bell', 22)}${(() => { const n = dueNow(todayRems(), Date.now(), ackIds()).length; return n ? `<span class="dot-n">${n}</span>` : ''; })()}</a></div>
  ${remCard()}${dpCard()}
  ${pend.length ? `<div class="card gold"><b>${L(`UPI की जाँच बाकी: ${pend.length} दुकान · ${fmt(pend.reduce((t, x) => t + payOf(x.dlv).upiPend, 0))}`, `UPI to check: ${pend.length} shops · ${fmt(pend.reduce((t, x) => t + payOf(x.dlv).upiPend, 0))}`)}</b><div class="sub">${L('UPI ऐप या बैंक में देखकर पक्का करें। तब तक इनका बाकी नहीं घटा है।', 'Check in your UPI app or bank. Until then their balance is not reduced.')}</div><div class="list" style="margin-top:.5rem">${pend.slice(0, 6).map((x) => `<button class="line" data-act="dlv-open" data-id="${esc(x.id)}" style="width:100%;text-align:left"><span class="grow">${esc((cust(x.cid) || {}).name || '')} <span class="sub">${esc(dayAbs(x.day))}</span></span><b class="num">${fmt(payOf(x.dlv).upiPend)}</b></button>`).join('')}</div></div>` : ''}
  ${expd.length ? `<div class="card gold"><b>${L('एक्सपायरी', 'Expiry')}</b>${expd.map((b) => `<div class="sumrow"><span>${esc(b.p.name)} · ${b.expired ? L('तारीख़ निकल गई', 'expired') : L('आज/कल तक', 'by tomorrow')} (${esc(b.exp)})</span><b>${gTxt(b.left, baseOf(b.p.unit))}</b></div>`).join('')}<div class="sub">${L('ख़राब हो तो स्टॉक में "बर्बादी" दर्ज करें। ऐप अपने-आप कुछ नहीं हटाता।', 'If spoiled, record "Wastage" in stock. The app never removes stock by itself.')}</div></div>` : ''}
  ${alerts.length ? `<div class="card"><div class="row between"><b>${L('उधार अलर्ट', 'Credit alerts')}</b><span class="sub">${alerts.length} ${L('दुकान', 'shops')}</span></div><div class="list" style="margin-top:.4rem">${alerts.slice(0, 6).map((x) => `<a class="line" href="#/c/${esc(x.shop.id)}" style="text-decoration:none;color:inherit"><span class="grow">${esc(x.shop.name)}<span class="sub" style="display:block">${x.over ? `<span class="tag due">${L('सीमा से ज़्यादा', 'Over limit')}</span> ` : ''}${x.level ? esc(ageTxt(x.days, S.set.lang === 'en')) : ''}</span></span><b class="num due">${fmt(x.bal)}</b></a>`).join('')}</div></div>` : ''}
  ${statusCard()}
  ${proCards()}${onlineCard()}${milkCard()}${insightCard()}
  ${!cos.length || !shops.length ? `<div class="card gold"><b>${L('शुरुआत करें', 'Get started')}</b><div class="sub" style="margin:.3rem 0 .6rem">${!cos.length ? L('पहले कंपनी (जैसे अमृत, राज फ्रेश) और उनका सामान जोड़ें।', 'First add companies and their items.') : L('अब अपनी दुकानें जोड़ें — रूट और भुगतान (रोज़/हफ़्ता/महीना) के साथ।', 'Now add your shops with route and payment cycle.')}</div>${!cos.length ? `<a class="btn primary block" href="#/cos">${L('कंपनी और सामान जोड़ें', 'Add companies & items')}</a>` : `<button class="btn primary block" data-act="add-cust">${L('दुकान जोड़ें', 'Add shop')}</button>`}</div>` : ''}
  <a class="card" href="#/dorder" style="text-decoration:none;color:inherit"><div class="row between"><b>${ic('order', 20)} ${L('कल का ऑर्डर', "Tomorrow's order")}</b><span class="sub">${filled}/${shops.length} ${L('दुकान', 'shops')} →</span></div>
  ${cos.map((c) => { const t = tot[c.id], sent = (S.set.dsent || {})[tm + '|' + c.id]; return `<div class="sumrow"><span>${esc(c.name)}${coSum(t) ? ' · ' + coSum(t) : ''}</span><b class="${sent ? 'got' : ''}">${sent ? L('भेजा ✓', 'Sent ✓') : t.items.length ? L('भेजना है', 'To send') : '—'}</b></div>`; }).join('')}</a>
  <a class="btn block" href="#/dload">🚚 ${L('सुबह की लोडिंग शीट — गाड़ी में क्या रखना है', 'Morning loading sheet — what to load')}</a>
  <a class="card ink" href="#/deliver" style="text-decoration:none"><div class="row between"><span style="color:#C9D6EA">${L('आज की डिलीवरी', "Today's delivery")}</span><span style="color:#C9D6EA">${done.length}/${today.length} ${L('दुकान', 'shops')} →</span></div>
  <div class="big" style="font-size:1.8rem">${fmt(today.reduce((t, x) => t + rowAmt(x, S.items, cust(x.cid)), 0))}</div><div style="color:#DDE6F3;font-size:.9rem">${L('मिला', 'Collected')} ${fmt(got)}</div></a>
  <div class="grid2"><a class="card" href="#/collect" style="text-decoration:none;color:inherit"><div class="sub">${L('आज वसूली', 'To collect today')}</div><div class="big due">${col.length}</div><div class="sub">${fmt(col.reduce((t, x) => t + x.bal, 0))}</div></a>
  <a class="card" href="#/khata" style="text-decoration:none;color:inherit"><div class="sub">${L('कुल बाकी', 'Total due')}</div><div class="big due">${fmt(s.lena)}</div><div class="sub">${Object.entries(cr).filter(([, v]) => v).map(([k, v]) => `${esc(coName(k))}: ${v} ${L('कैरेट', 'crates')}`).join(' · ') || L('कैरेट सब लौटे', 'All crates back')}</div></a></div>
  <div class="grid2">${tile('#/cos', 'truck', '#5B2A86', L('कंपनी और सामान', 'Companies & items'))}${tile('#/sup', 'galla', '#14633A', L('कंपनी का हिसाब', 'Company accounts'))}${tile('#/galla', 'galla', '#1C3D6E', L('गल्ला / नकद', 'Cash'))}${tile('#/khata', 'book', '#B3261E', L('दुकानें और बाकी', 'Shops & dues'))}${tile('#/dreport', 'doc', '#9C6B00', L('आज की रिपोर्ट', "Today's report"))}${tile('#/stock', 'box', '#1C3D6E', L('स्टॉक', 'Stock'))}</div></main>`;
}
function vDOrder(r) {
  const day = r.q.get('d') || addDays(todayKey(), 1), cos = cosList(), fco = S.ui.dco || '';
  const shops = live(S.customers).sort(shopSort), items = liveItems().filter((i) => (!fco || i.co === fco) && showCat(i, S.set.dcat));
  const rows = S.drows.filter((x) => x.day === day), tot = coTotals(rows, S.items.filter((i) => !i.del), cos);
  const filled = shops.filter((x) => !rowEmpty(dRow(day, x.id))).length;
  let lastRoute = null;
  const list = shops.map((s) => {
    const head = s.route !== lastRoute ? ((lastRoute = s.route), `<div class="lbl" style="margin:.5rem 0 -.2rem">${esc(s.route || L('बिना रूट', 'No route'))}</div>`) : '';
    const open = S.ui.dopen === s.id, row = dRow(day, s.id), locked = row && row.dlv;
    return head + `<div class="card" style="padding:.6rem .8rem"><button data-act="dshop" data-id="${esc(s.id)}" style="all:unset;display:flex;justify-content:space-between;align-items:center;width:100%;cursor:pointer;gap:.5rem"><span class="grow" style="min-width:0"><b>${esc(s.name)}</b>${locked ? ` <span class="tag got">${L('दिया ✓', 'Delivered ✓')}</span>` : ''}<span class="sub" style="display:block" data-sum="${esc(s.id)}">${esc(dSum(row))}</span></span><span aria-hidden="true">${open ? '▲' : '▼'}</span></button>
    ${open ? `<div style="margin-top:.4rem">${items.map((i) => `<div class="line" style="padding:.3rem 0"><span class="grow" style="min-width:0">${esc(i.name)}<span class="sub" style="display:block">${esc(rateTxt(i.rate, i.unit, i.per || 1))}${fco ? '' : ' · ' + esc(coName(i.co))}</span></span><input class="qty-in" type="number" inputmode="decimal" min="0" step="any" data-in="dq" data-c="${esc(s.id)}" data-i="${esc(i.id)}" value="${row && row.q && row.q[i.id] ? row.q[i.id] : ''}" placeholder="0" ${locked ? 'disabled' : ''} aria-label="${esc(i.name)}"></div>`).join('') || `<p class="sub">${L('पहले सामान जोड़ें', 'Add items first')}</p>`}
      ${((row && row.sp) || []).map((x) => `<div class="line" style="padding:.3rem 0"><span class="grow">⭐ ${esc(x.name)}<span class="sub" style="display:block">${qn(x.qty)} ${esc(x.unit || '')} × ${fmt(x.rate)}</span></span>${locked ? '' : `<button class="btn small plain" data-act="dsp-del" data-c="${esc(s.id)}" data-id="${esc(x.id)}" style="color:var(--due)" aria-label="${L('हटाएँ', 'Remove')}">✕</button>`}</div>`).join('')}
      ${locked ? '' : `<div class="grid2" style="margin-top:.4rem"><button class="btn small" data-act="dcopy1" data-c="${esc(s.id)}">${L('पिछले दिन जैसा', 'Same as last')}</button><button class="btn small" data-act="dsp-add" data-c="${esc(s.id)}">⭐ ${L('ख़ास सामान', 'Special item')}</button></div>`}</div>` : ''}</div>`;
  }).join('');
  return `<main class="screen"><div class="row between"><h1 class="h1">${L('ऑर्डर', 'Orders')}</h1><span class="sub">${filled}/${shops.length} ${L('दुकान भरी', 'shops filled')}</span></div>
  ${dayNav2('#/dorder', day)}
  <a class="btn block" href="#/dload?d=${day}">🚚 ${L('इस दिन की लोडिंग शीट', 'Loading sheet for this day')}</a>
  ${cos.length ? `<div class="card"><b>${L('कंपनी को ऑर्डर', 'Order to company')}</b>${cos.map((c) => { const t = tot[c.id], sent = (S.set.dsent || {})[day + '|' + c.id]; return `<button class="item" data-act="dco-open" data-k="${esc(c.id)}" style="padding:.55rem 0"><span class="grow"><span class="name" style="display:block">${esc(c.name)}</span><span class="sub">${t.items.map((i) => `${shortName(i.name)} ${i.qty}`).join(' · ') || L('अभी कुछ नहीं', 'Nothing yet')}${coSum(t) ? ' · <b>' + coSum(t) + '</b>' : ''}</span></span><span class="tag ${sent ? 'got' : 'gold'}">${sent ? L('भेजा ✓', 'Sent ✓') : L('भेजें →', 'Send →')}</span></button>`; }).join('')}</div>` : ''}
  <div class="chips"><button class="chip ${!fco ? 'on' : ''}" data-act="dco-f" data-k="">${L('सब सामान', 'All items')}</button>${cos.map((c) => `<button class="chip ${fco === c.id ? 'on' : ''}" data-act="dco-f" data-k="${esc(c.id)}">${esc(c.name)}</button>`).join('')}</div>
  ${shops.length ? `<button class="btn block" data-act="dcopy-all">${L('ख़ाली दुकानों में पिछले दिन जैसा भरें', 'Fill empty shops same as last day')}</button>` : ''}
  ${list || `<div class="empty">${L('अभी कोई दुकान नहीं', 'No shops yet')}<br><button class="btn primary" data-act="add-cust" style="margin-top:.6rem">${L('दुकान जोड़ें', 'Add shop')}</button></div>`}</main>`;
}
// वितरक: सुबह की लोडिंग शीट
const dLoadDay = () => (S.drows.some((x) => x.day === todayKey() && !rowEmpty(x)) ? todayKey() : addDays(todayKey(), 1));
function dLoadText(day) {
  const R = loadSheet(S.drows.filter((x) => x.day === day), S.items, live(S.customers)), [y, m, d] = day.split('-');
  const cr = Object.entries(R.crates).filter(([, v]) => v).map(([co, v]) => `${coName(co)} ${v}`).join(', ');
  return [`*${shopName()} · ${L('लोडिंग शीट', 'Loading sheet')} ${d}/${m}/${y}*`, '', `*${L('कुल माल', 'Total goods')}*`, ...R.items.map((i) => `${i.name}: ${qn(i.qty)}${i.unit ? ' ' + i.unit : ''}`), cr ? `${L('कैरेट', 'Crates')}: ${cr}` : '', '', `*${L('दुकानें (रूट के क्रम में)', 'Shops (route order)')}*`,
    ...R.shops.map((s, i) => `${i + 1}. ${s.name}${s.route ? ' (' + s.route + ')' : ''}: ${s.lines.map((l) => `${shortName(l.name)} ${qn(l.qty)}`).join(', ')}${Object.values(s.crates).reduce((a, b) => a + b, 0) ? ' · ' + Object.values(s.crates).reduce((a, b) => a + b, 0) + ' ' + L('कैरेट', 'crates') : ''}`)].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
}
function vDLoad(r) {
  const day = r.q.get('d') || dLoadDay(), R = loadSheet(S.drows.filter((x) => x.day === day), S.items, live(S.customers));
  const crs = Object.entries(R.crates).filter(([, v]) => v);
  let lastRoute = null;
  return `<main class="screen"><div class="row"><a class="icon-btn plain" data-act="back" href="#/home" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1 grow">🚚 ${L('लोडिंग शीट', 'Loading sheet')}</h1></div>
  ${dayNav2('#/dload', day)}
  ${R.shops.length ? `<div class="card ink"><div style="color:#C9D6EA">${L('गाड़ी में कुल माल', 'Total to load')} · ${R.shops.length} ${L('दुकान', 'shops')}</div>
    ${R.items.map((i) => `<div class="sumrow" style="color:#fff"><span>${esc(i.name)}</span><b>${qn(i.qty)} ${esc(i.unit || '')}</b></div>`).join('')}
    ${crs.length ? `<div style="color:#DDE6F3;margin-top:.4rem;font-weight:700">${crs.map(([co, v]) => `${esc(coName(co))}: ${v} ${L('कैरेट', 'crates')}`).join(' · ')}</div>` : ''}</div>
  <div class="grid2"><button class="btn primary" data-act="dload-wa">${ic('wa', 18)} ${L('ड्राइवर को भेजें', 'Send to driver')}</button><button class="btn" data-act="dload-print">🖨 ${L('प्रिंट', 'Print')}</button></div>
  <div class="card"><b>${L('दुकानें — रूट के क्रम में', 'Shops — in route order')}</b>${R.shops.map((s, i) => { const head = s.route !== lastRoute ? ((lastRoute = s.route), `<div class="lbl" style="margin:.5rem 0 0">${esc(s.route || L('बिना रूट', 'No route'))}</div>`) : ''; const n = Object.values(s.crates).reduce((a, b) => a + b, 0); return head + `<div class="line" style="padding:.4rem 0"><span class="grow" style="min-width:0"><b>${i + 1}. ${esc(s.name)}</b><span class="sub" style="display:block">${esc(s.lines.map((l) => `${shortName(l.name)} ${qn(l.qty)}`).join(' · '))}</span></span>${n ? `<span class="tag">${n} ${L('कैरेट', 'cr')}</span>` : ''}</div>`; }).join('')}</div>`
    : `<div class="empty">${L('इस दिन का कोई ऑर्डर नहीं', 'No orders for this day')}<br><a class="btn primary" href="#/dorder?d=${day}" style="margin-top:.6rem">${L('ऑर्डर भरें', 'Fill orders')}</a></div>`}</main>`;
}
// वितरक: एक दिन की रिपोर्ट (डिलीवरी, पैसा, वापसी, कैरेट, सामान, स्टॉक, मुनाफ़ा जहाँ लागत पता हो)
const dRep = (day) => dayReport(day, { drows: S.drows, entries: S.entries, items: S.items });
function dRepText(day) {
  const R = dRep(day), cn = (id) => (cosList().find((c) => c.id === id) || {}).name || id, [y, m, d] = day.split('-');
  return [`*${shopName()} · ${L('रिपोर्ट', 'Report')} ${d}/${m}/${y}*`, '', `${L('डिलीवरी', 'Deliveries')}: ${R.shops} ${L('दुकान', 'shops')}`, `${L('माल', 'Goods')}: ${fmt(R.gross)}${R.disc ? ` · ${L('छूट', 'Discount')} ${fmt(R.disc)}` : ''}`,
    `${L('नकद मिला', 'Cash')}: ${fmt(R.cash)}`, `UPI ${L('मिला', 'received')}: ${fmt(R.upi)}`, R.upiPend ? `UPI ${L('जाँच बाकी', 'to check')}: ${fmt(R.upiPend)}` : '', R.ret ? `${L('वापसी', 'Returns')}: ${fmt(R.ret)}` : '', '',
    ...R.items.map((i) => `${i.name} ${Math.round(i.qty * 1000) / 1000}${i.unit ? ' ' + i.unit : ''} = ${fmt(i.amt)}`),
    ...Object.entries(R.cr).map(([co, x]) => `${cn(co)} ${L('कैरेट', 'crates')}: ${L('दिए', 'out')} ${x.out}, ${L('लौटे', 'back')} ${x.in}`)].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
}
function vDReport(r) {
  const day = r.q.get('d') || todayKey(), R = dRep(day), cn = (id) => (cosList().find((c) => c.id === id) || {}).name || id;
  const row = (k, v, cls = '') => `<div class="sumrow"><span>${k}</span><b class="${cls}">${v}</b></div>`;
  const a = new Date(day + 'T00:00:00').toISOString(), b = new Date(addDays(day, 1) + 'T00:00:00').toISOString();
  const pools = liveItems().filter(isPool).map((p) => ({ p, t: poolLedger(p, S.items, S.drows, S.bills, a, b), B: baseOf(p.unit) }));
  return `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="#/home" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1 grow">${L('रोज़ की रिपोर्ट', 'Daily report')}</h1></div>${dayNav2('#/dreport', day)}
  <div class="card ink"><div class="row between"><span style="color:#C9D6EA">${L('आज का माल', "Today's goods")} · ${R.shops} ${L('दुकान', 'shops')}</span><b class="big" style="font-size:1.6rem">${fmt(R.amt)}</b></div>${R.disc ? `<div style="color:#DDE6F3;font-size:.9rem">${L('छूट', 'Discount')} ${fmt(R.disc)}</div>` : ''}</div>
  <div class="card">${row(L('नकद मिला', 'Cash received'), fmt(R.cash), 'got')}${row(L('UPI मिला (पक्का)', 'UPI received (checked)'), fmt(R.upi), 'got')}${R.upiPend ? row(L('UPI जाँच बाकी', 'UPI to check'), fmt(R.upiPend), 'due') : ''}${R.ret ? row(L('माल वापसी (बाकी से घटा)', 'Goods returned (off dues)'), fmt(R.ret)) : ''}
  <a class="btn small block" href="#/galla?d=${esc(day)}" style="margin-top:.5rem">${L('गल्ला मिलान: नकद गिनें', 'Cash check: count cash')}</a></div>
  <div class="card"><b>${L('मुनाफ़ा', 'Profit')}</b>${R.costKnown ? `<div class="big ${R.profit < 0 ? 'due' : 'got'}" style="font-size:1.5rem">${fmt(R.profit)}</div>` : ''}<div class="sub">${R.noCost ? L(`${R.noCost} सामान का ख़रीद दाम नहीं भरा, उनका मुनाफ़ा नहीं जोड़ा। सामान में या "माल आया" में ख़रीद दाम भरें।`, `${R.noCost} items have no buy price, so their profit is not counted. Add buy price in the item or in "Stock in".`) : R.costKnown ? L('सब सामान की लागत से, छूट घटाकर', 'From buy prices of all items, after discount') : L('कोई डिलीवरी नहीं', 'No deliveries')}</div></div>
  ${R.items.length ? `<div class="card"><b>${L('सामान-वार', 'By item')}</b>${R.items.map((i) => row(`${esc(i.name)} · ${Math.round(i.qty * 1000) / 1000}${i.unit ? ' ' + esc(i.unit) : ''}`, fmt(i.amt))).join('')}</div>` : ''}
  ${pools.length ? `<div class="card"><b>${L('स्टॉक शीट', 'Stock sheet')}</b>${pools.map(({ p, t, B }) => `<div class="sub" style="margin-top:.4rem;font-weight:700">${esc(p.name)}</div>${row(L('सुबह', 'Opening'), gTxt(t.open, B))}${row(L('आया', 'In'), gTxt(t.in, B))}${row(L('बिका', 'Sold'), gTxt(t.sold, B))}${t.ret ? row(L('वापसी', 'Returns'), gTxt(t.ret, B)) : ''}${t.waste ? row(L('बर्बादी', 'Wastage'), gTxt(t.waste, B)) : ''}${t.adj ? row(L('सुधार', 'Correction'), gTxt(t.adj, B)) : ''}${row(L('बचा', 'Closing'), gTxt(t.close, B), t.close < 0 ? 'due' : 'got')}`).join('')}</div>` : ''}
  ${Object.keys(R.cr).length ? `<div class="card"><b>${L('कैरेट', 'Crates')}</b>${Object.entries(R.cr).map(([co, x]) => row(esc(cn(co)), `${L('दिए', 'out')} ${x.out} · ${L('लौटे', 'back')} ${x.in}`)).join('')}</div>` : ''}
  <button class="btn primary block" data-act="drep-wa" data-d="${esc(day)}">${ic('wa', 20)} ${L('रिपोर्ट WhatsApp पर भेजें', 'Send report on WhatsApp')}</button></main>`;
}
function vDeliver(r) {
  const day = r.q.get('d') || todayKey(), byId = new Map(S.customers.map((c) => [c.id, c]));
  const rows = S.drows.filter((x) => x.day === day && !rowEmpty(x) && byId.get(x.cid)).sort((a, b) => shopSort(byId.get(a.cid), byId.get(b.cid)));
  const done = rows.filter((x) => x.dlv), amt = rows.reduce((t, x) => t + rowAmt(x, S.items, cust(x.cid)), 0), got = rows.reduce((t, x) => t + (x.dlv ? payOf(x.dlv).got : 0), 0);
  let lastRoute = null;
  return `<main class="screen"><div class="row between"><h1 class="h1">${L('डिलीवरी', 'Delivery')}</h1><span class="sub">${done.length}/${rows.length}</span></div>${dayNav2('#/deliver', day)}
  <div class="card ink"><div class="row between"><span style="color:#C9D6EA">${L('आज का माल', "Today's goods")}</span><b class="big" style="font-size:1.5rem">${fmt(amt)}</b></div><div style="color:#DDE6F3;font-size:.9rem">${L('मिला', 'Collected')} ${fmt(got)} · ${L('बाकी दुकानें', 'Shops left')} ${rows.length - done.length}</div></div>
  ${rows.map((x) => { const s = byId.get(x.cid), head = s.route !== lastRoute ? ((lastRoute = s.route), `<div class="lbl" style="margin:.4rem 0 -.2rem">${esc(s.route || L('बिना रूट', 'No route'))}</div>`) : '';
    return head + `<button class="card" data-act="dlv-open" data-id="${esc(x.id)}" style="text-align:left;display:block;width:100%${x.dlv ? ';background:#F3FAF5' : ''}"><div class="row between"><b>${esc(s.name)}</b>${x.dlv ? `<span class="tag got">${L('दिया ✓', 'Done ✓')}${payOf(x.dlv).got ? ' · ' + fmt(payOf(x.dlv).got) : ''}</span>${payOf(x.dlv).upiPend ? ` <span class="tag" style="background:var(--gold-soft);color:var(--gold-ink)">UPI ${fmt(payOf(x.dlv).upiPend)} ${L('जाँच बाकी', 'to check')}</span>` : ''}` : `<b class="num">${fmt(rowAmt(x, S.items, cust(x.cid)))}</b>`}</div><div class="sub">${esc(dSum(x))}</div></button>`; }).join('') || `<div class="empty">${L('इस दिन की कोई डिलीवरी नहीं — पहले ऑर्डर भरें', 'No deliveries — fill orders first')}<br><a class="btn" href="#/dorder?d=${day}" style="margin-top:.6rem">${L('ऑर्डर भरें', 'Fill orders')}</a></div>`}</main>`;
}
function vCollect() {
  const list = collectList(live(S.customers), S.entries);
  return `<main class="screen no-tabs"><div class="row"><a class="icon-btn plain" data-act="back" href="#/home" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1">${L('आज की वसूली', "Today's collection")}</h1></div>
  <p class="muted" style="margin:0">${L('रोज़ वाली दुकानें रोज़, हफ़्ते वाली 7 दिन बाद, महीने वाली 30 दिन बाद यहाँ आती हैं।', 'Daily shops daily, weekly after 7 days, monthly after 30 days.')}</p>
  <div class="list">${list.map((x) => `<a class="item" href="#/c/${esc(x.shop.id)}"><span class="av due">${esc(ini(x.shop.name))}</span><span class="grow"><span class="name" style="display:block">${esc(x.shop.name)}</span><span class="sub">${esc(cycleTxt(x.shop.cycle))} · ${x.since} ${L('दिन से', 'days')}${x.shop.route ? ' · ' + esc(x.shop.route) : ''}</span></span><b class="num due">${fmt(x.bal)}</b></a>`).join('') || `<div class="empty">${L('आज किसी से वसूली नहीं ✓', 'Nothing to collect today ✓')}</div>`}</div></main>`;
}
function vCos() {
  const cos = cosList(), items = liveItems();
  const block = (id, name, extra) => `<div class="card"><div class="row between"><b>${esc(name)}</b>${extra}</div><div class="list" style="margin-top:.5rem">${items.filter((i) => (i.co || '') === id).map((i) => `<button class="item" data-act="item-open" data-id="${esc(i.id)}"><span class="grow name">${esc(i.name)}</span><span class="sub">${esc(rateTxt(i.rate, i.unit, i.per || 1))}${i.pp ? ` · ${i.pp} ${esc(i.unit)}/${pkName(i.pk)}` : ''}</span></button>`).join('') || `<p class="sub" style="margin:.2rem 0">${L('अभी कोई सामान नहीं', 'No items yet')}</p>`}</div><button class="btn small block" data-act="item-add" data-co="${esc(id)}" style="margin-top:.5rem">+ ${L('सामान', 'Item')}</button></div>`;
  return `<main class="screen no-tabs"><div class="row"><a class="icon-btn plain" data-act="back" href="#/home" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1 grow">${L('कंपनी और सामान', 'Companies & items')}</h1><button class="btn small primary" data-act="co-add">+ ${L('कंपनी', 'Company')}</button></div>
  <p class="muted" style="margin:0">${L('कैरेट वाली कंपनी का हिसाब कैरेट में (दिए-लौटे भी), पन्नी/खुले दूध वाली का सीधे लीटर में। दही जैसे पैकेट वाले सामान में “1 पैकेट में कितने पीस” डालें। अमूल खोआ, मटर, क्रीम जैसा बाकी माल “अन्य” में।', 'Crate companies are counted in crates (given/returned), loose-milk companies in litres. Set pieces per packet for packed items. Other goods under “Other”.')}</p>
  ${cos.map((c) => block(c.id, `${c.name} · ${c.pack === 'crate' ? L('कैरेट में', 'In crates') : L('लीटर में', 'In litres')}`, `<button class="btn small" data-act="co-edit" data-k="${esc(c.id)}">${L('बदलें', 'Edit')}</button>`)).join('')}
  ${block('', L('अन्य सामान', 'Other goods'), '')}</main>`;
}

// ---------- महीने की रिपोर्ट ----------
const monthAdd = (m, n) => { const [y, mo] = m.split('-').map(Number), d = new Date(y, mo - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const monthName = (m) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleDateString(S.set.lang === 'en' ? 'en-IN' : 'hi-IN', { month: 'long', year: 'numeric' }); };
function saleTable(m, R) {
  const T = todayKey(), cur = m === T.slice(0, 7), upto = cur ? Number(T.slice(8)) : R.days.length, ds = R.days.slice(0, upto);
  const tot = ds.reduce((s, d) => s + d.sales, 0), avg = upto ? Math.round(tot / upto) : 0, P = monthReport(monthAdd(m, -1), S);
  const ptot = P.days.slice(0, upto).reduce((s, d) => s + d.sales, 0), ch = ptot ? Math.round(((tot - ptot) / ptot) * 100) : null;
  const closed = new Set((S.days || []).filter((x) => x.closedAt).map((x) => x.id)), best = R.best && R.best.key;
  return `<div class="card"><div class="row between"><b>${L('हर दिन की बिक्री', 'Sales by day')}</b><span class="sub">${L('रोज़ औसत', 'Daily avg')} <b>${fmt(avg)}</b></span></div>
  ${ch === null ? '' : `<p class="sub" style="margin:.2rem 0 0">${L('पिछले महीने के इतने ही दिनों से', 'vs same days last month')}: <b class="${ch >= 0 ? 'got' : 'due'}">${ch >= 0 ? '▲' : '▼'} ${Math.abs(ch)}%</b></p>`}
  <details style="margin-top:.4rem"><summary class="sub" style="cursor:pointer">${L('दिन-वार देखें (नकद · UPI · कुल)', 'Each day (cash · UPI · total)')}</summary><div class="list" style="margin-top:.3rem">${ds.map((d) => `<div class="line"><span style="min-width:2.8rem"><b>${Number(d.key.slice(8))}</b>${d.key === best ? '⭐' : ''}</span><span class="grow sub">💵 ${fmt(d.cash)} · 📱 ${fmt(d.upi)}</span><b>${fmt(d.sales)}</b>${xs() && d.key < T && !closed.has(d.key) ? '<span title="हिसाब बंद नहीं">⚠️</span>' : ''}</div>`).reverse().join('')}</div></details></div>`;
}
const mMoney = (m, R = monthReport(m, S)) => { const fixed = (S.set.fixed || []).reduce((a, x) => a + (x.a || 0), 0), inc = R.sales + (R.orderIn || 0); return { inc, sales: R.sales, ord: R.orderIn || 0, buy: R.buy || 0, exp: R.shopExp, home: R.homeExp, fixed, save: inc - (R.buy || 0) - R.shopExp - fixed }; };
function moneyCard(m, R) {
  const X = mMoney(m, R), P = mMoney(monthAdd(m, -1)), B = S.set.budget || 0, used = X.exp + X.home;
  const row = (t, v, c = '') => `<div class="sumrow"><span>${t}</span><b class="${c}">${v}</b></div>`;
  const q = `${monthName(m)} का मेरी दुकान का हिसाब एक अनुभवी अकाउंटेंट की तरह आसान हिंदी में 5 छोटे पॉइंट में समझाओ, फिर 3 सुझाव दो। बिक्री ${fmt(X.sales)}, ऑर्डर का पैसा ${fmt(X.ord)}, सप्लायर से माल ${fmt(X.buy)}, दुकान के खर्च ${fmt(X.exp)}, घर के लिए ${fmt(X.home)}, पक्के खर्च ${fmt(X.fixed)}, बचत ${fmt(X.save)}। पिछले महीने: बिक्री ${fmt(P.sales)}, बचत ${fmt(P.save)}।`;
  const wa = `${shopName()} — ${monthName(m)}\n${L('बिक्री', 'Sales')}: ${fmt(X.sales)}\n${L('ऑर्डर', 'Orders')}: ${fmt(X.ord)}\n${L('माल', 'Goods')}: ${fmt(X.buy)}\n${L('खर्च', 'Expenses')}: ${fmt(X.exp)}\n${L('पक्के खर्च', 'Fixed')}: ${fmt(X.fixed)}\n${L('बचत', 'Savings')}: ${fmt(X.save)}`;
  return `<div class="card"><div class="row between"><b>💰 ${L('महीने की बचत', 'Monthly savings')}</b><button class="btn small" data-act="fixed-edit">📌 ${L('पक्के खर्च', 'Fixed costs')}</button></div>
  ${row('+ ' + L('बिक्री', 'Sales'), fmt(X.sales), 'got')}${X.ord ? row('+ ' + L('ऑर्डर का पैसा', 'Order money'), fmt(X.ord), 'got') : ''}${row('− ' + L('सप्लायर से माल', 'Goods bought'), fmt(X.buy), 'due')}${row('− ' + L('दुकान के खर्च', 'Shop expenses'), fmt(X.exp), 'due')}${X.fixed ? row('− 📌 ' + L('पक्के खर्च', 'Fixed costs'), fmt(X.fixed), 'due') : ''}
  <div style="height:1px;background:var(--line-2);margin:.4rem 0"></div>
  <div class="sumrow"><b>${L('बचत', 'Savings')}</b><b class="big ${X.save >= 0 ? 'got' : 'due'}" style="font-size:1.4rem">${fmt(X.save)} ${X.save >= P.save ? '▲' : '▼'}</b></div>
  <p class="sub" style="margin:.2rem 0 0">${L('पिछले महीने', 'Last month')}: ${fmt(P.save)} · ${L('घर के लिए (अलग)', 'For home (separate)')}: ${fmt(X.home)}</p>
  ${B ? `<div style="margin-top:.5rem"><div class="row between sub"><span>${L('खर्च का बजट', 'Expense budget')}</span><span>${fmt(used)} / ${fmt(B)}</span></div><div style="height:8px;border-radius:4px;background:var(--line-2);overflow:hidden"><div style="height:100%;width:${Math.min(100, Math.round((used / B) * 100))}%;background:${used > B ? 'var(--due)' : 'var(--got)'}"></div></div>${used > B ? `<p class="due" style="margin:.2rem 0 0;font-weight:600">⚠️ ${L('बजट से ज़्यादा', 'Over budget by')}: ${fmt(used - B)}</p>` : ''}</div>` : ''}
  <div class="grid2" style="margin-top:.6rem"><button class="btn" data-act="acct" data-q="${esc(q)}">🎤 ${L('अकाउंटेंट से समझो', 'Ask accountant')}</button><a class="btn" style="background:#25D366;color:#fff;border-color:#25D366" href="https://wa.me/?text=${encodeURIComponent(wa)}" target="_blank" rel="noopener">📤 WhatsApp</a></div></div>`;
}
const RNG = { a: '', b: '' };
function rangeCard() {
  let out = '';
  if (RNG.a && RNG.b && RNG.a <= RNG.b) {
    const T = { s: 0, c: 0, u: 0, o: 0, e: 0, h: 0 };
    for (const [k, v] of dayIndex(S)) if (k >= RNG.a && k <= RNG.b) { T.s += v.cashSales + v.upiSales + v.udharSales; T.c += v.cashSales; T.u += v.upiSales; T.o += v.cashOrder + v.upOrder + v.upiOrder; T.e += v.shopExp; T.h += v.homeExp; }
    const by = S.stx.filter((t) => !t.del && t.kind === 'buy' && dayKey(t.at) >= RNG.a && dayKey(t.at) <= RNG.b).reduce((a, t) => a + t.amt, 0);
    out = [[L('बिक्री', 'Sales') + ` (💵 ${fmt(T.c)} · 📱 ${fmt(T.u)})`, T.s], [L('ऑर्डर का पैसा', 'Order money'), T.o], [L('सप्लायर से माल', 'Goods bought'), by], [L('दुकान के खर्च', 'Shop expenses'), T.e], [L('घर के लिए', 'For home'), T.h], [L('बचत (बिक्री + ऑर्डर − माल − खर्च)', 'Savings'), T.s + T.o - by - T.e]].map(([t, v]) => `<div class="sumrow"><span>${t}</span><b>${fmt(v)}</b></div>`).join('');
  }
  return `<div class="card"><b>📅 ${L('तारीख़ से तारीख़ तक', 'Date range')}</b><form data-form="rng" class="grid2" style="margin:.4rem 0;align-items:end"><div class="field"><input type="date" name="a" value="${esc(RNG.a)}" max="${todayStr()}" aria-label="${L('से', 'From')}"></div><div class="field"><input type="date" name="b" value="${esc(RNG.b || todayStr())}" max="${todayStr()}" aria-label="${L('तक', 'To')}"></div><button class="btn primary" type="submit" style="grid-column:span 2">${L('देखें', 'Show')}</button></form>${out}</div>`;
}
function vYear(r) {
  const y = Number(r.q.get('y')) || Number(todayKey().slice(0, 4)), cy = Number(todayKey().slice(0, 4)), mk = (yy, i) => `${yy}-${String(i + 1).padStart(2, '0')}`;
  const ms = [...Array(12)].map((_, i) => mk(y, i)).filter((m) => m <= todayKey().slice(0, 7)), rows = ms.map((m) => ({ m, ...mMoney(m) })), py = ms.map((_, i) => mMoney(mk(y - 1, i)));
  const sum = (k, a) => a.reduce((t, x) => t + x[k], 0), T = { inc: sum('inc', rows), save: sum('save', rows) }, pi = sum('inc', py);
  return `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" href="#/galla" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1 grow">${L('साल की रिपोर्ट', 'Year report')}</h1></div>${hisabNav('r')}
  <div class="row between card" style="padding:.3rem"><a class="icon-btn plain" href="#/report?y=${y - 1}" aria-label="${L('पिछला साल', 'Previous year')}">${ic('back', 22)}</a><b>${y}</b>${y < cy ? `<a class="icon-btn plain" href="#/report?y=${y + 1}" style="transform:scaleX(-1)" aria-label="${L('अगला साल', 'Next year')}">${ic('back', 22)}</a>` : '<span style="width:2.5rem"></span>'}</div>
  <div class="card ink"><div style="color:#C9D6EA">${L('कुल आमदनी (बिक्री + ऑर्डर)', 'Total income')}</div><div class="big" style="font-size:2rem">${fmt(T.inc)}</div><div style="color:#DDE6F3;font-size:.88rem">${L('बचत', 'Savings')} ${fmt(T.save)}${pi ? ` · ${L('पिछले साल के इन्हीं महीनों से', 'vs same months last year')} ${T.inc >= pi ? '▲' : '▼'} ${Math.abs(Math.round(((T.inc - pi) / pi) * 100))}%` : ''}</div></div>
  <div class="card"><div class="row between"><b>${L('महीने-वार', 'By month')}</b><span class="sub">${L('आमदनी · बचत', 'Income · savings')}</span></div><div class="list" style="margin-top:.4rem">${rows.slice().reverse().map((x) => `<a class="line" href="#/report?m=${x.m}" style="text-decoration:none;color:inherit"><span class="grow">${esc(monthName(x.m))}</span><span class="sub">${fmt(x.inc)}</span><b class="${x.save >= 0 ? 'got' : 'due'}" style="margin-left:.6rem">${fmt(x.save)}</b></a>`).join('') || `<div class="empty">—</div>`}</div></div>
  ${rangeCard()}</main>`;
}
function vReport(r) {
  if (r.q.get('y')) return vYear(r);
  const m = r.q.get('m') || todayKey().slice(0, 7), R = monthReport(m, S), max = Math.max(1, ...R.days.map((d) => d.sales)), cur = m >= todayKey().slice(0, 7);
  const bw = 300 / R.days.length;
  const bars = R.days.map((d, i) => { const h = Math.round((d.sales / max) * 100); return `<rect x="${(i * bw + 1).toFixed(1)}" y="${110 - h}" width="${(bw - 2).toFixed(1)}" height="${Math.max(h, d.sales ? 2 : 0)}" rx="1.5" fill="${d.key === todayKey() ? '#B26A00' : '#1C3D6E'}"><title>${d.key.slice(8)}: ${fmt(d.sales)}</title></rect>`; }).join('');
  const kpi = (t, v, cls = '') => `<div class="card" style="padding:.7rem .8rem"><div class="sub">${t}</div><div class="num ${cls}" style="font-weight:800;font-size:1.2rem">${v}</div></div>`;
  return `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="#/more" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1 grow">${L('महीने की रिपोर्ट', 'Monthly report')}</h1><button class="btn small" data-act="rep-share">${ic('wa', 18)} ${L('भेजें', 'Share')}</button></div>
  ${hisabNav('b')}<div class="row between card" style="padding:.3rem"><a class="icon-btn plain" href="#/report?m=${monthAdd(m, -1)}" aria-label="${L('पिछला महीना', 'Previous month')}">${ic('back', 22)}</a><b>${esc(monthName(m))}</b>${cur ? '<span style="width:2.75rem"></span>' : `<a class="icon-btn plain" href="#/report?m=${monthAdd(m, 1)}" aria-label="${L('अगला महीना', 'Next month')}" style="transform:rotate(180deg)">${ic('back', 22)}</a>`}</div>
  <div class="card ink"><div style="color:#C9D6EA">${L('कुल बिक्री', 'Total sales')}</div><div class="big" style="font-size:2rem">${fmt(R.sales)}</div><div class="row" style="gap:.9rem;color:#DDE6F3;font-size:.86rem;flex-wrap:wrap"><span>${L('नकद', 'Cash')} ${fmt(R.cash)}</span><span>UPI ${fmt(R.upi)}</span><span>${L('उधार', 'Credit')} ${fmt(R.udhar)}</span></div></div>
  <div class="card"><b>${L('रोज़ की बिक्री', 'Daily sales')}</b><svg viewBox="0 0 300 120" style="width:100%;height:auto;margin-top:.4rem" role="img" aria-label="${L('रोज़ की बिक्री का चार्ट', 'Daily sales chart')}"><line x1="0" y1="110.5" x2="300" y2="110.5" stroke="#E2DBCB"/>${bars}</svg>
  <div class="row between sub"><span>1</span><span>${R.best ? L('सबसे अच्छा दिन', 'Best day') + ': ' + Number(R.best.key.slice(8)) + ' · ' + fmt(R.best.sales) : ''}</span><span>${R.days.length}</span></div></div>
  ${saleTable(m, R)}${moneyCard(m, R)}
  ${(() => { const P = profitOf(S.bills, S.items, (b) => dayKey(b.at).startsWith(m)); return P.covered ? `<div class="card got"><div class="row between"><b>${L('अनुमानित मुनाफ़ा', 'Estimated profit')}</b><b class="big got" style="font-size:1.5rem">${fmt(P.profit)}</b></div><div class="sub">${L('जिन सामान का ख़रीद दाम डाला है उनकी बिक्री', 'On sales of items with a buy price')}: ${fmt(P.covered)} / ${fmt(P.sales)}</div></div>` : S.set.mode === 'full' ? `<div class="card sand"><span class="sub">${L('मुनाफ़ा देखने के लिए सामान में “ख़रीद दाम” डालें।', 'Add buy prices to items to see profit.')}</span></div>` : ''; })()}
  <div class="grid2">${kpi(isDist() ? L('डिलीवरी / बिल', 'Deliveries / bills') : L('बिल', 'Bills'), R.bills)}${kpi(L('औसत बिल', 'Average bill'), fmt(R.avg))}${kpi(L('उधार वसूली', 'Credit collected'), fmt(R.collect), 'got')}${kpi(L('उधार दिया (बिल के अलावा)', 'Credit given (other)'), fmt(R.gave), 'due')}
  ${R.orderIn ? kpi(L('ऑर्डर का पैसा', 'Order payments'), fmt(R.orderIn), 'got') : ''}${kpi(L('दुकान के खर्च', 'Shop expenses'), fmt(R.shopExp), 'due')}${kpi(L('घर के लिए', 'For home'), fmt(R.homeExp), 'due')}${kpi(L('सप्लायर से माल', 'Purchases'), fmt(R.buy))}${kpi(L('सप्लायर को दिया', 'Paid to suppliers'), fmt(R.supPaid))}${kpi(L('नए ग्राहक', 'New customers'), R.newCust)}</div>
  ${R.items.length ? `<div class="card"><b>${L('सबसे ज़्यादा बिकने वाला सामान', 'Top items')}</b><div class="list" style="margin-top:.5rem">${R.items.map((i, k) => `<div class="line"><span class="grow">${k + 1}. ${esc(i.name)}<span class="sub" style="display:block">${qtyTxt(Math.round(i.qty * 1000) / 1000)} ${esc(i.unit || '')}</span></span><b class="num">${fmt(i.amt)}</b></div>`).join('')}</div></div>` : ''}
  ${cur ? (() => { let s7 = 0, n7 = 0; for (let i = 1; i <= 7; i++) { const x = dayCash(addDays(todayKey(), -i), S); s7 += x.sales; n7 += x.billCount; } return `<div class="card"><div class="row between"><b>${L('पिछले 7 दिन', 'Last 7 days')}</b><b class="num">${fmt(s7)}</b></div><div class="sub">${n7} ${L('बिल', 'bills')}</div></div>`; })() : ''}
  ${gstReportCard(m)}
  <button class="btn block" data-act="rep-pdf">📄 ${L('PDF बनाएँ / प्रिंट', 'Make PDF / print')}</button>
  <p class="sub" style="margin:0">${L('बिक्री = बिल' + (isDist() ? ' + डिलीवरी' : '') + '। उधार वसूली में ग्राहकों से मिला सारा पैसा।', 'Sales = bills' + (isDist() ? ' + deliveries' : '') + '. Collections = all payments from customers.')}</p></main>`;
}
const repText = (m) => { const R = monthReport(m, S); return [`*${shopName()} — ${monthName(m)}*`, '', `${L('कुल बिक्री', 'Total sales')}: ${fmt(R.sales)}`, `${L('नकद', 'Cash')} ${fmt(R.cash)} · UPI ${fmt(R.upi)} · ${L('उधार', 'Credit')} ${fmt(R.udhar)}`, `${L('बिल', 'Bills')}: ${R.bills} · ${L('औसत', 'Avg')} ${fmt(R.avg)}`, `${L('उधार वसूली', 'Collected')}: ${fmt(R.collect)}`, `${L('खर्च', 'Expenses')}: ${fmt(R.shopExp)} · ${L('घर', 'Home')} ${fmt(R.homeExp)}`, `${L('सप्लायर से माल', 'Purchases')}: ${fmt(R.buy)}`, ...(() => { const g = S.bills.filter((b) => !b.del && b.gst && dayKey(b.at).startsWith(m)).reduce((t, b) => t + (b.gst.tax || 0), 0); return g ? [`GST ${L('(बिलों में)', '(in bills)')}: ${fmt(g)}`] : []; })(), '', ...R.items.slice(0, 5).map((i, k) => `${k + 1}. ${i.name} — ${fmt(i.amt)}`)].join('\n'); };

// ---------- स्टेटस पोस्टर ----------
let POSTER = null;
// रोज़ का पोस्टर: असली फ़ोटो (photos/poster) या अपनी फ़ोटो, हर दिन अपने-आप नया
const DP = { key: '', sig: '', v: 0, url: '', blob: null, plan: null, busy: false, idx: null, own: null, title: null, sub: null, price: '', fail: '' };
async function dpLoad() {
  if (!DP.idx) { try { const r = await fetch(PHOTO_BASE + 'index.json', { cache: 'no-cache' }); DP.idx = r.ok ? await r.json() : { cats: {} }; } catch (e) { DP.idx = { cats: {} }; } }
  if (!DP.own) DP.own = (await db.getKV('posterPhotos', [])) || [];
}
// दुकान का नाम, नंबर, पता, लोगो या भाषा बदले तो आज का पोस्टर दोबारा बने (पोस्टर पर पेमेंट QR नहीं जाता)
function dpSig() { const sh = S.set.shop || {}; return [shopName(), sh.phone || '', sh.addr || '', (S.brand.logo || '').length, S.set.lang].join('|'); }
function dpStale() { return !DP.url || DP.key !== todayKey() || DP.sig !== dpSig(); }
async function dpMake(force) {
  const key = todayKey();
  if (DP.busy || (!force && !dpStale())) return;
  if (DP.key !== key) { DP.v = 0; DP.title = null; DP.sub = null; DP.price = ''; }
  DP.busy = true;
  try {
    await dpLoad();
    const sig = dpSig();
    const plan = dailyPlan({ key, variant: DP.v, index: DP.idx, own: DP.own.map((x) => x.id), price: (DP.price || '').trim(), en: S.set.lang === 'en' });
    const photo = !plan.photo ? null : plan.photo.src === 'own' ? (DP.own.find((x) => x.id === plan.photo.id) || {}).d : PHOTO_BASE + plan.photo.f;
    const blob = await photoPoster({ ...plan, title: DP.title ?? plan.title, sub: DP.sub ?? plan.sub, by: DP.sub == null || DP.sub === plan.sub ? plan.by : '', photo, shop: { ...S.set.shop, name: shopName() }, logo: S.brand.logo, en: S.set.lang === 'en' });
    if (DP.url) URL.revokeObjectURL(DP.url);
    Object.assign(DP, { key, sig, plan, blob, url: URL.createObjectURL(blob) });
  } catch (e) { console.warn('poster', e); DP.fail = key + dpSig(); }
  DP.busy = false;
  if (['home', 'poster'].includes(route().name) && !S.sheet) render();
}
function dpCard() {
  if (!S.set.onboarded) return '';
  if (dpStale() && DP.fail !== todayKey() + dpSig()) setTimeout(() => dpMake(), 300);
  return `<div class="card" style="display:flex;gap:.8rem;align-items:center;padding:.7rem">
  <a href="#/poster?k=daily" style="flex:none;width:4.4rem;height:7.8rem;border-radius:10px;overflow:hidden;background:linear-gradient(160deg,#F59E0B,#7A1F1F)">${DP.url && DP.key === todayKey() ? `<img src="${DP.url}" alt="${L('आज का पोस्टर', "Today's poster")}" style="width:100%;height:100%;object-fit:cover">` : ''}</a>
  <div class="grow" style="min-width:0"><b>✨ ${L('आज का पोस्टर तैयार', "Today's poster is ready")}</b>
  <div class="sub" style="margin:.2rem 0 .55rem">${DP.plan ? esc(DP.plan.title) + ' · ' : ''}${L('आपकी दुकान के नाम और नंबर के साथ', 'With your shop name and number')}</div>
  <button class="btn primary small block" data-act="dp-share">${ic('wa', 18)} ${L('WhatsApp स्टेटस पर लगाएँ', 'Post on WhatsApp status')}</button>
  <a class="sub" href="#/poster?k=daily" style="display:block;margin-top:.4rem;text-align:center">${L('दूसरा डिज़ाइन · बदलें', 'Another design · edit')}</a></div></div>`;
}
function vDailyPoster(P) {
  if (dpStale() && DP.fail !== todayKey() + dpSig()) setTimeout(() => dpMake(), 50);
  const own = DP.own || [];
  return `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="#/more" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1">${L('WhatsApp स्टेटस पोस्टर', 'WhatsApp status poster')}</h1></div>
  ${pkSeg(P)}
  <div class="bill-prev" style="max-height:60vh;aspect-ratio:9/16;margin:0 auto;background:#222">${DP.url && DP.key === todayKey() ? `<img src="${DP.url}" alt="${L('आज का पोस्टर', "Today's poster")}" style="width:100%">` : `<div class="sub" style="color:#fff;padding:2rem;text-align:center">${L('पोस्टर बन रहा है…', 'Making the poster…')}</div>`}</div>
  <button class="btn primary block" data-act="dp-share">${ic('wa', 20)} ${L('WhatsApp स्टेटस पर लगाएँ', 'Post on WhatsApp status')}</button>
  <p class="sub" style="margin:-.3rem 0 0;text-align:center">${L('WhatsApp खुलने पर "My status" चुनें।', 'In WhatsApp, choose "My status".')}</p>
  <button class="btn block" data-act="dp-next">🔄 ${L('दूसरा डिज़ाइन / फ़ोटो', 'Another design / photo')}</button>
  <div class="card"><b>${L('लिखा हुआ बदलें', 'Change the text')}</b>
  <label class="field" style="margin-top:.5rem"><span class="muted">${L('बड़ी लाइन', 'Headline')}</span><input data-in="dpt" maxlength="40" value="${esc(DP.title ?? (DP.plan ? DP.plan.title : ''))}"></label>
  <label class="field" style="align-items:flex-start"><span class="muted" style="padding-top:.5rem">${L('संदेश', 'Message')}</span><textarea data-in="dps" rows="3" maxlength="160" style="flex:1;border:0;background:none;font:inherit;padding:.5rem 0">${esc(DP.sub ?? (DP.plan ? DP.plan.sub : ''))}</textarea></label>
  <label class="field"><span class="muted">${L('कीमत (चाहें तो)', 'Price (optional)')}</span><input data-in="dpp" maxlength="24" placeholder="${L('जैसे ₹60/किलो', 'e.g. ₹60/kg')}" value="${esc(DP.price || '')}"></label>
  <button class="btn small block" data-act="dp-apply">${L('बदलाव लगाएँ', 'Apply changes')}</button></div>
  <div class="card"><div class="row between"><b>${L('अपनी फ़ोटो', 'Your own photos')}</b><span class="sub">${own.length}/8</span></div>
  <p class="sub" style="margin:.3rem 0 .5rem">${L('दुकान की फ़ोटो डालें। दिन वाले पोस्टर में यही आएँगी।', 'Add photos of your shop. They are used on the weekday posters.')}</p>
  <div class="chips" style="flex-wrap:wrap">${own.map((x) => `<span style="position:relative;display:inline-block"><img src="${x.d}" alt="" style="width:4rem;height:5.5rem;object-fit:cover;border-radius:8px"><button class="icon-btn plain" data-act="dp-own-del" data-id="${esc(x.id)}" aria-label="${L('हटाएँ', 'Remove')}" style="position:absolute;top:-.4rem;right:-.4rem;background:#fff;border-radius:50%;width:1.6rem;height:1.6rem;min-height:0">✕</button></span>`).join('')}
  ${own.length < 8 ? `<button class="btn small" data-act="dp-own-add">＋ ${L('फ़ोटो जोड़ें', 'Add photo')}</button>` : ''}</div></div>
  ${DP.idx && DP.idx.source ? `<p class="sub" style="margin:0;text-align:center">${L('फ़ोटो: Unsplash (मुफ़्त लाइसेंस)', 'Photos: Unsplash (free licence)')}</p>` : ''}</main>`;
}
const festList = () => upcoming(todayKey(), 45);
const festKey = (f) => f.d + '|' + f.hi;
const festSel = (P) => { const l = festList(); return l.find((f) => festKey(f) === P.fd) || l[0] || null; };
function posterInit(k) {
  const D = todayKey(), f = festOn(D)[0];
  if (!S.poster) S.poster = { kind: 'daily', title: '', sub: '', valid: '', sel: topItems(S.bills, S.items, 10).map((i) => i.id), qi: quoteIndex(D), qt: null, fd: f ? festKey(f) : '', gt: null };
  if (k && ['daily', 'quote', 'greet', 'rate', 'offer'].includes(k)) S.poster.kind = k;
  return S.poster;
}
function stOpts(P) {
  const base = { shop: { ...S.set.shop, name: shopName() }, logo: S.brand.logo, theme: S.set.billTheme || 'maroon', en: S.set.lang === 'en' };
  if (P.kind === 'greet') { const f = festSel(P); return f && { ...base, kind: 'greet', fk: f.kind, title: S.set.lang === 'en' ? f.en : f.hi, sub: (P.gt ?? greetFor(f)).trim() }; }
  const q = QUOTES[((P.qi % QUOTES.length) + QUOTES.length) % QUOTES.length], t = (P.qt ?? q.t).trim();
  return t && { ...base, kind: 'quote', title: t, by: t === q.t ? q.by : '' };
}
function statusCard() {
  if (S.set.demo) return '';
  const D = todayKey(), f = festOn(D)[0] || festOn(addDays(D, 1)).find((x) => !['day', 'nat'].includes(x.kind)), q = QUOTES[quoteIndex(D)];
  const t = f ? (f.d === D ? L('आज: ', 'Today: ') : L('कल: ', 'Tomorrow: ')) + (S.set.lang === 'en' ? f.en : f.hi) : L('आज का सुविचार', "Today's thought");
  return `<div class="card row" style="gap:.7rem"><span style="font-size:1.6rem">${f ? '🎉' : '🌅'}</span><span class="grow" style="min-width:0"><b style="display:block">${esc(t)}</b><span class="sub" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${f ? L('शुभकामना स्टेटस — दुकान के नाम और लोगो के साथ', 'Greeting status with your shop name and logo') : esc(q.t)}</span></span><button class="btn small primary" data-act="st-quick" data-k="${f ? 'greet' : 'quote'}" data-f="${f ? esc(festKey(f)) : ''}">${L('स्टेटस', 'Status')}</button></div>`;
}
function vPoster() {
  const r = route(), P = posterInit();
  if (r.q.get('k') && P.qh !== r.raw) { P.qh = r.raw; posterInit(r.q.get('k')); }
  const items = liveItems();
  if (P.kind === 'daily') return vDailyPoster(P);
  if (P.kind === 'quote' || P.kind === 'greet') return vStatusPoster(P);
  return `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="#/more" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1">${L('WhatsApp स्टेटस पोस्टर', 'WhatsApp status poster')}</h1></div>
  <p class="muted" style="margin:0">${L('रोज़ स्टेटस लगाइए — ग्राहक याद रखते हैं और ऑर्डर आते हैं। लोगो, नंबर और UPI अपने-आप।', 'Post daily — customers remember you. Logo, number and UPI added automatically.')}</p>
  ${pkSeg(P)}
  ${P.kind === 'rate' ? `<label class="field"><span class="muted">${L('शीर्षक', 'Title')}</span><input data-in="pt" maxlength="30" value="${esc(P.title)}" placeholder="${L('आज का रेट', "Today's rates")}"></label>
    <div class="card"><b>${L('कौन सा सामान (14 तक)', 'Which items (up to 14)')}</b><div class="chips" style="flex-wrap:wrap;margin-top:.5rem">${items.map((i) => `<button class="chip ${P.sel.includes(i.id) ? 'on' : ''}" data-act="pk-sel" data-id="${esc(i.id)}">${esc(i.name)}</button>`).join('') || `<span class="sub">${L('पहले सामान जोड़ें', 'Add items first')}</span>`}</div></div>`
    : `<label class="field"><span class="muted">${L('बड़ी लाइन', 'Headline')}</span><input data-in="pt" maxlength="40" value="${esc(P.title)}" placeholder="${L('जैसे: दिवाली धमाका ऑफ़र', 'e.g. Diwali offer')}"></label>
    <label class="field"><span class="muted">${L('विवरण', 'Details')}</span><input data-in="ps" maxlength="90" value="${esc(P.sub)}" placeholder="${L('जैसे: ₹500 की ख़रीद पर 1 kg चीनी मुफ़्त', 'e.g. Free 1 kg sugar on ₹500')}"></label>
    <label class="field"><span class="muted">${L('कब तक', 'Valid till')}</span><input data-in="pv" maxlength="30" value="${esc(P.valid)}" placeholder="${L('जैसे: 31 दिसंबर तक', 'e.g. till 31 Dec')}"></label>`}
  <div class="theme-grid">${Object.keys(BILL_THEMES).map(swatch).join('')}</div>
  <button class="btn primary block" data-act="pk-make">${ic('spark', 20)} ${L('पोस्टर बनाएँ', 'Make poster')}</button></main>`;
}

function pkSeg(P) {
  const b = (k, t) => `<button class="${P.kind === k ? 'on' : ''}" data-act="pk-kind" data-k="${k}">${t}</button>`;
  return `<div class="seg">${b('daily', L('आज का', 'Today'))}${b('quote', L('सुविचार', 'Thought'))}${b('greet', L('त्योहार', 'Festival'))}${b('rate', L('रेट', 'Rates'))}${b('offer', L('ऑफ़र', 'Offer'))}</div>`;
}
function vStatusPoster(P) {
  const head = `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="#/more" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1">${L('WhatsApp स्टेटस पोस्टर', 'WhatsApp status poster')}</h1></div>
  <p class="muted" style="margin:0">${L('रोज़ एक स्टेटस — ग्राहक दुकान याद रखते हैं। नाम, लोगो और नंबर अपने-आप।', 'One status a day — customers remember you. Name, logo and number added automatically.')}</p>${pkSeg(P)}`;
  let body;
  if (P.kind === 'quote') {
    const q = QUOTES[((P.qi % QUOTES.length) + QUOTES.length) % QUOTES.length];
    body = `<div class="card"><div class="row between"><b>${L('आज का सुविचार', "Today's thought")}</b><span class="sub">${(((P.qi % QUOTES.length) + QUOTES.length) % QUOTES.length) + 1}/${QUOTES.length}</span></div>
    <textarea data-in="pq" rows="4" maxlength="220" style="width:100%;margin-top:.5rem;font:inherit;padding:.6rem;border:1px solid var(--line);border-radius:10px">${esc(P.qt ?? q.t)}</textarea>
    ${q.by && (P.qt === null || P.qt.trim() === q.t) ? `<div class="sub">— ${esc(q.by)}</div>` : ''}
    <div class="grid2" style="margin-top:.5rem"><button class="btn small" data-act="pk-q" data-d="-1">← ${L('पिछला', 'Previous')}</button><button class="btn small" data-act="pk-q" data-d="1">${L('अगला', 'Next')} →</button></div>
    <p class="sub" style="margin:.4rem 0 0">${L('अपना सुविचार भी लिख सकते हैं।', 'You can write your own too.')}</p></div>`;
  } else {
    const l = festList(), f = festSel(P), D = todayKey();
    const dd = (x) => (x.d === D ? L('आज', 'Today') : x.d === addDays(D, 1) ? L('कल', 'Tomorrow') : x.d.split('-').reverse().slice(0, 2).join('/'));
    body = l.length ? `<div class="card"><b>${L('कौन सा त्योहार / दिवस', 'Which festival / day')}</b><div class="chips" style="flex-wrap:wrap;margin-top:.5rem">${l.map((x) => `<button class="chip ${f && festKey(x) === festKey(f) ? 'on' : ''}" data-act="pk-fest" data-f="${esc(festKey(x))}">${esc(S.set.lang === 'en' ? x.en : x.hi)} · ${dd(x)}</button>`).join('')}</div></div>
    <label class="field" style="align-items:flex-start"><span class="muted" style="padding-top:.5rem">${L('संदेश', 'Message')}</span><textarea data-in="pg" rows="3" maxlength="160" style="flex:1;border:0;background:none;font:inherit;padding:.5rem 0">${esc(P.gt ?? (f ? greetFor(f) : ''))}</textarea></label>`
      : `<div class="empty">${L('अगले 45 दिन में कोई त्योहार नहीं — सुविचार लगाइए', 'No festival in the next 45 days — post a thought')}</div>`;
  }
  return head + body + `<div class="theme-grid">${Object.keys(BILL_THEMES).map(swatch).join('')}</div>
  <button class="btn primary block" data-act="pk-make">${ic('spark', 20)} ${L('पोस्टर बनाएँ', 'Make poster')}</button></main>`;
}

// ---------- प्लान ----------
function vPlan() {
  const since = S.set.since ? Math.floor((Date.now() - new Date(S.set.since).getTime()) / 86400e3) : 0;
  const row = (t, free, pro) => `<div class="line" style="padding:.5rem .8rem"><span class="grow">${t}</span><span style="width:3.2rem;text-align:center">${free ? '✓' : '—'}</span><span style="width:3.2rem;text-align:center;color:var(--got);font-weight:800">✓</span></div>`;
  return `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="#/more" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1">${L('प्लान', 'Plans')}</h1></div>
  <div class="card gold"><b>🎉 ${L('लॉन्च ऑफ़र: अभी सब कुछ मुफ़्त', 'Launch offer: everything free now')}</b><div class="sub" style="margin-top:.3rem">${L(`आप ${since} दिन से इस्तेमाल कर रहे हैं। पैसे लेना शुरू होने से पहले बताएँगे — अचानक कुछ बंद नहीं होगा।`, `You have used the app for ${since} days. We will tell you before any charges start — nothing stops suddenly.`)}</div></div>
  <div class="grid2"><div class="card" style="text-align:center"><b>${L('मुफ़्त', 'Free')}</b><div class="big">₹0</div><div class="sub">${L('हमेशा', 'Forever')}</div></div><div class="card ink" style="text-align:center"><b style="color:#F4C46B">Pro</b><div class="big">₹99<span style="font-size:.9rem">/${L('महीना', 'mo')}</span></div><div style="color:#DDE6F3;font-size:.85rem">${L('या ₹999/साल (2 महीने मुफ़्त)', 'or ₹999/yr (2 months free)')}</div></div></div>
  <div class="list"><div class="line" style="padding:.5rem .8rem"><b class="grow">${L('सुविधा', 'Feature')}</b><b style="width:3.2rem;text-align:center">${L('मुफ़्त', 'Free')}</b><b style="width:3.2rem;text-align:center">Pro</b></div>
  ${row(L('उधार खाता, WhatsApp रिमाइंडर', 'Credit book, WhatsApp reminders'), 1)}${row(L('बिल, गल्ला, ऑर्डर, सप्लायर', 'Bills, cash, orders, suppliers'), 1)}${row(L('बिल पर UPI QR', 'UPI QR on bills'), 1)}${row(L('सूचनाएँ और याद', 'Reminders'), 1)}${row(L('PIN ताला, रोज़ की सलाह', 'PIN lock, daily tips'), 1)}
  ${row(L('लोगो, सिग्नेचर, 6 बिल डिज़ाइन', 'Logo, signature, 6 bill designs'), 0)}${row(L('स्टेटस पोस्टर, रेट लिस्ट', 'Status posters, rate list'), 0)}${row(L('महीने की रिपोर्ट', 'Monthly report'), 0)}${row(L('ग्राहक पॉइंट', 'Customer points'), 0)}${row(L('वितरक मोड (रूट, कैरेट, कंपनी ऑर्डर)', 'Distributor mode'), 0)}${row(L('क्लाउड बैकअप, दो फ़ोन में एक हिसाब', 'Cloud backup, two phones'), 0)}${row(L('कॉपी की फ़ोटो से खाता (AI)', 'Register photo to khata (AI)'), 0)}${row(L('ऑनलाइन दुकान + ऑर्डर की घंटी', 'Online shop + order alerts'), 0)}${row(L('GST बिल, GST सार, Excel', 'GST bills, summary, Excel'), 0)}${row(L('KOT / टेबल, ब्लूटूथ प्रिंट', 'KOT / tables, Bluetooth print'), 0)}${row(L('दूध रजिस्टर', 'Milk register'), 0)}${row('💎 ' + L('त्योहार की तैयारी (अंदाज़ा + सूची)', 'Festival prep (estimate + list)'), 0)}${row('💎 ' + L('वादे वाली वसूली', 'Promise-based collection'), 0)}${row('💎 ' + L('ग्राहक का जन्मदिन पोस्टर + ऑफ़र', 'Customer birthday poster + offer'), 0)}${row('💎 ' + L('न बिकने वाले माल पर ऑफ़र', 'Offers on slow stock'), 0)}${row('💎 ' + L('बोलकर सवाल-जवाब', 'Ask by voice'), 0)}</div>
  <div class="card sand"><b>${L('हमारा वादा', 'Our promise')}</b><ul style="margin:.4rem 0 0;padding-left:1.1rem;font-size:.92rem;line-height:1.6"><li>${L('आपका हिसाब हमेशा आपका — प्लान ख़त्म होने पर भी उधार खाता, बिल और गल्ला चलते रहेंगे, बैकअप फ़ाइल हमेशा मिलेगी।', 'Your data is always yours — the free features keep working and backups are always available.')}</li><li>${L('कोई विज्ञापन नहीं।', 'No ads.')}</li><li>${L('कभी भी बंद करें, कोई झंझट नहीं।', 'Cancel anytime.')}</li></ul></div></main>`;
}

// ---------- स्टॉक ----------
const stk = (i) => stockOf(i, S.bills, S.orders);
/** ग्राम वाले स्टॉक (पनीर): आज का हिसाब और बटन */
function poolCards() {
  const pools = liveItems().filter(isPool); if (!pools.length) return '';
  const a = new Date(todayKey() + 'T00:00:00').toISOString(), b = new Date(addDays(todayKey(), 1) + 'T00:00:00').toISOString();
  const K = { in: L('आया', 'In'), waste: L('बर्बादी', 'Wastage'), ret: L('वापसी', 'Return'), count: L('गिनती', 'Count'), adj: L('सुधार', 'Adjust') };
  return pools.map((p) => {
    const t = poolLedger(p, S.items, S.drows, S.bills, a, b), packs = liveItems().filter((x) => x.pool === p.id);
    const B = baseOf(p.unit), row = (k, v, cls = '') => `<div class="sumrow"><span>${k}</span><b class="${cls}">${gTxt(v, B)}</b></div>`, ex = expAlerts(p, t.close, todayKey(), addDays(todayKey(), 1));
    const hist = [...(p.gm || [])].filter((m) => !m.del).sort((x, y) => (x.at < y.at ? 1 : -1)).slice(0, 8);
    return `<div class="card"><div class="row between"><b>${esc(p.name)}</b><span class="big ${t.close < 0 ? 'due' : ''}" style="font-size:1.5rem">${gTxt(t.close, B)}</span></div>
    ${ex.map((b) => `<div class="tag ${b.expired ? 'due' : 'gold'}" style="margin-top:.3rem">${b.expired ? L('एक्सपायरी निकल गई', 'Expired') : L('आज/कल एक्सपायरी', 'Expires by tomorrow')} (${esc(b.exp)}): ${gTxt(b.left, B)}</div>`).join('')}
    ${packs.length ? `<div class="sub">${L('इसी से घटते हैं', 'Also sold as')}: ${packs.map((x) => esc(x.name)).join(', ')}</div>` : ''}
    <div class="sub" style="margin-top:.4rem">${L('आज', 'Today')}</div>${row(L('सुबह का स्टॉक', 'Opening'), t.open)}${row(L('आया', 'Received'), t.in)}${row(L('बिका', 'Sold'), t.sold)}${t.ret ? row(L('वापसी', 'Returns'), t.ret) : ''}${t.waste ? row(L('बर्बादी', 'Wastage'), t.waste) : ''}${t.adj ? row(L('गिनती से सुधार', 'Count correction'), t.adj) : ''}${row(L('बचा', 'Closing'), t.close, t.close < 0 ? 'due' : 'got')}
    <div class="grid2" style="margin-top:.5rem"><button class="btn small primary" data-act="gmv" data-k="in" data-id="${esc(p.id)}">+ ${L('माल आया', 'Stock in')}</button><button class="btn small" data-act="gmv" data-k="waste" data-id="${esc(p.id)}">${L('बर्बादी', 'Wastage')}</button><button class="btn small" data-act="gmv" data-k="ret" data-id="${esc(p.id)}">${L('वापसी', 'Return')}</button><button class="btn small" data-act="gmv" data-k="count" data-id="${esc(p.id)}">${B === 'pc' ? L('गिनकर ठीक करें', 'Count & correct') : L('तौलकर ठीक करें', 'Weigh & correct')}</button></div>
    ${hist.length ? `<details style="margin-top:.4rem"><summary class="sub" style="cursor:pointer">${L('पिछली एंट्री', 'Recent entries')}</summary>${hist.map((m) => `<div class="sumrow"><span>${esc(dateLabel(m.at))} · ${K[m.k] || m.k}${m.note ? ' · ' + esc(m.note) : ''}${m.exp ? ' · ' + L('एक्सपायरी ', 'exp ') + esc(m.exp) : ''}</span><b>${m.k === 'waste' ? '−' : m.k === 'count' ? '= ' : '+'}${gTxt(m.g, B)}</b></div>`).join('')}</details>` : ''}</div>`;
  }).join('');
}

function vStock() {
  const q = S.ui.stq || '', all = liveItems().filter((i) => !isPool(i) && !i.pool && (!q || nameMatches(i.name, q))).map((i) => ({ i, s: stk(i) }));
  const tracked = all.filter((x) => x.s !== null).sort((a, b) => (isLow(b.i, b.s) - isLow(a.i, a.s)) || a.i.name.localeCompare(b.i.name)), untracked = all.filter((x) => x.s === null);
  const low = tracked.filter((x) => isLow(x.i, x.s)).length;
  return `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="#/more" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1 grow">${L('स्टॉक', 'Stock')}</h1><button class="btn small primary" data-act="item-add">+ ${L('सामान', 'Item')}</button></div>
  <div class="grid2"><div class="card"><div class="sub">${L('स्टॉक वाला सामान', 'Tracked items')}</div><div class="big">${tracked.length}</div></div><div class="card ${low ? '' : 'got'}" style="${low ? 'border-color:var(--due)' : ''}"><div class="sub">${L('कम स्टॉक', 'Low stock')}</div><div class="big ${low ? 'due' : 'got'}">${low}</div></div></div>
  ${poolCards()}
  <label class="field">${ic('search', 20, '#6B7080')}<span class="sr">${L('सामान खोजें', 'Search items')}</span><input type="search" data-in="stq" value="${esc(q)}" placeholder="${L('सामान खोजें', 'Search items')}"></label>
  ${tracked.length ? `<div class="list">${tracked.map(({ i, s }) => `<div class="item"><span class="grow" style="min-width:0"><span class="name" style="display:block">${esc(i.name)}</span><span class="sub">${esc(rateTxt(i.rate, i.unit, i.per || 1))}${i.low ? ` · ${L('सीमा', 'min')} ${i.low}` : ''}</span></span><b class="num ${isLow(i, s) ? 'due' : ''}" style="min-width:4rem;text-align:right">${qtyTxt(s)} ${esc(i.unit)}</b><button class="btn small" data-act="stk-in" data-id="${esc(i.id)}" aria-label="${L('माल आया', 'Stock in')}">+</button><button class="btn small plain" data-act="stk-set" data-id="${esc(i.id)}" aria-label="${L('गिनती', 'Count')}">✎</button></div>`).join('')}</div>` : ''}
  ${(() => { const sl = slowItems(S.items, S.bills, S.orders, todayKey()); return sl.length ? `<div class="card" style="border-color:var(--gold)"><b>📦 ${L('15 दिन से नहीं बिका', 'Not sold in 15 days')}${PRO}</b><p class="sub" style="margin:.2rem 0 .4rem">${L('ऑफ़र पोस्टर लगाएँ ताकि माल ख़राब न हो', 'Post an offer before it spoils')}</p><div class="list">${sl.map(({ i, s }) => `<div class="item"><span class="grow name">${esc(i.name)}</span><span class="sub">${qtyTxt(s)} ${esc(i.unit)}</span><button class="btn small" data-act="slow-poster" data-id="${esc(i.id)}">${L('ऑफ़र पोस्टर', 'Offer poster')}</button></div>`).join('')}</div></div>` : ''; })()}
  ${untracked.length ? `<div class="card"><b>${L('जिनका स्टॉक अभी नहीं गिना', 'Not counted yet')}</b><p class="sub" style="margin:.2rem 0 .4rem">${L('“गिनें” दबाकर अभी कितना है लिखें — उसके बाद बिल से अपने-आप घटेगा।', 'Tap Count and enter what you have — bills reduce it automatically.')}</p><div class="list">${untracked.map(({ i }) => `<div class="item"><span class="grow name">${esc(i.name)}</span><button class="btn small" data-act="stk-set" data-id="${esc(i.id)}">${L('गिनें', 'Count')}</button></div>`).join('')}</div></div>` : ''}
  ${!all.length ? `<div class="empty">${L('अभी कोई सामान नहीं', 'No items yet')}</div>` : ''}</main>`;
}

// ---------- बारकोड स्कैन ----------
const canScan = () => !!window.DDNative || 'BarcodeDetector' in window && navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
const SCAN = { stream: null, timer: 0, last: '', lastAt: 0 };
function stopScan() { clearTimeout(SCAN.timer); if (SCAN.stream) { SCAN.stream.getTracks().forEach((t) => t.stop()); SCAN.stream = null; } }
async function nativeScan() { // Play ऐप: फ़ोन का Google वाला स्कैनर, बिल में एक के बाद एक
  SCAN.stream = { getTracks: () => [] };
  const v = await window.DDN.call('scan');
  if (!S.sheet || S.sheet.type !== 'scan') return;
  if (!v || !v.code) { SCAN.stream = null; if (v && v.error) toast(L('स्कैनर नहीं खुला', 'Scanner did not open')); closeSheet(); return; }
  onCode(v.code);
  if (S.sheet && S.sheet.type === 'scan' && S.sheet.mode !== 'item') nativeScan(); else SCAN.stream = null;
}
async function startScan() {
  if (window.DDN) { nativeScan(); return; }
  const v = $sheet.querySelector('#scanv'); if (!v) return;
  try {
    SCAN.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    v.srcObject = SCAN.stream; await v.play();
    const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'] });
    const tick = async () => {
      if (!SCAN.stream || !S.sheet || S.sheet.type !== 'scan') return;
      try { const r = await det.detect(v); if (r && r[0]) onCode(r[0].rawValue); } catch (e) { /* अगली बार */ }
      SCAN.timer = setTimeout(tick, 250);
    };
    tick();
  } catch (e) { toast(L('कैमरा नहीं खुला — इजाज़त दीजिए', 'Camera did not open — please allow')); }
}
function onCode(code) {
  const now = Date.now(); if (code === SCAN.last && now - SCAN.lastAt < 2500) return; // एक ही पैकेट बार-बार न जुड़े
  SCAN.last = code; SCAN.lastAt = now;
  const it = liveItems().find((i) => i.bc === code);
  if (navigator.vibrate) navigator.vibrate(60);
  if (S.sheet && S.sheet.mode === 'item') { stopScan(); const prev = S.sheet.prev; S.sheet = { ...prev, bc: code }; renderSheet(); return; }
  if (it) { addLine(it); const el = $sheet.querySelector('[data-scanmsg]'); if (el) el.textContent = '✓ ' + it.name + ' · ' + L('कुल', 'Total') + ' ' + fmt(billSum(C()).total); return; }
  stopScan(); S.sheet = { type: 'item', bc: code, from: 'bill' }; renderSheet(); toast(L('नया बारकोड — नाम और दाम डालें', 'New barcode — add name and price'));
}

// ---------- 58mm / 80mm प्रिंट ----------
function printBill(b) {
  const c = b.cid && cust(b.cid), w = S.set.paper === '80' ? '72mm' : '48mm', s = S.set.shop;
  const row = (a, z, bold) => `<div style="display:flex;justify-content:space-between;gap:4px${bold ? ';font-weight:700;font-size:1.15em' : ''}"><span>${a}</span><span style="white-space:nowrap">${z}</span></div>`;
  let el = document.getElementById('print'); if (!el) { el = document.createElement('div'); el.id = 'print'; document.body.appendChild(el); }
  el.innerHTML = `<div style="width:${w};font:12px/1.35 Mukta,sans-serif;color:#000">
    ${S.brand.logo ? `<div style="text-align:center"><img src="${S.brand.logo}" style="width:16mm;height:16mm;object-fit:contain"></div>` : ''}
    <div style="text-align:center;font-weight:800;font-size:1.3em">${esc(shopName())}</div>
    ${s.addr ? `<div style="text-align:center">${esc(s.addr)}</div>` : ''}${s.phone ? `<div style="text-align:center">${L('फ़ोन', 'Ph')}: ${esc(s.phone)}</div>` : ''}${s.fssai ? `<div style="text-align:center">FSSAI: ${esc(s.fssai)}</div>` : ''}${b.gst && gstOn() && S.set.gst.gstin ? `<div style="text-align:center">GSTIN: ${esc(S.set.gst.gstin)}</div>` : ''}
    <div style="border-top:1px dashed #000;margin:4px 0"></div>
    ${row(L('बिल', 'Bill') + ' #' + b.no, new Date(b.at).toLocaleString('en-IN', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }))}${c ? row(esc(c.name), '') : ''}${b.table ? row(L('टेबल', 'Table') + ' ' + esc(b.table), '') : ''}
    <div style="border-top:1px dashed #000;margin:4px 0"></div>
    ${b.lines.map((l) => `<div>${esc(l.name)}</div>${row(`&nbsp;${qtyTxt(l.qty)}${l.unit ? ' ' + esc(l.unit) : ''} × ${fmt(l.rate)}${(l.per || 1) === 100 ? '/100' : ''}`, fmt(lineAmt(l)))}`).join('')}
    <div style="border-top:1px dashed #000;margin:4px 0"></div>
    ${b.disc ? row(L('जोड़', 'Subtotal'), fmt(b.sub)) + row(L('छूट', 'Discount'), '− ' + fmt(b.disc)) : ''}${b.gst ? b.gst.rows.filter((r) => r.tax).map((r) => row(`GST ${r.g}% (CGST+SGST)${b.gst.incl ? ' ' + L('शामिल', 'incl.') : ''}`, fmt(r.tax))).join('') : ''}${row(L('कुल', 'TOTAL'), fmt(b.total), 1)}${row(L('भुगतान', 'Paid by'), payName(b.pay))}
    ${s.vpa && b.pay !== 'cash' ? `<div style="text-align:center;margin-top:4px">${qrSvg(upiFor(b.total, 'Bill ' + b.no)).replace('<svg ', '<svg style="width:30mm;height:30mm" ')}<div>UPI: ${esc(s.vpa)}</div></div>` : ''}
    <div style="text-align:center;margin-top:6px">${L('धन्यवाद, फिर पधारें!', 'Thank you, visit again!')}</div></div>`;
  window.print();
}

// ---------- क्लाउड बैकअप (Google लॉगिन + Firestore) ----------
const CL = { st: null, busy: false, err: '', t: 0, prev: '', iv: 0 };
const SYNC_KV = ['settings', 'brand'];
const cloudSave = () => db.putLocal('cloud', CL.st);
function cloudErr(e) {
  const c = String((e && (e.code || e.message)) || e);
  if (/popup-closed|cancelled-popup/.test(c)) return '';
  if (/popup-blocked/.test(c)) return L('पॉप-अप रुक गया — बटन फिर से दबाएँ', 'Popup was blocked — tap again');
  if (/permission-denied|insufficient permissions/i.test(c)) return L('Firebase में Firestore का नियम (Rules) अभी Publish नहीं हुआ', 'Firestore rules are not published yet');
  if (/network|Failed to fetch|unavailable|offline|import/i.test(c)) return L('इंटरनेट नहीं मिला — मिलते ही अपने-आप सिंक होगा', 'No internet — will sync when online');
  if (/unauthorized-domain/.test(c)) return L('यह पता Firebase में जुड़ा नहीं (Authorized domains)', 'Domain not authorised in Firebase');
  return L('सिंक नहीं हुआ', 'Sync failed') + ': ' + c.slice(0, 80);
}
function cloudSoon(ms = 8000) { if (!CL.st || S.set.demo) return; clearTimeout(CL.t); CL.t = setTimeout(() => cloudSync(), ms); }
async function cloudSync(full) {
  if (!CL.st || !CL.st.uid || S.set.demo || CL.busy) return;
  if (!navigator.onLine) { CL.err = cloudErr('offline'); return; }
  CL.busy = true; CL.err = ''; if (route().name === 'more') render();
  try {
    const u = await cloud.user();
    if (!u || u.uid !== CL.st.uid) { CL.err = L('दोबारा लॉगिन करें', 'Please log in again'); return; }
    let changed = 0, maxU = CL.st.lastPull || 0;
    const seen = new Map(); // पहली बार लाए गए रिकॉर्ड — वही दोबारा ऊपर न भेजें (मुफ़्त सीमा बचे)
    const apply = async (rows, mark) => {
      for (const r of rows) {
        maxU = Math.max(maxU, r.u || 0);
        if (mark) seen.set(r.s + '|' + r.i, JSON.stringify(r.d));
        if (r.s === 'kv') {
          if (r.i === 'settings' && r.d && typeof r.d === 'object') { const before = JSON.stringify(S.set); S.set = { ...structuredClone(DEF), ...S.set, ...r.d, onboarded: !!(S.set.onboarded || r.d.onboarded) }; if (JSON.stringify(S.set) !== before) { await db.rawPut('kv', { k: 'settings', v: S.set }); changed++; } }
          else if (r.i === 'brand' && r.d && typeof r.d === 'object') { S.brand = { ...S.brand, ...r.d }; await db.rawPut('kv', { k: 'brand', v: S.brand }); changed++; }
          continue;
        }
        if (!db.DATA.includes(r.s) || !r.d || !r.d.id) continue;
        const a = S[r.s], i = a.findIndex((x) => x.id === r.d.id);
        if (i >= 0 && JSON.stringify(a[i]) === JSON.stringify(r.d)) continue;
        if (i >= 0) a[i] = r.d; else a.push(r.d);
        await db.rawPut(r.s, r.d); changed++;
      }
    };
    // 0) नया फ़ोन / डेटा मिटा / दूसरा खाता: पहले क्लाउड से लाओ, ताकि यहाँ की नई सेटिंग-लोगो पुराने पर न चढ़ें
    if (CL.st.pullFirst) { await apply(await cloud.pull(u.uid, 0), true); CL.st = { ...CL.st, pullFirst: false, lastPull: maxU }; await cloudSave(); }
    // 1) इस फ़ोन के बदलाव ऊपर (नए फ़ोन पर, सेटअप से पहले कुछ नहीं भेजते — वरना ख़ाली सेटिंग पुरानी पर चढ़ जाती)
    const ops = await db.opsAll();
    if (S.set.onboarded) {
      let recs = [];
      if (!CL.st.full || full) {
        for (const k of db.DATA) for (const o of S[k]) if (!o.demo) recs.push({ s: k, i: o.id, d: o });
        recs.push({ s: 'kv', i: 'settings', d: S.set }, { s: 'kv', i: 'brand', d: S.brand });
      } else {
        const last = new Map();
        for (const op of [...ops].sort((a, b) => (a.at < b.at ? -1 : 1))) { if (op.store === 'kv' ? !SYNC_KV.includes(op.rid) : !db.DATA.includes(op.store) || (op.data && op.data.demo)) continue; last.set(op.store + '|' + op.rid, op); }
        recs = [...last.values()].map((op) => (op.store === 'kv' ? { s: 'kv', i: op.rid, d: op.rid === 'settings' ? S.set : S.brand } : { s: op.store, i: op.rid, d: op.data }));
      }
      if (seen.size) recs = recs.filter((x) => seen.get(x.s + '|' + String(x.i)) !== JSON.stringify(x.d));
      if (recs.length) await cloud.push(u.uid, recs);
      await db.delOps(ops.map((o) => o.id));
    }
    // 2) दूसरे फ़ोन/पुराने बैकअप के बदलाव नीचे
    const rows = await cloud.pull(u.uid, (CL.st.lastPull || 0) - 120000);
    await apply(rows);
    CL.st = { ...CL.st, lastPull: maxU, full: S.set.onboarded ? true : CL.st.full, at: Date.now(), n: rows.length };
    await cloudSave();
    if (changed) { normalize(); S.galla = {}; }
    if (changed || ['more', 'start', 'setup'].includes(route().name)) render();
    return { rows: rows.length, changed };
  } catch (e) { CL.err = cloudErr(e); logErr('cloud', e); if (route().name === 'more') render(); }
  finally { CL.busy = false; }
}
async function cloudLogin(restore) {
  try {
    toast(L('Google खुल रहा है…', 'Opening Google…'));
    const u = await cloud.login();
    const other = CL.st && CL.st.uid && CL.st.uid !== u.uid, same = (CL.st && CL.st.uid === u.uid) || CL.prev === u.uid;
    CL.st = { uid: u.uid, email: u.email || '', name: u.displayName || '', lastPull: other ? 0 : (CL.st && CL.st.lastPull) || 0, full: false, pullFirst: !same };
    await cloudSave();
    if (!CL.iv) CL.iv = setInterval(() => cloudSync(), 180000);
    const r = await cloudSync(true);
    if (restore === 'ob') {
      if (S.set.onboarded) { go(homeRoute(), true); toast(L('✓ पुराना हिसाब वापस आ गया', '✓ Your data is back')); }
      else if (r) { toast(L('✓ क्लाउड बैकअप चालू', '✓ Cloud backup on')); go('#/setup?s=3'); }
      else { toast(CL.err || L('सिंक नहीं हुआ', 'Sync failed')); render(); }
      return;
    }
    if (restore && S.set.onboarded) { go(homeRoute(), true); }
    if (restore) toast(S.set.onboarded ? L('✓ पुराना हिसाब वापस आ गया', '✓ Your data is back') : L('इस अकाउंट में कोई हिसाब नहीं मिला — नई शुरुआत करें, आगे से बैकअप होता रहेगा', 'No data in this account — start fresh, backups are on'));
    else if (r) toast(L('✓ क्लाउड बैकअप चालू — हर बदलाव अपने-आप सेव होगा', '✓ Cloud backup on'));
    else if (CL.err) toast(CL.err);
    render();
  } catch (e) { const m = cloudErr(e); if (m) toast(m); logErr('login', e); }
}
/** होम/खाता पर लाल पट्टी: बैकअप बंद है, या 2 दिन से नहीं हुआ, या दिक़्क़त है */
function backupBanner() {
  if (S.set.demo || staffOn()) return '';
  const red = 'background:#FBE3E0;color:#8A1C14';
  if (!CL.st) return S.customers.length + S.bills.length + S.entries.length ? `<div class="banner" role="alert" style="${red}"><span style="font-size:1.1rem">⚠️</span><span class="grow"><b style="display:block">${L('हिसाब का बैकअप बंद है', 'Backup is off')}</b><span style="font-size:.85rem">${window.DDNative ? L('फ़ोन खोया या बदला, तो हिसाब चला जाएगा', 'If the phone is lost or changed, your data is gone') : L('फ़ोन खोया या Chrome का डेटा मिटा, तो हिसाब चला जाएगा', 'If the phone is lost or Chrome data is cleared, your data is gone')}${!window.DDNative && /Android/i.test(navigator.userAgent) ? ' ' + L('Play का नया ऐप आने वाला है, उसमें हिसाब बैकअप से ही आएगा।', 'A new Play app is coming; your data moves to it only through backup.') : ''}</span></span><button class="btn small" data-act="cloud-login" style="background:#8A1C14;border-color:#8A1C14;color:#fff">${L('चालू करें', 'Turn on')}</button></div>` : '';
  const old = CL.st.at && Date.now() - CL.st.at > 2 * 864e5, bad = CL.err && navigator.onLine;
  if (!old && !bad) return '';
  return `<div class="banner" role="alert" style="${red}"><span style="font-size:1.1rem">⚠️</span><span class="grow"><b>${old ? Math.floor((Date.now() - CL.st.at) / 864e5) + L(' दिन से बैकअप नहीं हुआ', ' days without backup') : L('क्लाउड बैकअप में दिक़्क़त', 'Cloud backup problem')}</b></span><button class="btn small" data-act="cloud-sync" style="background:#8A1C14;border-color:#8A1C14;color:#fff">${L('अभी लें', 'Back up now')}</button></div>`;
}
const clearTip = () => window.DDNative ? '' : `<div class="sub" style="margin-top:.4rem">💡 ${L('Chrome में “Clear data” करते समय “Cookies and site data” का टिक हटा दें, वरना फ़ोन का हिसाब मिट जाएगा।', 'When using “Clear data” in Chrome, untick “Cookies and site data”, or the data on this phone is erased.')}</div>`;
function cloudCard() {
  if (S.set.demo) return '';
  if (!CL.st) return `<div class="card gold"><b>☁️ ${L('क्लाउड बैकअप बंद है', 'Cloud backup is off')}</b><p class="sub" style="margin:.3rem 0 .6rem">${L('फ़ोन खोया, टूटा या बदला — तो भी हिसाब सुरक्षित रहे। दो फ़ोन में एक ही हिसाब। मुफ़्त।', 'Keep your data safe even if the phone is lost. Same data on two phones. Free.')}</p><button class="btn primary block" data-act="cloud-login">${ic('user', 20)} ${L('Google से लॉगिन करके चालू करें', 'Turn on with Google login')}</button>${clearTip()}</div>`;
  const ago = CL.st.at ? Math.round((Date.now() - CL.st.at) / 60000) : null;
  return `<div class="card ${CL.err ? 'gold' : 'got'}"><div class="row between"><b>☁️ ${CL.err ? L('क्लाउड बैकअप — ध्यान दें', 'Cloud backup — attention') : L('क्लाउड बैकअप चालू ✓', 'Cloud backup on ✓')}</b>${CL.busy ? `<span class="sub">${L('सिंक हो रहा है…', 'Syncing…')}</span>` : ''}</div>
  <div class="sub" style="margin-top:.25rem">${esc(CL.st.email)}${ago !== null ? ' · ' + L('आख़िरी सिंक', 'Last sync') + ': ' + (ago < 1 ? L('अभी', 'just now') : ago < 60 ? ago + L(' मिनट पहले', ' min ago') : Math.round(ago / 60) + L(' घंटे पहले', ' h ago')) : ''}</div>
  ${CL.err ? `<div class="due" style="margin-top:.3rem;font-weight:600">${esc(CL.err)}</div>` : ''}
  <div class="sub" style="margin-top:.3rem">${L('फ़ोन बदलें तो: नए फ़ोन में ऐप खोलकर इसी Google खाते से लॉगिन करें, सारा हिसाब अपने-आप आ जाएगा।', 'New phone? Open the app and log in with this Google account; everything comes back.')}</div>
  <div class="grid2" style="margin-top:.6rem"><button class="btn small" data-act="cloud-sync" ${CL.busy ? 'disabled' : ''}>${L('अभी सिंक करें', 'Sync now')}</button><button class="btn small plain" data-act="cloud-logout">${L('लॉगआउट', 'Log out')}</button></div>${clearTip()}</div>`;
}

// ---------- ऐप बंद हो तब भी घंटी (Web Push, अपने सर्वर से) ----------
const PUSH = { st: null, last: '' };
const currentPlan = () => [...todayRems().filter((r) => !ackIds().includes(r.id.split('@')[0])), ...remindersFor(addDays(todayKey(), 1), S, Date.now())];
function pushPayload(plan) {
  const c = remCfg(S.set), ks = isDist() ? ['status', 'dlv', 'dorder', 'collect'] : S.set.mode === 'full' ? ['status', 'galla', 'orders'] : ['status'];
  return { plan: plan.map((r) => [r.id, r.at]), upto: addDays(todayKey(), 1), daily: ks.filter((k) => c[k] && c[k].on).map((k) => [k, c[k].t]) };
}
const DBK = { busy: false, failAt: 0 };
async function driveBackup(quiet) {
  if (!CL.st || !cloud.srvOn() || !navigator.onLine) { if (!quiet) toast(L('पहले Google से लॉगिन करें', 'Log in with Google first')); return; }
  if (DBK.busy) return; DBK.busy = true;
  try {
    const data = await db.exportAll(), n = ['customers', 'entries', 'bills', 'orders', 'expenses', 'items', 'suppliers', 'stx'].reduce((s, k) => s + (data[k] || []).filter((x) => !x.del).length, 0);
    if (!quiet) toast(L('Drive में भेज रहे हैं…', 'Sending to Drive…'));
    const r = await cloud.srv('bk', { tok: await cloud.token(), day: todayKey(), n, data: JSON.stringify(data) });
    if (!r || !r.ok) { DBK.failAt = Date.now(); if (!quiet) toast(srvErr(r && r.error)); return; }
    S.set.dbk = true; S.set.dbkAt = new Date().toISOString(); await saveSet(); if (route().name === 'more') render();
    if (!quiet) toast(L('✓ Google Drive में बैकअप हो गया', '✓ Backed up to Google Drive'));
  } catch { DBK.failAt = Date.now(); if (!quiet) toast(L('बैकअप नहीं हुआ — नेट देखें', 'Backup failed — check internet')); } finally { DBK.busy = false; }
}
function driveAuto() {
  if (S.set.dbk !== true || Date.now() - DBK.failAt < 3600e3) return;
  const last = S.set.dbkAt ? new Date(S.set.dbkAt) : null, h = new Date().getHours();
  if (!last || dayKey(S.set.dbkAt) !== todayKey() || (h >= 21 && last.getHours() < 21)) driveBackup(true);
}
async function pushSync(plan) {
  if (!PUSH.st || !CL.st || !cloud.srvOn() || !navigator.onLine) return;
  const p = pushPayload(plan), str = JSON.stringify(p);
  if (str === PUSH.last) return;
  PUSH.last = str;
  try { const r = await cloud.srv('plan', { tok: await cloud.token(), ep: PUSH.st.ep, ...p }); if (r && r.error === 'nosub') { PUSH.st = null; await db.putLocal('push', null); } else if (!r || !r.ok) PUSH.last = ''; } catch (e) { PUSH.last = ''; logErr('push-plan', e); }
}
const b64u8 = (s) => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
const srvErr = (e) => ({ owner: L('Drive बैकअप सिर्फ़ मालिक के लिए है', 'Drive backup is for the owner only'), bkempty: L('ऐप में डेटा ख़ाली दिख रहा — पुराना बैकअप बचाने के लिए नहीं भेजा', 'App data looks empty — not sent, to protect the old backup'), action: L('सर्वर पुराना है — Apps Script में नया वर्ज़न डिप्लॉय करें', 'Server is old — deploy the new version'), pii: L('संदर्भ में फ़ोन नंबर था — रोका गया', 'Blocked: context had a phone number'), empty: L('सवाल लिखें', 'Type a question'), login: L('दोबारा लॉगिन करें', 'Please log in again'), nokey: L('AI अभी चालू नहीं (सर्वर में चाबी नहीं)', 'AI is not set up on the server yet'), key: L('AI की चाबी ग़लत है', 'AI key is invalid'), limit: L('आज की सीमा पूरी — कल फिर कोशिश करें', 'Daily limit reached — try tomorrow'), quota: L('AI अभी व्यस्त है — थोड़ी देर बाद', 'AI is busy — try later'), busy: L('बहुत जल्दी-जल्दी — थोड़ा रुककर', 'Too many requests — wait a bit'), img: L('फ़ोटो ठीक नहीं — दोबारा लें', 'Photo not usable — retake') }[e] || L('सर्वर से जवाब नहीं मिला', 'No reply from server'));
function pushCard() {
  if (!cloud.srvOn() || !('PushManager' in window) || S.set.demo) return '';
  if (PUSH.st) return `<div class="card got"><b>🔔 ${L('ऐप बंद हो तब भी घंटी — चालू ✓', 'Alerts with app closed — on ✓')}</b><p class="sub" style="margin:.3rem 0 .6rem">${L('हर याद अपने समय पर (5 मिनट के अंदर) बजेगी, ऐप बंद हो तब भी। आपका हिसाब सर्वर पर नहीं जाता — सिर्फ़ याद का समय।', 'Each reminder rings on time (within 5 min) even when the app is closed. Only the times go to the server, never your data.')}</p><button class="btn small plain" data-act="push-off">${L('बंद करें', 'Turn off')}</button></div>`;
  return `<div class="card gold"><b>🔔 ${L('ऐप बंद हो तब भी ठीक समय पर घंटी', 'Exact-time alerts even when the app is closed')}</b><p class="sub" style="margin:.3rem 0 .6rem">${CL.st ? L('एक बार चालू करें — फिर गल्ला, ऑर्डर, स्टेटस की याद अपने समय पर।', 'Turn on once — reminders ring on time.') : L('इसके लिए पहले Google लॉगिन (क्लाउड बैकअप) चालू करें।', 'Needs Google login (cloud backup) first.')}</p><button class="btn primary block" data-act="${CL.st ? 'push-on' : 'cloud-login'}">${ic('bell', 20)} ${CL.st ? L('चालू करें', 'Turn on') : L('Google से लॉगिन करें', 'Log in with Google')}</button></div>`;
}

// ---------- कॉपी की फ़ोटो से खाता (AI, अपने सर्वर से) ----------
const SC = { rows: null, busy: false };
const normName = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
const scMatch = (name) => S.customers.find((c) => !c.del && normName(c.name) === normName(name));
async function imgB64(f) {
  const url = URL.createObjectURL(f);
  try {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement('canvas');
    cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
    cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', 0.82).split(',')[1];
  } finally { URL.revokeObjectURL(url); }
}
function vScan() {
  const head = `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="${homeRoute()}" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1">${SC.rows ? L('कॉपी की फ़ोटो से खाता', 'Register photo to khata') : L('बिल / कॉपी की फ़ोटो', 'Bill / register photo')}</h1></div>`;
  if (!cloud.srvOn()) return head + `<div class="card gold"><b>${L('जल्द आ रहा है', 'Coming soon')}</b><p class="sub" style="margin:.3rem 0 0">${L('पुरानी उधार कॉपी की फ़ोटो लें — AI नाम और रकम पढ़कर खाते में डाल देगा।', 'Snap your old credit register — AI reads names and amounts into the khata.')}</p></div></main>`;
  if (!CL.st) return head + `<div class="card gold"><b>${L('पहले Google लॉगिन करें', 'Log in with Google first')}</b><p class="sub" style="margin:.3rem 0 .6rem">${L('यह सुविधा क्लाउड बैकअप वाले लॉगिन से चलती है।', 'This works with the cloud backup login.')}</p><button class="btn primary block" data-act="cloud-login">${ic('user', 20)} ${L('Google से लॉगिन', 'Log in with Google')}</button></div></main>`;
  if (!SC.rows && BS.step === 'prep' && BS.prep) return vBsPrep();
  if (!SC.rows && BS.step === 'busy') return bsHead('bs-cancel') + `<div class="card" style="text-align:center"><b>${ic('spark', 20)} ${L('AI बिल पढ़ रहा है… (10–40 सेकंड)', 'AI is reading the bill… (10–40 s)')}</b><p class="sub" style="margin:.3rem 0 0">${L('हर लाइन ज़ूम करके पढ़ी जा रही है', 'Reading each line zoomed in')}</p></div>${BS.prep ? `<img src="${BS.prep.view}" alt="" style="width:100%;border-radius:8px;opacity:.6">` : ''}</main>`;
  if (!SC.rows && BS.step === 'rev' && BS.bill) return vBsRev();
  if (!SC.rows) return head + (SC.busy ? `<div class="card" style="text-align:center"><b>${L('कॉपी पढ़ रहे हैं… (10–30 सेकंड)', 'Reading… (10–30 s)')}</b></div>` : vBsHub()) + `</main>`;
  const n = SC.rows.filter((r) => r.on).length;
  return head + (SC.rows.length ? `<p class="muted" style="margin:0">${L('जाँच लें — नाम या रकम ग़लत हो तो यहीं ठीक करें।', 'Check — fix any name or amount here.')}</p>
  <div class="list">${SC.rows.map((r, i) => { const m = scMatch(r.name); return `<div class="item" style="flex-wrap:wrap;gap:.4rem;opacity:${r.on ? 1 : 0.5}"><button class="tick ${r.on ? 'on' : ''}" data-act="scan-on" data-i="${i}" aria-label="${L('चुनें', 'Select')}">${r.on ? '✓' : ''}</button>
    <input data-in="scn" data-i="${i}" value="${esc(r.name)}" style="flex:1 1 8rem;min-width:0;font:inherit;padding:.4rem;border:1px solid var(--line);border-radius:8px">
    <input data-in="sca" data-i="${i}" inputmode="decimal" value="${esc(String(r.amt))}" style="width:5.5rem;font:inherit;padding:.4rem;border:1px solid var(--line);border-radius:8px;text-align:right">
    <button class="tag ${r.type === 'jama' ? 'got' : 'due'}" data-act="scan-type" data-i="${i}">${r.type === 'jama' ? L('जमा', 'Paid') : L('उधार', 'Credit')}</button>
    <span class="sub" style="flex-basis:100%">${m ? L('पुराना ग्राहक ✓', 'Existing customer ✓') : L('नया ग्राहक बनेगा', 'New customer')}${r.date ? ' · ' + esc(r.date.split('-').reverse().join('/')) : ''}</span></div>`; }).join('')}</div>
  <button class="btn primary block" data-act="scan-save" ${n ? '' : 'disabled'}>✓ ${n} ${L('एंट्री खाते में जोड़ें', 'entries to khata')}</button>` : `<div class="empty">${L('इस फ़ोटो में कोई नाम-रकम नहीं मिली', 'No names/amounts found')}</div>`) + `<button class="btn block" data-act="scan-reset">${ic('cam', 20)} ${L('दूसरी फ़ोटो', 'Another photo')}</button></main>`;
}

// ---------- बिल की फ़ोटो → सप्लायर का माल + स्टॉक, या ग्राहक का उधार (फ़ोटो एंट्री के साथ फ़ोन में) ----------
// BS.step: '' (चुनें) | 'prep' (फ़ोटो साफ़/काटें) | 'busy' (AI पढ़ रहा) | 'rev' (जाँचें और सेव)
const BS = { run: 0, step: '', k: 'sup', pid: '', src: null, rot: 0, crop: null, auto: true, cleanOn: true, prep: null, bill: null, zoom: 1, qid: '', from: 'galla', mode: 'cash', dupOk: false };
let BSQ = null; // पढ़ना बाकी (इंटरनेट नहीं था): [{ id, k, pid, at }]
const bsNum = (v) => { const n = Number(String(v ?? '').replace(/,/g, '').replace(/[^\d.\-]/g, '')); return Number.isFinite(n) ? n : 0; };
const bsStockOn = () => S.set.mode === 'full' || isDist();
const bsItems = () => liveItems().filter((i) => !(i.pool && !i.gp && !(i.g > 0)));
const bsParties = () => (BS.bill && BS.bill.kind === 'cust' ? S.customers.filter((c) => !c.del) : liveSup());
const bsFind = (name) => { const n = bsNorm(name); return n ? bsParties().find((x) => bsNorm(x.name) === n) : null; };
const bsNewUnit = (l) => { const u = normUnit(l.unit); return u === 'दर्जन' || !u ? 'पीस' : u; };
const bsYel = (l, f) => (l.uns || []).includes(f) ? 'background:#FFF3C4;border-color:#E0A800' : '';
async function bsQLoad() { if (BSQ === null) { BSQ = (await db.getKV('billq', [])) || []; render(); } }
async function bsQSave() { await db.putLocal('billq', BSQ); }
function bsPrep() {
  try { BS.prep = prepare(BS.src, { rot: BS.rot, crop: BS.crop, auto: BS.auto, cleanOn: BS.cleanOn }); }
  catch (e) { logErr('bs-prep', e); BS.prep = null; toast(L('फ़ोटो नहीं खुली — दूसरी फ़ोटो लें', 'Could not open the photo — try another')); BS.step = ''; }
}
function bsReview(b) {
  const kind = BS.k, list = kind === 'cust' ? S.customers.filter((c) => !c.del) : liveSup();
  const pre = BS.pid && list.find((x) => x.id === BS.pid), m = !pre && b.party ? bestMatch(b.party, list, (x) => x.name, 0.8) : null;
  const items = bsItems();
  BS.bill = { kind, aiKind: b.kind, party: pre ? pre.name : m ? m.x.name : b.party, date: b.date || todayKey(), billNo: b.billNo, total: b.total ? String(b.total) : '', paid: b.paid ? String(b.paid) : '', uns: b.uns || [], note: b.note,
    lines: b.lines.map((l) => { const im = kind === 'sup' && bsStockOn() ? bestMatch(l.name, items, (x) => x.name, 0.78) : null; return { ...l, qty: l.qty ? String(l.qty) : '', rate: l.rate ? String(l.rate) : '', amt: l.amt ? String(l.amt) : '', on: true, iid: im ? im.x.id : '', sr: '' }; }) };
  BS.step = 'rev'; BS.zoom = 1; BS.dupOk = false;
}
async function bsRead() {
  if (!navigator.onLine) return bsToQueue();
  BS.step = 'busy'; render(); const run = ++BS.run;
  try {
    const items = BS.k === 'sup' && bsStockOn() ? bsItems().map((i) => i.name).slice(0, 200) : [];
    const r = await cloud.srv('bill', { tok: await cloud.token(), imgs: BS.prep.ai, hint: BS.k, items });
    if (run !== BS.run || BS.step !== 'busy') return; // बीच में रद्द किया
    if (!r || !r.ok) { BS.step = 'prep'; render(); toast(srvErr(r && r.error)); return; }
    bsReview(cleanBill(r.bill, todayKey()));
    if (!BS.bill.lines.length && !(bsNum(BS.bill.total) > 0)) toast(L('इस फ़ोटो में बिल नहीं पढ़ा गया — ख़ुद भरें या दूसरी फ़ोटो लें', 'Could not read a bill — fill it yourself or retake'));
    render();
  } catch (e) { logErr('bs-read', e); if (run === BS.run && BS.step === 'busy') await bsToQueue(); }
}
async function bsToQueue() {
  const id = BS.qid || db.newId();
  try {
    await photoPut({ id: 'q_' + id, q: 1, k: BS.k, pid: BS.pid, prep: BS.prep, at: new Date().toISOString() });
    if (BSQ === null) BSQ = (await db.getKV('billq', [])) || [];
    if (!BSQ.some((x) => x.id === id)) BSQ.push({ id, k: BS.k, pid: BS.pid, at: new Date().toISOString() });
    await bsQSave(); bsReset(); go('#/scan', true);
    toast(L('इंटरनेट नहीं — फ़ोटो "पढ़ना बाकी" में रखी, नेट आने पर पढ़ें', 'No internet — photo saved under “to read”'));
  } catch (e) { logErr('bs-q', e); BS.step = 'prep'; render(); toast(L('फ़ोटो नहीं पढ़ी जा सकी — इंटरनेट देखें', 'Could not read — check internet')); }
}
async function bsQDrop(id) { BSQ = (BSQ || []).filter((x) => x.id !== id); await bsQSave(); await photoDel('q_' + id); }
function bsReset() { BS.run++; Object.assign(BS, { step: '', pid: '', src: null, rot: 0, crop: null, auto: true, cleanOn: true, prep: null, bill: null, zoom: 1, qid: '', dupOk: false }); }
function bsSum() { return billCheck({ lines: BS.bill.lines.map((l) => ({ amt: bsNum(l.amt), on: l.on })), total: bsNum(BS.bill.total) }); }
function bsSumPaint() {
  const c = bsSum(), s = $app.querySelector('[data-bssum]'), w = $app.querySelector('[data-bswarn]');
  if (s) s.textContent = fmt(toPaise(String(c.sum)));
  if (w) { w.hidden = c.ok; w.textContent = c.ok ? '' : L(`लाइनों का जोड़ ${fmt(toPaise(String(c.sum)))} है, बिल का कुल ${fmt(toPaise(String(c.total)))} — एक बार फ़ोटो से मिला लें`, `Lines add to ${fmt(toPaise(String(c.sum)))}, bill total ${fmt(toPaise(String(c.total)))} — please check`); }
}
const bsHead = (back) => `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><button class="icon-btn plain" data-act="${back}" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</button><h1 class="h1 grow">${BS.k === 'cust' ? L('ग्राहक का बिल', 'Customer bill') : L('सप्लायर का बिल', 'Supplier bill')}</h1></div>`;
function vBsHub() {
  const q = BSQ || [];
  if (BSQ === null) bsQLoad();
  const tile = (act, k, e, t, d) => `<button class="item" data-act="${act}" ${k ? `data-k="${k}"` : ''} style="width:100%;text-align:left;gap:.7rem"><span style="font-size:1.6rem">${e}</span><span class="grow"><b style="display:block">${t}</b><span class="sub">${d}</span></span>${ic('chev', 20)}</button>`;
  return `<div class="list">${tile('bs-pick', 'sup', '🚚', L('सप्लायर का बिल', 'Supplier bill'), bsStockOn() ? L('माल आया — सप्लायर के खाते में और सामान स्टॉक में', 'Goods bought — into supplier account and stock') : L('माल आया — सप्लायर के खाते में', 'Goods bought — into supplier account'))}
  ${tile('bs-pick', 'cust', '🧾', L('ग्राहक का बिल', 'Customer bill'), L('ग्राहक के उधार में, जितना पैसा मिला वह जमा में', 'Into customer credit; money received as payment'))}
  ${tile('scan-pick', '', '📒', L('उधार कॉपी का पन्ना', 'Credit register page'), L('कई ग्राहकों के नाम और रकम एक साथ', 'Many names and amounts at once'))}</div>
  ${q.length ? `<div class="card gold"><b>${L('पढ़ना बाकी', 'To read')} (${q.length})</b><p class="sub" style="margin:.2rem 0 .5rem">${L('ये फ़ोटो इंटरनेट न होने से रुकी हैं', 'Saved while offline')}</p><div class="list">${q.map((x) => `<div class="item" style="gap:.4rem;flex-wrap:wrap"><span class="grow">${x.k === 'cust' ? L('ग्राहक का बिल', 'Customer bill') : L('सप्लायर का बिल', 'Supplier bill')}<span class="sub" style="display:block">${esc(dateLabel(x.at))}</span></span><button class="btn small primary" data-act="bs-qread" data-id="${esc(x.id)}">${L('पढ़ें', 'Read')}</button><button class="btn small" data-act="bs-qman" data-id="${esc(x.id)}">${L('ख़ुद भरें', 'Fill')}</button><button class="btn small" data-act="bs-qdel" data-id="${esc(x.id)}" aria-label="${L('हटाएँ', 'Remove')}">✕</button></div>`).join('')}</div></div>` : ''}
  <p class="sub" style="margin:0">${L('AI पढ़ता है, पर आपके जाँचकर सेव करने से पहले कुछ नहीं जुड़ता। बिल की फ़ोटो एंट्री के साथ सिर्फ़ इसी फ़ोन में रहती है।', 'AI reads it, but nothing is added until you check and save. The bill photo stays on this phone with the entry.')}</p>`;
}
function vBsPrep() {
  const p = BS.prep;
  return bsHead('bs-cancel') + `<div class="card" style="padding:.5rem"><div style="text-align:center;line-height:0"><div data-crop style="position:relative;display:inline-block;touch-action:none;user-select:none;-webkit-user-select:none"><img src="${p.view}" alt="${L('बिल की फ़ोटो', 'Bill photo')}" draggable="false" style="display:block;max-width:100%;max-height:58vh;width:auto;height:auto;border-radius:8px;background:#fff"><div data-cropbox hidden style="position:absolute;border:2px dashed var(--gold);background:rgba(232,168,0,.15)"></div></div></div>
  <p class="sub" style="margin:.4rem .2rem 0">✂ ${L('बिल वाला हिस्सा छोटा करना हो तो फ़ोटो पर उँगली से खींचकर चुनें', 'To keep only the bill, drag a box on the photo')}</p></div>
  ${BS.src ? `<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5rem"><button class="btn small" data-act="bs-rot">⟳ ${L('घुमाएँ', 'Rotate')}</button><button class="btn small" data-act="bs-full">${L('पूरी फ़ोटो', 'Full photo')}</button><button class="btn small ${BS.cleanOn ? 'primary' : ''}" data-act="bs-clean" aria-pressed="${BS.cleanOn}">✨ ${L('साफ़', 'Clean')}</button></div>` : ''}
  <div class="seg units" role="radiogroup">${[['sup', L('सप्लायर का बिल', 'Supplier bill')], ['cust', L('ग्राहक का बिल', 'Customer bill')]].map(([k, t]) => `<label><input type="radio" name="bsk" data-act="bs-k" data-k="${k}" ${BS.k === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
  <button class="btn primary block" data-act="bs-read">${ic('spark', 20)} ${L('AI से पढ़ें', 'Read with AI')}</button>
  <button class="btn block" data-act="bs-manual">✍ ${L('ख़ुद भरें (फ़ोटो साथ जुड़ेगी)', 'Fill myself (photo is attached)')}</button>
  <p class="sub" style="margin:0">${L('पढ़ने के लिए साफ़ की हुई फ़ोटो और उसके बड़े (ज़ूम) टुकड़े Google Gemini को जाते हैं। फ़ोन नंबर और पता नहीं पढ़े जाते।', 'The cleaned photo and zoomed parts go to Google Gemini for reading. Phone numbers and addresses are skipped.')}</p></main>`;
}
function vBsRev() {
  const B = BS.bill, sup = B.kind === 'sup', stockOn = sup && bsStockOn(), items = stockOn ? bsItems() : [], c = bsSum(), known = bsFind(B.party);
  const inp = (i, f, v, w, extra = '') => `<input data-in="bsl" data-i="${i}" data-f="${f}" value="${esc(v)}" ${f === 'name' || f === 'unit' ? '' : 'inputmode="decimal"'} aria-label="${f}" style="${w};min-width:0;font:inherit;padding:.35rem .4rem;border:1px solid var(--line);border-radius:8px;${f === 'name' || f === 'unit' ? '' : 'text-align:right;'}${extra}">`;
  const rows = B.lines.map((l, i) => {
    const it = l.iid && l.iid !== 'new' ? S.items.find((x) => x.id === l.iid) : null, cv = it ? convQty(bsNum(l.qty), l.unit, it.unit) : null;
    const opts = stockOn ? rankByName(l.name, items).slice(0, 40) : [];
    return `<div class="card" style="padding:.55rem .6rem;display:flex;flex-direction:column;gap:.4rem;opacity:${l.on ? 1 : 0.5}"><div class="row" style="gap:.4rem"><button class="tick ${l.on ? 'on' : ''}" data-act="bs-on" data-i="${i}" aria-label="${L('चुनें', 'Select')}">${l.on ? '✓' : ''}</button>${inp(i, 'name', l.name, 'flex:1 1 auto', bsYel(l, 'name'))}</div>
    <div style="display:grid;grid-template-columns:1fr .8fr 1fr 1.1fr;gap:.35rem;align-items:center">${inp(i, 'qty', l.qty, 'width:100%', bsYel(l, 'qty'))}${inp(i, 'unit', l.unit, 'width:100%')}${inp(i, 'rate', l.rate, 'width:100%', bsYel(l, 'rate'))}${inp(i, 'amt', l.amt, 'width:100%;font-weight:700', bsYel(l, 'amt'))}</div>
    <div class="sub" style="display:grid;grid-template-columns:1fr .8fr 1fr 1.1fr;gap:.35rem;margin-top:-.3rem;font-size:.75rem"><span>${L('मात्रा', 'Qty')}</span><span>${L('इकाई', 'Unit')}</span><span>${L('रेट ₹', 'Rate ₹')}</span><span style="text-align:right">${L('रकम ₹', 'Amount ₹')}</span></div>
    ${l.off ? `<span class="sub" style="color:#8A5200">⚠ ${L('मात्रा × रेट और रकम नहीं मिलते — फ़ोटो से मिला लें', 'Qty × rate ≠ amount — check the photo')}</span>` : ''}
    ${stockOn && l.on ? `<select data-in="bsi" data-i="${i}" aria-label="${L('स्टॉक में', 'To stock')}" style="font:inherit;padding:.35rem;border:1px solid var(--line);border-radius:8px;background:#fff"><option value="">${L('— स्टॉक में नहीं जोड़ना —', '— not to stock —')}</option>${opts.map((x) => `<option value="${esc(x.id)}" ${x.id === l.iid ? 'selected' : ''}>📦 ${esc(x.name)} (${esc(x.unit)})</option>`).join('')}<option value="new" ${l.iid === 'new' ? 'selected' : ''}>＋ ${L('नया सामान बनाएँ', 'New item')}</option></select>
    ${l.iid === 'new' ? `<div class="row" style="gap:.4rem"><span class="sub grow">${L('बेचने का दाम ₹ / ', 'Selling price ₹ / ')}${perOf(bsNewUnit(l)) === 100 ? '100 ' : ''}${esc(bsNewUnit(l))}</span>${inp(i, 'sr', l.sr, 'width:6rem')}</div>` : ''}
    ${cv && !cv.ok ? `<span class="sub" style="color:var(--due)">${L(`इकाई अलग है (${l.unit || '—'} बनाम ${it.unit}) — यह स्टॉक में नहीं जुड़ेगा`, `Unit differs (${l.unit || '—'} vs ${it.unit}) — not added to stock`)}</span>` : cv && bsNum(l.qty) > 0 ? `<span class="sub" style="color:var(--got)">📦 +${cv.q} ${esc(it.unit)} ${L('स्टॉक में', 'to stock')}</span>` : ''}` : ''}</div>`;
  }).join('');
  const aiOther = B.aiKind && B.aiKind !== B.kind;
  return bsHead('bs-back') + `<div class="card" style="padding:.5rem"><div style="overflow:auto;max-height:46vh;border-radius:8px;background:#fff">${BS.prep ? `<img src="${BS.prep.view}" alt="${L('बिल की फ़ोटो', 'Bill photo')}" style="display:block;width:${BS.zoom * 100}%;max-width:none">` : ''}</div>
  <div class="row between" style="margin-top:.4rem"><span class="sub">${L('ज़ूम करके हर लाइन मिलाएँ', 'Zoom to check each line')}</span><span class="row" style="gap:.3rem"><button class="btn small" data-act="bs-zoom" data-z="-1" aria-label="${L('छोटा', 'Zoom out')}">−</button><b class="num">${BS.zoom}×</b><button class="btn small" data-act="bs-zoom" data-z="1" aria-label="${L('बड़ा', 'Zoom in')}">+</button></span></div></div>
  ${aiOther ? `<div class="card gold" style="padding:.6rem .8rem">${B.aiKind === 'cust' ? L('AI को यह ग्राहक का बिल लगा।', 'AI thinks this is a customer bill.') : L('AI को यह सप्लायर का बिल लगा।', 'AI thinks this is a supplier bill.')} <button class="btn small" data-act="bs-kind" data-k="${B.aiKind}">${L('बदलें', 'Switch')}</button></div>` : ''}
  <div class="seg units" role="radiogroup">${[['sup', L('सप्लायर का बिल', 'Supplier bill')], ['cust', L('ग्राहक का बिल', 'Customer bill')]].map(([k, t]) => `<label><input type="radio" name="bskind" data-act="bs-kind" data-k="${k}" ${B.kind === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
  ${B.lines.some((l) => (l.uns || []).length) || B.uns.length ? `<p class="sub" style="margin:0"><span style="background:#FFF3C4;padding:0 .3rem;border-radius:4px">${L('पीले', 'Yellow')}</span> ${L('खानों में AI को पक्का नहीं — फ़ोटो देखकर ठीक करें', 'fields: AI is not sure — check with the photo')}</p>` : ''}
  <div class="card" style="display:flex;flex-direction:column;gap:.5rem"><label class="lbl" for="bsp">${sup ? L('सप्लायर', 'Supplier') : L('ग्राहक', 'Customer')}</label><div class="field" style="${B.uns.includes('party') ? 'background:#FFF3C4' : ''}"><input id="bsp" data-in="bsp" list="bspl" maxlength="40" value="${esc(B.party)}" placeholder="${L('नाम', 'Name')}"></div>
  <datalist id="bspl">${bsParties().map((x) => `<option value="${esc(x.name)}">`).join('')}</datalist>
  <span class="sub">${B.party.trim() ? known ? '✓ ' + (sup ? L('पुराना सप्लायर', 'Existing supplier') : L('पुराना ग्राहक', 'Existing customer')) : '＋ ' + (sup ? L('नया सप्लायर बनेगा', 'New supplier will be added') : L('नया ग्राहक बनेगा', 'New customer will be added')) : ''}</span>
  <div class="grid2"><div><label class="lbl" for="bsd">${L('तारीख़', 'Date')}</label><div class="field" style="${B.uns.includes('date') ? 'background:#FFF3C4' : ''}"><input id="bsd" type="date" data-in="bsd" max="${todayKey()}" value="${esc(B.date)}"></div></div><div><label class="lbl" for="bsn">${L('बिल नं.', 'Bill no.')}</label><div class="field"><input id="bsn" data-in="bsn" maxlength="20" value="${esc(B.billNo || '')}"></div></div></div></div>
  <div class="sub" style="font-weight:700">${L('सामान', 'Items')} (${B.lines.filter((l) => l.on).length})</div>
  ${rows}<button class="btn block" data-act="bs-add">＋ ${L('लाइन जोड़ें', 'Add line')}</button>
  <div class="card" style="display:flex;flex-direction:column;gap:.5rem"><div class="row between"><span>${L('लाइनों का जोड़', 'Lines total')}</span><b class="num" data-bssum>${fmt(toPaise(String(c.sum)))}</b></div>
  <div class="grid2"><div><label class="lbl" for="bst">${L('बिल का कुल ₹', 'Bill total ₹')}</label><div class="field" style="${B.uns.includes('total') ? 'background:#FFF3C4' : ''}"><input id="bst" data-in="bst" inputmode="decimal" value="${esc(B.total)}"></div></div>
  <div><label class="lbl" for="bspd">${sup ? L('उसी समय दिया ₹', 'Paid now ₹') : L('उसी समय मिला ₹', 'Received now ₹')}</label><div class="field" style="${B.uns.includes('paid') ? 'background:#FFF3C4' : ''}"><input id="bspd" data-in="bspd" inputmode="decimal" value="${esc(B.paid)}"></div></div></div>
  <p class="due" data-bswarn ${c.ok ? 'hidden' : ''} style="margin:0;font-weight:600">${c.ok ? '' : L(`लाइनों का जोड़ ${fmt(toPaise(String(c.sum)))} है, बिल का कुल ${fmt(toPaise(String(c.total)))} — एक बार फ़ोटो से मिला लें`, `Lines add to ${fmt(toPaise(String(c.sum)))}, bill total ${fmt(toPaise(String(c.total)))} — please check`)}</p>
  ${sup ? `<div class="seg units">${[['galla', L('गल्ले से दिया', 'From drawer')], ['upi', L('UPI / बैंक', 'UPI / bank')]].map(([k, t]) => `<label><input type="radio" name="bsfrom" data-act="bs-from" data-k="${k}" ${BS.from === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>`
    : `<div class="seg units">${[['cash', L('नकद मिला', 'Cash')], ['upi', 'UPI']].map(([k, t]) => `<label><input type="radio" name="bsmode" data-act="bs-mode" data-k="${k}" ${BS.mode === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>`}</div>
  <button class="btn primary block" data-act="bs-save">✓ ${sup ? (stockOn ? L('सप्लायर के खाते और स्टॉक में जोड़ें', 'Save to supplier and stock') : L('सप्लायर के खाते में जोड़ें', 'Save to supplier account')) : L('ग्राहक के उधार में जोड़ें', 'Save to customer credit')}</button>
  <p class="sub" style="margin:0">📎 ${L('फ़ोटो इस एंट्री के साथ इसी फ़ोन में रहेगी (क्लाउड बैकअप में नहीं जाती)।', 'The photo stays with this entry on this phone (not in cloud backup).')}</p></main>`;
}
async function bsSave() {
  const B = BS.bill, sup = B.kind === 'sup', name = B.party.trim(), total = toPaise(String(bsNum(B.total))), paid = toPaise(String(bsNum(B.paid)));
  const rows = B.lines.filter((l) => l.on && (l.name.trim() || bsNum(l.amt) > 0));
  if (!name) { toast(sup ? L('सप्लायर का नाम लिखें', 'Enter the supplier name') : L('ग्राहक का नाम लिखें', 'Enter the customer name')); return; }
  if (!(total > 0)) { toast(L('बिल का कुल लिखें', 'Enter the bill total')); return; }
  if (paid > total) { toast(L('दिया/मिला पैसा कुल से ज़्यादा नहीं हो सकता', 'Paid cannot be more than the total')); return; }
  const day = B.date && B.date <= todayKey() ? B.date : todayKey(), now = new Date().toISOString(), at = day === todayKey() ? now : new Date(day + 'T12:00:00').toISOString();
  const newIt = rows.filter((l) => l.iid === 'new' && sup && bsStockOn());
  if (newIt.some((l) => !(bsNum(l.sr) > 0) || !l.name.trim())) { toast(L('नए सामान का नाम और बेचने का दाम लिखें', 'Enter name and selling price for the new item')); return; }
  const party = bsFind(name);
  if (party && !BS.dupOk && isDup(sup ? S.stx : S.entries, { pid: party.id, field: sup ? 'sid' : 'cid', amt: total, day, kind: sup ? 'buy' : 'udhar', dayOf: dayKey })) {
    openSheet({ type: 'confirm', title: L('ऐसा बिल पहले से है', 'A bill like this exists'), text: L(`${esc(name)} का ${fmt(total)} का बिल इसी तारीख़ में पहले से जुड़ा है। दोबारा तो नहीं जोड़ रहे?`, `A ${fmt(total)} bill for ${esc(name)} on this date is already saved. Add again?`), yes: L('फिर भी जोड़ें', 'Add anyway'), run: async () => { BS.dupOk = true; await bsSave(); } });
    return;
  }
  const att = db.newId();
  if (BS.prep && BS.prep.keep) { try { await photoPut({ id: att, d: BS.prep.keep, at: now }); } catch (e) { logErr('bs-photo', e); } }
  const attF = BS.prep && BS.prep.keep ? { att } : {}, bno = (B.billNo || '').trim();
  if (sup) {
    let s = party; if (!s) { s = { id: db.newId(), name: name.slice(0, 40), phone: '', dcode: '', createdAt: now }; await putRec('suppliers', s); }
    const lines = rows.filter((l) => l.name.trim()).map((l) => ({ name: l.name.trim().slice(0, 40), unit: l.unit || '', qty: bsNum(l.qty), crates: 0, rate: toPaise(String(bsNum(l.rate))) }));
    await putRec('stx', { id: db.newId(), sid: s.id, kind: 'buy', amt: total, note: (L('बिल', 'Bill') + (bno ? ' #' + bno : '') + ' 📷').slice(0, 80), at, ...(lines.length ? { lines } : {}), ...attF });
    if (paid > 0) await putRec('stx', { id: db.newId(), sid: s.id, kind: 'pay', amt: paid, note: L('बिल के साथ दिया', 'Paid with bill'), at, from: BS.from === 'upi' ? 'upi' : 'galla' });
    let nStk = 0;
    if (bsStockOn()) for (const l of rows) {
      if (!l.iid || !(bsNum(l.qty) > 0)) continue;
      let it = l.iid === 'new' ? null : S.items.find((x) => x.id === l.iid);
      if (l.iid === 'new') {
        const unit = bsNewUnit(l), cv0 = convQty(1, l.unit || unit, unit), cost = cv0.ok && cv0.q > 0 ? Math.round(toPaise(String(bsNum(l.rate))) / cv0.q * perOf(unit)) : 0;
        it = { id: db.newId(), name: l.name.trim().slice(0, 40), rate: toPaise(String(bsNum(l.sr))), unit, per: perOf(unit), ...(S.set.mode === 'full' ? { cost, low: 0, bc: '' } : {}), ...(isDist() ? { co: '', pk: '', pp: 0, dc: dcOf({ name: l.name }), gp: false, g: 0, pool: '', gr: {}, cost } : {}), createdAt: now };
        await putRec('items', it);
      }
      if (!it) continue;
      const cv = convQty(bsNum(l.qty), l.unit, it.unit); if (!cv.ok || !(cv.q > 0)) continue;
      const note = (L('बिल: ', 'Bill: ') + s.name).slice(0, 40);
      if (isPool(it) || (it.pool && it.g > 0)) {
        const pool = isPool(it) ? it : S.items.find((x) => x.id === it.pool); if (!pool) continue;
        const g = isPool(it) ? toBase(it.unit, cv.q) : gramsOf(it, cv.q); if (!(g > 0)) continue;
        await putRec('items', { ...pool, gm: [...(pool.gm || []), { id: db.newId(), at: now, k: 'in', g, note }], updatedAt: now });
      } else {
        const fresh = S.items.find((x) => x.id === it.id) || it;
        const cv1 = convQty(1, l.unit, fresh.unit), cost = S.set.mode === 'full' && !(fresh.cost > 0) && cv1.ok && cv1.q > 0 && bsNum(l.rate) > 0 ? { cost: Math.round(toPaise(String(bsNum(l.rate))) / cv1.q * (fresh.per || perOf(fresh.unit))) } : {};
        await putRec('items', { ...fresh, ...cost, stk: fresh.stk || { base: 0, at: now }, ins: [...(fresh.ins || []).slice(-200), { at: now, qty: cv.q, note }], updatedAt: now });
      }
      nStk++;
    }
    S.galla = {};
    if (BS.qid) await bsQDrop(BS.qid);
    bsReset(); toast(L(`✓ बिल ${fmt(total)} जुड़ा`, `✓ Bill ${fmt(total)} saved`) + (nStk ? L(` · ${nStk} सामान स्टॉक में`, ` · ${nStk} items to stock`) : '')); go('#/s/' + s.id, true);
  } else {
    let c = party; if (!c) { c = { id: db.newId(), name: name.slice(0, 40), phone: '', ...(isDist() ? { route: '', cycle: 'day' } : {}), createdAt: now }; await putCust(c); }
    const bl = rows.filter((l) => l.name.trim()).map((l) => ({ name: l.name.trim().slice(0, 40), qty: bsNum(l.qty), unit: l.unit || '', rate: bsNum(l.rate), amt: bsNum(l.amt) }));
    await putEntry({ id: db.newId(), cid: c.id, kind: 'udhar', amt: total, note: (bl.length ? linesNote(bl) : L('बिल', 'Bill') + (bno ? ' #' + bno : '')) || L('बिल', 'Bill'), at, createdAt: now, ...(bl.length ? { bl } : {}), ...(bno ? { bno } : {}), ...attF });
    if (paid > 0) await putEntry({ id: db.newId(), cid: c.id, kind: 'jama', amt: paid, note: L('बिल के साथ मिला', 'Received with bill'), at, createdAt: now, mode: BS.mode === 'upi' ? 'upi' : 'cash' });
    if (BS.qid) await bsQDrop(BS.qid);
    bsReset(); toast(L(`✓ ${fmt(total)} उधार जुड़ा`, `✓ ${fmt(total)} credit saved`) + (paid > 0 ? L(` · ${fmt(paid)} जमा`, ` · ${fmt(paid)} paid`) : '')); go('#/c/' + c.id, true);
  }
}
// बिल की फ़ोटो देखें (एंट्री से)
async function attShow(id) {
  openSheet({ type: 'attview', id, d: null, z: 1, miss: false });
  const r = await photoGet(id);
  if (S.sheet && S.sheet.type === 'attview' && S.sheet.id === id) { S.sheet.d = r && r.d; S.sheet.miss = !r; renderSheet(); }
}
const attBtn = (id) => (id ? `<button class="btn block" data-act="att-open" data-id="${esc(id)}">📎 ${L('बिल की फ़ोटो देखें', 'View bill photo')}</button>` : '');
// फ़ोटो पर उँगली से खींचकर काटना
(() => {
  let st = null;
  const box = () => $app.querySelector('[data-cropbox]');
  document.addEventListener('pointerdown', (ev) => {
    const w = ev.target.closest && ev.target.closest('[data-crop]'); if (!w || BS.step !== 'prep') return;
    const img = w.querySelector('img'), r = img.getBoundingClientRect(); st = { r, x: ev.clientX, y: ev.clientY, w };
    try { w.setPointerCapture(ev.pointerId); } catch (e) { /* पुराना ब्राउज़र */ }
    ev.preventDefault();
  });
  document.addEventListener('pointermove', (ev) => {
    if (!st) return; const b = box(); if (!b) return;
    const wr = st.w.getBoundingClientRect(), x0 = Math.min(st.x, ev.clientX), y0 = Math.min(st.y, ev.clientY);
    Object.assign(b.style, { left: x0 - wr.left + 'px', top: y0 - wr.top + 'px', width: Math.abs(ev.clientX - st.x) + 'px', height: Math.abs(ev.clientY - st.y) + 'px' }); b.hidden = false;
  });
  document.addEventListener('pointerup', (ev) => {
    if (!st) return; const { r, x, y } = st; st = null;
    const cl = (v) => Math.min(1, Math.max(0, v)), fx0 = cl((Math.min(x, ev.clientX) - r.left) / r.width), fy0 = cl((Math.min(y, ev.clientY) - r.top) / r.height);
    const fx1 = cl((Math.max(x, ev.clientX) - r.left) / r.width), fy1 = cl((Math.max(y, ev.clientY) - r.top) / r.height);
    if (fx1 - fx0 < 0.08 || fy1 - fy0 < 0.08) { const b = box(); if (b) b.hidden = true; return; }
    const base = (BS.prep && BS.prep.crop) || { x: 0, y: 0, w: 1, h: 1 };
    BS.crop = { x: base.x + fx0 * base.w, y: base.y + fy0 * base.h, w: (fx1 - fx0) * base.w, h: (fy1 - fy0) * base.h }; BS.auto = false;
    bsPrep(); render();
  });
})();

// ---------- GST ----------
const gstOn = () => !!(S.set.gst && S.set.gst.on);
const gstIncl = () => !(S.set.gst && S.set.gst.incl === false);
const shopForImg = () => ({ ...S.set.shop, name: shopName(), ...(gstOn() && S.set.gst.gstin ? { gstin: S.set.gst.gstin } : {}) });
function gstReportCard(m) {
  const G = gstMonth(S.bills, m);
  if (!G.n) return gstOn() ? `<div class="card"><b>GST</b><p class="sub" style="margin:.3rem 0 0">${L('इस महीने GST वाला कोई बिल नहीं', 'No GST bills this month')}</p></div>` : '';
  return `<div class="card"><div class="row between"><b>GST ${L('सार', 'summary')} · ${G.n} ${L('बिल', 'bills')}</b><button class="btn small" data-act="excel-open">Excel</button></div>
  <div class="list" style="margin-top:.5rem"><div class="line" style="padding:.4rem .6rem;font-weight:700"><span style="width:3rem">${L('दर', 'Rate')}</span><span class="grow" style="text-align:right">${L('कर योग्य', 'Taxable')}</span><span style="width:5.2rem;text-align:right">CGST</span><span style="width:5.2rem;text-align:right">SGST</span></div>
  ${G.rows.map((r) => `<div class="line" style="padding:.4rem .6rem"><span style="width:3rem">${r.g}%</span><span class="grow num" style="text-align:right">${fmt(r.taxable)}</span><span class="num" style="width:5.2rem;text-align:right">${fmt(r.cgst)}</span><span class="num" style="width:5.2rem;text-align:right">${fmt(r.sgst)}</span></div>`).join('')}
  <div class="line" style="padding:.4rem .6rem;font-weight:800"><span style="width:3rem">${L('कुल', 'Total')}</span><span class="grow num" style="text-align:right">${fmt(G.taxable)}</span><span class="num" style="width:10.4rem;text-align:right">${L('कर', 'Tax')} ${fmt(G.tax)}</span></div></div>
  <p class="sub" style="margin:.4rem 0 0">${L('GSTR-1 / 3B भरने में मदद के लिए। आख़िरी जाँच अपने CA से करवाएँ।', 'To help with GSTR-1 / 3B. Get it checked by your CA.')}</p></div>`;
}

// ---------- Pro (लॉन्च ऑफ़र: अभी सब मुफ़्त) ----------
function pro(f) { if (proState(S.set).pro) return true; openSheet({ type: 'pro', f }); return false; }

// ---------- PIN ताला ----------
const LOCK = { open: false, d: '', err: '', hid: 0 };
async function pinHash(pin, salt) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin)); return Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join(''); }
// रिकवरी कोड: PIN लगाते समय एक बार दिखता है, मालिक लिखकर रखे। फ़ोन में सिर्फ़ उसका hash।
const REC_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const recNew = () => { const a = new Uint8Array(8); crypto.getRandomValues(a); const c = Array.from(a, (x) => REC_ABC[x % REC_ABC.length]).join(''); return c.slice(0, 4) + '-' + c.slice(4); };
const recNorm = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const recHash = (code, salt) => pinHash(recNorm(code), salt + ':rec');
const hasRec = () => !!(S.set.pin && S.set.pin.r);
// ग़लत PIN/कोड बार-बार: 5 ग़लत के बाद रुकना (1 मिनट, फिर दोगुना, ज़्यादा से ज़्यादा 1 घंटा)। फ़ोन बंद-चालू से भी नहीं हटता।
const pinWait = () => { const f = S.set.pinFail; return f && f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 1000) : 0; };
const waitTxt = (sec) => (sec >= 60 ? L(`${Math.ceil(sec / 60)} मिनट बाद फिर कोशिश करें`, `Try again in ${Math.ceil(sec / 60)} min`) : L(`${sec} सेकंड बाद फिर कोशिश करें`, `Try again in ${sec} s`));
async function pinBad() { const n = ((S.set.pinFail && S.set.pinFail.n) || 0) + 1; S.set.pinFail = { n, until: n >= 5 ? Date.now() + Math.min(3600, 60 * 2 ** (n - 5)) * 1000 : 0 }; await saveSet(); }
async function pinGood() { if (S.set.pinFail) { delete S.set.pinFail; await saveSet(); } }
async function pinClear() { delete S.set.pin; delete S.set.pinFail; LOCK.open = true; LOCK.staffExit = false; if (S.set.staff) S.set.staff.on = false; await saveSet(); }
const staffOn = () => !!(S.set.onboarded && S.set.staff && S.set.staff.on);
const locked = () => !!(S.set.onboarded && S.set.pin && S.set.pin.h && !LOCK.open && (!staffOn() || LOCK.staffExit));
// स्टाफ़ मोड: उसी फ़ोन पर, मालिक के PIN से बाहर। स्टाफ़ बिक्री/उधार/जमा/बिल/नया ग्राहक लिख सके; रिपोर्ट, गल्ला, बदलना-हटाना, सेटिंग नहीं।
const STAFF_OK = new Set(['khata', 'c', 'entry', 'bill', 'billnew', 'orders', 'o', 'onew', 'remlist', 'dorder', 'deliver', 'collect', 'dload']);
const STAFF_NO_SHEET = new Set(['pin', 'shop', 'gst', 'loyal', 'fixed', 'opening', 'cashstart', 'stkset', 'stkin', 'pro', 'excel', 'dbk', 'gmv', 'stx', 'stxview', 'exp', 'item', 'srate', 'sup', 'cat', 'dcat', 'milkc', 'milkday', 'staff', 'pincode']);
const staffSheetNo = (s) => STAFF_NO_SHEET.has(s.type) || ((s.type === 'cust' || s.type === 'entry') && !!s.id);
const staffActNo = (a) => /-del$/.test(a) || /^(backup|restore|demo-end|excel-open|rep-pdf|rep-share|pin-open|pin-off|pin-newcode|set-mode|cust-edit)$/.test(a) || /^(cloud|drive|dbk)/.test(a);
const staffNoToast = () => toast(L('स्टाफ़ मोड में यह बंद है — मालिक PIN से खोलें', 'Not allowed in staff mode — owner can unlock with PIN'));
function vStaffHome(blocked) {
  const t = (h, e, a, b) => `<a class="card" href="${h}" style="text-decoration:none;color:inherit;display:flex;flex-direction:column;gap:.2rem;padding:1rem"><span style="font-size:1.6rem">${e}</span><b>${a}</b><span class="sub">${b}</span></a>`;
  const tiles = isDist()
    ? [t('#/dorder', '📝', L('ऑर्डर', 'Orders'), L('दुकानों का ऑर्डर भरें', 'Fill shop orders')), t('#/dload', '🚚', L('लोडिंग शीट', 'Loading sheet'), L('गाड़ी में क्या रखना है', 'What to load')), t('#/deliver', '📦', L('डिलीवरी', 'Delivery'), L('माल दिया, पैसा लिया', 'Deliver & collect')), t('#/khata', '🏪', L('दुकानें', 'Shops'), L('उधार / जमा लिखें', 'Credit / payment'))]
    : [t('#/billnew', '🧾', L('नया बिल', 'New bill'), L('बिक्री लिखें', 'Record a sale')), t('#/entry', '✍️', L('उधार / जमा', 'Credit / payment'), L('ग्राहक के खाते में', 'In a customer khata')), t('#/khata', '📒', L('खाता', 'Khata'), L('ग्राहक देखें, नया जोड़ें', 'Customers, add new')), t('#/orders', '📋', L('ऑर्डर', 'Orders'), L('आज-कल के ऑर्डर', 'Upcoming orders'))];
  return `<main class="screen"><h1 class="h1">${esc(shopName())}</h1>
  ${blocked ? `<div class="card gold" role="status">${L('यह हिस्सा स्टाफ़ मोड में बंद है। मालिक ऊपर "मालिक" दबाकर अपना PIN डालें।', 'This part is closed in staff mode. Owner: tap "Owner" above and enter your PIN.')}</div>` : ''}
  <div class="grid2">${tiles.join('')}</div>
  <p class="sub" style="margin:0">${L('स्टाफ़ की हर एंट्री पर "स्टाफ़ ने लिखा" दिखेगा। रिपोर्ट, गल्ला, बदलना-हटाना और सेटिंग मालिक के लिए हैं।', 'Every staff entry is marked "by staff". Reports, cash drawer, edits and settings are for the owner.')}</p></main>`;
}
function vLock() {
  return `<main class="screen no-tabs" style="gap:1rem;align-items:center;justify-content:center;min-height:100vh;text-align:center">
  <img src="icons/logo.svg" alt="" style="width:4.5rem;height:4.5rem;border-radius:1rem"><h1 class="h1" style="margin:0">${esc(shopName())}</h1><p class="muted" style="margin:0">${LOCK.staffExit ? L('स्टाफ़ मोड बंद करने के लिए मालिक का PIN डालें', 'Owner PIN to leave staff mode') : L('PIN डालें', 'Enter PIN')}</p>
  <div class="pin-dots" aria-label="${L('PIN', 'PIN')} ${LOCK.d.length}/4">${[0, 1, 2, 3].map((i) => `<span class="${LOCK.d.length > i ? 'on' : ''}"></span>`).join('')}</div>
  ${LOCK.err || pinWait() ? `<p class="due" style="margin:0;font-weight:700">${esc(LOCK.err || waitTxt(pinWait()))}</p>` : ''}
  <div class="pin-pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k) => (k === '' ? '<span></span>' : `<button data-act="pin-key" data-k="${k}" aria-label="${k === '⌫' ? L('मिटाएँ', 'Delete') : k}">${k}</button>`)).join('')}</div>
  <button class="btn small plain" data-act="pin-forgot">${L('PIN भूल गए?', 'Forgot PIN?')}</button>${LOCK.staffExit ? `<button class="btn small" data-act="staff-stay">${L('रद्द करें, स्टाफ़ मोड में रहें', 'Cancel, stay in staff mode')}</button>` : ''}</main>`;
}

// ---------- ब्लूटूथ प्रिंट ----------
async function btPrint(blob) {
  try { toast(L('प्रिंटर से जोड़ रहे हैं…', 'Connecting to printer…')); await prn.printBlob(blob, S.set.paper); toast(L('✓ छप गया', '✓ Printed')); }
  catch (e) { logErr('bt', e); toast(e && e.name === 'NotFoundError' ? L('प्रिंटर नहीं चुना', 'No printer chosen') : L('प्रिंटर से नहीं जुड़ा — प्रिंटर चालू करें, या फ़ोटो शेयर करके RawBT जैसे ऐप से छापें', 'Could not connect — turn the printer on, or share the image to a printer app')); prn.forget(); }
}

// ---------- टेबल / KOT ----------
const tabsOf = () => S.set.tabs || {};
const tabAmt = (t) => billTotal(t.lines || []);
function tablesCard() {
  if (!catOf(S.set.cat).table) return '';
  const T = tabsOf(), n = Math.max(S.set.tables || 8, ...Object.keys(T).map(Number).filter(Boolean));
  return `<div class="card"><div class="row between"><b>${L('टेबल', 'Tables')}</b><span class="sub">${Object.keys(T).length} ${L('चालू', 'open')}</span></div>
  <div class="tbl-grid">${Array.from({ length: n }, (_, i) => String(i + 1)).map((t) => `<button class="tbl ${T[t] ? 'on' : ''}" data-act="tbl-open" data-t="${t}"><b>${t}</b>${T[t] ? `<span>${fmt(tabAmt(T[t]))}</span>` : `<span>${L('ख़ाली', 'free')}</span>`}</button>`).join('')}<button class="tbl" data-act="tbl-more" aria-label="${L('और टेबल', 'More tables')}"><b>+</b><span>${L('टेबल', 'table')}</span></button></div></div>`;
}
async function tabHold(B, quiet) {
  if (!B.table) return;
  const T = { ...tabsOf() };
  if (B.lines.length) T[B.table] = { lines: B.lines.map((l) => ({ ...l })), at: T[B.table] ? T[B.table].at : new Date().toISOString(), cid: B.cid || null }; else delete T[B.table];
  S.set.tabs = T; await saveSet();
  if (!quiet) toast(L(`टेबल ${B.table} पर रखा`, `Kept on table ${B.table}`));
}
let KOTIMG = null;

// ---------- डेयरी: दूध रजिस्टर ----------
const milkCusts = () => live(S.customers).filter((c) => c.milk && c.milk.on).sort((a, b) => a.name.localeCompare(b.name));
const lt = (x) => `${qtyTxt(ml(x))} L`;
function milkCard() {
  const list = milkCusts();
  if (!list.length && S.set.cat !== 'dairy') return '';
  if (!list.length) return `<a class="card row" href="#/milk" style="gap:.7rem;text-decoration:none;color:inherit"><span style="font-size:1.6rem">🥛</span><span class="grow"><b style="display:block">${L('दूध रजिस्टर शुरू करें', 'Start the milk register')}</b><span class="sub">${L('रोज़ का दूध, छुट्टी, महीने का बिल अपने-आप', 'Daily milk, holidays, monthly bill — automatic')}</span></span></a>`;
  const D = todayKey(); let am = 0, pm = 0;
  for (const c of list) { const x = milkDay(c.milk, D); am += x.am; pm += x.pm; }
  return `<a class="card row" href="#/milk" style="gap:.7rem;text-decoration:none;color:inherit"><span style="font-size:1.6rem">🥛</span><span class="grow"><b style="display:block">${L('आज का दूध', "Today's milk")}: ${lt(am + pm)}</b><span class="sub">${L('सुबह', 'AM')} ${lt(am)} · ${L('शाम', 'PM')} ${lt(pm)} · ${list.length} ${L('ग्राहक', 'customers')}</span></span></a>`;
}
function vMilk(r) {
  const D = r.q.get('d') || todayKey(), tab = r.q.get('t') || 'day', list = milkCusts(), T = todayKey();
  const head = `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="${homeRoute()}" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1 grow">🥛 ${L('दूध रजिस्टर', 'Milk register')}</h1><button class="btn small primary" data-act="milk-add">+ ${L('ग्राहक', 'Customer')}</button></div>
  <div class="seg"><a class="${tab === 'day' ? 'on' : ''}" href="#/milk?t=day&d=${D}" style="text-decoration:none;color:inherit;text-align:center">${L('रोज़ का', 'Daily')}</a><a class="${tab === 'month' ? 'on' : ''}" href="#/milk?t=month&m=${(r.q.get('m') || D.slice(0, 7))}" style="text-decoration:none;color:inherit;text-align:center">${L('महीने का बिल', 'Monthly bill')}</a></div>`;
  if (!list.length) return head + `<div class="empty">${L('अभी कोई दूध वाला ग्राहक नहीं — “+ ग्राहक” से जोड़ें। रोज़ कितना लेते हैं (सुबह/शाम) और रेट लिखें — फिर रोज़ अपने-आप गिना जाएगा।', 'No milk customers yet — add one with their daily quantity and rate.')}</div></main>`;
  if (tab === 'month') {
    const m = r.q.get('m') || D.slice(0, 7), rows = list.map((c) => ({ c, x: milkMonth(c.milk, m, T) })), tot = rows.reduce((s, y) => s + y.x.amt, 0), unb = rows.filter((y) => y.x.amt > 0 && !(y.c.milk.billed || {})[m]);
    const prev = monthAdd(m, -1), next = monthAdd(m, 1);
    return head + `<div class="row between card" style="padding:.3rem"><a class="icon-btn plain" href="#/milk?t=month&m=${prev}" aria-label="${L('पिछला महीना', 'Previous month')}">${ic('back', 22)}</a><b>${esc(monthName(m))}</b>${next <= T.slice(0, 7) ? `<a class="icon-btn plain" href="#/milk?t=month&m=${next}" style="transform:rotate(180deg)" aria-label="${L('अगला महीना', 'Next month')}">${ic('back', 22)}</a>` : '<span style="width:2.75rem"></span>'}</div>
    <div class="card ink row between"><span style="color:#C9D6EA">${lt(rows.reduce((s, y) => s + y.x.liters, 0))}</span><b class="big" style="font-size:1.5rem">${fmt(tot)}</b></div>
    <div class="list">${rows.map(({ c, x }) => { const done = (c.milk.billed || {})[m]; return `<div class="item"><span class="grow"><span class="name" style="display:block">${esc(c.name)}</span><span class="sub">${lt(x.liters)} · ${x.days.filter((d) => d.l === 0).length} ${L('दिन छुट्टी', 'days off')}</span></span><b class="num">${fmt(x.amt)}</b>${done ? `<span class="tag got">✓ ${L('खाते में', 'billed')}</span>` : x.amt > 0 ? `<button class="btn small" data-act="milk-bill" data-id="${esc(c.id)}" data-m="${m}">${L('खाते में', 'To khata')}</button>` : ''}${c.phone ? `<button class="btn small plain" data-act="milk-wa" data-id="${esc(c.id)}" data-m="${m}" aria-label="WhatsApp">${ic('wa', 18)}</button>` : ''}</div>`; }).join('')}</div>
    ${unb.length > 1 ? `<button class="btn primary block" data-act="milk-bill" data-id="" data-m="${m}">✓ ${L(`सबका बिल खाते में जोड़ें (${unb.length})`, `Add all ${unb.length} to khata`)}</button>` : ''}
    <p class="sub" style="margin:0">${L('खाते में जोड़ने पर हर ग्राहक के उधार में महीने का दूध एक एंट्री में जुड़ जाता है।', 'Adding puts the month’s milk as one credit entry for each customer.')}</p></main>`;
  }
  let am = 0, pm = 0;
  const rows = list.map((c) => { const x = milkDay(c.milk, D); am += x.am; pm += x.pm; return { c, x }; });
  return head + dayNav('#/milk', D) + `<div class="grid2"><div class="card"><div class="sub">${L('सुबह', 'Morning')}</div><div class="big">${lt(am)}</div></div><div class="card"><div class="sub">${L('शाम', 'Evening')}</div><div class="big">${lt(pm)}</div></div></div>
  <div class="list">${rows.map(({ c, x }) => `<div class="item"><button style="all:unset;flex:1;cursor:pointer;min-width:0" data-act="milk-day" data-id="${esc(c.id)}" data-d="${D}"><span class="name" style="display:block">${esc(c.name)}${x.ex ? ` <span class="tag gold">${L('बदला', 'changed')}</span>` : ''}</span><span class="sub">${L('सुबह', 'AM')} ${lt(x.am)} · ${L('शाम', 'PM')} ${lt(x.pm)} · ₹${(x.rate / 100).toFixed(0)}/L ✎</span></button>
    <button class="btn small ${x.ex && x.am + x.pm === 0 ? 'due' : 'plain'}" data-act="milk-off" data-id="${esc(c.id)}" data-d="${D}">${x.ex && x.am + x.pm === 0 ? L('छुट्टी ✓', 'Off ✓') : L('छुट्टी', 'Off')}</button><button class="btn small plain" data-act="milk-edit" data-id="${esc(c.id)}" aria-label="${L('ग्राहक बदलें', 'Edit customer')}">⚙</button></div>`).join('')}</div>
  <p class="sub" style="margin:0">${L('रोज़ जितना तय है वही अपने-आप गिना जाता है — सिर्फ़ छुट्टी या ज़्यादा/कम होने पर बदलें।', 'The fixed daily quantity counts automatically — change only for holidays or extra.')}</p></main>`;
}

// ---------- ऑनलाइन दुकान ----------
const ONL = { list: [], busy: false, at: 0, snooze: 0, pub: 0, lockHide: false };
const onl = () => S.set.online || {};
function onlineData() {
  const o = onl(), s = S.set.shop;
  return { name: shopName(), phone: s.phone || '', addr: s.addr || '', note: o.note || '', open: o.open !== false, dist: isDist(), home: isDist() ? true : o.home !== false, pick: isDist() ? false : o.pick !== false, min: o.min || 0, vpa: s.vpa || '',
    items: liveItems().filter((i) => i.web !== false && i.rate > 0).map((i) => ({ n: i.name, r: i.rate, u: i.unit || '', p: i.per || 1, x: i.out || '', g: isDist() ? ((cosList().find((c) => c.id === i.co) || {}).name || '') : '' })) };
}
async function onlinePublish(quiet) {
  if (!CL.st) { if (!quiet) toast(L('पहले Google से लॉगिन करें', 'Log in with Google first')); return false; }
  try {
    const r = await cloud.srv('shop', { tok: await cloud.token(), code: onl().code || '', data: onlineData() });
    if (!r || !r.ok) { if (!quiet) toast(srvErr(r && r.error)); return false; }
    S.set.online = { ...onl(), code: r.code, at: Date.now() }; ONL.dirty = false; await saveSet();
    if (!quiet) toast(L('✓ ऑनलाइन सूची अपडेट हो गई', '✓ Online list updated'));
    return true;
  } catch (e) { logErr('online', e); if (!quiet) toast(L('इंटरनेट नहीं मिला', 'No internet')); return false; }
}
function onlineSoon() { if (!onl().code) return; clearTimeout(ONL.pub); ONL.pub = setTimeout(() => onlinePublish(true), 4000); }
const orderLink = () => new URL('order.html?s=' + onl().code, location.href.split('#')[0]).href;
async function inboxPull(force) {
  if (!onl().code || !CL.st || !cloud.srvOn() || !navigator.onLine || ONL.busy) return;
  if (!force && Date.now() - ONL.at < 20000) return;
  ONL.busy = true; ONL.at = Date.now();
  try {
    const tok = await cloud.token(), r = await cloud.srv('inbox', { tok });
    if (r && r.ok && r.list && r.list.length) {
      const have = new Set(ONL.list.map((x) => x.id)), add = r.list.filter((x) => x && x.id && !have.has(x.id));
      ONL.list = [...ONL.list, ...add]; await db.putLocal('oin', ONL.list);
      await cloud.srv('ack', { tok, ids: r.list.map((x) => x.id) });
      if (add.length) { ONL.snooze = 0; ONL.lockHide = false; render(); }
    }
  } catch (e) { logErr('inbox', e); } finally { ONL.busy = false; }
}
let BEEP = null;
function beepOn() {
  if (BEEP) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ac = new AC(), tick = () => {
      const t = ac.currentTime;
      [[0, 784], [0.22, 1046], [0.44, 1318]].forEach(([d, f]) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; o.connect(g); g.connect(ac.destination); g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.6, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.2); o.start(t + d); o.stop(t + d + 0.22); });
      if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate([400, 200, 400]);
    };
    if (ac.state === 'suspended') document.addEventListener('pointerdown', () => ac.resume(), { once: true });
    tick(); BEEP = { ac, t: setInterval(tick, 1800) };
  } catch (e) { BEEP = null; }
}
function beepOff() { if (!BEEP) return; clearInterval(BEEP.t); try { BEEP.ac.close(); } catch (e) { /* कुछ नहीं */ } BEEP = null; if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(0); }
let $oa = null;
function ordAlertSync() {
  if (!$oa) { $oa = document.createElement('div'); $oa.id = 'oa'; document.body.appendChild($oa); }
  const pend = S.set.onboarded && ONL.list.length && Date.now() >= ONL.snooze;
  if (!pend) { $oa.innerHTML = ''; beepOff(); return; }
  beepOn();
  if (route().name === 'inbox' && !locked()) { $oa.innerHTML = ''; return; }
  if (locked() && ONL.lockHide) { $oa.innerHTML = `<button class="oa-mini" data-act="oa-unlock">🔔 ${ONL.list.length} ${L('नया ऑर्डर — PIN डालकर देखें', 'new order — unlock to view')}</button>`; return; }
  const o = ONL.list[0], n = ONL.list.length;
  $oa.innerHTML = `<div class="oa" role="alertdialog" aria-modal="true" aria-label="${L('नया ऑर्डर', 'New order')}"><div class="oa-in">
  <div class="oa-bell">🔔</div><div class="oa-h">${L('नया ऑनलाइन ऑर्डर!', 'New online order!')}${n > 1 ? ` <span>(1/${n})</span>` : ''}</div>
  <div class="oa-amt">${fmt(o.total)}</div>
  ${locked() ? `<button class="btn block oa-ok" data-act="oa-unlock">${L('PIN डालकर देखें', 'Unlock to view')}</button>` : `
  <div class="oa-who"><b>${esc(o.name)}</b> · ${o.mode === 'home' ? '🛵 ' + L('घर पर देना है', 'Deliver') : '🏪 ' + L('दुकान से लेंगे', 'Pickup')}${o.when ? ' · ' + esc(o.when) : ''}</div>
  ${o.addr ? `<div class="oa-note">📍 ${esc(o.addr)}${o.loc ? ` · <a href="https://maps.google.com/?q=${esc(o.loc)}" target="_blank" rel="noopener" style="color:#FFE08A">${L('नक्शे पर देखें', 'Open map')}</a>` : ''}</div>` : ''}
  <div class="oa-lines">${o.lines.map((l) => `<div><span>${esc(l.n)} × ${qtyTxt(l.q)}${l.u && l.u !== 'पीस' ? ' ' + esc(l.u) : ''}</span><b>${fmt(l.a)}</b></div>`).join('')}</div>
  ${o.note ? `<div class="oa-note">📝 ${esc(o.note)}</div>` : ''}
  <button class="btn block oa-ok" data-act="oin-ok" data-id="${esc(o.id)}">✓ ${L('मंज़ूर करें', 'Accept')}</button>
  <div class="grid2"><button class="btn oa-no" data-act="oin-no" data-id="${esc(o.id)}">✕ ${L('मना करें', 'Reject')}</button><button class="btn oa-no" data-act="oin-later">⏰ ${L('5 मिनट बाद', 'In 5 min')}</button></div>
  <a class="oa-call" href="tel:+91${esc(o.phone)}">📞 ${L('ग्राहक को कॉल करें', 'Call customer')} · ${esc(o.phone)}</a>`}</div></div>`;
}
async function acceptOrder(id) {
  const o = ONL.list.find((x) => x.id === id); if (!o) return;
  const now = new Date().toISOString(), T = todayKey();
  let c = live(S.customers).find((x) => x.phone && x.phone === o.phone);
  if (!c) { c = { id: db.newId(), name: String(o.name).slice(0, 40), phone: o.phone, ...(isDist() ? { route: '', cycle: 'day' } : {}), createdAt: now, src: 'web' }; await putCust(c); }
  let day = /^\d{4}-\d{2}-\d{2}$/.test(o.dd || '') && o.dd >= T ? o.dd : /परसों/.test(o.when || '') ? addDays(T, 2) : /कल/.test(o.when || '') ? addDays(T, 1) : T;
  const time = /^\d{2}:\d{2}$/.test(o.tm || '') ? o.tm : /सुबह/.test(o.when || '') ? '09:00' : /शाम/.test(o.when || '') ? '18:00' : '';
  const byName = new Map(liveItems().map((i) => [i.name, i]));
  if (isDist()) {
    let rid = rowId(day, c.id), old = S.drows.find((r) => r.id === rid);
    if (old && old.dlv) { day = addDays(day, 1); rid = rowId(day, c.id); old = S.drows.find((r) => r.id === rid); }
    const row = old ? structuredClone(old) : { id: rid, day, cid: c.id, q: {}, sp: [] };
    row.q = row.q || {}; row.sp = row.sp || [];
    for (const l of o.lines) { const it = byName.get(l.n); if (it) row.q[it.id] = Math.round(((row.q[it.id] || 0) + Number(l.q)) * 1000) / 1000; else row.sp.push({ id: db.newId(), name: l.n, qty: Number(l.q), unit: l.u || '', rate: l.r }); }
    await putRec('drows', row);
  } else {
    const items = o.lines.map((l) => { const it = byName.get(l.n); return { iid: it ? it.id : null, name: l.n, unit: l.u || '', rate: l.r, per: l.p || 1, qty: Number(l.q) }; });
    const ord = { id: db.newId(), no: nextOrderNo(), cid: c.id, at: now, day, time, note: [o.mode === 'home' ? L('घर पर: ', 'Deliver: ') + o.addr : L('दुकान से ले जाएँगे', 'Pickup'), o.loc ? '📍 https://maps.google.com/?q=' + o.loc : '', o.note, L('ऑनलाइन', 'online')].filter(Boolean).join(' · ').slice(0, 260), items, pays: [], src: 'web', web: o.id };
    await putRec('orders', ord); webSt(ord, 'accepted');
  }
  ONL.list = ONL.list.filter((x) => x.id !== id); await db.putLocal('oin', ONL.list);
  if (S.set.wa) waOpen(o.phone, L(`नमस्ते ${o.name} जी, आपका ऑर्डर मंज़ूर हो गया ✓\nकुल: ${fmt(o.total)}\n${o.mode === 'home' ? (isDist() ? 'माल पहुँचा देंगे' : 'घर पर पहुँचा देंगे') : 'दुकान पर तैयार मिलेगा'}${o.when ? ' — ' + o.when : ''}\nधन्यवाद 🙏\n— ${shopName()}${S.set.shop.phone ? ' (' + S.set.shop.phone + ')' : ''}`, `Hi ${o.name}, your order is confirmed ✓\nTotal: ${fmt(o.total)}\n— ${shopName()}`));
  toast(isDist() ? L(`✓ ${dayAbs(day)} की डिलीवरी में जुड़ गया`, `✓ Added to ${dayAbs(day)} delivery`) : L('✓ ऑर्डर बुक हो गया', '✓ Order booked'));
  render();
}
async function rejectOrder(id) {
  const o = ONL.list.find((x) => x.id === id); if (!o) return;
  ONL.list = ONL.list.filter((x) => x.id !== id); await db.putLocal('oin', ONL.list);
  webSt({ id: '', web: o.id }, 'rejected');
  if (S.set.wa) waOpen(o.phone, L(`नमस्ते ${o.name} जी, माफ़ कीजिए — अभी यह ऑर्डर नहीं ले पाएँगे। कृपया कॉल करें: ${S.set.shop.phone || ''}\n— ${shopName()}`, `Sorry ${o.name}, we can't take this order now. — ${shopName()}`));
  toast(L('ऑर्डर मना किया', 'Order rejected')); render();
}
function onlineCard() {
  if (S.set.demo || !cloud.srvOn()) return '';
  const o = onl();
  if (!o.code) return liveItems().length >= 3 ? `<a class="card row" href="#/online" style="gap:.7rem;text-decoration:none;color:inherit;border-color:var(--got)"><span style="font-size:1.6rem">🛒</span><span class="grow"><b style="display:block">${isDist() ? L('दुकानें मोबाइल से ऑर्डर भेजें', 'Let shops order from their phone') : L('अपनी दुकान ऑनलाइन करें — मुफ़्त', 'Put your shop online — free')}</b><span class="sub">${L('ग्राहक WhatsApp लिंक से ऑर्डर दें, आपके फ़ोन पर घंटी बजे', 'Customers order via a WhatsApp link, your phone rings')}</span></span></a>` : '';
  const web = S.orders.filter((x) => x.src === 'web' && !x.del && dayKey(x.at) === todayKey()).length;
  return `<a class="card row" href="#/online" style="gap:.7rem;text-decoration:none;color:inherit"><span style="font-size:1.6rem">🛒</span><span class="grow"><b style="display:block">${L('ऑनलाइन दुकान', 'Online shop')} · ${o.open !== false ? L('चालू', 'open') : L('बंद', 'closed')}</b><span class="sub">${ONL.list.length ? `<b class="due">${ONL.list.length} ${L('नया ऑर्डर', 'new')}</b> · ` : ''}${L('आज ऑनलाइन ऑर्डर', 'Online today')}: ${web}</span></span></a>`;
}
function vOnline() {
  const o = onl(), d = isDist();
  const head = `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="#/more" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1">🛒 ${d ? L('दुकानों से ऑनलाइन ऑर्डर', 'Online orders from shops') : L('ऑनलाइन दुकान', 'Online shop')}</h1></div>`;
  const pitch = d ? L('आपकी अपनी लिंक बनेगी। दुकानदार उसे खोलकर कल का माल चुनें और भेजें — आपके फ़ोन पर घंटी बजेगी और मंज़ूर करते ही उस दुकान की कल की लाइन में जुड़ जाएगा।', 'You get your own link. Shops pick tomorrow’s goods and send — your phone rings and accepting adds it to that shop’s line.')
    : L('आपकी दुकान का अपना लिंक और QR बनेगा। ग्राहक मोबाइल पर सामान चुनकर ऑर्डर भेजेंगे — आपके फ़ोन पर घंटी बजेगी, ऐप बंद हो तब भी। मंज़ूर करते ही ऑर्डर/बुकिंग में जुड़ जाएगा और ग्राहक को WhatsApp पर पुष्टि जाएगी।', 'Your shop gets its own link and QR. Customers choose items and order — your phone rings even when the app is closed.');
  if (!CL.st) return head + `<div class="card gold"><b>${L('ग्राहक मोबाइल से ऑर्डर दें', 'Let customers order from their phone')}</b><p class="sub" style="margin:.3rem 0 .6rem">${pitch} ${L('इसके लिए Google लॉगिन चाहिए।', 'Needs Google login.')}</p><button class="btn primary block" data-act="cloud-login">${ic('user', 20)} ${L('Google से लॉगिन करें', 'Log in with Google')}</button></div></main>`;
  if (!o.code) return head + `<div class="card gold"><b>${L('कैसे चलेगा', 'How it works')}</b><p class="sub" style="margin:.3rem 0 .6rem">${pitch}</p><button class="btn primary block" data-act="onl-start">🛒 ${d ? L('लिंक बनाएँ', 'Create link') : L('ऑनलाइन दुकान शुरू करें', 'Start online shop')}</button></div>
    <p class="sub" style="margin:0">${liveItems().length} ${L('सामान की सूची (नाम और दाम) लिंक पर दिखेगी। ख़रीद दाम, स्टॉक या आपका हिसाब कभी नहीं जाता।', 'items (name and price) will show on the link. Buy prices, stock or your accounts never go.')}</p></main>`;
  const items = liveItems(), link = orderLink(), n = items.filter((i) => i.web !== false).length, tg = (k, on, t) => `<div class="row between" style="padding:.3rem 0"><span>${t}</span><button class="toggle ${on ? 'on' : ''}" data-act="onl-set" data-k="${k}" aria-pressed="${on}" aria-label="${t}"></button></div>`;
  return head + `<div class="card ${o.open !== false ? 'got' : ''}"><div class="row between"><b>${o.open !== false ? '🟢 ' + L('ऑर्डर ले रहे हैं', 'Taking orders') : '🔴 ' + L('ऑर्डर बंद', 'Orders paused')}</b><button class="toggle ${o.open !== false ? 'on' : ''}" data-act="onl-set" data-k="open" aria-pressed="${o.open !== false}" aria-label="${L('ऑर्डर चालू/बंद', 'Orders on/off')}"></button></div><p class="sub" style="margin:.2rem 0 0">${L('दुकान बंद हो या माल ख़त्म — यहीं से ऑर्डर रोकें।', 'Shop closed or out of stock — pause here.')}</p></div>
  ${!PUSH.st ? `<div class="card gold row" style="gap:.6rem"><span style="font-size:1.4rem">🔔</span><span class="grow">${L('ऐप बंद हो तब भी ऑर्डर की घंटी बजे — एक बार चालू करें', 'Ring for orders even when the app is closed — turn on once')}</span><a class="btn small primary" href="#/notify">${L('चालू करें', 'Turn on')}</a></div>` : ''}
  ${ONL.list.length ? `<a class="btn due block" href="#/inbox">🔔 ${ONL.list.length} ${L('नया ऑर्डर देखें', 'new order(s)')}</a>` : ''}
  <div class="card" style="text-align:center"><div class="qr-big">${qrSvg(link)}</div><div class="sub" style="word-break:break-all;margin:.4rem 0">${esc(link)}</div>
  <div class="grid2"><button class="btn primary" data-act="onl-share">${ic('wa', 20)} ${L('WhatsApp पर भेजें', 'Share on WhatsApp')}</button><button class="btn" data-act="onl-copy">${L('लिंक कॉपी', 'Copy link')}</button></div>
  <a class="btn block plain" style="margin-top:.4rem" href="${esc(link)}" target="_blank" rel="noopener">${L('ग्राहक को कैसा दिखेगा — देखें', 'See what customers see')}</a>
  ${d ? `<p class="sub" style="margin:.5rem 0 0">${L('जो दुकानदार “दुकानदार डायरी” चलाते हैं, वे सप्लायर में आपका कोड डालें:', 'Shops using this app can add your code in Suppliers:')} <b style="font-size:1.1rem;letter-spacing:.1em">${esc(o.code)}</b></p>` : ''}</div>
  <div class="card"><b>${L('ऑर्डर कैसे', 'Order options')}</b>
  ${d ? '' : tg('home', o.home !== false, '🛵 ' + L('घर पर पहुँचाते हैं', 'Home delivery')) + tg('pick', o.pick !== false, '🏪 ' + L('दुकान से ले जा सकते हैं', 'Pickup at shop'))}
  <label class="field" style="margin-top:.4rem"><span class="muted">${L('कम से कम ऑर्डर ₹', 'Minimum order ₹')}</span><input data-in="onl-min" inputmode="numeric" maxlength="6" value="${o.min ? o.min / 100 : ''}" placeholder="0"></label>
  <label class="field" style="margin-top:.4rem"><span class="muted">${L('संदेश', 'Note')}</span><input data-in="onl-note" maxlength="140" value="${esc(o.note || '')}" placeholder="${d ? L('जैसे: 2 बजे तक का ऑर्डर अगली सुबह', 'e.g. Order by 2 pm for next morning') : L('जैसे: ₹300 से ऊपर फ़्री डिलीवरी', 'e.g. Free delivery above ₹300')}"></label></div>
  <div class="card"><b>${L('सामान', 'Items')} (${n}/${items.length} ${L('ऑनलाइन', 'online')})</b><div class="list" style="margin-top:.4rem">${items.map((i) => `<div class="item"><span class="grow name">${esc(i.name)}</span><span class="sub">${esc(rateTxt(i.rate, i.unit, i.per || 1))}</span><button class="chip ${i.out === todayKey() ? 'on' : ''}" data-act="onl-out" data-id="${esc(i.id)}" style="height:1.8rem;padding:0 .5rem;font-size:.78rem">${i.out === todayKey() ? L('🚫 आज ख़त्म', '🚫 Out today') : L('ख़त्म?', 'Out?')}</button><button class="toggle ${i.web !== false ? 'on' : ''}" data-act="onl-item" data-id="${esc(i.id)}" aria-pressed="${i.web !== false}" aria-label="${esc(i.name)}"></button></div>`).join('') || `<div class="empty">${L('पहले सामान जोड़ें', 'Add items first')}</div>`}</div></div>
  <button class="btn primary block" data-act="onl-pub">↻ ${L('लिंक पर सूची अपडेट करें', 'Update the list on the link')}</button></main>`;
}
function vInbox() {
  const recent = S.orders.filter((x) => x.src === 'web' && !x.del).sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 10);
  return `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="${homeRoute()}" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1 grow">🔔 ${L('ऑनलाइन ऑर्डर', 'Online orders')}</h1><button class="btn small" data-act="inbox-pull">↻</button></div>
  ${ONL.list.map((o) => `<div class="card" style="border-color:var(--due)"><div class="row between"><b>${esc(o.name)}</b><b class="num">${fmt(o.total)}</b></div>
    <div class="sub">${o.mode === 'home' ? '🛵 ' + L('घर पर', 'Deliver') : '🏪 ' + L('दुकान से', 'Pickup')}${o.when ? ' · ' + esc(o.when) : ''} · ${esc(timeOf(new Date(o.at).toISOString()))}</div>
    ${o.addr ? `<div class="sub">📍 ${esc(o.addr)}</div>` : ''}<div style="margin:.4rem 0">${o.lines.map((l) => `${esc(l.n)} × ${qtyTxt(l.q)}`).join(', ')}</div>${o.note ? `<div class="sub">📝 ${esc(o.note)}</div>` : ''}
    <div class="grid2" style="margin-top:.5rem"><button class="btn primary" data-act="oin-ok" data-id="${esc(o.id)}">✓ ${L('मंज़ूर', 'Accept')}</button><button class="btn" data-act="oin-no" data-id="${esc(o.id)}" style="color:var(--due)">✕ ${L('मना', 'Reject')}</button></div>
    <a class="btn block plain" style="margin-top:.4rem" href="tel:+91${esc(o.phone)}">📞 ${esc(o.phone)}</a></div>`).join('') || `<div class="empty">${L('अभी कोई नया ऑर्डर नहीं', 'No new orders')}</div>`}
  ${recent.length ? `<b>${L('पिछले ऑनलाइन ऑर्डर', 'Earlier online orders')}</b><div class="list">${recent.map((x) => `<a class="item" href="#/o/${esc(x.id)}"><span class="grow"><span class="name" style="display:block">#${x.no} · ${esc((cust(x.cid) || {}).name || '')}</span><span class="sub">${esc(dayAbs(x.day))}</span></span><b class="num">${fmt(oTotal(x))}</b></a>`).join('')}</div>` : ''}</main>`;
}

// ---------- आज की सलाह ----------
function insightCard() {
  if (S.set.mode !== 'full' || S.set.demo) return '';
  const s = summary(S.customers, S.entries), old = s.rows.filter((r) => r.bal > 0 && r.dueDays >= 30);
  const list = S.bills.filter((b) => !b.del).length >= 5 || old.length ? insights({ bills: S.bills, items: S.items, today: todayKey(), oldDue: { n: old.length, amt: old.reduce((t, r) => t + r.bal, 0) }, slow: slowItems(S.items, S.bills, S.orders, todayKey()) }) : [];
  if (!list.length) return '';
  const txt = (x) => ({
    trend: () => L(`7 दिन की बिक्री ${fmt(x.a)} — पिछले हफ़्ते से ${Math.abs(x.ch)}% ${x.ch > 0 ? 'ज़्यादा 👏' : 'कम'}`, `7-day sales ${fmt(x.a)} — ${Math.abs(x.ch)}% ${x.ch > 0 ? 'up' : 'down'} on last week`),
    top: () => L(`इस हफ़्ते सबसे ज़्यादा बिका: ${x.name} (${fmt(x.amt)}) — स्टॉक पूरा रखें`, `Best seller this week: ${x.name} (${fmt(x.amt)})`),
    profit: () => L(`सबसे ज़्यादा मुनाफ़ा: ${x.name} (${fmt(x.amt)}) — इसे आगे रखें, ऑफ़र में डालें`, `Most profit: ${x.name} (${fmt(x.amt)})`),
    due: () => L(`${x.n} ${x.n === 1 ? 'ग्राहक' : 'ग्राहकों'} पर 30 दिन से पुराना ${fmt(x.amt)} उधार — आज याद दिलाएँ`, `${x.n} customers owe ${fmt(x.amt)} for 30+ days — remind today`),
    slow: () => L(`${x.n} सामान 15 दिन से नहीं बिका (${x.names.join(', ')}) — ऑफ़र लगाएँ 💎`, `${x.n} items unsold for 15 days (${x.names.join(', ')}) — run an offer`)
  }[x.k] || (() => ''))();
  return `<div class="card"><b>💡 ${L('आज की सलाह', "Today's tips")}</b><div style="display:flex;flex-direction:column;gap:.35rem;margin-top:.4rem">${list.map((x) => `<${x.k === 'due' ? 'a href="#/khata"' : x.k === 'slow' ? 'a href="#/stock"' : 'div'} class="row" style="gap:.5rem;text-decoration:none;color:inherit;align-items:flex-start"><span>${x.icon}</span><span class="grow" style="font-size:.95rem">${esc(txt(x))}</span></${x.k === 'due' || x.k === 'slow' ? 'a' : 'div'}>`).join('')}</div></div>`;
}

// ---------- 💎 ख़ास फ़ीचर (सिर्फ़ इस ऐप में) ----------
const PRO = '<span class="tag gold" style="margin-left:.3rem">💎 Pro</span>';
function promiseBox(c, bal) {
  const ps = promiseState(c, S.entries, todayKey());
  if ((!ps || ps.state === 'kept') && !(bal > 0)) return '';
  if (!ps || ps.state === 'kept') return `<button class="card row" data-act="promise-open" style="gap:.6rem;text-align:left;font:inherit;cursor:pointer;width:100%;color:inherit"><span style="font-size:1.4rem">🤝</span><span class="grow"><b style="display:block">${ps ? L('पिछला वादा पूरा हुआ ✓ — नया वादा लिखें', 'Last promise kept ✓ — note a new one') : L('पैसा कब देंगे? वादा लिखें', 'When will they pay? Note the promise')}${PRO}</b><span class="sub">${L('उसी दिन सुबह याद आएगी, एक टैप में WhatsApp', 'Reminder that morning, one-tap WhatsApp')}</span></span></button>`;
  const col = ps.state === 'broken' ? 'var(--due)' : ps.state === 'today' ? 'var(--gold)' : 'var(--line)';
  return `<div class="card" style="border-color:${col}"><div class="row between"><b>🤝 ${L('वादा', 'Promise')}: ${esc(dayAbs(ps.day))}${ps.amt ? ' · ' + fmt(ps.amt) : ''}</b><span class="tag ${ps.state === 'broken' ? 'due' : 'gold'}">${{ broken: L('वादा टूटा', 'Broken'), today: L('आज', 'Today'), later: L('आने वाला', 'Upcoming') }[ps.state]}</span></div>${ps.paid ? `<div class="sub">${L('वादे के बाद मिला', 'Paid since')}: ${fmt(ps.paid)}</div>` : ''}
  <div class="grid2" style="margin-top:.5rem">${c.phone ? `<button class="btn small" data-act="promise-wa" data-id="${esc(c.id)}">${ic('wa', 18)} ${L('याद दिलाएँ', 'Remind')}</button>` : '<span></span>'}<button class="btn small plain" data-act="promise-open">${L('बदलें', 'Change')}</button></div></div>`;
}
const promiseList = (T) => live(S.customers).map((c) => ({ c, p: promiseState(c, S.entries, T) })).filter((x) => x.p && x.p.state !== 'kept');
function vPromises() {
  const T = todayKey(), list = promiseList(T).sort((a, b) => (a.p.day < b.p.day ? -1 : 1));
  return `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="${homeRoute()}" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1">🤝 ${L('पैसे के वादे', 'Payment promises')}${PRO}</h1></div>
  <div class="list">${list.map(({ c, p }) => `<div class="item"><a href="#/c/${esc(c.id)}" class="grow" style="text-decoration:none;color:inherit;min-width:0"><span class="name" style="display:block">${esc(c.name)}</span><span class="sub">${esc(dayAbs(p.day))}${p.amt ? ' · ' + fmt(p.amt) : ''} · ${L('बाकी', 'due')} ${fmt(account(entriesOf(c.id)).bal)}</span></a><span class="tag ${p.state === 'broken' ? 'due' : 'gold'}">${{ broken: L('टूटा', 'Broken'), today: L('आज', 'Today'), later: L('आगे', 'Later') }[p.state]}</span>${c.phone ? `<button class="btn small" data-act="promise-wa" data-id="${esc(c.id)}" aria-label="WhatsApp">${ic('wa', 18)}</button>` : ''}</div>`).join('') || `<div class="empty">${L('अभी कोई वादा नहीं — ग्राहक के पन्ने पर “वादा लिखें”', 'No promises yet — add one on a customer’s page')}</div>`}</div></main>`;
}
function proCards() {
  if (S.set.demo) return '';
  const T = todayKey(), out = [];
  for (const { c, k } of eventsOn(S.customers, T)) out.push(`<div class="card row" style="gap:.6rem;border-color:#E9A6C0"><span style="font-size:1.6rem">${k === 'bday' ? '🎂' : '💐'}</span><span class="grow"><b style="display:block">${L(`आज ${c.name} जी का ${k === 'bday' ? 'जन्मदिन' : 'सालगिरह'}`, `${c.name}'s ${k === 'bday' ? 'birthday' : 'anniversary'} today`)}</b><span class="sub">${L('शुभकामना पोस्टर + छोटा ऑफ़र', 'Greeting poster + small offer')} 💎</span></span><button class="btn small primary" data-act="bday-poster" data-id="${esc(c.id)}" data-k="${k}">${L('भेजें', 'Send')}</button></div>`);
  const ps = promiseList(T).filter((x) => x.p.state === 'today' || (x.p.state === 'broken' && x.p.day >= addDays(T, -7)));
  if (ps.length) { const td = ps.filter((x) => x.p.state === 'today').length, br = ps.length - td; out.push(`<a class="card row" href="#/promises" style="gap:.6rem;text-decoration:none;color:inherit;border-color:var(--gold)"><span style="font-size:1.6rem">🤝</span><span class="grow"><b style="display:block">${td ? L(`आज ${td} ग्राहकों का पैसा देने का वादा`, `${td} payment promise(s) today`) : ''}${td && br ? ' · ' : ''}${br ? `<span class="due">${L(`${br} वादे टूटे`, `${br} broken`)}</span>` : ''}</b><span class="sub">${L('एक टैप में याद दिलाएँ', 'Remind in one tap')} 💎</span></span></a>`); }
  if (S.set.mode === 'full' && hasMilkItems()) { const a = milkNeed(S.orders, S.items, addDays(T, 1), itemDay).l, b = milkNeed(S.orders, S.items, addDays(T, 2), itemDay).l; if (a + b > 0) out.push(`<a class="card row" href="#/milkneed" style="gap:.6rem;text-decoration:none;color:inherit"><span style="font-size:1.6rem">🥛</span><span class="grow"><b style="display:block">${L('ऑर्डर के लिए दूध', 'Milk for orders')}</b><span class="sub">${L('कल', 'Tomorrow')} ${qtyTxt(a)} L · ${L('परसों', 'Day after')} ${qtyTxt(b)} L</span></span></a>`); }
  if (S.set.mode === 'full') { const f = festSoon(T, 10)[0]; if (f) { const n = Math.round((Date.parse(f.d) - Date.parse(T)) / 86400e3); out.push(`<a class="card row" href="#/fest" style="gap:.6rem;text-decoration:none;color:inherit;border-color:#F2B05E"><span style="font-size:1.6rem">🎆</span><span class="grow"><b style="display:block">${esc(f.hi)} ${n === 0 ? L('आज', 'today') : n === 1 ? L('कल', 'tomorrow') : L(`${n} दिन में`, `in ${n} days`)}</b><span class="sub">${L('क्या-कितना बनाना/मँगाना है — तैयारी सूची', 'What and how much to make/stock — prep list')} 💎</span></span></a>`); } }
  return out.join('');
}
function vFest(r) {
  const T = todayKey(), list = festSoon(T, 60), fk = r.q.get('f') || '', f = list.find((x) => x.d + '|' + x.hi === fk) || list[0];
  const mult = Number(r.q.get('x')) || 2, days = Number(r.q.get('n')) || 3, href = (o) => `#/fest?${new URLSearchParams({ f: f ? f.d + '|' + f.hi : '', x: mult, n: days, ...o })}`;
  const head = `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="${homeRoute()}" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1">🎆 ${L('त्योहार की तैयारी', 'Festival prep')}${PRO}</h1></div>`;
  if (!f) return head + `<div class="empty">${L('अगले 60 दिन में कोई बड़ा त्योहार नहीं', 'No big festival in the next 60 days')}</div></main>`;
  const rows = festPrep({ bills: S.bills, orders: S.orders, items: S.items, today: T, fest: f, mult, days }), q = (x) => qtyTxt(x);
  return head + `<div class="chips" style="flex-wrap:wrap">${list.map((x) => `<a class="chip ${x === f ? 'on' : ''}" href="${href({ f: x.d + '|' + x.hi })}">${esc(x.hi)} · ${esc(x.d.split('-').reverse().slice(0, 2).join('/'))}</a>`).join('')}</div>
  <div class="card"><div class="row between" style="gap:.5rem;flex-wrap:wrap"><span class="sub">${L('त्योहार पर बिक्री कितनी गुना?', 'Festival sales multiple?')}</span><span class="chips">${[1.5, 2, 3, 4].map((x) => `<a class="chip ${x === mult ? 'on' : ''}" href="${href({ x })}">${x}×</a>`).join('')}</span></div>
  <div class="row between" style="gap:.5rem;flex-wrap:wrap;margin-top:.4rem"><span class="sub">${L('कितने दिन की भीड़?', 'Busy days?')}</span><span class="chips">${[1, 3, 5].map((x) => `<a class="chip ${x === days ? 'on' : ''}" href="${href({ n: x })}">${x} ${L('दिन', 'd')}</a>`).join('')}</span></div></div>
  ${rows.length ? `<div class="list"><div class="line" style="padding:.4rem .6rem;font-weight:700;font-size:.85rem"><span class="grow">${L('सामान', 'Item')}</span><span style="width:3.4rem;text-align:right">${L('रोज़', 'Daily')}</span><span style="width:3.8rem;text-align:right">${L('अंदाज़ा', 'Est.')}</span><span style="width:3.4rem;text-align:right">${L('बुक', 'Booked')}</span><span style="width:4.2rem;text-align:right">${L('चाहिए', 'Need')}</span></div>
  ${rows.map((x) => `<div class="line" style="padding:.45rem .6rem"><span class="grow" style="min-width:0"><b style="display:block">${esc(x.name)}</b>${x.stock !== null ? `<span class="sub">${L('स्टॉक', 'Stock')} ${q(x.stock)}</span>` : ''}</span><span class="num" style="width:3.4rem;text-align:right">${q(x.perDay)}</span><span class="num" style="width:3.8rem;text-align:right">${q(x.walk)}</span><span class="num" style="width:3.4rem;text-align:right">${q(x.book)}</span><b class="num" style="width:4.2rem;text-align:right">${q(x.need)} <span class="sub">${esc(x.unit)}</span></b></div>`).join('')}</div>
  <button class="btn primary block" data-act="fest-share" data-f="${esc(f.d + '|' + f.hi)}" data-x="${mult}" data-n="${days}">${ic('wa', 20)} ${L('सूची WhatsApp पर भेजें (कारीगर / सप्लायर)', 'Share list on WhatsApp')}</button>`
    : `<div class="empty">${L('पिछले 4 हफ़्ते में बिल नहीं हैं — बिल बनाते रहिए, अंदाज़ा अपने-आप बनेगा', 'No bills in the last 4 weeks yet')}</div>`}
  <p class="sub" style="margin:0">${L(`अंदाज़ा = पिछले 4 हफ़्ते की रोज़ की औसत बिक्री × ${mult} × ${days} दिन, + उन दिनों के बुक ऑर्डर, − अभी का स्टॉक। अपने तजुर्बे से गुणा बदलें।`, `Estimate = average daily sales (last 4 weeks) × ${mult} × ${days} days + booked orders − current stock.`)}</p></main>`;
}
const ASK = { on: false, q: '', a: '' };
let AREC = null;
function speak(t) { try { if (!('speechSynthesis' in window)) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = S.set.lang === 'en' ? 'en-IN' : 'hi-IN'; u.rate = 0.95; speechSynthesis.speak(u); } catch (e) { /* कुछ नहीं */ } }
function askAnswer(text) {
  const it = askIntent(text), T = todayKey();
  if (it.k === 'sales') {
    if (it.p === 'month') return L(`इस महीने की बिक्री ${fmt(monthReport(T.slice(0, 7), S).sales)}`, `Sales this month: ${fmt(monthReport(T.slice(0, 7), S).sales)}`);
    if (it.p === 'week') { let s = 0; for (let i = 0; i < 7; i++) s += dayCash(addDays(T, -i), S).sales; return L(`पिछले 7 दिन की बिक्री ${fmt(s)}`, `Last 7 days: ${fmt(s)}`); }
    const g = dayCash(it.p === 'yday' ? addDays(T, -1) : T, S), w = it.p === 'yday' ? L('कल', 'Yesterday') : L('आज', 'Today');
    return L(`${w} की बिक्री ${fmt(g.sales)} — ${g.billCount} बिल। नकद ${fmt(g.cashSales)}, UPI ${fmt(g.upiSales)}, उधार ${fmt(g.udharSales)}`, `${w}: sales ${fmt(g.sales)} from ${g.billCount} bills`);
  }
  if (it.k === 'due') {
    const m = live(S.customers).filter((c) => nameMatches(c.name, it.name));
    if (!m.length) return L(`"${it.name}" नाम का ग्राहक नहीं मिला`, `No customer named "${it.name}"`);
    return m.slice(0, 3).map((c) => { const b = account(entriesOf(c.id)).bal; return `${c.name}: ${b > 0 ? fmt(b) + L(' बाकी', ' due') : b < 0 ? fmt(-b) + L(' एडवांस', ' advance') : L('हिसाब बराबर', 'settled')}`; }).join('। ');
  }
  if (it.k === 'dueAll') { const s = summary(S.customers, S.entries); return L(`कुल ${fmt(s.lena)} उधार बाकी है — ${s.dueCount} ग्राहकों पर`, `${fmt(s.lena)} due from ${s.dueCount} customers`); }
  if (it.k === 'galla') { const g = dayCash(T, S); return g.noBase ? L('पहले गल्ले में सुबह का पैसा लिखें', 'Set the opening cash first') : L(`गल्ले में अभी ${fmt(g.expected)} होना चाहिए`, `Drawer should have ${fmt(g.expected)}`); }
  if (it.k === 'stock') {
    const m = liveItems().filter((i) => it.name && nameMatches(i.name, it.name));
    if (!m.length) return L('यह सामान सूची में नहीं मिला', 'Item not found');
    return m.slice(0, 3).map((i) => { const s = S.set.mode === 'full' ? stk(i) : null; return s === null ? `${i.name}: ${L('स्टॉक नहीं गिना', 'stock not counted')}` : `${i.name}: ${qtyTxt(s)} ${i.unit} ${L('बचा', 'left')}`; }).join('। ');
  }
  if (it.k === 'orders') { const d = addDays(T, it.day), n = liveOrders().filter((o) => !o.cancel && (o.day === d || (o.items || []).some((l) => l.date === d))).length; return L(`${it.day ? 'कल' : 'आज'} ${n} ऑर्डर की डिलीवरी है`, `${n} order deliveries ${it.day ? 'tomorrow' : 'today'}`); }
  if (it.k === 'profit') { const m = T.slice(0, 7), p = profitOf(S.bills, S.items, (b) => dayKey(b.at).startsWith(m)); return p.covered ? L(`इस महीने का मुनाफ़ा लगभग ${fmt(p.profit)}`, `Profit this month about ${fmt(p.profit)}`) : L('मुनाफ़े के लिए सामान में ख़रीद दाम डालें', 'Add buy prices to items to see profit'); }
  return L('समझ नहीं आया — ऐसे पूछें: “आज कितना बिका?”, “रमेश का कितना बाकी?”', 'Try: “sales today?”, “Ramesh udhar?”');
}
function askRun(q) {
  q = String(q || '').trim(); if (!q) return;
  ASK.q = q; ASK.ai = false;
  const mem = q.match(/^(याद रख(?:ो|ना|िए|ें)?|yaad rakho|remember)[\s:,-]+(.{3,200})$/i);
  if (mem) { S.set.aiMem = [...(S.set.aiMem || []), mem[2].trim()].slice(-60); saveSet(); ASK.a = L('✓ याद रख लिया: ', '✓ Remembered: ') + mem[2].trim(); speak(L('याद रख लिया', 'Remembered')); renderSheet(); return; }
  if (askIntent(q).k === '?') { askAI(q); return; }
  ASK.a = askAnswer(q); speak(ASK.a); renderSheet();
}
function askMic() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast(L('इस फ़ोन में बोलकर पूछना नहीं चलता — लिखकर पूछें', 'Voice not available here — type instead')); return; }
  if (AREC) { AREC.stop(); return; }
  AREC = new SR(); AREC.lang = S.set.lang === 'en' ? 'en-IN' : 'hi-IN'; AREC.interimResults = false;
  ASK.on = true; renderSheet();
  AREC.onresult = (ev) => askRun(ev.results[0][0].transcript);
  AREC.onerror = (ev) => { if (ev.error === 'not-allowed') toast(L('माइक की इजाज़त दीजिए', 'Please allow the microphone')); };
  AREC.onend = () => { AREC = null; ASK.on = false; if (S.sheet && S.sheet.type === 'ask') renderSheet(); };
  try { AREC.start(); } catch (e) { AREC = null; ASK.on = false; renderSheet(); }
}

// ---------- 📥 पुराने MB Sweets ऐप से हिसाब ----------
const MBI = { R: null, file: '', busy: false, done: null };
const isMB = () => /भगवती|bhagwati|mb ?sweets/i.test(shopName() + ' ' + (S.set.shop.name || '')) || !!S.set.mbImported;
async function mbCatalogMilk() { try { const r = await fetch(new URL('../mb-sweets/catalog.js', location.href.split('#')[0]), { cache: 'no-store' }); return r.ok ? parseCatalogMilk(await r.text()) : null; } catch (e) { return null; } }
function mbOnlyTotals() {
  const mb = (a) => a.filter((x) => String(x.id).startsWith('mb-') && !x.del), s = summary(mb(S.customers), mb(S.entries));
  let supDue = 0, supAdv = 0;
  for (const x of mb(S.suppliers)) { const b = supBal(stxOf(x.id)).bal; if (b > 0) supDue += b; else supAdv -= b; }
  return { udhar: s.lena, advance: s.advance, orderDue: mb(S.orders).filter((o) => !o.cancel).reduce((t, o) => t + Math.max(0, oDue(o)), 0), supDue, supAdv, points: mb(S.customers).reduce((t, c) => t + (c.ptsOpen || 0), 0) };
}
function vMbImport() {
  const head = `<main class="screen no-tabs" style="gap:.7rem"><div class="row">${S.set.onboarded ? `<a class="icon-btn plain" data-act="back" href="#/more" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a>` : ''}<h1 class="h1">📥 ${L('पुराने MB Sweets ऐप से हिसाब', 'Import from the old MB Sweets app')}</h1></div>`;
  if (MBI.done) {
    const A = MBI.R.mb, B = MBI.done, row = (t, a, b, money = true) => `<div class="line" style="padding:.5rem .7rem"><span class="grow">${t}</span><span class="num" style="width:5.5rem;text-align:right">${money ? fmt(a) : a}</span><span class="num" style="width:5.5rem;text-align:right">${money ? fmt(b) : b}</span><b style="width:1.6rem;text-align:center" class="${a === b ? 'got' : 'due'}">${a === b ? '✓' : '✗'}</b></div>`;
    const ok = ['udhar', 'advance', 'orderDue', 'supDue', 'supAdv', 'points'].every((k) => A[k] === B[k]);
    return head + `<div class="card ${ok ? 'got' : 'gold'}"><b>${ok ? L('✓ सब हिसाब आ गया — दोनों ऐप के कुल बराबर', '✓ Everything imported — totals match') : L('कुछ कुल अलग हैं — MB ऐप में देखकर मिलाइए', 'Some totals differ — please check')}</b></div>
    <div class="list"><div class="line" style="padding:.4rem .7rem;font-weight:700"><span class="grow">${L('हिसाब', 'Item')}</span><span style="width:5.5rem;text-align:right">MB</span><span style="width:5.5rem;text-align:right">${L('डायरी', 'Diary')}</span><span style="width:1.6rem"></span></div>
    ${row(L('ग्राहकों पर उधारी', 'Customer credit'), A.udhar, B.udhar)}${row(L('ग्राहकों का एडवांस', 'Customer advance'), A.advance, B.advance)}${row(L('ऑर्डर/बिल का बाकी', 'Order dues'), A.orderDue, B.orderDue)}${row(L('सप्लायर को देना', 'Owed to suppliers'), A.supDue, B.supDue)}${row(L('सप्लायर को एडवांस', 'Supplier advance'), A.supAdv, B.supAdv)}${row(L('ग्राहक पॉइंट', 'Points'), A.points, B.points, false)}</div>
    <div class="card"><b>${L('अब ये 3 काम', 'Now 3 things')}</b><ol style="margin:.4rem 0 0;padding-left:1.2rem;line-height:1.8"><li><a href="#/galla">${L('गल्ला: सुबह का पैसा और ऊपर वाला गल्ला भरें', 'Cash: enter morning cash and kept-aside cash')}</a></li><li><a href="#/online">${L('ऑनलाइन दुकान शुरू करें और ग्राहकों को नया लिंक भेजें', 'Start the online shop and send customers the new link')}</a></li><li><a href="#/items">${L('सामान की सूची देख लें (दाम, दूध)', 'Check the item list (prices, milk)')}</a></li></ol></div>
    <p class="sub" style="margin:0">${L('MB ऐप को छुआ नहीं गया — पुराना रोज़ का हिसाब देखने के लिए वह वैसे ही है। यह फ़ाइल दोबारा डालें तो कुछ दोहराया नहीं जाता, बस ताज़ा हो जाता है।', 'The MB app was not touched. Importing again updates without duplicates.')}</p></main>`;
  }
  if (MBI.R) {
    const R = MBI.R, n = (k) => R[k].length;
    return head + `<div class="card"><b>${esc(MBI.file)}</b><div class="list" style="margin-top:.5rem">${[[L('सामान', 'Items'), n('items')], [L('ग्राहक', 'Customers'), n('customers')], [L('उधारी की एंट्री', 'Credit entries'), n('entries')], [L('रोज़ के हिसाब के दिन', 'Daily-account days'), (R.days || []).length], [L('खर्च की एंट्री', 'Expense entries'), (R.expenses || []).length], [L('ऑर्डर / बिल', 'Orders / bills'), n('orders')], [L('सप्लायर', 'Suppliers'), n('suppliers')], [L('पॉइंट वाले ग्राहक', 'Points members'), R.customers.filter((c) => c.ptsOpen).length]].map(([t, v]) => `<div class="line" style="padding:.4rem .7rem"><span class="grow">${t}</span><b class="num">${v}</b></div>`).join('')}</div></div>
    <div class="card sand"><b>MB ${L('के कुल', 'totals')}</b><div class="sub" style="line-height:1.8;margin-top:.3rem">${L('उधारी', 'Credit')} ${fmt(R.mb.udhar)} · ${L('ऑर्डर बाकी', 'Order dues')} ${fmt(R.mb.orderDue)} · ${L('सप्लायर को देना', 'Suppliers')} ${fmt(R.mb.supDue)}</div></div>
    <p class="sub" style="margin:0">${L('MB के हर दिन की बिक्री, खर्च और सप्लायर का पूरा इतिहास भी आएगा। जिस दिन का हिसाब डायरी में पहले से है, वो दिन नहीं आएगा। डायरी में पहले से जो है, वो नहीं बदलेगा। ग्राहकों के नंबर इसी फ़ोन में रहते हैं, कहीं भेजे नहीं जाते।', 'Old day-by-day cash history stays in the MB app; the Diary starts fresh from today.')}</p>
    <button class="btn primary block" data-act="mbi-go" ${MBI.busy ? 'disabled' : ''}>${MBI.busy ? L('डाल रहे हैं…', 'Importing…') : '✓ ' + L('डायरी में डालें', 'Import into the Diary')}</button><button class="btn block plain" data-act="mbi-reset">${L('दूसरी फ़ाइल चुनें', 'Choose another file')}</button></main>`;
  }
  return head + `<div class="card"><b>${L('MB ऐप की बैकअप फ़ाइल चुनें', 'Choose the MB app backup file')}</b><ol style="margin:.4rem 0 .6rem;padding-left:1.2rem;line-height:1.7;font-size:.95rem"><li>${L('MB ऐप → बैकअप टैब → बैकअप फ़ाइल बनाएँ (या Google Drive के “MB Sweets — ऐप का बैकअप” फ़ोल्डर की सबसे नई फ़ाइल)', 'MB app → Backup tab → make a backup file (or the newest file in the Drive backup folder)')}</li><li>${L('यहाँ वह .json फ़ाइल चुनें — पहले मिलान दिखेगा, फिर डालना', 'Pick that .json file here — you will see a preview first')}</li></ol>
  <button class="btn primary block" data-act="mbi-pick">📂 ${L('फ़ाइल चुनें', 'Choose file')}</button></div>
  <p class="sub" style="margin:0">${L('MB ऐप में कुछ नहीं बदलता। सामान-रेट, ग्राहक-उधारी, ऑर्डर, सप्लायर का बाकी और पॉइंट आएँगे।', 'Nothing changes in the MB app. Items, customers, credit, orders, supplier balances and points come over.')}</p></main>`;
}

// ---------- ऑनलाइन ऑर्डर की हालत (ग्राहक को दिखती है) ----------
async function webSt(o, st) {
  if (!o || !o.web || !CL.st || !cloud.srvOn() || o.wst === st) return;
  try { const r = await cloud.srv('st', { tok: await cloud.token(), id: o.web, st }); if (r && r.ok) { const cur = S.orders.find((x) => x.id === o.id); if (cur) { await putRec('orders', { ...cur, wst: st }); if (route().name === 'o') render(); } } } catch (e) { logErr('webst', e); }
}
const WST = () => ({ accepted: L('मंज़ूर ✓', 'Accepted ✓'), out: L('रास्ते में 🛵', 'On the way 🛵'), delivered: L('पहुँचा ✓', 'Delivered ✓'), rejected: L('मना', 'Rejected') });

// ---------- 🥛 ऑर्डर के लिए दूध ----------
const hasMilkItems = () => liveItems().some((i) => Number(i.milk) > 0);
function vMilkNeed() {
  const T = todayKey(), days = [0, 1, 2].map((n) => addDays(T, n));
  return `<main class="screen no-tabs" style="gap:.7rem"><div class="row"><a class="icon-btn plain" data-act="back" href="#/orders" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1">🥛 ${L('ऑर्डर के लिए दूध', 'Milk for orders')}</h1></div>
  ${days.map((d) => { const x = milkNeed(S.orders, S.items, d, itemDay); return `<div class="card"><div class="row between"><b>${esc(dayAbs(d))}</b><b class="big" style="font-size:1.4rem">${qtyTxt(x.l)} L</b></div>
    ${x.lines.length ? `<div class="list" style="margin-top:.4rem">${x.lines.map((l) => `<div class="line" style="padding:.35rem .6rem"><span class="grow">${esc(l.name)} · ${qtyTxt(l.qty)} ${esc(l.unit)}</span><span class="num">${qtyTxt(l.L)} L</span></div>`).join('')}</div>` : `<p class="sub" style="margin:.3rem 0 0">${L('इस दिन दूध वाला कोई ऑर्डर नहीं', 'No milk orders this day')}</p>`}
    ${x.unk.length ? `<p class="sub due" style="margin:.4rem 0 0">${L('इनमें दूध की मात्रा नहीं लिखी', 'Milk not set for')}: ${x.unk.map((u) => esc(u.name) + ' ' + qtyTxt(u.qty)).join(', ')} — <a href="#/items">${L('सामान में लिखें', 'set in items')}</a></p>` : ''}</div>`; }).join('')}
  <p class="sub" style="margin:0">${L('हर मिठाई में कितना दूध (लीटर प्रति kg/पीस) “सामान की सूची” में लिखें। रोज़ दोपहर 2 बजे कल और परसों के दूध की याद आती है।', 'Set milk per kg/piece in the item list. A reminder comes daily at 2 pm.')}</p></main>`;
}

// ---------- 🤖 सहायक AI ----------
ASK.hist = [];
function aiCtx() {
  const T = todayKey(), s = summary(S.customers, S.entries), g = dayCash(T, S), m = T.slice(0, 7), R = monthReport(m, S), rs = (p) => Math.round(p / 100);
  const last = []; for (let i = 0; i < 14; i++) { const d = addDays(T, -i), x = dayCash(d, S); if (x.sales || i < 2) last.push([d, rs(x.sales), x.billCount]); }
  return JSON.stringify({
    shop: shopName(), today: T, time: new Date().toTimeString().slice(0, 5), mode: S.set.mode,
    todaySales: { total: rs(g.sales), cash: rs(g.cashSales), upi: rs(g.upiSales), udhar: rs(g.udharSales), bills: g.billCount }, gallaExpected: g.noBase ? null : rs(g.expected),
    month: { m, sales: rs(R.sales) }, last14days: last, topItems: topItems(S.bills, S.items, 10).map((i) => i.name),
    udharTotal: rs(s.lena), customersDue: s.rows.filter((r) => r.bal > 0).sort((a, b) => b.bal - a.bal).slice(0, 40).map((r) => ({ name: r.name, due: rs(r.bal), days: r.dueDays })),
    openOrders: liveOrders().filter((o) => !o.cancel && oState(o) !== 'done').slice(0, 30).map((o) => ({ no: o.no, customer: (cust(o.cid) || {}).name || '', day: o.day, items: o.items.filter((l) => !l.done).map((l) => `${l.name} ${qtyTxt(l.qty)} ${l.unit || ''}`).join(', '), due: rs(oDue(o)) })),
    suppliersDue: S.suppliers.filter((x) => !x.del).map((x) => ({ name: x.name, due: rs(supBal(stxOf(x.id)).bal) })).filter((x) => x.due),
    stock: S.set.mode === 'full' ? liveItems().map((i) => ({ item: i.name, left: stk(i) })).filter((x) => x.left !== null).slice(0, 60) : [],
    milkForOrders: hasMilkItems() ? [1, 2].map((n) => ({ day: addDays(T, n), liters: milkNeed(S.orders, S.items, addDays(T, n), itemDay).l })) : [],
    mem: S.set.aiMem || []
  }).replace(/\b[6-9]\d{9}\b/g, '');
}
async function askAI(q) {
  if (!CL.st || !cloud.srvOn()) { ASK.a = L('AI के लिए पहले Google लॉगिन करें (और → क्लाउड बैकअप)', 'Log in with Google first (More → Cloud backup)'); renderSheet(); return; }
  ASK.busy = true; ASK.q = q; ASK.a = L('🤖 सोच रहा हूँ…', '🤖 Thinking…'); renderSheet();
  try {
    const r = await cloud.srv('ai', { tok: await cloud.token(), q, ctx: aiCtx(), hist: ASK.hist.slice(-6) });
    if (r && r.ok) { ASK.a = r.a; ASK.hist.push({ r: 'u', t: q }, { r: 'a', t: r.a }); speak(r.a.slice(0, 400)); } else ASK.a = srvErr(r && r.error);
  } catch (e) { logErr('ai', e); ASK.a = L('इंटरनेट नहीं मिला — फिर कोशिश करें', 'No internet — try again'); }
  ASK.busy = false; ASK.ai = true; renderSheet();
}

function vMore() {
  const s = S.set;
  const del = [S.customers, S.entries, S.bills, S.expenses, S.suppliers, S.stx].reduce((n, a) => n + a.filter((x) => x.del).length, 0);
  const rowBtn = (act, t, v = '') => `<button class="item" data-act="${act}"><span class="grow" style="font-weight:600">${t}</span><span class="sub">${v}</span></button>`;
  return `<main class="screen"><h1 class="h1">${L('और', 'More')}</h1>
  <div class="card row">${S.brand.logo ? `<img src="${S.brand.logo}" alt="" style="width:3rem;height:3rem;object-fit:contain">` : `<span class="mode-ic" style="background:var(--brand)">${ic('diary', 26, '#F4C46B')}</span>`}<span class="grow"><span class="num" style="display:block;font-weight:700;font-size:1.12rem">${esc(shopName())}</span><span class="sub">${s.shop.phone ? '+91 ' + esc(s.shop.phone) : ''} ${s.shop.vpa ? '· UPI ' + esc(s.shop.vpa) : ''}</span></span><button class="btn small" data-act="shop-edit">${L('बदलें', 'Edit')}</button></div>
  <div class="card"><div style="font-weight:700">${L('ऐप का मोड', 'App mode')}</div><div class="seg three" style="margin-top:.5rem"><button class="${s.mode === 'udhar' ? 'on' : ''}" data-act="set-mode" data-k="udhar">${L('सिर्फ़ उधार', 'Credit only')}</button><button class="${s.mode === 'full' ? 'on' : ''}" data-act="set-mode" data-k="full">${L('पूरी दुकान', 'Full shop')}</button><button class="${s.mode === 'dist' ? 'on' : ''}" data-act="set-mode" data-k="dist">${L('वितरक', 'Distributor')}</button></div>
  <div class="sub" style="margin-top:.5rem">${s.mode === 'udhar' ? L('अभी सिर्फ़ ग्राहक, उधार-जमा और रिमाइंडर दिख रहे हैं। बाकी छिपा है, मिटा नहीं।', 'Showing only customers, credit and reminders. Nothing is deleted.') : L('सब दिख रहा है। बदलने से कोई हिसाब नहीं खोता।', 'Everything is visible. Switching never loses data.')}</div></div>
  ${db.isMemory() || !CL.st ? `<div class="card ${db.isMemory() ? '' : 'got'} row" style="align-items:flex-start">${ic('shield', 22, db.isMemory() ? '#B3261E' : '#14633A')}<div style="font-size:.9rem"><b>${db.isMemory() ? L('डेटा सेव नहीं हो रहा', 'Data is not being saved') : L('सारा हिसाब इस फ़ोन में सुरक्षित', 'All data safe on this phone')}</b><br>${(db.isMemory() ? L('ऐप दोबारा खोलें। ठीक न हो तो बैकअप फ़ाइल बनाकर रखें।', 'Reopen the app. If it persists, make a backup file.') : L('फ़ोन खोने या बदलने पर भी हिसाब बचा रहे, इसके लिए नीचे क्लाउड बैकअप चालू करें।', 'Turn on cloud backup below so data survives a lost or new phone.'))}</div></div>` : ''}
  ${cloudCard()}
  <div class="card row" style="gap:.6rem;background:var(--brand);color:#fff;border-color:var(--brand)"><span style="font-size:1.4rem">🚫</span><span class="grow" style="font-size:.92rem"><b style="display:block">${L('इस ऐप में कभी विज्ञापन नहीं', 'Never any ads in this app')}</b>${L('आपका हिसाब सिर्फ़ आपके फ़ोन और आपके अपने Google खाते में। हम इसे किसी को नहीं बेचते।', 'Your data stays on your phone and your own Google account. We never sell it.')}</span></div>
  ${!S.set.demo && S.customers.length ? `<a class="item card" href="#/remlist" style="margin:0"><span class="grow" style="font-weight:600">📣 ${L('आज के रिमाइंडर', 'Today\'s reminders')}</span><span class="sub">${rlSent().length} ${L('भेजे', 'sent')}</span></a>` : ''}
  ${isDist() ? `<div class="list"><button class="item" data-act="dcat-open"><span class="grow" style="font-weight:600">${L('आप क्या बाँटते हैं', 'What you distribute')}</span><span class="sub">${DCAT_T[S.set.dcat || 'all'][0]()}</span></button><a class="item" href="#/stock"><span class="grow" style="font-weight:600">${L('स्टॉक', 'Stock')}</span></a></div><div class="list"><a class="item" href="#/cos"><span class="grow" style="font-weight:600">${L('कंपनी और सामान', 'Companies & items')}</span><span class="sub">${cosList().length}</span></a><a class="item" href="#/collect"><span class="grow" style="font-weight:600">${L('आज की वसूली', "Today's collection")}</span></a><a class="item" href="#/galla"><span class="grow" style="font-weight:600">${L('गल्ला / नकद', 'Cash')}</span></a></div>` : ''}
  <div class="list"><button class="item" data-act="cat-open"><span class="grow" style="font-weight:600">${L('दुकान की कैटेगरी', 'Shop category')}</span><span class="sub">${esc(S.set.cat ? L(catOf(S.set.cat).hi, catOf(S.set.cat).en) : L('चुनें', 'Choose'))}</span></button><a class="item" href="#/notify"><span class="grow" style="font-weight:600">${L('सूचनाएँ और याद (समय चुनें)', 'Notifications & reminders')}</span><span class="sub">${notifOK() ? L('चालू', 'On') : L('बंद', 'Off')}</span></a><a class="item" href="#/sup"><span class="grow" style="font-weight:600">${L('सप्लायर का हिसाब', 'Suppliers')}</span><span class="sub">${liveSup().length || ''}</span></a></div>
  <div class="list"><a class="item" href="#/online"><span class="grow" style="font-weight:600">🛒 ${isDist() ? L('दुकानों से ऑनलाइन ऑर्डर', 'Online orders from shops') : L('ऑनलाइन दुकान', 'Online shop')}</span>${onl().code ? `<span class="tag ${onl().open !== false ? 'got' : ''}">${onl().open !== false ? L('चालू', 'On') : L('बंद', 'Off')}</span>` : `<span class="tag gold">${L('नया', 'New')}</span>`}</a>${s.mode === 'full' ? `<a class="item" href="#/milk"><span class="grow" style="font-weight:600">🥛 ${L('दूध रजिस्टर', 'Milk register')}</span></a><button class="item" data-act="gst-open"><span class="grow" style="font-weight:600">🧾 ${L('GST बिल', 'GST billing')}</span><span class="sub">${gstOn() ? L('चालू', 'On') : L('बंद', 'Off')}</span></button>` : ''}${s.mode === 'full' ? `<a class="item" href="#/fest"><span class="grow" style="font-weight:600">🎆 ${L('त्योहार की तैयारी', 'Festival prep')}</span><span class="tag gold">💎</span></a>` : ''}<a class="item" href="#/promises"><span class="grow" style="font-weight:600">🤝 ${L('पैसे के वादे', 'Payment promises')}</span><span class="tag gold">💎</span></a>${!S.set.mbDone ? `<a class="item" href="#/mbimport"><span class="grow" style="font-weight:600">📥 ${L('पुराने MB Sweets ऐप से हिसाब लाएँ', 'Import from the old MB Sweets app')}</span>${S.set.mbImported ? `<span class="tag got">✓</span>` : ''}</a>` : ''}${s.mode === 'full' ? `<a class="item" href="#/milkneed"><span class="grow" style="font-weight:600">🥛 ${L('ऑर्डर के लिए दूध', 'Milk for orders')}</span></a>` : ''}<button class="item" data-act="excel-open"><span class="grow" style="font-weight:600">📊 ${L('Excel फ़ाइल (CA के लिए)', 'Excel files (for CA)')}</span></button><button class="item" data-act="pin-open"><span class="grow" style="font-weight:600">🔒 ${L('PIN ताला', 'PIN lock')}</span><span class="sub">${S.set.pin ? L('चालू', 'On') : L('बंद', 'Off')}</span></button><button class="item" data-act="staff-open"><span class="grow" style="font-weight:600">👥 ${L('स्टाफ़ मोड (उसी फ़ोन पर)', 'Staff mode (same phone)')}</span><span class="sub">${L('बंद', 'Off')}</span></button><button class="item" data-act="app-share"><span class="grow" style="font-weight:600">📲 ${L('ऐप दूसरे दुकानदारों को भेजें', 'Share the app with other shops')}</span></button><a class="item" href="#/report"><span class="grow" style="font-weight:600">${ic('doc', 18)} ${L('महीने की रिपोर्ट', 'Monthly report')}</span></a><a class="item" href="#/poster"><span class="grow" style="font-weight:600">${ic('spark', 18)} ${L('WhatsApp स्टेटस पोस्टर / रेट लिस्ट', 'Status poster / rate list')}</span></a>${s.mode === 'full' ? `<a class="item" href="#/stock"><span class="grow" style="font-weight:600">📦 ${L('स्टॉक', 'Stock')}</span>${(() => { const n = liveItems().filter((i) => isLow(i, stk(i))).length; return n ? `<span class="tag due">${n} ${L('कम', 'low')}</span>` : ''; })()}</a><button class="item" data-act="paper"><span class="grow" style="font-weight:600">🖨 ${L('प्रिंटर का पेपर', 'Printer paper')}</span><span class="sub">${S.set.paper === '80' ? '80mm' : '58mm'}</span></button>` : ''}${s.mode === 'full' ? `<button class="item" data-act="loyal-open"><span class="grow" style="font-weight:600">⭐ ${L('ग्राहक पॉइंट (लॉयल्टी)', 'Customer points')}</span><span class="sub">${S.set.loyal && S.set.loyal.on ? L('चालू', 'On') : L('बंद', 'Off')}</span></button>` : ''}<a class="item" href="#/plan"><span class="grow" style="font-weight:600">💎 ${L('प्लान — Pro', 'Plans — Pro')}</span><span class="tag gold">${L('अभी मुफ़्त', 'Free now')}</span></a></div>
  <div class="list"><a class="item" href="#/brand"><span class="grow" style="font-weight:600">${L('दुकान की पहचान: लोगो, सिग्नेचर, बिल डिज़ाइन', 'Shop identity: logo, signature, bill design')}</span>${S.brand.logo ? `<img src="${S.brand.logo}" alt="" style="width:1.8rem;height:1.8rem;object-fit:contain">` : ''}</a>${s.mode === 'full' ? `<a class="item" href="#/items"><span class="grow" style="font-weight:600">${L('सामान की सूची', 'Item list')}</span><span class="sub">${liveItems().length}</span></a>` : ''}</div>
  <div class="list">${rowBtn('dbk-now', L('☁️ Google Drive में बैकअप (रोज़ अपने-आप)', '☁️ Google Drive backup (daily auto)'), S.set.dbkAt ? dateLabel(S.set.dbkAt) + ' ' + new Date(S.set.dbkAt).toTimeString().slice(0, 5) : L('चालू करें', 'Turn on'))}${S.set.dbk ? rowBtn('dbk-list', L('📥 Google Drive से वापस लाएँ', '📥 Restore from Google Drive')) : ''}${rowBtn('ext-imp', L('📥 OkCredit / Khatabook / Vyapar से ग्राहक लाओ (PDF / Excel)', '📥 Import customers (PDF / Excel / CSV)'))}${rowBtn('backup', L('बैकअप फ़ाइल बनाएँ', 'Make backup file'))}${rowBtn('restore', L('बैकअप फ़ाइल से वापस लाएँ', 'Restore from backup file'))}${rowBtn('go-trash', L('हटाई गई एंट्री', 'Deleted items'), del || '')}</div>
  <div class="list">${rowBtn('lang', L('भाषा', 'Language'), s.lang === 'en' ? 'English' : 'हिंदी')}${rowBtn('large', L('बड़े अक्षर', 'Large text'), s.large ? L('चालू', 'On') : L('बंद', 'Off'))}${s.demo ? rowBtn('demo-end', L('डेमो हटाकर असली हिसाब शुरू करें', 'Clear demo and start real')) : ''}</div>
  <div class="row" style="justify-content:center;gap:.5rem;opacity:.85"><img src="icons/logo.svg" alt="" style="width:1.6rem;height:1.6rem;border-radius:.4rem"><span class="sub">${L('दुकानदार डायरी', 'Dukandar Diary')} · ${VERSION}</span></div></main>`;
}

function vTrash() {
  const cs = S.customers.filter((c) => c.del);
  const es = S.entries.filter((e) => e.del);
  const bs = S.bills.filter((b) => b.del), xs = S.expenses.filter((x) => x.del), ss = S.suppliers.filter((x) => x.del), ts = S.stx.filter((x) => x.del);
  const items = [...bs.map((b) => ({ t: 'b', id: b.id, title: `${L('बिल', 'Bill')} #${b.no} · ${fmt(b.total)}`, sub: dateLabel(b.at) })), ...xs.map((x) => ({ t: 'x', id: x.id, title: `${L('खर्च', 'Expense')} · ${fmt(x.amt)}${x.note ? ' · ' + x.note : ''}`, sub: dateLabel(x.at) })),
    ...ss.map((x) => ({ t: 's', id: x.id, title: x.name, sub: L('सप्लायर', 'Supplier') })), ...ts.map((x) => ({ t: 't', id: x.id, title: `${(S.suppliers.find((y) => y.id === x.sid) || {}).name || ''} · ${x.kind === 'buy' ? L('माल', 'Goods') : L('दिया', 'Paid')} ${fmt(x.amt)}`, sub: dateLabel(x.at) })),
    ...cs.map((c) => ({ t: 'c', id: c.id, title: c.name, sub: L('ग्राहक', 'Customer') })), ...es.filter((e) => !e.billId || !bs.some((b) => b.id === e.billId)).map((e) => ({ t: 'e', id: e.id, title: `${cust(e.cid)?.name || ''} · ${e.kind === 'udhar' ? L('उधार', 'Credit') : L('जमा', 'Paid')} ${fmt(e.amt)}`, sub: dateLabel(e.at) }))];
  return `<main class="screen no-tabs"><div class="row"><a class="icon-btn plain" data-act="back" href="#/more" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1">${L('हटाई गई एंट्री', 'Deleted items')}</h1></div>
  <p class="muted" style="margin:0">${L('यहाँ से कोई भी एंट्री वापस ला सकते हैं।', 'You can bring any item back from here.')}</p>
  <div class="list">${items.map((x) => `<div class="item"><span class="grow"><span class="name" style="display:block">${esc(x.title)}</span><span class="sub">${esc(x.sub)}</span></span><button class="btn small" data-act="restore-item" data-t="${x.t}" data-id="${esc(x.id)}">${L('वापस लाएँ', 'Restore')}</button></div>`).join('') || `<div class="empty">${L('कुछ नहीं हटाया गया', 'Nothing deleted')}</div>`}</div></main>`;
}

function vSoon(what) {
  const T = {
    bill: [L('बिल बनाओ', 'Billing'), L('सामान खोजकर या बोलकर बिल, नकद/UPI/उधार, WhatsApp पर बिल — अगले हिस्से में आ रहा है।', 'Search or speak items, cash/UPI/credit, bill on WhatsApp — coming in the next part.')],
    galla: [L('गल्ला और दिन बंद', 'Cash & day close'), L('सुबह का गल्ला, नकद बिक्री, छोटे खर्च, गिनकर मिलान और घर खर्च अलग — अगले हिस्से में।', 'Opening cash, sales, small expenses, count and match — coming next.')],
    scan: [L('कॉपी की फ़ोटो से खाता', 'Register photo to khata'), L('कॉपी की फ़ोटो साफ़ करके (सीधा, रोशनी ठीक, ज़ूम) AI नाम-रकम पढ़ेगा; जहाँ शक होगा वहाँ लिखावट का टुकड़ा दिखाकर आपसे जाँच करवाएगा — अगले हिस्से में।', 'Cleans the photo and reads names and amounts; shows doubtful handwriting for you to check — coming next.')]
  }[what] || [L('जल्द आ रहा है', 'Coming soon'), ''];
  return `<main class="screen"><h1 class="h1">${T[0]}</h1><div class="card gold"><span class="tag gold">${L('अगले हिस्से में', 'Coming next')}</span><p style="margin:.5rem 0 0">${T[1]}</p></div><a class="btn" href="${homeRoute()}">${L('वापस', 'Back')}</a></main>`;
}

// ---------- शीट (नीचे से खुलने वाली खिड़की) ----------
function renderSheet() {
  const sh = S.sheet;
  if (!sh) { stopScan(); $sheet.innerHTML = ''; return; }
  let body = '';
  if (sh.type === 'cust') {
    const c = sh.id ? cust(sh.id) : { name: sh.name || '', phone: '' };
    body = `<h2 class="h2">${isDist() ? (sh.id ? L('दुकान बदलें', 'Edit shop') : L('नई दुकान', 'New shop')) : sh.id ? L('ग्राहक बदलें', 'Edit customer') : L('नया ग्राहक', 'New customer')}</h2>
    <form data-form="cust" style="display:flex;flex-direction:column;gap:.8rem">
    <div><label class="lbl" for="cn">${L('नाम', 'Name')} *</label><div class="field"><input id="cn" name="name" required maxlength="40" value="${esc(c.name)}" data-autofocus></div></div>
    <div><label class="lbl" for="cp">${L('मोबाइल नंबर', 'Mobile number')}</label><div class="field"><span class="muted">+91</span><input id="cp" name="phone" inputmode="tel" maxlength="16" value="${esc(c.phone || '')}"></div></div>
    ${isDist() ? `<div><label class="lbl" for="cr">${L('रूट / इलाका', 'Route / area')}</label><div class="field"><input id="cr" name="route" maxlength="30" list="routes" value="${esc(c.route || '')}" placeholder="${L('जैसे: स्टेशन रोड', 'e.g. Station Road')}"></div><datalist id="routes">${[...new Set(live(S.customers).map((x) => x.route).filter(Boolean))].map((x) => `<option value="${esc(x)}">`).join('')}</datalist></div>
    ${isDist() ? `<div><label class="lbl" for="clim">${L('उधार की सीमा (ज़रूरी नहीं)', 'Credit limit (optional)')}</label><div class="field"><span class="muted">₹</span><input id="clim" name="lim" inputmode="decimal" maxlength="9" value="${c.lim ? esc(String(c.lim / 100)) : ''}" placeholder="${L('इससे ज़्यादा बाकी हो तो अलर्ट', 'Alert when due goes above this')}"></div></div>` : ''}
    ${isDist() ? `<div><span class="lbl">${L('दाम का ग्रुप', 'Price group')}</span><div class="seg units">${[['', L('सामान्य', 'Normal')], ...PGROUPS.map(([k, h, e]) => [k, L(h, e)])].map(([k, t]) => `<label><input type="radio" name="pg" value="${k}" ${(c.pg || '') === k ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div><div class="sub" style="margin-top:.3rem">${L('ग्रुप का दाम सामान में भरें। ख़ाली हो तो सामान्य दाम लगेगा।', 'Set group rates on each item. If blank, the normal rate is used.')}</div></div>
    ${Object.keys(c.pr || {}).length ? `<details><summary class="lbl" style="cursor:pointer">${L('इस दुकान के अपने दाम', 'This shop\'s own rates')} (${Object.keys(c.pr).length})</summary><div class="list" style="margin-top:.4rem">${Object.entries(c.pr).map(([iid, r]) => { const it = S.items.find((x) => x.id === iid); return it ? `<div class="line"><span class="grow">${esc(it.name)}</span><b class="num">${esc(rateTxt(r, it.unit, it.per || 1))}</b></div>` : ''; }).join('')}</div><label class="row" style="gap:.5rem;margin-top:.5rem"><input type="checkbox" name="prclr" value="1" style="width:1.2rem;height:1.2rem"><span>${L('ये सब हटाएँ (फिर ग्रुप या सामान्य दाम लगेगा)', 'Remove all (group or normal rate will apply)')}</span></label></details>` : ''}` : ''}
    <div><span class="lbl">${L('पैसा कब देती है?', 'Pays how often?')}</span><div class="seg units">${['day', 'week', 'month'].map((k) => `<label><input type="radio" name="cycle" value="${k}" ${(c.cycle || 'day') === k ? 'checked' : ''}><span>${cycleTxt(k)}</span></label>`).join('')}</div></div>` : ''}
    ${isDist() ? '' : `<div class="grid2"><div><label class="lbl" for="cb">🎂 ${L('जन्मदिन', 'Birthday')}</label><div class="field"><input id="cb" name="bday" type="date" value="${c.bday ? '2000-' + esc(c.bday) : ''}" style="border:0;background:none;font:inherit;flex:1;min-width:0"></div></div><div><label class="lbl" for="ca">💐 ${L('सालगिरह', 'Anniversary')}</label><div class="field"><input id="ca" name="anniv" type="date" value="${c.anniv ? '2000-' + esc(c.anniv) : ''}" style="border:0;background:none;font:inherit;flex:1;min-width:0"></div></div></div>`}
    ${sh.id ? '' : `<div><label class="lbl" for="co">${L('पुराना बाकी (अगर है)', 'Old balance (if any)')}</label><div class="field"><span class="muted">₹</span><input id="co" name="old" inputmode="decimal" maxlength="9" placeholder="0"></div></div>`}
    <p class="due" data-err style="margin:0;font-weight:600"></p>
    <button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button>
    ${sh.id ? `<button class="btn block" type="button" data-act="cust-del" style="color:var(--due)">${L('ग्राहक हटाएँ', 'Delete customer')}</button>` : ''}</form>`;
  } else if (sh.type === 'entry' && S.entries.find((x) => x.id === sh.id).drow) {
    const e = S.entries.find((x) => x.id === sh.id);
    body = `<h2 class="h2">${e.kind === 'udhar' ? L('माल', 'Goods') : L('जमा', 'Payment')} · ${fmt(e.amt)}</h2><div class="sub">${dateLabel(e.at)} · ${esc(e.note || '')}</div><p style="margin:0">${L('यह एंट्री डिलीवरी से बनी है — डिलीवरी में जाकर बदलें।', 'This entry comes from a delivery. Change it there.')}</p><button class="btn primary block" data-act="dlv-open" data-id="${esc(e.drow)}">${L('डिलीवरी देखें', 'View delivery')}</button>`;
  } else if (sh.type === 'entry' && S.entries.find((x) => x.id === sh.id).orderId) {
    const e = S.entries.find((x) => x.id === sh.id);
    body = `<h2 class="h2">${L('उधार', 'Credit')} · ${fmt(e.amt)}</h2><div class="sub">${dateLabel(e.at)} · ${esc(e.note || '')}</div><p style="margin:0">${L('यह एंट्री ऑर्डर से बनी है। ऑर्डर में जाकर ही बदलें।', 'This entry comes from an order. Change it from the order.')}</p><a class="btn primary block" href="#/o/${esc(e.orderId)}" data-act="sheet-go">${L('ऑर्डर देखें', 'View order')}</a>`;
  } else if (sh.type === 'entry' && S.entries.find((x) => x.id === sh.id).billId) {
    const e = S.entries.find((x) => x.id === sh.id);
    body = `<h2 class="h2">${L('उधार', 'Credit')} · ${fmt(e.amt)}</h2><div class="sub">${dateLabel(e.at)} · ${esc(e.note || '')}</div>
    <p style="margin:0">${L('यह एंट्री बिल से बनी है। बदलना हो तो बिल रद्द करके नया बिल बनाएँ, ताकि बिल और खाता हमेशा एक जैसे रहें।', 'This entry comes from a bill. To change it, cancel the bill and make a new one.')}</p>
    <button class="btn primary block" data-act="bill-open" data-id="${esc(e.billId)}">${L('बिल देखें', 'View bill')}</button>`;
  } else if (sh.type === 'entry') {
    const e = S.entries.find((x) => x.id === sh.id);
    body = `<h2 class="h2">${e.kind === 'udhar' ? L('उधार', 'Credit') : L('जमा', 'Payment')} · ${fmt(e.amt)}</h2><div class="sub">${dateLabel(e.at)}${e.note ? ' · ' + esc(e.note) : ''}</div>${attBtn(e.att)}
    <form data-form="entry-edit" style="display:flex;flex-direction:column;gap:.8rem">
    <div><label class="lbl" for="ea">${L('रकम', 'Amount')}</label><div class="field"><span class="muted">₹</span><input id="ea" name="amt" inputmode="decimal" maxlength="40" value="${esc((e.amt / 100).toString())}">${calcBtn('ea')}</div></div>
    <div><label class="lbl" for="en">${L('सामान / नोट', 'Items / note')}</label><div class="field"><input id="en" name="note" maxlength="80" value="${esc(e.note || '')}"></div></div>
    ${e.kind === 'jama' && !e.open && !e.ret ? `<div class="seg units">${PM3.map(([k, t]) => `<label><input type="radio" name="mode" value="${k}" ${(e.mode || 'cash') === k ? 'checked' : ''}><span>${t()}</span></label>`).join('')}</div>` : ''}
    ${e.edits ? `<div class="sub">${L('पहले', 'Before')}: ${e.edits.map((x) => fmt(x.amt)).join(' → ')}</div>` : ''}
    <p class="due" data-err style="margin:0;font-weight:600"></p>
    <div class="grid2"><button class="btn" type="button" data-act="entry-del" style="color:var(--due)">${L('मिटाएँ', 'Delete')}</button><button class="btn primary" type="submit">${L('बदलाव सेव', 'Save change')}</button></div><button class="btn block" type="button" data-act="ent-rcpt">🧾 ${L('रसीद की फ़ोटो भेजें', 'Send receipt image')}</button></form>`;
  } else if (sh.type === 'shop') {
    const s = S.set.shop;
    body = `<h2 class="h2">${L('दुकान की जानकारी', 'Shop details')}</h2><form data-form="shop" style="display:flex;flex-direction:column;gap:.8rem">
    <div><label class="lbl" for="hn">${L('दुकान का नाम', 'Shop name')} *</label><div class="field"><input id="hn" name="name" required maxlength="40" value="${esc(s.name)}"></div></div>
    <div><label class="lbl" for="ho">${L('मालिक का नाम', 'Owner name')}</label><div class="field"><input id="ho" name="owner" maxlength="40" value="${esc(s.owner)}"></div></div>
    <div><label class="lbl" for="hp">${L('मोबाइल नंबर', 'Mobile')}</label><div class="field"><span class="muted">+91</span><input id="hp" name="phone" inputmode="tel" maxlength="16" value="${esc(s.phone)}"></div></div>
    <div><label class="lbl" for="ha">${L('पता (बिल पर छपेगा)', 'Address (printed on bills)')}</label><div class="field"><input id="ha" name="addr" maxlength="90" value="${esc(s.addr || '')}"></div></div>
    ${catOf(S.set.cat).food ? `<div><label class="lbl" for="hf">${L('FSSAI नंबर (बिल पर छपेगा)', 'FSSAI number (printed on bills)')}</label><div class="field"><input id="hf" name="fssai" inputmode="numeric" maxlength="14" value="${esc(s.fssai || '')}"></div></div>` : ''}
    <div><label class="lbl" for="hv">${L('UPI ID (रिमाइंडर में जाएगा)', 'UPI ID (sent in reminders)')}</label><div class="field"><input id="hv" name="vpa" maxlength="60" value="${esc(s.vpa)}" placeholder="name@bank"></div></div>
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button></form>`;
  } else if (sh.type === 'bill') {
    const b = S.bills.find((x) => x.id === sh.id), c = b.cid && cust(b.cid);
    body = `<h2 class="h2">${sh.fresh ? L('बिल सेव हो गया ✓', 'Bill saved ✓') : L('बिल', 'Bill') + ' #' + b.no}</h2><div class="sub">#${b.no} · ${dateLabel(b.at)} · ${payName(b.pay)}${c ? ' · ' + esc(c.name) : ''}</div>
    <div class="list" style="max-height:40vh;overflow:auto">${b.lines.map((l) => `<div class="line"><span class="grow"><span class="name" style="display:block">${esc(l.name)}</span>${lineRow(l)}</span><b class="num">${fmt(lineAmt(l))}</b></div>`).join('')}</div>
    <div class="row between"><b>${L('कुल', 'Total')}</b><b class="big">${fmt(b.total)}</b></div>
    <div class="grid2"><button class="btn primary" data-act="bill-photo">${ic('doc', 20)} ${L('बिल की फ़ोटो', 'Bill image')}</button><button class="btn" data-act="bill-wa">${ic('wa', 20)} ${L('WhatsApp संदेश', 'WhatsApp text')}</button></div>
    ${b.pay !== 'cash' && !b.del ? `<button class="btn block" data-act="show-qr" data-amt="${b.total}" data-note="Bill ${b.no}">${ic('upi', 20)} ${L('UPI QR दिखाएँ', 'Show UPI QR')}</button>` : ''}
    <div class="row" style="justify-content:center;gap:.3rem"><button class="btn small plain" data-act="bill-print">🖨 ${L('प्रिंट', 'Print')}</button>${prn.btOk() ? `<button class="btn small plain" data-act="bill-bt">🔵 ${L('ब्लूटूथ', 'Bluetooth')}</button>` : ''}<button class="btn small plain" data-act="bill-share">${L('संदेश कॉपी / शेयर करें', 'Copy / share text')}</button></div>
    ${sh.fresh ? `<button class="btn block" data-act="sheet-close" style="border-color:var(--ink);color:var(--ink)">${L('अगला बिल', 'Next bill')}</button>` : ''}
    ${b.del ? '' : `<button class="btn block" data-act="bill-del" style="color:var(--due)">${L('बिल रद्द करें', 'Cancel bill')}</button>`}`;
  } else if (sh.type === 'line') {
    const l = C().lines[sh.i];
    body = `<h2 class="h2">${esc(l.name)}</h2><form data-form="line" style="display:flex;flex-direction:column;gap:.8rem">
    <div class="grid2"><div><label class="lbl" for="lq">${L('मात्रा', 'Quantity')}${l.unit ? ' (' + esc(l.unit) + ')' : ''}</label><div class="field"><input id="lq" name="qty" inputmode="decimal" maxlength="7" value="${esc(qtyTxt(l.qty))}" data-autofocus></div></div>
    <div><label class="lbl" for="lr">${L('दाम', 'Price')}${l.unit ? ' / ' + ((l.per || 1) === 100 ? '100 ' : '') + esc(l.unit) : ''}</label><div class="field"><span class="muted">₹</span><input id="lr" name="rate" inputmode="decimal" maxlength="9" value="${esc(String(l.rate / 100))}"></div></div></div>
    ${route().name === 'onew' ? `<div><label class="lbl" for="ldt">${L('अलग तारीख़ पर चाहिए? (ज़रूरी नहीं)', 'Needed on a different date? (optional)')}</label><div class="field"><input id="ldt" type="date" name="date" value="${esc(l.date || '')}"></div></div>` : ''}
    <p class="due" data-err style="margin:0;font-weight:600"></p>
    <div class="grid2"><button class="btn" type="button" data-act="line-del" style="color:var(--due)">${L('हटाएँ', 'Remove')}</button><button class="btn primary" type="submit">${L('ठीक है', 'OK')}</button></div></form>`;
  } else if (sh.type === 'item') {
    const it = sh.id ? S.items.find((x) => x.id === sh.id) : { name: sh.name || '', rate: 0, unit: sh.unit || 'पीस', co: sh.co };
    body = `<h2 class="h2">${sh.id ? L('सामान बदलें', 'Edit item') : L('नया सामान', 'New item')}</h2><form data-form="item" style="display:flex;flex-direction:column;gap:.8rem">
    <div><label class="lbl" for="in">${L('नाम', 'Name')} *</label><div class="field"><input id="in" name="name" required maxlength="40" value="${esc(it.name)}" ${sh.id ? '' : 'data-autofocus'}></div></div>
    <div><span class="lbl">${L('यूनिट', 'Unit')}</span><div class="seg units">${[...new Set([...unitsFor(S.set.cat), it.unit])].map((u) => `<label><input type="radio" name="unit" value="${esc(u)}" data-in="unit" ${u === it.unit ? 'checked' : ''}><span>${esc(u)}</span></label>`).join('')}</div></div>
    ${isDist() ? `<div><span class="lbl">${L('कंपनी', 'Company')}</span><div class="seg units">${[...cosList(), { id: '', name: L('अन्य', 'Other') }].map((c) => `<label><input type="radio" name="co" value="${esc(c.id)}" ${(it.co ?? sh.co ?? '') === c.id ? 'checked' : ''}><span>${esc(c.name)}</span></label>`).join('')}</div></div>
    <div><span class="lbl">${L('पैकिंग', 'Packing')}</span><div class="seg units">${[['', L('हर पीस / लीटर', 'Per piece / litre')], ['crate', L('कैरेट', 'Crate')], ['packet', L('पैकेट', 'Packet')]].map(([k, t]) => `<label><input type="radio" name="pk" value="${k}" ${(it.pp > 0 ? it.pk || 'crate' : '') === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></div>
    <div><label class="lbl" for="ipp">${L('1 कैरेट / पैकेट में कितना? (यूनिट के हिसाब से)', 'How much per crate / packet? (in the unit)')}</label><div class="field"><input id="ipp" name="pp" inputmode="decimal" maxlength="5" value="${it.pp || ''}" placeholder="${L('दूध: 12 लीटर · दही 200g: 12 पीस', 'Milk: 12 L · Curd 200g: 12 pcs')}"></div><div class="sub" style="margin-top:.3rem">${L('कैरेट वाला दूध लीटर में: 1 कैरेट = 12 लीटर (ख़ाली छोड़ें तो अपने-आप 12)।', 'Crate milk in litres: 1 crate = 12 L (left blank → 12).')}</div></div>` : ''}
    ${isDist() ? (() => { const pools = liveItems().filter((x) => isPool(x) && x.id !== it.id), dc = dcOf(it), open = dc === 'paneer' || it.gp || it.pool; return `<div><span class="lbl">${L('किस तरह का सामान', 'Item type')}</span><div class="seg units">${[['dairy', L('दूध-डेयरी', 'Dairy')], ['paneer', L('पनीर', 'Paneer')], ['other', L('अन्य / बाज़ार', 'Other / market')]].map(([k, t]) => `<label><input type="radio" name="dc" value="${k}" ${dc === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></div>
    <details ${open ? 'open' : ''}><summary class="lbl" style="cursor:pointer">${L('स्टॉक गिनें (चालू / बंद)', 'Track stock (on / off)')}</summary><div style="display:flex;flex-direction:column;gap:.6rem;margin-top:.5rem">
    <label class="row" style="gap:.5rem;align-items:flex-start"><input type="checkbox" name="gp" value="1" ${it.gp ? 'checked' : ''} style="width:1.2rem;height:1.2rem;margin-top:.15rem"><span>${L('इस सामान का स्टॉक गिनें (kg, लीटर या पीस, जो यूनिट ऊपर चुनी है)। इसके पैकेट भी इसी से घटेंगे।', 'Track this item\'s stock (in the unit chosen above). Its packets are taken from it.')}</span></label>
    <div><label class="lbl" for="ig">${L('या: यह पैकेट है, 1 पीस = कितने ग्राम', 'Or: this is a packet, 1 piece = how many grams')}</label><div class="field"><input id="ig" name="g" inputmode="numeric" maxlength="5" value="${it.g || ''}" placeholder="${L('जैसे 200 या 500', 'e.g. 200 or 500')}"></div></div>
    ${pools.length ? `<div><label class="lbl" for="ipool">${L('पैकेट किस स्टॉक से घटे', 'Packet comes out of')}</label><select id="ipool" name="pool" class="field" style="width:100%">${pools.map((x) => `<option value="${esc(x.id)}" ${(it.pool || pools[0].id) === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>` : `<p class="sub" style="margin:0">${L('पैकेट के लिए पहले खुले पनीर का सामान बनाएँ (यूनिट kg, ऊपर का डिब्बा चालू)।', 'For packets, first add the loose paneer item (unit kg, box above ticked).')}</p>`}
    </div></details>`; })() : ''}
    <div><label class="lbl" for="ir" data-ratelbl>${rateLbl(it.unit)}</label><div class="field"><span class="muted">₹</span><input id="ir" name="rate" inputmode="decimal" maxlength="9" value="${it.rate ? esc(String(it.rate / 100)) : ''}" ${sh.id || !sh.name ? '' : 'data-autofocus'}></div></div>
    ${isDist() ? `<details ${it.gr && Object.keys(it.gr).length ? 'open' : ''}><summary class="lbl" style="cursor:pointer">${L('ग्रुप के हिसाब से दाम (ज़रूरी नहीं)', 'Rates by group (optional)')}</summary><div class="grid2" style="margin-top:.5rem">${PGROUPS.map(([k, h, e]) => `<div><label class="lbl" for="igr_${k}">${L(h, e)}</label><div class="field"><span class="muted">₹</span><input id="igr_${k}" name="gr_${k}" inputmode="decimal" maxlength="9" value="${it.gr && Number.isFinite(it.gr[k]) ? esc(String(it.gr[k] / 100)) : ''}" placeholder="${L('सामान्य', 'Normal')}"></div></div>`).join('')}</div></details>
    <div><label class="lbl" for="icost">${L('ख़रीद दाम (मुनाफ़े के लिए, ज़रूरी नहीं)', 'Buy price (for profit, optional)')}</label><div class="field"><span class="muted">₹</span><input id="icost" name="cost" inputmode="decimal" maxlength="9" value="${it.cost ? esc(String(it.cost / 100)) : ''}" placeholder="${L('ख़ाली छोड़ें तो मुनाफ़ा नहीं दिखेगा', 'Leave blank: no profit shown')}"></div></div>` : ''}
    ${S.set.mode === 'full' ? `<div class="grid2"><div><label class="lbl" for="icost">${L('ख़रीद दाम (मुनाफ़े के लिए)', 'Buy price (for profit)')}</label><div class="field"><span class="muted">₹</span><input id="icost" name="cost" inputmode="decimal" maxlength="9" value="${it.cost ? esc(String(it.cost / 100)) : ''}" placeholder="${L('ज़रूरी नहीं', 'Optional')}"></div></div>
    <div><label class="lbl" for="ilow">${L('कम स्टॉक की सीमा', 'Low-stock limit')}</label><div class="field"><input id="ilow" name="low" inputmode="decimal" maxlength="6" value="${it.low || ''}" placeholder="${L('जैसे 5', 'e.g. 5')}"></div></div></div>
    ${['sweets', 'dairy', 'bakery'].includes(S.set.cat) || it.milk !== undefined ? `<div><label class="lbl" for="imilk">🥛 ${L('1 यूनिट में कितना दूध (लीटर) — ऑर्डर के दूध वाले हिसाब के लिए', 'Milk per unit (litres) — for order milk planning')}</label><div class="field"><input id="imilk" name="milk" inputmode="decimal" maxlength="5" value="${it.milk ?? ''}" placeholder="${L('जैसे रसगुल्ला 1 kg = 2', 'e.g. 2')}"></div></div>` : ''}
    ${gstOn() ? `<div><span class="lbl">GST %</span><div class="seg units">${GST_RATES.map((g) => `<label><input type="radio" name="gst" value="${g}" ${Number(it.gst || 0) === g ? 'checked' : ''}><span>${g}%</span></label>`).join('')}</div></div>
    <div><label class="lbl" for="ihsn">HSN ${L('कोड (ज़रूरी नहीं)', 'code (optional)')}</label><div class="field"><input id="ihsn" name="hsn" inputmode="numeric" maxlength="8" value="${esc(it.hsn || '')}"></div></div>` : ''}
    <div><label class="lbl" for="ibc">${L('बारकोड (ज़रूरी नहीं)', 'Barcode (optional)')}</label><div class="row" style="gap:.5rem"><div class="field grow"><input id="ibc" name="bc" inputmode="numeric" maxlength="40" value="${esc(sh.bc || it.bc || '')}"></div>${canScan() ? `<button class="btn small" type="button" data-act="scan-bc" aria-label="${L('बारकोड स्कैन करें', 'Scan barcode')}">${ic('cam', 20)}</button>` : ''}</div></div>` : ''}
    <p class="due" data-err style="margin:0;font-weight:600"></p>
    ${!sh.id && sh.from !== 'bill' ? `<div class="grid2"><button class="btn" type="submit" data-next="1">${L('सेव, अगला जोड़ें', 'Save & add next')}</button><button class="btn primary" type="submit">${L('सेव करें', 'Save')}</button></div>` : `<button class="btn primary block" type="submit">${sh.from === 'bill' ? L('सेव करके बिल में जोड़ें', 'Save and add to bill') : L('सेव करें', 'Save')}</button>`}
    ${sh.id ? `<button class="btn block" type="button" data-act="item-del" style="color:var(--due)">${L('सामान हटाएँ', 'Delete item')}</button>` : ''}</form>`;
  } else if (sh.type === 'qsale') {
    const q = sh.id ? ((S.days.find((x) => x.id === sh.key) || {}).qs || []).find((x) => x.id === sh.id) || {} : {};
    body = `<h2 class="h2">💰 ${sh.id ? L('बिक्री बदलें', 'Edit sale') : L('बिक्री लिखो', 'Add sale')}</h2>
    <form data-form="qsale" style="display:flex;flex-direction:column;gap:.7rem">
    <div><label class="lbl" for="qa">${L('कितने की बिक्री?', 'Sale amount?')}</label><div class="field"><span class="muted">₹</span><input id="qa" name="amt" inputmode="decimal" maxlength="40" value="${q.amt ? esc(String(q.amt / 100)) : ''}" data-autofocus>${calcBtn('qa')}</div></div>
    <div><span class="lbl">${L('पैसा कहाँ गया?', 'Where did the money go?')}</span><div class="seg units">${PM3.map(([k, t]) => `<label><input type="radio" name="mode" value="${k}" ${(q.mode || 'cash') === k ? 'checked' : ''}><span>${t()}</span></label>`).join('')}</div></div>
    <div><label class="lbl" for="qn">${L('नोट (ज़रूरी नहीं)', 'Note (optional)')}</label><div class="field"><input id="qn" name="note" maxlength="40" value="${esc(q.note || '')}" placeholder="${L('जैसे: सुबह की बिक्री', 'e.g. morning sales')}"></div></div>
    <p class="due" data-err style="margin:0;font-weight:600"></p>
    <button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button>${sh.id ? `<button type="button" class="btn block due" data-act="qs-del">${L('हटाएँ', 'Delete')}</button>` : ''}</form>`;
  } else if (sh.type === 'supPick') {
    body = `<h2 class="h2">${sh.k === 'buy' ? '🚚 ' + L('किसका माल आया?', 'Goods from whom?') : '💸 ' + L('किसको पैसा दिया?', 'Paid to whom?')}</h2><div class="list">${S.suppliers.filter((x) => !x.del).map((x) => { const b = stxOf(x.id).filter((t) => !t.del).reduce((a, t) => a + (t.kind === 'buy' ? t.amt : -t.amt), 0); return `<button class="item" data-act="sup-pick" data-id="${esc(x.id)}" data-k="${sh.k}"><span class="grow" style="font-weight:600">${esc(x.name)}</span><span class="${b > 0 ? 'due' : 'sub'}">${b > 0 ? L('बाकी', 'Due') + ' ' + fmt(b) : '✓'}</span></button>`; }).join('')}</div><a class="btn block" href="#/sup" style="margin-top:.4rem">+ ${L('नया सप्लायर', 'New supplier')}</a>`;
  } else if (sh.type === 'fixed') {
    const F = [...(S.set.fixed || []), {}, {}, {}].slice(0, Math.max(4, (S.set.fixed || []).length + 1));
    body = `<h2 class="h2">📌 ${L('पक्के खर्च और बजट', 'Fixed costs & budget')}</h2><p class="sub" style="margin:0">${L('हर महीने के पक्के खर्च जो रोज़ के खर्च में नहीं लिखते (किराया, तनख़्वाह, बिजली बिल…)', 'Monthly fixed costs you do not enter daily (rent, salary, power bill…)')}</p>
    <form data-form="fixed" style="display:flex;flex-direction:column;gap:.5rem">${F.map((x, i) => `<div class="grid2"><div class="field"><input name="n_${i}" maxlength="30" value="${esc(x.n || '')}" placeholder="${L('जैसे: किराया', 'e.g. rent')}"></div><div class="field"><span class="muted">₹</span><input name="a_${i}" inputmode="decimal" maxlength="9" value="${x.a ? esc(String(x.a / 100)) : ''}"></div></div>`).join('')}
    <div><label class="lbl" for="bdg">${L('महीने के खर्च का बजट (ज़रूरी नहीं)', 'Monthly expense budget (optional)')}</label><div class="field"><span class="muted">₹</span><input id="bdg" name="budget" inputmode="decimal" maxlength="9" value="${S.set.budget ? esc(String(S.set.budget / 100)) : ''}"></div></div>
    <button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button></form>`;
  } else if (sh.type === 'dbk') {
    body = `<h2 class="h2">${L('Google Drive के बैकअप', 'Google Drive backups')}</h2><p class="sub" style="margin:0">${L('रोज़ वाला 40 दिन, हर महीने की 1 तारीख़ वाला हमेशा', 'Daily kept 40 days; 1st of month forever')}</p><div class="list">${sh.list.map((f) => `<button class="item" data-act="dbk-get" data-id="${esc(f.id)}" data-n="${esc(f.name)}"><span class="grow" style="font-weight:600">${esc(String(f.name).slice(3, 13))}</span><span class="sub">${Number(f.n) || 0} ${L('रिकॉर्ड', 'records')} · ${Math.round((Number(f.size) || 0) / 1024)} KB</span></button>`).join('') || `<div class="empty">${L('अभी कोई बैकअप नहीं', 'No backups yet')}</div>`}</div>`;
  } else if (sh.type === 'exp') {
    const x = sh.id ? S.expenses.find((e) => e.id === sh.id) : { amt: 0, note: '', kind: sh.k };
    const XT = { home: [L('घर के लिए निकाला', 'Taken for home'), L('जैसे: घर का राशन', 'e.g. groceries')], shop: [L('दुकान का खर्च', 'Shop expense'), L('जैसे: चाय, भाड़ा, पल्लेदारी', 'e.g. tea, transport')],
      'up-in': [L('ऊपर वाले गल्ले में डाला', 'Put into kept-aside cash'), L('जैसे: बैंक से निकालकर रखा', 'e.g. withdrawn from bank')], 'up-out': [L('ऊपर वाले गल्ले से निकाला', 'Took from kept-aside cash'), L('जैसे: बैंक में जमा, सप्लायर को दिया', 'e.g. bank deposit, supplier')] }[x.kind || 'shop'];
    body = `<h2 class="h2">${XT[0]}</h2><form data-form="exp" style="display:flex;flex-direction:column;gap:.8rem">
    <div><label class="lbl" for="xa">${L('रकम', 'Amount')} *</label><div class="field"><span class="muted">₹</span><input id="xa" name="amt" inputmode="decimal" maxlength="40" value="${x.amt ? esc(String(x.amt / 100)) : ''}" data-autofocus>${calcBtn('xa')}</div></div>
    <div><label class="lbl" for="xn">${L('किस लिए', 'For what')}</label><div class="field"><input id="xn" name="note" maxlength="60" value="${esc(x.note)}" placeholder="${XT[1]}"></div></div>
    ${['shop', 'home'].includes(x.kind) ? `<div class="row" style="gap:.35rem;flex-wrap:wrap">${(x.kind === 'home' ? XCH : XCS).map((c) => `<button type="button" class="chip" data-act="xn-chip" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <div><span class="lbl">${L('पैसा कहाँ से दिया?', 'Paid from?')}</span><div class="seg units">${[['galla', L('गल्ले से', 'Drawer')], ['upper', L('🔝 ऊपर से', 'Kept-aside')], ['upi', L('ऑनलाइन', 'Online')]].map(([k, t]) => `<label><input type="radio" name="from" value="${k}" ${k === (x.from || (xs() ? 'upper' : 'galla')) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></div>` : ''}
    <p class="due" data-err style="margin:0;font-weight:600"></p>
    ${sh.id ? `<div class="grid2"><button class="btn" type="button" data-act="exp-del" style="color:var(--due)">${L('मिटाएँ', 'Delete')}</button><button class="btn primary" type="submit">${L('सेव करें', 'Save')}</button></div>` : `<button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button>`}</form>`;
  } else if (sh.type === 'olump') {
    const c = cust(sh.id), os = dueOrders(S.orders, sh.id), tot = os.reduce((t, o) => t + oDue(o), 0);
    body = `<h2 class="h2">💰 ${L('एक साथ जमा', 'Pay together')}${c ? ' · ' + esc(c.name) : ''}</h2><p class="sub" style="margin:0">${L(`${os.length} ऑर्डर पर कुल ${fmt(tot)} बाकी है। जितना पैसा मिला, वो सबसे पुराने ऑर्डर से शुरू करके अपने-आप बँट जाएगा।`, `${fmt(tot)} due on ${os.length} orders. The money is split starting from the oldest order.`)}</p>
    <div class="list">${os.map((o) => `<div class="line" style="padding:.4rem .8rem"><span class="grow">#${o.no} · ${esc(dayAbs(o.day))}</span><b class="due">${fmt(oDue(o))}</b></div>`).join('')}</div>
    <form data-form="olump" style="display:flex;flex-direction:column;gap:.8rem">
    <div><label class="lbl" for="lpa">${L('कितना पैसा मिला', 'Amount received')} *</label><div class="field"><span class="muted">₹</span><input id="lpa" name="amt" inputmode="decimal" maxlength="40" value="${esc(amtStr(tot))}" data-autofocus>${calcBtn('lpa')}</div><span class="sub">${L('कम मिला हो तो रकम बदल दें', 'Change it if you got less')}</span></div>
    <div class="seg units">${PM3.map(([k, t]) => `<label><input type="radio" name="mode" value="${k}" ${k === ordMode0() ? 'checked' : ''}><span>${t()}</span></label>`).join('')}</div>
    <div class="grid2"><div><label class="lbl" for="lpd">${L('तारीख़', 'Date')}</label><div class="field"><input id="lpd" type="date" name="date" value="${todayStr()}" max="${todayStr()}"></div></div>
    <div><label class="lbl" for="lpn">${L('नोट', 'Note')}</label><div class="field"><input id="lpn" name="note" maxlength="60" placeholder="${L('ज़रूरी नहीं', 'Optional')}"></div></div></div>
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button></form>`;
  } else if (sh.type === 'ecalc') {
    body = `<h2 class="h2">🧮 ${L('कैलकुलेटर', 'Calculator')}</h2><form data-form="ecalc" style="display:flex;flex-direction:column;gap:.7rem">
    <div><div class="field"><span class="muted">₹</span><input id="ecx" name="amt" inputmode="decimal" maxlength="40" value="${esc(sh.v || '')}" placeholder="${L('जैसे 120+80+45', 'e.g. 120+80+45')}" data-autofocus>${calcBtn('ecx')}</div></div>
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">✓ ${L('रकम डालें', 'Use this amount')}</button></form>`;
  } else if (sh.type === 'opening') {
    const g = dayCash(sh.key, S);
    body = `<h2 class="h2">${L('सुबह गल्ले में कितना था?', 'Opening cash in drawer?')}</h2><p class="sub" style="margin:0">${L('पिछले दिन बंद करने पर अपने-आप भरता है। अलग हो तो यहाँ ठीक करें।', 'Filled from last day close. Correct it here if different.')}</p>
    <form data-form="opening" style="display:flex;flex-direction:column;gap:.8rem"><div><div class="field"><span class="muted">₹</span><input id="oa" name="amt" inputmode="decimal" maxlength="40" value="${esc(String(g.opening / 100))}" data-autofocus>${calcBtn('oa')}</div></div>
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button></form>`;
  } else if (sh.type === 'billimg') {
    body = `<div class="row between"><h2 class="h2">${sh.eid ? L('रसीद', 'Receipt') : sh.qamt ? L('QR की फ़ोटो', 'QR image') : sh.rcid ? L('रिमाइंडर की फ़ोटो', 'Reminder image') : sh.did ? L('डिलीवरी बिल की फ़ोटो', 'Delivery bill image') : sh.cid ? L('खाते की फ़ोटो', 'Account image') : sh.oid ? L('ऑर्डर की फ़ोटो', 'Order image') : sh.id ? L('बिल की फ़ोटो', 'Bill image') : L('नमूना बिल', 'Sample bill')}</h2><button class="icon-btn plain" data-act="sheet-close" aria-label="${L('बंद करें', 'Close')}">✕</button></div>
    <div class="theme-grid small">${Object.keys(BILL_THEMES).map(swatch).join('')}</div>
    <div class="bill-prev"><img id="billprev" alt="${L('बिल', 'Bill')}"></div>
    ${sh.cid ? `<button class="btn small plain" data-act="stmt-share" style="align-self:center">${L('टेक्स्ट में भेजें', 'Send as text')}</button>` : ''}
    ${(sh.did || sh.rcid) && !S.set.shop.vpa ? `<p class="sub" style="margin:0;text-align:center">${L('फ़ोटो पर QR के लिए सेटिंग में अपनी UPI ID भरें।', 'Add your UPI ID in settings to show a QR on the image.')}</p>` : ''}
    ${sh.cap ? `<div class="card sand" style="margin:0"><div class="sub" style="font-weight:700">${L('फ़ोटो के साथ यह संदेश जाएगा', 'This message goes with the photo')}</div><div style="font-size:.9rem;white-space:pre-line">${esc(sh.cap)}</div></div><p class="sub" style="margin:0;text-align:center">${L('भेजें दबाकर WhatsApp चुनें, फिर ग्राहक की चैट चुनें।', 'Tap Send, pick WhatsApp, then pick the customer chat.')}</p>` : ''}
    ${(() => { const sc = sh.cap && sheetCust(sh); return sc && sc.phone ? `<button class="btn primary block" data-act="billimg-chat" style="background:#25A162;border-color:#25A162">${ic('wa', 20)} ${L(`सीधे ${sc.name.split(' ')[0]} की चैट में भेजें`, `Send in ${sc.name.split(' ')[0]}'s chat`)}</button><p class="sub" style="margin:0;text-align:center">${NATIVE ? L('फ़ोटो और संदेश दोनों सीधे उनकी चैट में जाएँगे, बस Send दबाएँ', 'Image and message go straight into their chat, just tap Send') : L('चैट खुलेगी, संदेश लिखा मिलेगा; फ़ोटो कॉपी रहेगी, कीबोर्ड के क्लिपबोर्ड से चिपकाकर भेजें', 'Chat opens with the message; the image is copied, paste it from the keyboard clipboard')}</p>` : ''; })()}
    ${sh.eid ? `<button class="btn ${sh.cap && (sheetCust(sh) || {}).phone ? '' : 'primary'} block" data-act="billimg-send" style="${sh.cap && (sheetCust(sh) || {}).phone ? '' : 'background:#25A162;border-color:#25A162'}">${ic('wa', 20)} ${sh.cap && (sheetCust(sh) || {}).phone ? L('फ़ोटो + संदेश एक साथ (WhatsApp में चैट चुनें)', 'Image + message together (pick the chat)') : L('WhatsApp पर रसीद भेजें', 'Send receipt on WhatsApp')}</button><button class="btn block" data-act="sheet-close">${L('बाद में', 'Later')}</button><div class="row between" style="padding:0 .2rem"><span style="font-weight:600;color:#3D4352">${L('हर एंट्री के बाद रसीद पूछें', 'Offer a receipt after each entry')}</span><button class="toggle ${S.set.rcpt !== false ? 'on' : ''}" data-act="rcpt-toggle" aria-pressed="${S.set.rcpt !== false}" aria-label="${L('रसीद पूछें', 'Offer receipt')}"></button></div>` : sh.id || sh.oid || sh.cid || sh.did || sh.rcid || sh.qamt ? `<button class="btn ${sh.cap && (sheetCust(sh) || {}).phone ? '' : 'primary'} block" data-act="billimg-send">${ic('wa', 20)} ${sh.cap && (sheetCust(sh) || {}).phone ? L('फ़ोटो + संदेश एक साथ (WhatsApp में चैट चुनें)', 'Image + message together (pick the chat)') : L('भेजें — WhatsApp या कोई भी ऐप', 'Send — WhatsApp or any app')}</button>` : `<a class="btn block" href="#/brand" data-act="sheet-go">${L('लोगो / सिग्नेचर बदलें', 'Change logo / signature')}</a>`}`;
  } else if (sh.type === 'co') {
    const c = sh.id ? cosList().find((x) => x.id === sh.id) : { name: '', pack: 'crate', phone: '' };
    body = `<h2 class="h2">${sh.id ? L('कंपनी बदलें', 'Edit company') : L('नई कंपनी', 'New company')}</h2><form data-form="co" style="display:flex;flex-direction:column;gap:.8rem">
    <div><label class="lbl" for="con">${L('कंपनी का नाम', 'Company name')} *</label><div class="field"><input id="con" name="name" maxlength="30" value="${esc(c.name)}" placeholder="${L('जैसे: राज फ्रेश', 'e.g. Raj Fresh')}" data-autofocus></div></div>
    <div><span class="lbl">${L('माल किसमें आता है?', 'Goods come in?')}</span><div class="seg units"><label><input type="radio" name="pack" value="crate" ${c.pack === 'crate' ? 'checked' : ''}><span>${L('कैरेट (लौटता है)', 'Crates (returned)')}</span></label><label><input type="radio" name="pack" value="bag" ${c.pack === 'bag' ? 'checked' : ''}><span>${L('पन्नी / खुला — लीटर में', 'Bags / loose — litres')}</span></label></div></div>
    <div><label class="lbl" for="cop">${L('ऑर्डर भेजने का WhatsApp नंबर', 'WhatsApp number for orders')}</label><div class="field"><span class="muted">+91</span><input id="cop" name="phone" inputmode="tel" maxlength="16" value="${esc(c.phone || '')}"></div></div>
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button></form>`;
  } else if (sh.type === 'dsp') {
    body = `<h2 class="h2">⭐ ${L('ख़ास सामान', 'Special item')} · ${esc((cust(sh.cid) || {}).name || '')}</h2><p class="sub" style="margin:0">${L('इसी दिन, इसी दुकान के लिए — जैसे खोआ, मटर, क्रीम। सूची का सामान चुनें तो उसका दाम अपने-आप आएगा।', 'For this shop on this day — e.g. khoya, peas, cream. Pick a listed item to fill its rate.')}</p>
    <form data-form="dsp" style="display:flex;flex-direction:column;gap:.8rem"><div><label class="lbl" for="spn">${L('क्या', 'What')} *</label><div class="field"><input id="spn" name="name" maxlength="40" list="spitems" data-autofocus data-in="spn"></div><datalist id="spitems">${liveItems().map((i) => `<option value="${esc(i.name)}">`).join('')}</datalist></div>
    <div class="grid2"><div><label class="lbl" for="spq">${L('मात्रा', 'Qty')} *</label><div class="field"><input id="spq" name="qty" inputmode="decimal" maxlength="7"></div></div><div><label class="lbl" for="spr">${L('दाम (एक का)', 'Rate (each)')} *</label><div class="field"><span class="muted">₹</span><input id="spr" name="rate" inputmode="decimal" maxlength="9"></div></div></div>
    <div class="seg units">${UNIT_LIST.map((u, i) => `<label><input type="radio" name="unit" value="${u}" ${i === 0 ? 'checked' : ''}><span>${u}</span></label>`).join('')}</div>
    <label class="row" style="gap:.5rem;align-items:flex-start"><input type="checkbox" name="save" value="1" style="width:1.2rem;height:1.2rem;margin-top:.15rem"><span>${L('सामान की सूची में भी सेव करें (आगे हर बार चुन सकें)', 'Also save to item list (pick it next time)')}</span></label>
    <label class="row" style="gap:.5rem;align-items:flex-start"><input type="checkbox" name="trk" value="1" style="width:1.2rem;height:1.2rem;margin-top:.15rem"><span>${L('इसका स्टॉक भी गिनें (सूची में सेव होने पर)', 'Also track its stock (when saved to list)')}</span></label>
    <div><label class="lbl" for="spc">${L('ख़रीद दाम (ज़रूरी नहीं)', 'Buy price (optional)')}</label><div class="field"><span class="muted">₹</span><input id="spc" name="cost" inputmode="decimal" maxlength="9" placeholder="${L('मुनाफ़ा देखने के लिए', 'To see profit')}"></div></div>
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('जोड़ें', 'Add')}</button></form>`;
  } else if (sh.type === 'dco') {
    const day = sh.day, c = cosList().find((x) => x.id === sh.id), t = coTotals(S.drows.filter((x) => x.day === day), S.items.filter((i) => !i.del), cosList())[c.id];
    body = `<div class="row between"><h2 class="h2">${esc(c.name)} · ${esc(dayAbs(day))}</h2><button class="icon-btn plain" data-act="sheet-close" aria-label="${L('बंद करें', 'Close')}">✕</button></div>
    <div class="list">${t.items.map((i) => `<div class="line"><span class="grow">${esc(i.name)}</span><b class="num" style="text-align:right">${esc(itemOrderTxt(i))}</b></div>`).join('') || `<div class="empty">${L('अभी किसी दुकान का ऑर्डर नहीं', 'No orders yet')}</div>`}</div>
    ${coSum(t) ? `<div class="sumrow"><b>${L('कुल', 'Total')}</b><b>${coSum(t)}</b></div>` : ''}
    ${t.items.length ? `<button class="btn primary block" data-act="dco-send">${ic('wa', 20)} ${L('कंपनी को WhatsApp पर भेजें', 'Send to company on WhatsApp')}</button>` : ''}`;
  } else if (sh.type === 'dlv') {
    const row = S.drows.find((x) => x.id === sh.id), sc = cust(row.cid), lines = rowLines(row, S.items, sc), dl = row.dlv;
    const P0 = payOf(dl), bal = account(entriesOf(sc.id).filter((e) => !dl || (e.id !== dl.eid && !P0.eids.includes(e.id)))).bal;
    const pk = packsFor(row, S.items), crates = cosList().filter((c) => c.pack === 'crate' || pk[c.id] !== undefined || (dl && dl.cr && dl.cr[c.id]));
    body = `<div class="row between"><h2 class="h2">${esc(sc.name)}</h2><span class="sub">${esc(dayAbs(row.day))}</span></div>
    <form data-form="dlv" style="display:flex;flex-direction:column;gap:.7rem"><div class="list">${lines.map((l, i) => `<div class="line" style="padding:.4rem .8rem;gap:.4rem"><span class="grow">${l.sp ? '⭐ ' : ''}${esc(l.name)}<span class="sub" style="display:block">${esc(rateTxt(l.rate, l.unit, l.per || 1))}</span></span><input class="qty-in" name="l${i}" type="number" inputmode="decimal" min="0" step="any" value="${qn(l.qty)}" data-in="dlvq" aria-label="${esc(l.name)} ${L('मात्रा', 'qty')}"><label class="field" style="width:5.6rem;padding:0 .4rem;flex:none"><span class="muted">₹</span><input name="r${i}" inputmode="decimal" maxlength="9" value="${esc(String(l.rate / 100))}" data-in="dlvq" aria-label="${esc(l.name)} ${L('दाम', 'rate')}" style="width:100%"></label></div>`).join('')}</div>
    ${lines.some((l) => l.iid) ? `<label class="row" style="gap:.5rem;align-items:flex-start"><input type="checkbox" name="rem" value="1" checked style="width:1.2rem;height:1.2rem;margin-top:.15rem"><span class="sub">${L('बदला हुआ दाम इस दुकान के लिए याद रखें', 'Remember changed rates for this shop')}</span></label>` : ''}
    <div class="sumrow"><span>${L('आज का माल', "Today's goods")}</span><b data-dlvgross>${fmt(lines.reduce((t, l) => t + lineAmt(l), 0))}</b></div>
    <div class="grid2" style="align-items:center"><label class="lbl" for="ddisc" style="margin:0">${L('छूट', 'Discount')}</label><div class="field"><span class="muted">₹</span><input id="ddisc" name="disc" inputmode="decimal" maxlength="9" value="${dl && dl.disc ? esc(String(dl.disc / 100)) : ''}" placeholder="0" data-in="dlvq"></div></div>
    <div class="sumrow"><b>${L('आज का बिल', "Today's bill")}</b><b data-dlvamt>${fmt(Math.max(0, lines.reduce((t, l) => t + lineAmt(l), 0) - ((dl && dl.disc) || 0)))}</b></div>
    <div class="sumrow"><span>${L('पुराना बाकी', 'Old balance')}</span><b class="${bal > 0 ? 'due' : ''}" data-dlvold="${bal}">${fmt(bal)}</b></div>
    ${P0.upiPend ? `<div class="card gold" style="margin:0;padding:.7rem .9rem"><b>UPI ${fmt(P0.upiPend)} ${L('की जाँच बाकी है', 'not yet checked')}</b><div class="sub">${L('अपने UPI ऐप या बैंक में देखें। पैसा आ गया हो तो नीचे टिक करके सेव करें, तभी बाकी घटेगा।', 'Check your UPI app or bank. If it arrived, tick below and save; only then the balance goes down.')}</div></div>` : ''}
    <div class="grid2"><div><label class="lbl" for="dpc">${L('नकद मिला', 'Cash received')}</label><div class="field"><span class="muted">₹</span><input id="dpc" name="pc" inputmode="decimal" maxlength="40" value="${P0.cash ? esc(String(P0.cash / 100)) : ''}" placeholder="0" data-in="dlvq">${calcBtn('dpc')}</div><button type="button" class="chip" data-act="dlv-full" style="font-weight:700;margin-top:.35rem">💯 ${L('पूरा बाकी', 'Full due')}</button></div>
    <div><label class="lbl" for="dpu">${L('UPI से मिला', 'UPI received')}</label><div class="field"><span class="muted">₹</span><input id="dpu" name="pu" inputmode="decimal" maxlength="40" value="${P0.upi ? esc(String(P0.upi.amt / 100)) : ''}" placeholder="0" data-in="dlvq">${calcBtn('dpu')}</div></div></div>
    <label class="row" style="gap:.5rem;align-items:flex-start"><input type="checkbox" name="uok" value="1" data-in="dlvq" ${P0.upiOk ? 'checked' : ''} style="width:1.2rem;height:1.2rem;margin-top:.15rem"><span class="sub">${L('UPI का पैसा मेरे UPI ऐप / बैंक में आ गया, मैंने देख लिया। (टिक न हो तो "जाँच बाकी" रहेगा और बाकी नहीं घटेगा)', 'UPI money has arrived, I checked my UPI app / bank. (If not ticked, it stays "to check" and the balance does not go down)')}</span></label>
    ${sc.lim > 0 ? `<div class="sub" style="margin:0">${L('उधार सीमा', 'Credit limit')}: ${fmt(sc.lim)}${bal > sc.lim ? ' · <b class="due">' + L('पहले से सीमा से ज़्यादा', 'already over limit') + '</b>' : ''}</div>` : ''}
    <div class="sumrow"><b>${L('इसके बाद कुल बाकी', 'Balance after this')}</b><b data-dlvrest>${fmt(bal + Math.max(0, lines.reduce((t, l) => t + lineAmt(l), 0) - ((dl && dl.disc) || 0)) - P0.got)}</b></div>
    ${crates.map((c) => { const x = (dl && dl.cr && dl.cr[c.id]) || { out: pk[c.id] || 0, in: 0 }; return `<div class="grid2"><div><label class="lbl" for="co_${esc(c.id)}">${esc(c.name)} ${L('कैरेट दिए', 'crates given')}</label><div class="field"><input id="co_${esc(c.id)}" name="out_${esc(c.id)}" inputmode="numeric" maxlength="3" value="${x.out || ''}" placeholder="0"></div></div><div><label class="lbl" for="ci_${esc(c.id)}">${L('ख़ाली लौटे', 'Empty returned')}</label><div class="field"><input id="ci_${esc(c.id)}" name="in_${esc(c.id)}" inputmode="numeric" maxlength="3" value="${x.in || ''}" placeholder="0"></div></div></div>`; }).join('')}
    <p class="due" data-err style="margin:0;font-weight:600"></p>
    <button class="btn primary block" type="submit">${dl ? L('बदलाव सेव करें', 'Save changes') : L('दिया ✓ — सेव करें', 'Delivered ✓ — save')}</button>
    ${dl ? `<button class="btn block" type="button" data-act="dlv-wa">${ic('wa', 20)} ${L('दुकान को बिल भेजें (टेक्स्ट)', 'Send bill to shop (text)')}</button><button class="btn block" type="button" data-act="dlv-img">${L('बिल की फ़ोटो, QR के साथ', 'Bill image with QR')}</button>` : ''}</form>`;
  } else if (sh.type === 'scan') {
    body = `<div class="row between"><h2 class="h2">${L('बारकोड स्कैन करें', 'Scan barcode')}</h2><button class="icon-btn plain" data-act="sheet-close" aria-label="${L('बंद करें', 'Close')}">✕</button></div>
    <div style="position:relative;border-radius:16px;overflow:hidden;background:#000;aspect-ratio:4/3"><video id="scanv" playsinline muted style="width:100%;height:100%;object-fit:cover"></video><div style="position:absolute;left:12%;right:12%;top:40%;height:20%;border:3px solid #F4C46B;border-radius:12px;box-shadow:0 0 0 999px rgba(0,0,0,.25)"></div></div>
    <p data-scanmsg style="margin:0;text-align:center;font-weight:700">${sh.mode === 'item' ? L('पैकेट का बारकोड कैमरे के सामने रखें', 'Hold the barcode in front of the camera') : L('एक-एक करके पैकेट दिखाएँ — हर बार बिल में जुड़ेगा', 'Show packets one by one — each is added')}</p>
    <button class="btn primary block" data-act="sheet-close">${L('हो गया', 'Done')}</button>`;
  } else if (sh.type === 'stkin' || sh.type === 'stkset') {
    const it = S.items.find((x) => x.id === sh.id), cur = stk(it), inn = sh.type === 'stkin';
    body = `<h2 class="h2">${inn ? L('माल आया', 'Stock in') : L('स्टॉक गिनें', 'Count stock')} · ${esc(it.name)}</h2>${cur !== null ? `<div class="sub">${L('अभी', 'Now')}: ${qtyTxt(cur)} ${esc(it.unit)}</div>` : ''}
    <form data-form="${sh.type}" style="display:flex;flex-direction:column;gap:.8rem"><div><label class="lbl" for="kq">${inn ? L('कितना आया', 'How much came') : L('अभी कितना है (गिनकर)', 'How much now (counted)')} (${esc(it.unit)}) *</label><div class="field"><input id="kq" name="qty" inputmode="decimal" maxlength="8" data-autofocus></div></div>
    ${inn ? `<div class="field"><input name="note" maxlength="50" placeholder="${L('नोट: सप्लायर/बिल नं. (ज़रूरी नहीं)', 'Note: supplier / bill no. (optional)')}"></div>` : ''}
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button></form>`;
  } else if (sh.type === 'poster') {
    body = `<div class="row between"><h2 class="h2">${L('स्टेटस पोस्टर', 'Status poster')}</h2><button class="icon-btn plain" data-act="sheet-close" aria-label="${L('बंद करें', 'Close')}">✕</button></div>
    <div class="bill-prev" style="max-height:58vh"><img id="posterprev" alt="${L('पोस्टर', 'Poster')}" ${POSTER ? `src="${POSTER.url}"` : ''}></div>
    <button class="btn primary block" data-act="pk-send">${ic('wa', 20)} ${L('भेजें — WhatsApp स्टेटस या ग्रुप', 'Send — WhatsApp status or group')}</button>`;
  } else if (sh.type === 'loyal') {
    const y = loyal();
    body = `<h2 class="h2">⭐ ${L('ग्राहक पॉइंट', 'Customer points')}</h2><p class="sub" style="margin:0">${L('बिल में ग्राहक चुनने पर हर ख़रीद पर पॉइंट मिलते हैं — ग्राहक बार-बार आपकी दुकान आता है।', 'Customers earn points on every bill — they keep coming back.')}</p>
    <form data-form="loyal" style="display:flex;flex-direction:column;gap:.8rem"><div class="seg units"><label><input type="radio" name="on" value="1" ${y.on ? 'checked' : ''}><span>${L('चालू', 'On')}</span></label><label><input type="radio" name="on" value="" ${y.on ? '' : 'checked'}><span>${L('बंद', 'Off')}</span></label></div>
    <div class="grid2"><div><label class="lbl" for="lp">${L('हर कितने ₹ पर 1 पॉइंट', '₹ per 1 point')}</label><div class="field"><span class="muted">₹</span><input id="lp" name="per" inputmode="numeric" maxlength="5" value="${y.per}"></div></div>
    <div><label class="lbl" for="lv">${L('1 पॉइंट = कितने ₹ की छूट', '1 point = ₹ off')}</label><div class="field"><span class="muted">₹</span><input id="lv" name="val" inputmode="decimal" maxlength="5" value="${y.val}"></div></div></div>
    <div><label class="lbl" for="lm">${L('कम से कम कितने पॉइंट पर छूट', 'Minimum points to redeem')}</label><div class="field"><input id="lm" name="min" inputmode="numeric" maxlength="5" value="${y.min}"></div></div>
    <p class="sub" style="margin:0">${L(`जैसे: ₹${y.per} पर 1 पॉइंट, ${y.min} पॉइंट = ₹${y.min * y.val} की छूट।`, `e.g. 1 point per ₹${y.per}; ${y.min} points = ₹${y.min * y.val} off.`)}</p>
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button></form>`;
  } else if (sh.type === 'qr') {
    body = `<div class="row between"><h2 class="h2">${L('स्कैन करके पैसे भेजें', 'Scan to pay')}</h2><button class="icon-btn plain" data-act="sheet-close" aria-label="${L('बंद करें', 'Close')}">✕</button></div>
    <div class="qr-big">${qrSvg(upiFor(sh.amt, sh.note))}</div>
    <div style="text-align:center"><div class="big">${fmt(sh.amt)}</div><div class="sub">${esc(shopName())} · UPI: ${esc(S.set.shop.vpa)}</div><div class="sub">PhonePe · Google Pay · Paytm · BHIM</div></div>
    <button class="btn block" data-act="qr-share">${ic('wa', 20)} ${L('QR फ़ोटो भेजें', 'Send QR image')}</button>`;
  } else if (sh.type === 'opay') {
    const o = S.orders.find((x) => x.id === sh.id), due = oDue(o);
    body = `<h2 class="h2">${L('ऑर्डर', 'Order')} #${o.no} · ${L('पैसा लिया', 'Payment')}</h2><form data-form="opay" style="display:flex;flex-direction:column;gap:.8rem">
    <div><label class="lbl" for="pa">${L('रकम', 'Amount')} *</label><div class="field"><span class="muted">₹</span><input id="pa" name="amt" inputmode="decimal" maxlength="40" value="${due > 0 ? esc(String(due / 100)) : ''}" data-autofocus>${calcBtn('pa')}</div>${fullChip('pa', due)}</div>${lumpBtn(o.cid)}
    <div class="seg units">${PM3.map(([k, t]) => `<label><input type="radio" name="mode" value="${k}" ${k === ordMode0() ? 'checked' : ''}><span>${t()}</span></label>`).join('')}</div>
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button></form>`;
  } else if (sh.type === 'ocancel') {
    const o = S.orders.find((x) => x.id === sh.id), cashPaid = (o.pays || []).filter((p) => p.mode !== 'khata').reduce((t, p) => t + p.amt, 0);
    body = `<h2 class="h2">${L('ऑर्डर', 'Order')} #${o.no} ${L('रद्द करें?', 'cancel?')}</h2>${cashPaid > 0 ? `<p style="margin:0">${L('इस ऑर्डर पर', 'This order has')} ${fmt(cashPaid)} ${L('जमा है। क्या पैसा लौटाया?', 'paid. Did you return it?')}</p>
    <button class="btn due block" data-act="ocancel-yes" data-r="1">${L('रद्द करें — पैसा नकद लौटाया', 'Cancel — refunded in cash')}</button><button class="btn block" data-act="ocancel-yes" data-r="0">${L('रद्द करें — पैसा नहीं लौटाया', 'Cancel — not refunded')}</button>`
      : `<p style="margin:0">${L('ऑर्डर "रद्द" दिखेगा, मिटेगा नहीं।', 'The order will show as cancelled; nothing is deleted.')}</p><button class="btn due block" data-act="ocancel-yes" data-r="0">${L('हाँ, रद्द करें', 'Yes, cancel')}</button>`}
    <button class="btn plain block" data-act="sheet-close">${L('रहने दें', 'Keep order')}</button>`;
  } else if (sh.type === 'sup') {
    const x = sh.id ? S.suppliers.find((y) => y.id === sh.id) : { name: '', phone: '' };
    body = `<h2 class="h2">${sh.id ? L('सप्लायर बदलें', 'Edit supplier') : L('नया सप्लायर', 'New supplier')}</h2><form data-form="sup" style="display:flex;flex-direction:column;gap:.8rem">
    <div><label class="lbl" for="sn2">${L('नाम / एजेंसी', 'Name / agency')} *</label><div class="field"><input id="sn2" name="name" maxlength="40" value="${esc(x.name)}" data-autofocus></div></div>
    <div><label class="lbl" for="sp2">${L('मोबाइल नंबर', 'Mobile')}</label><div class="field"><span class="muted">+91</span><input id="sp2" name="phone" inputmode="tel" maxlength="16" value="${esc(x.phone || '')}"></div></div>
    <div><label class="lbl" for="sd2">${L('वितरक का ऑनलाइन कोड (ज़रूरी नहीं)', 'Distributor online code (optional)')}</label><div class="field"><input id="sd2" name="dcode" maxlength="6" autocapitalize="off" value="${esc(x.dcode || '')}" placeholder="${L('जैसे abc234', 'e.g. abc234')}"></div></div>
    ${sh.id ? '' : `<div><label class="lbl" for="so2">${L('पुराना देना बाकी (अगर है)', 'Old balance to pay (if any)')}</label><div class="field"><span class="muted">₹</span><input id="so2" name="old" inputmode="decimal" maxlength="10" placeholder="0"></div></div>`}
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button>
    ${sh.id ? `<button class="btn block" type="button" data-act="sup-del" style="color:var(--due)">${L('सप्लायर हटाएँ', 'Delete supplier')}</button>` : ''}</form>`;
  } else if (sh.type === 'stx') {
    const buy = sh.k === 'buy', sp0 = S.suppliers.find((y) => y.id === (sh.sid || route().id)) || {}, sitems = buy ? sp0.items || [] : [];
    body = `<h2 class="h2">${buy ? L('माल आया', 'Goods came') : L('पैसा दिया', 'Paid')}${sp0.name ? ' · ' + esc(sp0.name) : ''}</h2><form data-form="stx" style="display:flex;flex-direction:column;gap:.8rem">
    ${sitems.length ? `<div class="list">${sitems.map((i) => `<div class="line" style="padding:.4rem .8rem"><span class="grow" style="min-width:0">${esc(i.name)}<span class="sub" style="display:block">${fmt(i.rate)}/${esc(i.unit)}${i.cr ? ` · 1 ${L('कैरेट', 'crate')} = ${i.cr}` : ''}</span></span>
      ${i.cr ? `<input class="qty-in" name="c_${esc(i.id)}" type="number" inputmode="numeric" min="0" placeholder="${L('कैरेट', 'Crates')}" data-in="sq" aria-label="${esc(i.name)} ${L('कैरेट', 'crates')}">` : ''}<input class="qty-in" name="q_${esc(i.id)}" type="number" inputmode="decimal" min="0" step="any" placeholder="${i.cr ? L('खुला', 'Loose') : esc(i.unit)}" data-in="sq" aria-label="${esc(i.name)}"></div>`).join('')}</div>
    <div class="sumrow"><b>${L('रकम (अपने-आप)', 'Amount (auto)')}</b><b data-stot>₹0</b></div>` : ''}
    <div class="grid2"><div><label class="lbl" for="ta">${sitems.length ? L('या सीधे रकम', 'Or amount') : L('रकम', 'Amount')} *</label><div class="field"><span class="muted">₹</span><input id="ta" name="amt" inputmode="decimal" maxlength="40" ${sitems.length ? '' : 'data-autofocus'}>${calcBtn('ta')}</div>${buy || !sp0.id ? '' : fullChip('ta', supBal(stxOf(sp0.id)).bal)}</div>
    <div><label class="lbl" for="tdt">${L('तारीख़', 'Date')}</label><div class="field"><input id="tdt" type="date" name="date" value="${todayStr()}" max="${todayStr()}"></div></div></div>
    <div><label class="lbl" for="tn">${buy ? L('क्या माल / बिल नं.', 'Goods / bill no.') : L('नोट', 'Note')}</label><div class="field"><input id="tn" name="note" maxlength="60"></div></div>
    ${buy ? `<div><label class="lbl" for="tdue">${ic('bell', 14)} ${L('कब तक देना है? (ज़रूरी नहीं — याद आएगी)', 'Pay by? (optional — you get a reminder)')}</label><div class="field"><input id="tdue" type="date" name="due" min="${todayStr()}"></div></div>` : ''}
    ${`<div><span class="lbl">${buy ? L('पैसा?', 'Payment?') : L('पैसा कहाँ से दिया?', 'Paid from?')}</span><div class="seg units" style="flex-wrap:wrap">${[...(buy ? [['later', L('⏳ बाद में', 'Later')]] : []), ['galla', L('गल्ले से', 'Drawer')], ['upper', L('🔝 ऊपर से', 'Kept-aside')], ['upi', L('ऑनलाइन', 'Online')], ['home', L('घर से', 'From home')]].map(([k, t]) => `<label><input type="radio" name="from" value="${k}" ${k === (buy ? 'later' : xs() ? 'upper' : 'galla') ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></div>`}
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button></form>`;
  } else if (sh.type === 'srate') {
    const sup = S.suppliers.find((y) => y.id === route().id), its = sup.items || [], ed = its.find((i) => i.id === sh.edit) || { name: '', unit: 'पैकेट', rate: 0, cr: '' };
    body = `<div class="row between"><h2 class="h2">${L('रेट लिस्ट', 'Rate list')} · ${esc(sup.name)}</h2><button class="icon-btn plain" data-act="sheet-close" aria-label="${L('बंद करें', 'Close')}">✕</button></div>
    ${its.length ? `<div class="list">${its.map((i) => `<div class="item"><button data-act="srate-edit" data-id="${esc(i.id)}" style="all:unset;flex:1;cursor:pointer"><span class="name" style="display:block">${esc(i.name)}</span><span class="sub">${fmt(i.rate)}/${esc(i.unit)}${i.cr ? ` · 1 ${L('कैरेट', 'crate')} = ${i.cr} ${esc(i.unit)}` : ''}</span></button><button class="btn small plain" data-act="srate-del" data-id="${esc(i.id)}" style="color:var(--due)" aria-label="${L('हटाएँ', 'Remove')}">✕</button></div>`).join('')}</div>` : ''}
    <form data-form="sitem" style="display:flex;flex-direction:column;gap:.7rem"><b>${sh.edit ? L('बदलें', 'Edit') : L('नया सामान', 'New item')}</b>
    <div class="field"><input name="name" maxlength="40" value="${esc(ed.name)}" placeholder="${L('जैसे: TM 1 लीटर, दही 15 kg', 'e.g. TM 1 litre')}"></div>
    <div class="seg units">${['पैकेट', 'पीस', 'kg', 'लीटर'].map((u) => `<label><input type="radio" name="unit" value="${u}" ${ed.unit === u ? 'checked' : ''}><span>${u}</span></label>`).join('')}</div>
    <div class="grid2"><div><label class="lbl" for="srr">${L('दाम (एक का)', 'Rate (each)')} *</label><div class="field"><span class="muted">₹</span><input id="srr" name="rate" inputmode="decimal" maxlength="9" value="${ed.rate ? esc(String(ed.rate / 100)) : ''}"></div></div>
    <div><label class="lbl" for="src">${L('1 कैरेट में कितने', 'Per crate')}</label><div class="field"><input id="src" name="cr" inputmode="numeric" maxlength="4" value="${ed.cr || ''}" placeholder="${L('जैसे 12', 'e.g. 12')}"></div></div></div>
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${sh.edit ? L('बदलाव सेव', 'Save') : L('जोड़ें', 'Add')}</button></form>`;
  } else if (sh.type === 'stxview') {
    const t = S.stx.find((x) => x.id === sh.id);
    body = `<h2 class="h2">${t.kind === 'buy' ? L('माल लिया', 'Bought') : L('पैसा दिया', 'Paid')} · ${fmt(t.amt)}</h2><div class="sub">${esc(dateLabel(t.at))}${t.note ? ' · ' + esc(t.note) : ''}</div>${t.lines && t.lines.length ? `<div class="sub">${esc(buyNote(t.lines))}</div>` : ''}${attBtn(t.att)}
    <button class="btn block" data-act="stx-del" style="color:var(--due)">${L('यह एंट्री मिटाएँ', 'Delete this entry')}</button>`;
  } else if (sh.type === 'cat') {
    body = `<h2 class="h2">${L('दुकान की कैटेगरी', 'Shop category')}</h2><form data-form="cat" style="display:flex;flex-direction:column;gap:.8rem">${catPicker(S.set.cat)}<button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button></form>`;
  } else if (sh.type === 'sign') {
    body = `<h2 class="h2">${L('उंगली से साइन करें', 'Sign with your finger')}</h2><canvas id="sigpad" width="900" height="320" aria-label="${L('साइन की जगह', 'Signature pad')}"></canvas>
    <div class="grid2"><button class="btn" data-act="sig-clear">${L('मिटाएँ', 'Clear')}</button><button class="btn primary" data-act="sig-save">${L('सेव करें', 'Save')}</button></div>`;
  } else if (sh.type === 'cashstart') {
    body = `<h2 class="h2">${L('गल्ले का पैसा', 'Cash in hand')}</h2><form data-form="cashstart" style="display:flex;flex-direction:column;gap:.9rem">${cashFields(S.set.cash ? dayCash(todayKey(), S) : null)}<p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button></form>`;
  } else if (sh.type === 'pro') {
    body = `<h2 class="h2">💎 Pro</h2><p style="margin:0"><b>${esc(PRO_FEATURES[sh.f] || '')}</b> ${L('Pro प्लान में है।', 'is a Pro feature.')}</p><p class="sub" style="margin:0">${L('₹99/महीना या ₹999/साल।', '₹99/month or ₹999/year.')}</p><a class="btn primary block" href="#/plan">${L('प्लान देखें', 'See plans')}</a>`;
  } else if (sh.type === 'gst') {
    const g = S.set.gst || {};
    body = `<h2 class="h2">🧾 ${L('GST बिल', 'GST billing')}</h2><form data-form="gst" style="display:flex;flex-direction:column;gap:.8rem">
    <label class="row between" style="gap:.6rem"><span style="font-weight:600">${L('बिल पर GST लगाएँ', 'Charge GST on bills')}</span><input type="checkbox" name="on" ${g.on ? 'checked' : ''} style="width:1.5rem;height:1.5rem"></label>
    <div><label class="lbl" for="gn">GSTIN</label><div class="field"><input id="gn" name="gstin" maxlength="15" autocapitalize="characters" value="${esc(g.gstin || '')}" placeholder="10ABCDE1234F1Z5"></div></div>
    <div><span class="lbl">${L('दाम में GST', 'GST in prices')}</span><div class="seg units"><label><input type="radio" name="incl" value="1" ${g.incl !== false ? 'checked' : ''}><span>${L('शामिल है (MRP)', 'Included (MRP)')}</span></label><label><input type="radio" name="incl" value="0" ${g.incl === false ? 'checked' : ''}><span>${L('ऊपर से जुड़ेगा', 'Added on top')}</span></label></div></div>
    <p class="sub" style="margin:0">${L('हर सामान की GST दर (0/5/18/40%) और HSN “सामान की सूची” में डालें। राज्य के अंदर की बिक्री पर बिल में CGST + SGST आधा-आधा छपेगा। GST की दर अपने CA से पक्की कर लें।', 'Set each item’s GST rate (0/5/18/40%) and HSN in the item list. In-state sales show CGST + SGST. Confirm rates with your CA.')}</p>
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button></form>`;
  } else if (sh.type === 'pin') {
    body = `<h2 class="h2">🔒 ${L('PIN ताला', 'PIN lock')}</h2><p class="sub" style="margin:0">${L('ऐप खोलते समय (और 2 मिनट से ज़्यादा बंद रहने पर) 4 अंक का PIN माँगेगा — कोई और फ़ोन उठाए तो हिसाब न देख सके।', 'Asks for a 4-digit PIN when the app opens or after 2 minutes away.')}</p>
    <form data-form="pin" style="display:flex;flex-direction:column;gap:.8rem"><div><label class="lbl" for="p1">${L('नया PIN (4 अंक)', 'New PIN (4 digits)')}</label><div class="field"><input id="p1" name="p1" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password" data-autofocus></div></div>
    <div><label class="lbl" for="p2">${L('फिर से वही PIN', 'Repeat the PIN')}</label><div class="field"><input id="p2" name="p2" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password"></div></div>
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${S.set.pin ? L('PIN बदलें', 'Change PIN') : L('PIN लगाएँ', 'Set PIN')}</button>
    ${S.set.pin ? `<button class="btn block" type="button" data-act="pin-newcode">🔑 ${hasRec() ? L('नया रिकवरी कोड बनाएँ (पुराना बंद)', 'New recovery code (old one stops)') : L('रिकवरी कोड बनाएँ — PIN भूलने पर काम आएगा', 'Make a recovery code for a forgotten PIN')}</button><button class="btn block" type="button" data-act="pin-off" style="color:var(--due)">${L('PIN हटाएँ', 'Remove PIN')}</button>` : ''}</form>`;
  } else if (sh.type === 'pincode') {
    body = `<h2 class="h2">🔑 ${L('मालिक का रिकवरी कोड', 'Owner recovery code')}</h2>
    <p style="margin:0">${L('PIN भूल जाएँ तो यही कोड ऐप खोलेगा। इसे अभी कागज़ पर लिखकर घर पर रखें।', 'If you forget the PIN, this code opens the app. Write it on paper now and keep it at home.')}</p>
    <div class="card" style="text-align:center;font-size:1.9rem;font-weight:800;letter-spacing:.15em;font-family:monospace" data-code>${esc(sh.code)}</div>
    <p class="due" style="margin:0;font-weight:600">${L('स्टाफ़ को न दिखाएँ, फ़ोन में फ़ोटो या मैसेज न रखें। यह कोड दोबारा नहीं दिखेगा।', 'Do not show staff or keep a photo/message of it on this phone. It will not be shown again.')}</p>
    <button class="btn primary block" data-act="sheet-close">${L('मैंने लिख लिया', 'I wrote it down')}</button>`;
  } else if (sh.type === 'staff') {
    body = `<h2 class="h2">👥 ${L('स्टाफ़ मोड', 'Staff mode')}</h2>
    <p style="margin:0">${L('दुकान पर काम करने वाले को फ़ोन देते समय चालू करें। स्टाफ़ बिक्री, उधार, जमा, बिल और नया ग्राहक लिख सकेगा।', 'Turn on before handing the phone to a helper. Staff can record sales, credit, payments, bills and add customers.')}</p>
    <div class="card" style="background:#FBF7EE"><b>${L('स्टाफ़ को नहीं दिखेगा', 'Hidden from staff')}</b><div class="sub" style="margin-top:.2rem">${L('रिपोर्ट, मुनाफ़ा, गल्ला, एंट्री बदलना या हटाना, सेटिंग, बैकअप, मोड।', 'Reports, profit, cash drawer, editing or deleting entries, settings, backup, mode.')}</div></div>
    <p class="sub" style="margin:0">${L('स्टाफ़ की हर एंट्री पर "स्टाफ़ ने लिखा" आएगा। वापस आने के लिए ऊपर "मालिक" दबाकर अपना PIN डालें।', 'Each staff entry is marked "by staff". To come back, tap "Owner" at the top and enter your PIN.')}</p>
    ${S.set.pin && !hasRec() ? `<p class="due" style="margin:0;font-weight:600">${L('पहले मालिक का रिकवरी कोड बनाएँ, ताकि PIN भूलने पर भी सिर्फ़ आप ही स्टाफ़ मोड खोल सकें।', 'First make an owner recovery code, so only you can leave staff mode if the PIN is forgotten.')}</p><button class="btn primary block" data-act="pin-newcode">🔑 ${L('रिकवरी कोड बनाएँ', 'Make recovery code')}</button>`
      : S.set.pin ? `<button class="btn primary block" data-act="staff-on">${L('स्टाफ़ मोड चालू करें', 'Turn on staff mode')}</button>`
      : `<p class="due" style="margin:0;font-weight:600">${L('पहले मालिक का PIN लगाएँ, ताकि स्टाफ़ बाहर न निकल सके।', 'Set an owner PIN first, so staff cannot leave staff mode.')}</p><button class="btn primary block" data-act="pin-open">🔒 ${L('PIN लगाएँ', 'Set PIN')}</button>`}`;
  } else if (sh.type === 'pinforgot') {
    const rec = hasRec(), gOk = CL.st && !(staffOn() && rec), wait = pinWait();
    body = `<h2 class="h2">${L('PIN भूल गए?', 'Forgot PIN?')}</h2>${wait ? `<p class="due" style="margin:0;font-weight:600">${waitTxt(wait)}</p>` : ''}
    ${rec ? `<form data-form="pinrec" style="display:flex;flex-direction:column;gap:.8rem"><div><label class="lbl" for="prc">${L('मालिक का रिकवरी कोड (जो PIN लगाते समय लिखा था)', 'Owner recovery code (written down when the PIN was set)')}</label><div class="field"><input id="prc" name="code" maxlength="12" autocapitalize="characters" autocomplete="off" placeholder="XXXX-XXXX"></div></div>
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('PIN हटाएँ', 'Remove PIN')}</button></form>${staffOn() ? `<p class="sub" style="margin:0">${L('स्टाफ़ मोड में सिर्फ़ यही कोड चलता है।', 'In staff mode only this code works.')}</p>` : ''}${gOk ? `<p class="sub" style="margin:0;text-align:center">${L('या', 'or')}</p>` : ''}` : ''}
    ${gOk ? `<p style="margin:0">${L('जिस Google खाते से बैकअप चालू है, उससे दोबारा लॉगिन करें — PIN हट जाएगा।', 'Log in again with your backup Google account to remove the PIN.')}</p><button class="btn ${rec ? '' : 'primary'} block" data-act="pin-google">${ic('user', 20)} ${L('Google से लॉगिन', 'Log in with Google')}</button>${rec ? '' : `<p class="sub" style="margin:0;text-align:center">${L('या', 'or')}</p>`}` : ''}
    ${rec || (staffOn() && CL.st) ? '' : `<form data-form="pinphone" style="display:flex;flex-direction:column;gap:.8rem"><div><label class="lbl" for="ppv">${S.set.shop.phone ? L('दुकान का मोबाइल नंबर (जो सेटिंग में है)', 'Shop mobile number (as in settings)') : L('दुकान का पूरा नाम (जैसा सेटिंग में है)', 'Shop name exactly as in settings')}</label><div class="field"><input id="ppv" name="v" ${S.set.shop.phone ? 'inputmode="tel" maxlength="16"' : 'maxlength="60"'}></div></div>
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn block" type="submit">${L('PIN हटाएँ', 'Remove PIN')}</button></form>`}`;
  } else if (sh.type === 'excel') {
    body = `<h2 class="h2">📊 ${L('Excel फ़ाइल (CA के लिए)', 'Excel files (for your CA)')}</h2>
    <label class="field"><span class="muted">${L('महीना', 'Month')}</span><input type="month" id="xm" value="${todayKey().slice(0, 7)}" style="border:0;background:none;font:inherit;flex:1"></label>
    <div class="list"><button class="item" data-act="excel-dl" data-k="bills"><span class="grow name">🧾 ${L('बिल (महीने के)', 'Bills (month)')}</span></button><button class="item" data-act="excel-dl" data-k="gst"><span class="grow name">🏛 ${L('GST सार + बिल-वार', 'GST summary + bill-wise')}</span></button><button class="item" data-act="excel-dl" data-k="khata"><span class="grow name">📒 ${L('उधार खाता (आज तक)', 'Credit ledger (today)')}</span></button><button class="item" data-act="excel-dl" data-k="items"><span class="grow name">📦 ${L('सामान + स्टॉक', 'Items + stock')}</span></button></div>
    <p class="sub" style="margin:0">${L('फ़ाइल Excel, Google Sheets या WPS में खुलती है।', 'Opens in Excel, Google Sheets or WPS.')}</p>`;
  } else if (sh.type === 'kot') {
    body = `<div class="row between"><h2 class="h2">🧾 KOT</h2><button class="icon-btn plain" data-act="sheet-close" aria-label="${L('बंद करें', 'Close')}">✕</button></div><div class="bill-prev" style="max-height:50vh"><img id="kotprev" alt="KOT" src="${KOTIMG ? KOTIMG.url : ''}"></div>
    <div class="grid2">${prn.btOk() ? `<button class="btn primary" data-act="kot-bt">🔵 ${L('प्रिंट', 'Print')}</button>` : ''}<button class="btn" data-act="kot-share">${ic('wa', 20)} ${L('किचन को भेजें', 'Send to kitchen')}</button></div>`;
  } else if (sh.type === 'milkc') {
    const c = sh.id ? cust(sh.id) : null, p = (c && c.milk && planOn(c.milk, todayKey())) || {}, milkItem = liveItems().find((i) => i.unit === 'लीटर');
    body = `<h2 class="h2">🥛 ${c ? esc(c.name) : L('दूध वाला ग्राहक', 'Milk customer')}</h2><form data-form="milkc" style="display:flex;flex-direction:column;gap:.8rem">
    ${c ? '' : `<div><label class="lbl" for="mn">${L('नाम', 'Name')} *</label><div class="field"><input id="mn" name="name" maxlength="40" list="mcl" autocomplete="off" data-autofocus></div><datalist id="mcl">${live(S.customers).filter((x) => !(x.milk && x.milk.on)).map((x) => `<option value="${esc(x.name)}">`).join('')}</datalist></div>
    <div><label class="lbl" for="mp">${L('मोबाइल (ज़रूरी नहीं)', 'Mobile (optional)')}</label><div class="field"><span class="muted">+91</span><input id="mp" name="phone" inputmode="tel" maxlength="16"></div></div>`}
    <div class="grid2"><div><label class="lbl" for="ma">${L('सुबह (लीटर)', 'Morning (L)')}</label><div class="field"><input id="ma" name="am" inputmode="decimal" maxlength="5" value="${p.am ?? 1}"></div></div><div><label class="lbl" for="mpm">${L('शाम (लीटर)', 'Evening (L)')}</label><div class="field"><input id="mpm" name="pm" inputmode="decimal" maxlength="5" value="${p.pm ?? 0}"></div></div></div>
    <div><label class="lbl" for="mr">${L('रेट (₹ प्रति लीटर)', 'Rate (₹ per litre)')} *</label><div class="field"><span class="muted">₹</span><input id="mr" name="rate" inputmode="decimal" maxlength="6" value="${p.rate ? p.rate / 100 : milkItem ? milkItem.rate / 100 : ''}"></div></div>
    ${c ? `<p class="sub" style="margin:0">${L('बदलाव आज से लागू — पहले के दिन पुराने हिसाब से ही रहेंगे।', 'Changes apply from today — earlier days keep the old plan.')}</p>` : ''}
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button>
    ${c ? `<button class="btn block" type="button" data-act="milk-stop" style="color:var(--due)">${L('दूध बंद करें', 'Stop milk')}</button>` : ''}</form>`;
  } else if (sh.type === 'milkday') {
    const c = cust(sh.id), x = milkDay(c.milk, sh.d);
    body = `<h2 class="h2">${esc(c.name)} · ${esc(dayAbs(sh.d))}</h2><form data-form="milkday" style="display:flex;flex-direction:column;gap:.8rem">
    <div class="grid2"><div><label class="lbl" for="da">${L('सुबह (लीटर)', 'Morning (L)')}</label><div class="field"><input id="da" name="am" inputmode="decimal" maxlength="5" value="${x.am}" data-autofocus></div></div><div><label class="lbl" for="dp">${L('शाम (लीटर)', 'Evening (L)')}</label><div class="field"><input id="dp" name="pm" inputmode="decimal" maxlength="5" value="${x.pm}"></div></div></div>
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button>
    ${x.ex ? `<button class="btn block" type="button" data-act="milk-reset" data-id="${esc(c.id)}" data-d="${sh.d}">${L('रोज़ जैसा कर दें', 'Back to usual')}</button>` : ''}</form>`;
  } else if (sh.type === 'promise') {
    const c = cust(sh.id), p = c.promise || {}, bal = account(entriesOf(c.id)).bal;
    body = `<h2 class="h2">🤝 ${esc(c.name)} — ${L('पैसा कब देंगे?', 'When will they pay?')}</h2><form data-form="promise" style="display:flex;flex-direction:column;gap:.8rem">
    <div class="chips">${[[1, L('कल', 'Tomorrow')], [3, L('3 दिन', '3 days')], [7, L('1 हफ़्ता', '1 week')], [30, L('1 महीना', '1 month')]].map(([n, t]) => `<button type="button" class="chip" data-act="promise-d" data-n="${n}">${t}</button>`).join('')}</div>
    <div><label class="lbl" for="pd">${L('तारीख़', 'Date')} *</label><div class="field"><input id="pd" name="day" type="date" min="${todayKey()}" value="${esc(p.day && p.day >= todayKey() ? p.day : addDays(todayKey(), 1))}" style="border:0;background:none;font:inherit;flex:1"></div></div>
    <div><label class="lbl" for="pa">${L('कितना (ज़रूरी नहीं)', 'How much (optional)')}</label><div class="field"><span class="muted">₹</span><input id="pa" name="amt" inputmode="decimal" maxlength="9" value="${p.amt ? p.amt / 100 : bal > 0 ? bal / 100 : ''}"></div></div>
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('वादा सेव करें', 'Save promise')}</button>
    ${c.promise ? `<button class="btn block" type="button" data-act="promise-del" style="color:var(--due)">${L('वादा हटाएँ', 'Remove promise')}</button>` : ''}</form>`;
  } else if (sh.type === 'ask') {
    body = `<div class="row between"><h2 class="h2">🎙 ${L('बोलकर पूछें', 'Ask by voice')}${PRO}</h2><button class="icon-btn plain" data-act="sheet-close" aria-label="${L('बंद करें', 'Close')}">✕</button></div>
    <button class="btn ${ASK.on ? 'due' : 'primary'} block" data-act="ask-mic" style="min-height:3.4rem">${ic('mic', 22, '#fff')} ${ASK.on ? L('सुन रहा हूँ… बोलिए', 'Listening… speak') : L('दबाकर बोलें', 'Tap and speak')}</button>
    <form data-form="ask" class="row" style="gap:.5rem"><div class="field grow"><input name="q" value="${esc(ASK.q)}" placeholder="${L('या लिखें: आज कितना बिका?', 'Or type: sales today?')}" autocomplete="off"></div><button class="btn" type="submit">${L('पूछें', 'Ask')}</button></form>
    ${ASK.a ? `<div class="card gold" style="font-size:1.08rem;font-weight:600;white-space:pre-line" data-ans>${esc(ASK.a)}</div>${!ASK.ai && !ASK.busy && ASK.q ? `<button class="btn small plain" data-act="ask-ai">🤖 ${L('AI से विस्तार से', 'Ask AI for more')}</button>` : ''}` : ''}
    ${(S.set.aiMem || []).length ? `<details><summary class="sub">🧠 ${L('सिखाई बातें', 'Taught notes')} (${S.set.aiMem.length})</summary><div class="list" style="margin-top:.3rem">${S.set.aiMem.map((x, i) => `<div class="item"><span class="grow" style="font-size:.9rem">${esc(x)}</span><button class="btn small plain" data-act="ai-mem-del" data-i="${i}" aria-label="${L('हटाएँ', 'Remove')}">✕</button></div>`).join('')}</div></details>` : ''}
    <div class="chips" style="flex-wrap:wrap">${[L('आज कितना बिका?', 'Sales today?'), L('कुल उधार कितना है?', 'Total udhar?'), L('गल्ले में कितना होना चाहिए?', 'Cash in drawer?'), L('इस महीने की बिक्री', 'Sales this month'), L('आज के ऑर्डर', 'Orders today')].map((q) => `<button class="chip" data-act="ask-q" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <p class="sub" style="margin:0">${L('सीधे सवाल (बिक्री, बाकी, गल्ला, स्टॉक) फ़ोन में ही हल होते हैं। बाकी सवाल AI से — उसमें सिर्फ़ नाम, रकम और सामान जाते हैं, फ़ोन नंबर या पता कभी नहीं। “याद रखो …” बोलकर कोई बात सिखाएँ।', 'Simple questions are answered on the phone; others go to AI with names and amounts only — never phone numbers or addresses. Say “remember …” to teach it.')}</p>`;
  } else if (sh.type === 'dcat') {
    body = `<h2 class="h2">${L('आप क्या बाँटते हैं?', 'What do you distribute?')}</h2><form data-form="dcat" style="display:flex;flex-direction:column;gap:.7rem">${dcatPicker(S.set.dcat || 'all')}
    <p class="sub" style="margin:0">${L('बदलने से कोई सामान, दुकान, बिल या बाकी नहीं मिटता। सिर्फ़ ऑर्डर भरते समय दिखने वाला सामान बदलता है। बाज़ार का (अन्य) सामान हर हाल में दिखता है।', 'Changing this deletes no items, shops, bills or dues. It only changes which items show while filling orders. Market (other) items always show.')}</p>
    <button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button></form>`;
  } else if (sh.type === 'dret') {
    const rc = cust(sh.cid), its = liveItems();
    body = `<h2 class="h2">${L('माल वापसी', 'Goods return')} · ${esc(rc.name)}</h2><p class="sub" style="margin:0">${L('दुकान ने जो माल लौटाया, उसकी रकम उसके बाकी से घटेगी। यह नकद/UPI नहीं गिना जाएगा।', 'The value of returned goods is taken off the shop\'s due. It is not counted as cash or UPI.')}</p>
    <form data-form="dret" style="display:flex;flex-direction:column;gap:.8rem"><div><label class="lbl" for="rti">${L('कौन सा सामान', 'Which item')} *</label><select id="rti" name="iid" class="field" style="width:100%" data-in="rti">${its.map((i) => `<option value="${esc(i.id)}" data-r="${rateFor(i, rc)}">${esc(i.name)} (${esc(i.unit)})</option>`).join('')}</select></div>
    <div class="grid2"><div><label class="lbl" for="rtq">${L('मात्रा', 'Qty')} *</label><div class="field"><input id="rtq" name="qty" inputmode="decimal" maxlength="7" data-autofocus></div></div><div><label class="lbl" for="rtr">${L('दाम (एक का)', 'Rate (each)')} *</label><div class="field"><span class="muted">₹</span><input id="rtr" name="rate" inputmode="decimal" maxlength="9" value="${its[0] ? esc(String(rateFor(its[0], rc) / 100)) : ''}"></div></div></div>
    <div class="seg units"><label><input type="radio" name="back" value="stock" checked><span>${L('ठीक है, स्टॉक में वापस', 'Good, back to stock')}</span></label><label><input type="radio" name="back" value="bad"><span>${L('ख़राब है', 'Spoiled')}</span></label></div>
    <div class="field"><input name="note" maxlength="50" placeholder="${L('कारण (ज़रूरी नहीं)', 'Reason (optional)')}"></div>
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('वापसी सेव करें', 'Save return')}</button></form>`;
  } else if (sh.type === 'gmv') {
    const pool = S.items.find((x) => x.id === sh.id), k = sh.k, now = poolNow(pool, S.items, S.drows, S.bills), B = baseOf(pool.unit), US = B === 'g' ? ['kg', 'ग्राम'] : B === 'ml' ? ['लीटर', 'ml'] : ['पीस'];
    const T = { in: L('माल आया', 'Stock in'), waste: L('बर्बादी / ख़राब', 'Wastage / spoiled'), ret: L('दुकान से वापसी', 'Return from shop'), count: L('गिनकर ठीक करें', 'Count & correct') }[k];
    body = `<h2 class="h2">${T} · ${esc(pool.name)}</h2><div class="sub">${L('अभी', 'Now')}: ${gTxt(now, B)}</div>
    <form data-form="gmv" style="display:flex;flex-direction:column;gap:.7rem"><div><label class="lbl" for="gq">${k === 'count' ? L('अभी कितना है (तौलकर)', 'How much now (weighed)') : L('कितना', 'How much')} *</label><div class="row" style="gap:.5rem"><div class="field grow"><input id="gq" name="qty" inputmode="decimal" maxlength="8" data-autofocus></div><div class="seg units">${US.map((u, i) => `<label><input type="radio" name="u" value="${u}" ${i === 0 ? 'checked' : ''}><span>${u}</span></label>`).join('')}</div></div></div>
    ${k === 'in' ? `<div class="grid2"><div><label class="lbl" for="gc">${L(`ख़रीद दाम ₹/${US[0]} (ज़रूरी नहीं)`, `Buy price ₹/${US[0]} (optional)`)}</label><div class="field"><span class="muted">₹</span><input id="gc" name="cost" inputmode="decimal" maxlength="7"></div></div><div><label class="lbl" for="gx">${L('एक्सपायरी (ज़रूरी नहीं)', 'Expiry (optional)')}</label><div class="field"><input id="gx" name="exp" type="date" style="border:0;background:none;font:inherit;flex:1;min-width:0"></div></div></div>` : ''}
    <div class="field"><input name="note" maxlength="60" placeholder="${k === 'in' ? L('नोट: कहाँ से आया (ज़रूरी नहीं)', 'Note: from where (optional)') : L('कारण (ज़रूरी नहीं)', 'Reason (optional)')}"></div>
    ${k === 'ret' ? `<p class="sub" style="margin:0">${L('यह सिर्फ़ स्टॉक में जोड़ता है। दुकान के बिल से पैसा घटाना हो तो उसकी डिलीवरी में मात्रा बदलें।', 'This only adds to stock. To reduce the shop\'s bill, change the quantity in its delivery.')}</p>` : ''}
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button></form>`;
  } else if (sh.type === 'attview') {
    body = `<h2 class="h2">📎 ${L('बिल की फ़ोटो', 'Bill photo')}</h2>${sh.d ? `<div style="overflow:auto;max-height:65vh;border-radius:8px;background:#fff"><img src="${sh.d}" alt="${L('बिल की फ़ोटो', 'Bill photo')}" style="display:block;width:${(sh.z || 1) * 100}%;max-width:none"></div>
    <div class="row between"><span class="sub">${L('ज़ूम', 'Zoom')}</span><span class="row" style="gap:.3rem"><button class="btn small" data-act="att-zoom" data-z="-1" aria-label="${L('छोटा', 'Zoom out')}">−</button><b class="num">${sh.z || 1}×</b><button class="btn small" data-act="att-zoom" data-z="1" aria-label="${L('बड़ा', 'Zoom in')}">+</button></span></div>` : `<p class="sub" style="margin:0">${sh.miss ? L('यह फ़ोटो इस फ़ोन में नहीं है (फ़ोटो सिर्फ़ उसी फ़ोन में रहती है जिसमें बिल जोड़ा गया)।', 'This photo is not on this phone (photos stay on the phone where the bill was added).') : L('खुल रही है…', 'Opening…')}</p>`}
    <button class="btn block" data-act="sheet-close">${L('बंद करें', 'Close')}</button>`;
  } else if (sh.type === 'confirm') {
    body = `<h2 class="h2">${sh.title}</h2><p style="margin:0">${sh.text}</p><div class="grid2"><button class="btn" data-act="sheet-close">${L('रहने दें', 'Cancel')}</button><button class="btn due" data-act="confirm-yes">${sh.yes}</button></div>`;
  }
  $sheet.innerHTML = `<div class="sheet-bg" data-act="sheet-bg"><div class="sheet" role="dialog" aria-modal="true"><div class="grip"></div>${body}</div></div>`;
  const f = $sheet.querySelector('[data-autofocus]'); if (f) setTimeout(() => f.focus(), 50);
  if (sh.type === 'billimg') billPreview();
  if (sh.type === 'scan') { if (!SCAN.stream) startScan(); } else stopScan();
  if (sh.type === 'sign') sigPad($sheet.querySelector('#sigpad'));
}
let sigDrawn = false;
function sigPad(cv) {
  const ctx = cv.getContext('2d'); sigDrawn = false; let last = null;
  ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#10204A';
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * (cv.width / r.width), (e.clientY - r.top) * (cv.height / r.height)]; };
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); last = pos(e); ctx.beginPath(); ctx.arc(last[0], last[1], 3, 0, Math.PI * 2); ctx.fillStyle = '#10204A'; ctx.fill(); sigDrawn = true; });
  cv.addEventListener('pointermove', (e) => { if (!last) return; const p = pos(e); ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); last = p; });
  const end = () => { last = null; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
}
function pickFile(accept, cb) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = accept;
  i.onchange = () => { const f = i.files[0]; if (f) cb(f); };
  i.click();
}
const openSheet = (s) => { if (staffOn() && staffSheetNo(s)) return staffNoToast(); if (!S.sheet) history.pushState({ ddSheet: 1 }, ''); S.sheet = s; renderSheet(); };
const hideSheet = () => { S.sheet = null; renderSheet(); };
/** खिड़की बंद: फ़ोन का बैक दबाने जैसा ही, ताकि history साफ़ रहे। */
let SHEET_POP = false;
const closeSheet = () => { hideSheet(); if (!SHEET_POP && history.state && history.state.ddSheet) { SHEET_POP = true; setTimeout(() => (SHEET_POP = false), 900); history.back(); } };
const closeSheetWait = () => new Promise((res) => { hideSheet(); if (!(history.state && history.state.ddSheet)) return res(); SHEET_POP = true; const t = setTimeout(res, 600); addEventListener('popstate', () => { clearTimeout(t); res(); }, { once: true }); history.back(); });
/** खिड़की बंद करके किसी और स्क्रीन पर (खिड़की वाली history की जगह)। */
const closeSheetGo = (h) => { hideSheet(); if (history.state && history.state.ddSheet) go(h, true); else go(h); };

let toastTimer;
function toast(msg, undo) {
  clearTimeout(toastTimer);
  $toast.innerHTML = `<div class="toast" role="status"><span>${esc(msg)}</span>${undo ? `<button data-act="undo">${L('वापस करें', 'Undo')}</button>` : ''}</div>`;
  toast.undo = undo;
  toastTimer = setTimeout(() => { $toast.innerHTML = ''; toast.undo = null; }, undo ? 6000 : 2600);
}

// ---------- काम ----------
const waOpen = (phone, text) => window.open((phone ? `https://wa.me/91${phone}` : 'https://wa.me/') + '?text=' + encodeURIComponent(text), '_blank', 'noopener');

async function shareText(text, title) {
  if (navigator.share) { try { await navigator.share({ title, text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); toast(L('कॉपी हो गया — कहीं भी पेस्ट करें', 'Copied — paste anywhere')); } catch (e) { toast(L('शेयर नहीं हो पाया', 'Could not share')); }
}

let rec = null;
function startMic() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast(L('इस फ़ोन/ब्राउज़र में बोलकर लिखना उपलब्ध नहीं', 'Voice input is not available here')); return; }
  if (rec) { rec.stop(); return; }
  rec = new SR();
  rec.lang = S.set.lang === 'en' ? 'en-IN' : 'hi-IN';
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  S.entry.listening = true; render();
  rec.onresult = (ev) => {
    const t = Array.from(ev.results).map((r) => r[0].transcript).join(' ');
    S.entry.heard = t;
    if (ev.results[ev.results.length - 1].isFinal) applySpeech(t);
    const el = $app.querySelector('.card.gold .grow div:last-child'); if (el) el.textContent = '“' + t + '”';
  };
  rec.onerror = (ev) => { if (ev.error === 'not-allowed') toast(L('माइक की इजाज़त दीजिए', 'Please allow the microphone')); };
  rec.onend = () => { rec = null; if (S.entry) S.entry.listening = false; render(); };
  try { rec.start(); } catch (e) { rec = null; S.entry.listening = false; render(); }
}
function applySpeech(t) {
  const p = parseSpeech(t, live(S.customers));
  const E = S.entry;
  if (p.cid) E.cid = p.cid; else if (p.name && !E.cid) E.q = p.name;
  if (p.rupees) E.digits = String(Math.round(p.rupees));
  if (p.kind) E.kind = p.kind;
  if (p.note) E.note = p.note;
  const twin = !p.cid && p.name ? live(S.customers).filter((x) => nameMatches(x.name, p.name)).length : 0;
  if (!p.sure) toast(p.cid ? L('रकम या उधार/जमा जाँच लें', 'Please check amount / type') : twin > 1 ? L(`इस नाम के ${twin} ग्राहक हैं — नीचे से सही वाला चुनें`, `${twin} customers match — pick the right one below`) : L('ग्राहक चुनें या नया जोड़ें', 'Choose or add the customer'));
}

async function saveEntry() {
  const E = S.entry, c = cust(E.cid), amt = toPaise(E.digits || '0');
  if (!c || !(amt > 0)) return;
  if (E.kind === 'jama' && !E.okAdv) { const due = Math.max(0, account(entriesOf(c.id)).bal); if (amt > due) return advAsk(c.name, due, amt - due, () => { E.okAdv = true; return saveEntry(); }); }
  const now = new Date();
  const at = E.date === todayStr() ? now.toISOString() : new Date(E.date + 'T12:00:00').toISOString();
  const e = { id: db.newId(), cid: c.id, kind: E.kind, amt, note: E.note.trim(), at, createdAt: now.toISOString(), ...(E.kind === 'jama' ? { mode: E.mode || 'cash' } : {}), ...(staffOn() ? { by: 'staff' } : {}) };
  const after = account(entriesOf(c.id)).bal + (e.kind === 'udhar' ? amt : -amt);
  const p = putEntry(e);
  const cap = entryText({ shop: shopName(), name: c.name.split(' ')[0], kind: e.kind, amt, after, lang: S.set.lang, link: payShort(after), app: APP_URL });
  // बाकी हो और UPI ID हो: सेव होते ही ग्राहक की चैट संदेश के साथ खुलती है, QR रसीद की फ़ोटो कॉपी रहती है;
  // फ़ोटो कॉपी न हो सके (पुराना फ़ोन) तो लौटने पर फ़ोटो वाली खिड़की। बाकी न हो तो सिर्फ़ संदेश।
  const qrSend = !!(S.set.wa && c.phone && after > 0 && payShort(after));
  if (S.set.wa && c.phone && !qrSend) waOpen(c.phone, cap);
  const auto = qrSend ? autoChat(c.phone, cap, () => entryImg(e, c, after)) : null;
  await p;
  S.entry = null;
  toast(L('सेव हो गया', 'Saved') + ' · ' + fmt(amt));
  const rc = !(S.set.wa && c.phone) && S.set.rcpt !== false;
  if (rc) afterNav(() => openSheet({ type: 'billimg', eid: e.id, cap }));
  if (auto) auto.then((ok) => { if (!ok) openSheet({ type: 'billimg', eid: e.id, cap }); });
  if (NAV.length > 1 && NAV[NAV.length - 2] === '#/c/' + c.id) history.back(); else go('#/c/' + c.id, true);
}
// रास्ता बदलने के बाद कुछ खोलना (जैसे रसीद शीट)
const afterNav = (fn) => { let done = false; const run = () => { if (!done) { done = true; fn(); } }; addEventListener('hashchange', () => setTimeout(run, 30), { once: true }); setTimeout(run, 700); };

const rateLbl = (u) => (perOf(u) === 100 ? L(`दाम (100 ${u} का)`, `Price (per 100 ${u})`) : L(`दाम (1 ${u} का)`, `Price (per ${u})`)) + ' *';
const billMsg = (b) => { const c = b.cid && cust(b.cid), t = billText(b, { shop: shopName(), phone: S.set.shop.phone, name: c ? c.name.split(' ')[0] : '', lang: S.set.lang }); if (!c || !loyalOn()) return t; const p = points(c.id, S.bills, loyal().per, c.ptsOpen || 0), got = Math.floor(b.total / (loyal().per * 100)); return t + `\n⭐ ${L('इस बिल से', 'This bill')} +${got} ${L('पॉइंट', 'points')} · ${L('कुल', 'total')} ${p.bal}`; };
function addLine(it, qty) {
  const B = C(), l = it.id && B.lines.find((x) => x.iid === it.id), q = qty || startQty(it.unit);
  if (l) l.qty = Math.round((l.qty + q) * 1000) / 1000; else B.lines.push({ iid: it.id || null, name: it.name, unit: it.unit || '', rate: it.rate, per: it.per || 1, qty: q, ...(it.gst ? { g: it.gst } : {}), ...(it.hsn ? { hsn: it.hsn } : {}) });
}
async function saveBill() {
  const B = S.bill, { sub, disc, total, gc } = billSum(B), c = B.cid ? cust(B.cid) : null;
  if (!B.lines.length || !(total > 0) || (B.pay === 'udhar' && !c)) return;
  const now = new Date().toISOString();
  const b = { id: db.newId(), no: nextBillNo(), at: now, cid: c ? c.id : null, pay: B.pay, lines: B.lines.map((l) => ({ ...l })), total, ...(disc ? { sub, disc } : {}), ...(B.redeem ? { redeem: B.redeem } : {}), ...(B.table ? { table: B.table } : {}), ...(gc ? { gst: { incl: gstIncl(), rows: gc.rows, tax: gc.tax } } : {}), ...(staffOn() ? { by: 'staff' } : {}) };
  if (c && c.phone && S.set.wa) waOpen(c.phone, billMsg(b));
  await putRec('bills', b);
  if (B.table && tabsOf()[B.table]) { const T = { ...tabsOf() }; delete T[B.table]; S.set.tabs = T; await saveSet(); }
  if (b.pay === 'udhar') await putEntry({ id: db.newId(), cid: c.id, kind: 'udhar', amt: total, note: (L('बिल #', 'Bill #') + b.no + ': ' + b.lines.map((l) => l.name).join(', ')).slice(0, 80), at: now, createdAt: now, billId: b.id });
  S.bill = null; render();
  openSheet({ type: 'bill', id: b.id, fresh: true });
}
async function setBillDel(id, del) {
  const b = S.bills.find((x) => x.id === id), at = new Date().toISOString();
  await putRec('bills', { ...b, del, ...(del ? { delAt: at } : {}) });
  const e = S.entries.find((x) => x.billId === id);
  if (e) await putEntry({ ...e, del, ...(del ? { delAt: at } : {}) });
}
function startBillMic() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast(L('इस फ़ोन/ब्राउज़र में बोलकर लिखना उपलब्ध नहीं', 'Voice input is not available here')); return; }
  if (rec) { rec.stop(); return; }
  rec = new SR(); rec.lang = S.set.lang === 'en' ? 'en-IN' : 'hi-IN'; rec.interimResults = true;
  C().listening = true; C().heard = ''; render();
  rec.onresult = (ev) => {
    const t = Array.from(ev.results).map((r) => r[0].transcript).join(' ');
    C().heard = t; const el = $app.querySelector('[data-heard]'); if (el) el.textContent = '“' + t + '”';
    if (ev.results[ev.results.length - 1].isFinal) applyBillSpeech(t);
  };
  rec.onerror = (ev) => { if (ev.error === 'not-allowed') toast(L('माइक की इजाज़त दीजिए', 'Please allow the microphone')); };
  rec.onend = () => { rec = null; const B = C(); if (B) B.listening = false; render(); };
  try { rec.start(); } catch (e) { rec = null; C().listening = false; render(); }
}
function applyBillSpeech(t) {
  const got = parseBillSpeech(t, S.items);
  const miss = [];
  for (const g of got) if (g.item) addLine(g.item, g.qty); else miss.push(g.name);
  if (miss.length) { C().q = miss[0]; toast(L('सूची में नहीं मिला: ', 'Not in item list: ') + miss.join(', ')); }
}

const prepOf = (O) => (O.prepDays !== '' || O.prepNote.trim() ? { ...(O.prepDays !== '' ? { days: Number(O.prepDays) } : {}), note: O.prepNote.trim() } : undefined);
async function saveOrder() {
  const O = S.ord, c = O.cid && cust(O.cid);
  if (!c || !O.lines.length || !O.day) return;
  const now = new Date().toISOString(), items = O.lines.map((l) => ({ ...l }));
  let o;
  if (O.editId) {
    const old = S.orders.find((x) => x.id === O.editId);
    o = { ...old, cid: c.id, day: O.day, time: O.time, note: O.note.trim(), items, prep: prepOf(O), updatedAt: now, edits: [...(old.edits || []), { at: now, total: oTotal(old), day: old.day }] };
  } else {
    o = { id: db.newId(), no: nextOrderNo(), cid: c.id, at: now, day: O.day, time: O.time, note: O.note.trim(), items, pays: [], prep: prepOf(O) };
    const adv = toPaise(O.adv || '0');
    if (adv > 0) o.pays.push({ id: db.newId(), at: now, amt: adv, ...pm3(O.mode) });
    if (S.set.wa && c.phone) waOpen(c.phone, orderMsg(o));
  }
  await putRec('orders', o);
  S.ord = null;
  go('#/o/' + o.id, true);
  toast(O.editId ? L('बदलाव सेव हो गया', 'Changes saved') : L('ऑर्डर बुक हो गया', 'Order booked') + ` #${o.no}`);
}
const orderMsg = (o) => { const c = cust(o.cid); return orderText(o, { shop: shopName(), phone: S.set.shop.phone, name: c ? c.name : '', lang: S.set.lang }); };
const curOrder = () => S.orders.find((x) => x.id === (S.sheet && S.sheet.id && S.sheet.type !== 'confirm' ? S.sheet.id : route().id));

function calcEval(str) {
  const e = String(str).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/[^\d.+\-*/]/g, '');
  let tot = 0;
  for (const m of e.match(/[+-]?[^+-]+/g) || []) { const sg = m[0] === '-' ? -1 : 1, p = m.replace(/^[+-]/, '').split(/([*/])/); let v = parseFloat(p[0]); for (let i = 1; i < p.length; i += 2) { const n = parseFloat(p[i + 1]); v = p[i] === '*' ? v * n : v / n; } tot += sg * v; }
  return Number.isFinite(tot) ? String(Math.round(tot * 100) / 100) : '';
}
// 💯 पूरी रकम एक दबाव में (MB हिसाब डायरी जैसा): दबाने पर बाकी रकम भर जाती है, नहीं तो अपने मन से लिखें
const amtStr = (p) => (p % 100 ? (p / 100).toFixed(2) : String(p / 100));
const fullChip = (id, paise, label) => paise > 0 ? `<div class="row" style="gap:.5rem;flex-wrap:wrap;margin-top:.35rem"><button type="button" class="chip" data-act="amt-full" data-for="${id}" data-v="${amtStr(paise)}" style="font-weight:700">💯 ${label || L('पूरा बाकी', 'Full due')} ${fmt(paise)}</button><span class="sub">${L('या अपने मन से रकम लिखें', 'or type any amount')}</span></div>` : '';
// कई ऑर्डर का पैसा एक साथ: एक ग्राहक के 2+ बाकी वाले ऑर्डर हों तभी
const lumpBtn = (cid) => { const os = cid ? dueOrders(S.orders, cid) : []; return os.length > 1 ? `<button type="button" class="btn block" data-act="olump" data-id="${esc(cid)}" style="margin-top:.5rem">💰 ${L(`${os.length} ऑर्डर का पैसा एक साथ जमा`, `Take payment for ${os.length} orders together`)} · ${fmt(os.reduce((t, o) => t + oDue(o), 0))}</button>` : ''; };
const calcBtn = (id) => `<button type="button" class="chip" data-act="calc" data-for="${id}" aria-label="${L('कैलकुलेटर', 'Calculator')}" style="height:1.9rem;padding:0 .55rem;flex:none">🧮</button>`;
function readForm(f) { return Object.fromEntries(new FormData(f).entries()); }
function formErr(f, msg) { const p = f.querySelector('[data-err]'); if (p) p.textContent = msg; }

async function onSubmit(ev) { // दो बार जल्दी दबाने पर एक ही बार सेव हो
  const f = ev.target.closest('form[data-form]'); if (f && f.dataset.busy) { ev.preventDefault(); return; }
  if (f) f.dataset.busy = '1';
  try { await onSubmit0(ev); } finally { if (f) delete f.dataset.busy; }
}
async function onSubmit0(ev) {
  const f = ev.target.closest('form[data-form]'); if (!f) return;
  ev.preventDefault();
  const d = readForm(f);
  for (const el of f.querySelectorAll('input[inputmode="decimal"][name]')) { const v = d[el.name]; if (v && /\d\s*[-+×÷*/−]\s*\d/.test(v) && /^[\d\s.+\-×÷*/−]+$/.test(v)) d[el.name] = calcEval(v); }
  const kind = f.dataset.form;
  if (kind === 'ob1') { const phone = d.phone ? cleanPhone(d.phone) : ''; if (d.phone && !phone) return formErr(f, L('मोबाइल नंबर 10 अंक का हो', 'Mobile must be 10 digits')); obDraft().phone = phone; return go('#/setup?s=2'); }
  if (kind === 'ob2') { if (!(d.name || '').trim()) return formErr(f, L('दुकान का नाम लिखें', 'Enter shop name')); Object.assign(obDraft(), { name: d.name.trim(), owner: (d.owner || '').trim() }); return go('#/setup?s=4'); }
  if (kind === 'ob4') {
    const ob = obDraft(), gap = firstGap(ob);
    if (gap) return go(`#/setup?s=${gap}`);
    if (S.pickMode === 'dist' && !d.dcat) return formErr(f, L('चुनें कि आप क्या बाँटते हैं', 'Choose what you distribute'));
    ob.dcat = d.dcat || '';
    S.set = finishSetup(S.set, ob, S.pickMode, new Date().toISOString()); await saveSet(); S.ob = null;
    return go('#/ready', true);
  }
  if (kind === 'setup' || kind === 'shop') {
    const phone = d.phone ? cleanPhone(d.phone) : '';
    if (!d.name.trim()) return formErr(f, L('दुकान का नाम लिखें', 'Enter shop name'));
    if (kind === 'setup' && !d.cat && S.pickMode !== 'dist') return formErr(f, L('दुकान की कैटेगरी चुनें', 'Choose the shop category'));
    if (kind === 'setup' && S.pickMode === 'dist' && !d.dcat) return formErr(f, L('चुनें कि आप क्या बाँटते हैं', 'Choose what you distribute'));
    if (d.phone && !phone) return formErr(f, L('मोबाइल नंबर 10 अंक का हो', 'Mobile must be 10 digits'));
    if (d.vpa && !/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(d.vpa.trim())) return formErr(f, L('UPI ID ऐसी हो: name@bank', 'UPI ID like name@bank'));
    S.set.shop = { ...S.set.shop, name: d.name.trim(), owner: (d.owner || '').trim(), phone, ...(kind === 'shop' ? { vpa: (d.vpa || '').trim(), addr: (d.addr || '').trim(), fssai: (d.fssai || '').replace(/\D/g, '') } : {}) };
    if (kind === 'setup') { S.set.since = S.set.since || new Date().toISOString(); S.set.onboarded = true; S.set.mode = S.pickMode; S.set.cat = S.pickMode === 'dist' ? 'dist' : d.cat; if (S.pickMode === 'dist') S.set.dcat = d.dcat; }
    await saveSet(); closeSheet();
    if (kind === 'setup') go('#/welcome?s=1', true); else { render(); toast(L('सेव हो गया', 'Saved')); }
  }
  if (kind === 'cust') {
    const name = d.name.trim();
    const phone = d.phone ? cleanPhone(d.phone) : '';
    if (!name) return formErr(f, L('नाम लिखें', 'Enter name'));
    if (d.phone && !phone) return formErr(f, L('मोबाइल नंबर 10 अंक का हो', 'Mobile must be 10 digits'));
    const dup = phone && live(S.customers).find((c) => c.phone === phone && c.id !== S.sheet.id);
    if (dup) return formErr(f, L(`यह नंबर पहले से ${dup.name} के नाम है`, `This number belongs to ${dup.name}`));
    const old = d.old ? toPaise(d.old) : 0;
    if (d.old && !(old >= 0)) return formErr(f, L('पुराना बाकी सही लिखें', 'Enter a valid old balance'));
    const now = new Date().toISOString();
    const md = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v.slice(5) : '');
    const dx = isDist() ? { route: (d.route || '').trim(), cycle: d.cycle || 'day', pg: PGROUPS.some(([k]) => k === d.pg) ? d.pg : '', lim: d.lim && toPaise(d.lim) > 0 ? toPaise(d.lim) : 0, ...(d.prclr ? { pr: {} } : {}) } : { bday: md(d.bday), anniv: md(d.anniv) };
    if (S.sheet.id) { await putCust({ ...cust(S.sheet.id), name, phone, ...dx, updatedAt: now }); closeSheet(); render(); toast(L('सेव हो गया', 'Saved')); return; }
    const c = { id: db.newId(), name, phone, ...dx, createdAt: now };
    await putCust(c);
    if (old > 0) await putEntry({ id: db.newId(), cid: c.id, kind: 'udhar', amt: old, note: L('पुराना बाकी', 'Old balance'), at: now, createdAt: now });
    const from = S.sheet.from;
    if (from === 'entry' && S.entry) { closeSheet(); S.entry.cid = c.id; S.entry.q = ''; render(); }
    else if (from === 'bill' && C()) { const B = C(); closeSheet(); B.cid = c.id; B.cq = ''; render(); }
    else if (['welcome', 'dorder', 'home'].includes(route().name)) { closeSheet(); render(); toast(L('जुड़ गया', 'Added') + ': ' + name); }
    else closeSheetGo('#/c/' + c.id);
  }
  if (kind === 'cashstart') {
    const start = toPaise(d.start), upper = d.upper ? toPaise(d.upper) : 0;
    if (String(d.start).trim() === '' || !(start >= 0)) return formErr(f, L('गल्ले में अभी कितना है, लिखें (कुछ न हो तो 0)', 'Enter the cash now (0 if none)'));
    if (!(upper >= 0)) return formErr(f, L('ऊपर वाले गल्ले की रकम सही लिखें', 'Enter a valid amount'));
    const key = todayKey(), t = dayIndex(S).get(key), net = t ? t.cashSales + t.cashCollect - t.shopExp - t.homeExp : 0;
    const day = S.days.find((x) => x.id === key) || { id: key };
    await putRec('days', { ...day, opening: start - net }); // आज का अब तक का हिसाब घटाकर सुबह का गल्ला
    const upDelta = upperBal({ cash: { day: key, upper: 0 }, days: S.days, expenses: S.expenses });
    S.set.cash = { day: key, start: start - net, upper: upper - upDelta }; await saveSet(); S.galla = {};
    if (route().name === 'welcome') go('#/welcome?s=3', true); else { closeSheet(); render(); toast(L('सेव हो गया — अब रोज़ का हिसाब मिलेगा', 'Saved — daily cash will now match')); }
  }
  if (kind === 'co') {
    const name = d.name.trim(), phone = d.phone ? cleanPhone(d.phone) : '';
    if (!name) return formErr(f, L('कंपनी का नाम लिखें', 'Enter company name'));
    if (d.phone && !phone) return formErr(f, L('मोबाइल नंबर 10 अंक का हो', 'Mobile must be 10 digits'));
    const pack = d.pack === 'bag' ? 'bag' : 'crate', c = { id: S.sheet.id || db.newId(), name, pack, phone };
    S.set.cos = S.sheet.id ? cosList().map((x) => (x.id === c.id ? c : x)) : [...cosList(), c];
    await saveSet(); closeSheet(); render(); toast(L('सेव हो गया', 'Saved'));
  }
  if (kind === 'dsp') {
    const name = (d.name || '').trim(), qty = Number(String(d.qty).replace(',', '.')), rate = toPaise(d.rate), cost = d.cost ? toPaise(d.cost) : 0;
    if (!name) return formErr(f, L('क्या चाहिए, लिखें', 'Enter the item'));
    if (!(qty > 0)) return formErr(f, L('मात्रा लिखें', 'Enter quantity'));
    if (!(rate >= 0)) return formErr(f, L('दाम लिखें', 'Enter rate'));
    if (!(cost >= 0)) return formErr(f, L('ख़रीद दाम सही लिखें', 'Enter a valid buy price'));
    const sh = S.sheet, sc = cust(sh.cid), row = dRow(sh.day, sh.cid) || { id: rowId(sh.day, sh.cid), day: sh.day, cid: sh.cid, q: {}, sp: [] }, now = new Date().toISOString();
    let it = liveItems().find((i) => i.name.toLowerCase() === name.toLowerCase()), msg = L('जुड़ गया', 'Added');
    if (!it && d.save) { const unit = d.unit || 'पीस'; it = { id: db.newId(), name, rate, unit, per: perOf(unit), co: '', dc: 'other', ...(d.trk ? { gp: true, gm: [] } : {}), ...(cost > 0 ? { cost } : {}), createdAt: now }; await putRec('items', it); msg = L('सूची में सेव, दुकान में जुड़ गया', 'Saved to list and added'); }
    if (it) { // सूची वाला सामान: रोज़ के ऑर्डर में जुड़े, ताकि स्टॉक और दाम सही रहें
      if (rate !== rateFor(it, sc)) { const pr = { ...(sc.pr || {}) }; if (rate === baseRate(it, sc)) delete pr[it.id]; else pr[it.id] = rate; await putCust({ ...sc, pr, updatedAt: now }); msg = L(`जुड़ गया · इस दुकान का दाम ${fmt(rate)} याद रखा`, `Added · rate ${fmt(rate)} saved for this shop`); }
      await putRec('drows', { ...row, q: { ...(row.q || {}), [it.id]: ((row.q || {})[it.id] || 0) + qty } });
    } else await putRec('drows', { ...row, sp: [...(row.sp || []), { id: db.newId(), name, qty, unit: d.unit || '', rate, ...(cost > 0 ? { cost } : {}) }] });
    closeSheet(); render(); toast(msg);
  }
  if (kind === 'dlv') {
    const row = S.drows.find((x) => x.id === S.sheet.id), sc = cust(row.cid), old = rowLines(row, S.items, sc), now = new Date().toISOString();
    const rt = (i, l) => (String(d['r' + i] ?? '').trim() === '' ? l.rate : toPaise(d['r' + i]));
    if (old.some((l, i) => !(rt(i, l) >= 0))) return formErr(f, L('दाम सही लिखें', 'Enter a valid rate'));
    const lines = old.map((l, i) => ({ ...l, qty: Number(d['l' + i]) >= 0 ? Number(d['l' + i]) : l.qty, rate: rt(i, l) })).filter((l) => l.qty > 0);
    const gross = lines.reduce((t, l) => t + lineAmt(l), 0), disc = d.disc ? toPaise(d.disc) : 0, cash = d.pc ? toPaise(d.pc) : 0, upi = d.pu ? toPaise(d.pu) : 0;
    if (!(disc >= 0)) return formErr(f, L('छूट सही लिखें', 'Enter a valid discount'));
    if (disc > gross) return formErr(f, L('छूट बिल से ज़्यादा नहीं हो सकती', 'Discount cannot be more than the bill'));
    if (!(cash >= 0) || !(upi >= 0)) return formErr(f, L('मिला पैसा सही लिखें', 'Enter a valid amount'));
    const amt = gross - disc, P = payOf(row.dlv);
    if (!S.sheet.dupOk) { // वही पैसा दोबारा तो नहीं लिखा जा रहा?
      const dup = [cash !== P.cash && cash > 0 && cash, upi !== (P.upi ? P.upi.amt : 0) && upi > 0 && upi].filter(Boolean).map((a) => dupPay(S.entries, sc.id, a, now, P.eids)).find(Boolean);
      if (dup) { S.sheet.dupOk = true; return formErr(f, L(`इस दुकान का ${fmt(dup.amt)} अभी-अभी जमा हो चुका है। दोबारा तो नहीं लिख रहे? फिर भी सेव करना है तो सेव दोबारा दबाएँ।`, `${fmt(dup.amt)} from this shop was just recorded. Not a repeat? Press save again to save anyway.`)); }
    }
    const short = shortFor(row.dlv ? row.dlv.lines : [], lines, S.items, S.drows, S.bills);
    if (short.length && !S.sheet.negOk) { S.sheet.negOk = true; return formErr(f, short.map((x) => L(`${x.pool.name}: स्टॉक में ${gTxt(x.have, baseOf(x.pool.unit))} है, यह डिलीवरी ${gTxt(x.need, baseOf(x.pool.unit))} की है।`, `${x.pool.name}: ${gTxt(x.have, baseOf(x.pool.unit))} in stock, this delivery needs ${gTxt(x.need, baseOf(x.pool.unit))}.`)).join(' ') + ' ' + L('फिर भी देना है तो दोबारा सेव दबाएँ।', 'Press save again to deliver anyway.')); }
    const cr = {}; for (const c of cosList()) if (f.elements['out_' + c.id]) { const o = Number(d['out_' + c.id]) || 0, n = Number(d['in_' + c.id]) || 0; if (o || n) cr[c.id] = { out: o, in: n }; }
    const prev = row.dlv || {}, [y, m, dd] = row.day.split('-');
    const at = row.day === todayKey() ? now : new Date(row.day + 'T09:00:00').toISOString();
    const note = (L('माल ', 'Goods ') + `${dd}/${m}: ` + lines.map((l) => `${l.name} ${qn(l.qty)}`).join(', ')).slice(0, 80);
    let eid = prev.eid, pe = P.cashEid, ue = P.upi && P.upi.eid; const uok = !!d.uok;
    if (amt > 0) { const e = eid && S.entries.find((x) => x.id === eid); eid = eid || db.newId(); await putEntry({ ...(e || { id: eid, cid: sc.id, kind: 'udhar', at, createdAt: now, drow: row.id }), amt, note, del: false }); }
    else if (eid) { const e = S.entries.find((x) => x.id === eid); if (e) await putEntry({ ...e, del: true, delAt: now }); eid = null; }
    if (cash > 0) { const e = pe && S.entries.find((x) => x.id === pe); pe = pe || db.newId(); await putEntry({ ...(e || { id: pe, cid: sc.id, kind: 'jama', at: now, createdAt: now, drow: row.id }), amt: cash, mode: 'cash', note: L('डिलीवरी पर', 'On delivery'), del: false }); }
    else if (pe) { const e = S.entries.find((x) => x.id === pe); if (e) await putEntry({ ...e, del: true, delAt: now }); pe = null; }
    // UPI: पक्का (टिक) होने पर ही जमा एंट्री बनती है; वरना "जाँच बाकी" और बाकी नहीं घटता
    if (upi > 0 && uok) { const e = ue && S.entries.find((x) => x.id === ue); ue = ue || db.newId(); await putEntry({ ...(e || { id: ue, cid: sc.id, kind: 'jama', at: now, createdAt: now, drow: row.id }), amt: upi, mode: 'upi', note: L('डिलीवरी पर UPI', 'UPI on delivery'), del: false }); }
    else if (ue) { const e = S.entries.find((x) => x.id === ue); if (e) await putEntry({ ...e, del: true, delAt: now }); ue = null; }
    const upiRec = upi > 0 ? { amt: upi, at: (P.upi && P.upi.at) || now, chk: uok ? 'ok' : 'pending', ...(uok ? { eid: ue, okAt: (P.upi && P.upi.chk === 'ok' && P.upi.okAt) || now } : {}) } : null;
    const nrow = { ...row, dlv: { at: prev.at || now, lines, amt, ...(disc > 0 ? { disc } : {}), eid, cr, ...(cash > 0 ? { pay: { amt: cash, mode: 'cash', eid: pe } } : {}), ...(upiRec ? { upi: upiRec } : {}) } };
    await putRec('drows', nrow); S.galla = {};
    if (d.rem) { // बदला हुआ दाम इस दुकान के लिए याद रखें (ग्रुप/सामान्य दाम जैसा हो तो अपना दाम हटा दें)
      const pr = { ...(sc.pr || {}) }; let ch = false;
      for (const l of lines) { const it = l.iid && S.items.find((x) => x.id === l.iid); if (!it) continue; const b = baseRate(it, sc);
        if (l.rate === b) { if (l.iid in pr) { delete pr[l.iid]; ch = true; } } else if (pr[l.iid] !== l.rate) { pr[l.iid] = l.rate; ch = true; } }
      if (ch) await putCust({ ...sc, pr, updatedAt: now });
    }
    const dm = !prev.at && S.set.wa && sc.phone ? dlvMsg(nrow, sc) : null;
    if (dm && dm.pl) { // बाकी है: दुकान की चैट संदेश के साथ खुलती है, बिल की QR फ़ोटो कॉपी रहती है; कॉपी न हो तो फ़ोटो वाली खिड़की
      autoChat(sc.phone, dm.t, () => dlvImg(nrow)).then((ok) => { if (!ok) openSheet({ type: 'billimg', did: nrow.id, cap: dm.t }); });
    } else if (dm) waOpen(sc.phone, dm.t);
    closeSheet(); render(); toast(L('दिया ✓', 'Delivered ✓') + (cash + (uok ? upi : 0) ? ' · ' + L('मिला ', 'got ') + fmt(cash + (uok ? upi : 0)) : '') + (upi && !uok ? ' · UPI ' + L('जाँच बाकी', 'to check') : ''));
  }
  if (kind === 'opay') {
    const amt = toPaise(d.amt);
    if (!(amt > 0)) return formErr(f, L('रकम सही लिखें', 'Enter a valid amount'));
    const o = S.orders.find((x) => x.id === S.sheet.id), due = Math.max(0, oTotal(o) - oPaid(o)), now = new Date().toISOString(), c = cust(o.cid);
    if (amt > due) {
      if (!c) return formErr(f, L(`बाकी ${fmt(due)} है। ज़्यादा पैसा एडवांस में रखने के लिए ऑर्डर में ग्राहक जोड़ें`, `Due is ${fmt(due)}. Add a customer to keep the extra as advance`));
      return advAsk(c.name, due, amt - due, async () => {
        if (due > 0) await putRec('orders', { ...o, pays: [...(o.pays || []), { id: db.newId(), at: now, amt: due, ...pm3(d.mode) }] });
        await putEntry({ id: db.newId(), cid: c.id, kind: 'jama', amt: amt - due, note: L(`ऑर्डर #${o.no} से एडवांस`, `Advance from order #${o.no}`), at: now, createdAt: now, mode: pm3(d.mode).mode });
        closeSheet(); render(); toast(L('जमा हो गया', 'Payment saved') + ' · ' + L('एडवांस', 'Advance') + ' ' + fmt(amt - due));
      });
    }
    await putRec('orders', { ...o, pays: [...(o.pays || []), { id: db.newId(), at: now, amt, ...pm3(d.mode) }] });
    closeSheet(); render(); toast(L('जमा हो गया', 'Payment saved') + ' · ' + fmt(amt));
  }
  if (kind === 'gst') {
    const on = d.on === 'on', gstin = (d.gstin || '').trim().toUpperCase();
    if (on && !gstin) return formErr(f, L('GSTIN लिखें', 'Enter the GSTIN'));
    if (gstin && !GSTIN_RE.test(gstin)) return formErr(f, L('GSTIN 15 अक्षर का सही लिखें', 'Enter a valid 15-character GSTIN'));
    S.set.gst = { on, gstin, incl: d.incl !== '0' }; await saveSet(); closeSheet(); render();
    toast(on ? L('✓ GST बिल चालू — अब सामान में GST दर डालें', '✓ GST on — now set item GST rates') : L('GST बंद', 'GST off'));
  }
  if (kind === 'pin') {
    if (!/^\d{4}$/.test(d.p1 || '')) return formErr(f, L('4 अंक का PIN लिखें', 'Enter 4 digits'));
    if (d.p1 !== d.p2) return formErr(f, L('दोनों PIN एक जैसे नहीं', 'PINs do not match'));
    const salt = db.newId(), old = S.set.pin, code = old && old.r ? '' : recNew();
    S.set.pin = { s: salt, h: await pinHash(d.p1, salt), ...(old && old.r ? { r: old.r, rs: old.rs } : { r: await recHash(code, salt), rs: salt }) }; delete S.set.pinFail; LOCK.open = true; await saveSet();
    await closeSheetWait(); render(); toast(L('✓ PIN लग गया', '✓ PIN set'));
    if (code) openSheet({ type: 'pincode', code });
  }
  if (kind === 'pinphone') {
    if (hasRec() || (staffOn() && CL.st)) return formErr(f, L('यह रास्ता बंद है — रिकवरी कोड डालें', 'Use your recovery code'));
    if (pinWait()) return formErr(f, waitTxt(pinWait()));
    const v = (d.v || '').trim(), okv = S.set.shop.phone ? cleanPhone(v) === S.set.shop.phone : v.toLowerCase() === shopName().toLowerCase();
    if (!okv) { await pinBad(); return formErr(f, pinWait() ? waitTxt(pinWait()) : L('मेल नहीं खाया', 'Does not match')); }
    await pinClear(); closeSheet(); render(); toast(L('PIN हटा दिया', 'PIN removed'));
  }
  if (kind === 'pinrec') {
    if (!hasRec()) return;
    if (pinWait()) return formErr(f, waitTxt(pinWait()));
    if ((await recHash(d.code, S.set.pin.rs || S.set.pin.s)) !== S.set.pin.r) { await pinBad(); return formErr(f, pinWait() ? L('5 बार ग़लत। ', '5 wrong tries. ') + waitTxt(pinWait()) : L('कोड मेल नहीं खाया', 'Code does not match')); }
    await pinClear(); closeSheet(); render(); toast(L('PIN हटा दिया — "और" में जाकर नया PIN लगाएँ', 'PIN removed — set a new one in More'));
  }
  if (kind === 'milkc') {
    const num = (v) => Number(String(v || '0').replace(',', '.')), am = num(d.am), pmv = num(d.pm), rate = toPaise(d.rate || '0');
    if (!(am >= 0 && pmv >= 0 && am + pmv > 0 && am + pmv <= 200)) return formErr(f, L('सुबह/शाम लीटर सही लिखें', 'Enter morning/evening litres'));
    if (!(rate > 0)) return formErr(f, L('रेट लिखें', 'Enter the rate'));
    const T = todayKey(), now = new Date().toISOString();
    let c = S.sheet.id ? cust(S.sheet.id) : null;
    if (!c) {
      const name = (d.name || '').trim(); if (!name) return formErr(f, L('नाम लिखें', 'Enter name'));
      const phone = d.phone ? cleanPhone(d.phone) : ''; if (d.phone && !phone) return formErr(f, L('मोबाइल नंबर 10 अंक का हो', 'Mobile must be 10 digits'));
      c = live(S.customers).find((x) => x.name.toLowerCase() === name.toLowerCase() || (phone && x.phone === phone));
      if (!c) c = { id: db.newId(), name, phone, ...(isDist() ? { route: '', cycle: 'day' } : {}), createdAt: now }; else if (phone && !c.phone) c = { ...c, phone };
    }
    const m = c.milk || {};
    await putCust({ ...c, milk: { ...m, on: true, hist: [...(m.hist || []).filter((h) => h.from !== T), { from: T, am: ml(am), pm: ml(pmv), rate }], ex: m.ex || {}, billed: m.billed || {} }, updatedAt: now });
    closeSheet(); render(); toast(L('✓ सेव हो गया', '✓ Saved'));
  }
  if (kind === 'milkday') {
    const num = (v) => Number(String(v || '0').replace(',', '.')), am = num(d.am), pmv = num(d.pm);
    if (!(am >= 0 && pmv >= 0 && am + pmv <= 200)) return formErr(f, L('लीटर सही लिखें', 'Enter valid litres'));
    const c = cust(S.sheet.id), m = pruneEx(c.milk, todayKey());
    await putCust({ ...c, milk: { ...m, ex: { ...m.ex, [S.sheet.d]: [ml(am), ml(pmv)] } }, updatedAt: new Date().toISOString() }); closeSheet(); render();
  }
  if (kind === 'promise') {
    const day = d.day || '', amt = d.amt ? toPaise(d.amt) : 0;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < todayKey()) return formErr(f, L('आज या आगे की तारीख़ चुनें', 'Pick today or a later date'));
    if (d.amt && !(amt > 0)) return formErr(f, L('रकम सही लिखें', 'Enter a valid amount'));
    const c = cust(S.sheet.id); await putCust({ ...c, promise: { day, amt, at: new Date().toISOString() }, updatedAt: new Date().toISOString() });
    closeSheet(); render(); toast(L(`✓ वादा लिखा — ${dayAbs(day)} सुबह याद आएगी`, `✓ Saved — reminder on ${dayAbs(day)}`));
  }
  if (kind === 'ask') { askRun((d.q || '').trim()); return; }
  if (kind === 'sup') {
    const name = d.name.trim(), phone = d.phone ? cleanPhone(d.phone) : '', dcode = (d.dcode || '').trim().toLowerCase();
    if (!name) return formErr(f, L('नाम लिखें', 'Enter name'));
    if (d.phone && !phone) return formErr(f, L('मोबाइल नंबर 10 अंक का हो', 'Mobile must be 10 digits'));
    if (dcode && !/^[a-z0-9]{6}$/.test(dcode)) return formErr(f, L('कोड 6 अक्षर का होता है', 'The code has 6 characters'));
    const old = d.old ? toPaise(d.old) : 0;
    if (d.old && !(old >= 0)) return formErr(f, L('पुराना बाकी सही लिखें', 'Enter a valid old balance'));
    const now = new Date().toISOString();
    if (S.sheet.id) { await putRec('suppliers', { ...S.suppliers.find((x) => x.id === S.sheet.id), name, phone, dcode, updatedAt: now }); closeSheet(); render(); return; }
    const x = { id: db.newId(), name, phone, dcode, createdAt: now };
    await putRec('suppliers', x);
    if (old > 0) await putRec('stx', { id: db.newId(), sid: x.id, kind: 'buy', amt: old, note: L('पुराना बाकी', 'Old balance'), at: now });
    closeSheetGo('#/s/' + x.id);
  }
  if (kind === 'stx') {
    const sup = S.suppliers.find((y) => y.id === (S.sheet.sid || route().id)), inp = {};
    for (const i of (S.sheet.k === 'buy' && sup.items) || []) inp[i.id] = { c: d['c_' + i.id], q: d['q_' + i.id] };
    const bl = buyLines((S.sheet.k === 'buy' && sup.items) || [], inp), amt = bl.amt > 0 ? bl.amt : toPaise(d.amt);
    if (!(amt > 0)) return formErr(f, L('कैरेट/मात्रा भरें या रकम लिखें', 'Enter crates/quantity or the amount'));
    if (bl.lines.length) d.lines = bl.lines;
    const at = !d.date || d.date === todayStr() ? new Date().toISOString() : new Date(d.date + 'T12:00:00').toISOString();
    const sk = S.sheet.k;
    const run = async () => {
      if (sk === 'buy' && d.from && d.from !== 'later') await putRec('stx', { id: db.newId(), sid: sup.id, kind: 'pay', amt, note: L('माल के साथ दिया', 'Paid with goods'), at, from: d.from });
      const rec = { id: db.newId(), sid: sup.id, kind: sk, amt, note: (d.note || '').trim(), at, ...(d.lines ? { lines: d.lines } : {}), ...(sk === 'pay' ? { from: d.from || 'galla' } : d.due ? { dueDay: d.due } : {}) };
      const save = async () => { await putRec('stx', rec); S.galla = {}; closeSheet(); render(); toast(L('सेव हो गया', 'Saved') + ' · ' + fmt(amt)); };
      if (sk === 'pay') { const due = Math.max(0, stxOf(sup.id).filter((t) => !t.del).reduce((a, t) => a + (t.kind === 'buy' ? t.amt : -t.amt), 0)); if (amt > due) return advAsk(sup.name, due, amt - due, save); }
      await save();
    };
    // गल्ले में जितना है उससे ज़्यादा "गल्ले से" दिया? चेतावनी दें, पर सेव फिर भी होने दें
    const g = d.from === 'galla' ? dayCash(dayKey(at), S) : null;
    if (g && !g.noBase && amt > Math.max(0, g.expected)) return openSheet({ type: 'confirm', title: L('गल्ले में इतना पैसा नहीं है', 'Not enough cash in the drawer'), text: L(`हिसाब से गल्ले में अभी ${fmt(Math.max(0, g.expected))} है और आप ${fmt(amt)} गल्ले से दे रहे हैं। पैसा कहीं और से (ऊपर / घर / ऑनलाइन) दिया हो तो "रहने दें" दबाकर बदल दें। फिर भी सेव करें?`, `By the books the drawer has ${fmt(Math.max(0, g.expected))} and you are paying ${fmt(amt)} from it. If it came from elsewhere, cancel and change it. Save anyway?`), yes: L('फिर भी सेव करें', 'Save anyway'), run });
    await run();
  }
  if (kind === 'sitem') {
    const name = (d.name || '').trim(), rate = toPaise(d.rate), cr = Number(d.cr) > 0 ? Math.round(Number(d.cr)) : 0;
    if (!name) return formErr(f, L('सामान का नाम लिखें', 'Enter item name'));
    if (!(rate > 0)) return formErr(f, L('दाम लिखें', 'Enter rate'));
    const sup = S.suppliers.find((y) => y.id === route().id), its = sup.items || [], it = { id: S.sheet.edit || db.newId(), name, unit: d.unit || 'पैकेट', rate, cr };
    await putRec('suppliers', { ...sup, items: S.sheet.edit ? its.map((i) => (i.id === it.id ? it : i)) : [...its, it] });
    S.sheet = { type: 'srate' }; render(); toast(L('सेव हो गया', 'Saved'));
  }
  if (kind === 'dcat') {
    if (!DCAT_T[d.dcat]) return;
    S.set.dcat = d.dcat; await saveSet(); closeSheet(); render(); toast(L('सेव हो गया, कुछ नहीं मिटा', 'Saved, nothing deleted'));
  }
  if (kind === 'dret') {
    const rc = cust(S.sheet.cid), it = S.items.find((x) => x.id === d.iid), qty = Number(String(d.qty).replace(',', '.')), rate = toPaise(d.rate);
    if (!it) return formErr(f, L('सामान चुनें', 'Choose an item'));
    if (!(qty > 0)) return formErr(f, L('मात्रा लिखें', 'Enter quantity'));
    if (!(rate >= 0)) return formErr(f, L('दाम लिखें', 'Enter rate'));
    const amt = lineAmt({ qty, rate, per: it.per || 1 }), now = new Date().toISOString(), note = (L('वापसी: ', 'Return: ') + `${it.name} ${qn(qty)} ${it.unit}` + ((d.note || '').trim() ? ' · ' + d.note.trim() : '')).slice(0, 80);
    if (!(amt > 0)) return formErr(f, L('रकम शून्य है', 'Amount is zero'));
    // ठीक माल गिने जाने वाले स्टॉक में वापस जाए; ख़राब माल स्टॉक में नहीं आता (बिक्री में पहले ही घट चुका है)
    const pid = it.gp ? it.id : it.pool || '', pool = pid && S.items.find((x) => x.id === pid);
    const eid = db.newId();
    await putEntry({ id: eid, cid: rc.id, kind: 'jama', amt, ret: true, note, at: now, createdAt: now });
    if (pool && d.back === 'stock') { const g = gramsOf(it, qty); if (g > 0) await putRec('items', { ...pool, gm: [...(pool.gm || []), { id: db.newId(), at: now, k: 'ret', g, note: rc.name.slice(0, 30), eid }], updatedAt: now }); }
    closeSheet(); render(); toast(L('वापसी सेव · बाकी से घटा ', 'Return saved · due reduced by ') + fmt(amt));
  }
  if (kind === 'gmv') {
    const qty = Number(String(d.qty).replace(',', '.')), k = S.sheet.k, pool = S.items.find((x) => x.id === S.sheet.id);
    if (!Number.isFinite(qty) || qty < 0 || (k !== 'count' && !(qty > 0)) || qty > 1e6) return formErr(f, L('मात्रा सही लिखें', 'Enter a valid quantity'));
    const g = toBase(d.u || pool.unit, qty), cost = k === 'in' && d.cost ? toPaise(d.cost) : 0, exp = k === 'in' && /^\d{4}-\d{2}-\d{2}$/.test(d.exp || '') ? d.exp : '';
    if (cost < 0 || Number.isNaN(cost)) return formErr(f, L('दाम सही लिखें', 'Enter a valid price'));
    const mv = { id: db.newId(), at: new Date().toISOString(), k, g, ...((d.note || '').trim() ? { note: d.note.trim() } : {}), ...(cost > 0 ? { cost } : {}), ...(exp ? { exp } : {}), ...(k === 'count' ? { was: poolNow(pool, S.items, S.drows, S.bills) } : {}) };
    await putRec('items', { ...pool, gm: [...(pool.gm || []), mv], updatedAt: mv.at }); closeSheet(); render(); toast(L('स्टॉक सेव हो गया', 'Stock saved'));
  }
  if (kind === 'stkin' || kind === 'stkset') {
    const qty = Number(String(d.qty).replace(',', '.'));
    if (!Number.isFinite(qty) || qty < 0 || (kind === 'stkin' && !(qty > 0))) return formErr(f, L('मात्रा सही लिखें', 'Enter a valid quantity'));
    const it = S.items.find((x) => x.id === S.sheet.id), now = new Date().toISOString();
    if (kind === 'stkset') await putRec('items', { ...it, stk: { base: qty, at: now }, ins: [] });
    else await putRec('items', { ...it, stk: it.stk || { base: 0, at: now }, ins: [...(it.ins || []).slice(-200), { at: now, qty, note: (d.note || '').trim() }] });
    closeSheet(); render(); toast(L('स्टॉक सेव हो गया', 'Stock saved'));
  }
  if (kind === 'loyal') {
    const per = Math.round(Number(d.per)), val = Number(d.val), min = Math.round(Number(d.min));
    if (!(per >= 1) || !(val > 0) || !(min >= 1)) return formErr(f, L('सारे खाने सही भरें', 'Fill all fields correctly'));
    S.set.loyal = { on: !!d.on, per, val, min }; await saveSet(); closeSheet(); render(); toast(d.on ? L('ग्राहक पॉइंट चालू ✓', 'Points on ✓') : L('पॉइंट बंद', 'Points off'));
  }
  if (kind === 'cat') {
    if (!d.cat) return;
    S.set.cat = d.cat; await saveSet(); closeSheet(); render(); toast(L('कैटेगरी सेव हो गई', 'Category saved'));
  }
  if (kind === 'line') {
    const qty = Number(String(d.qty).replace(',', '.')), rate = toPaise(d.rate);
    if (!(qty > 0) || qty > 9999) return formErr(f, L('मात्रा सही लिखें', 'Enter a valid quantity'));
    if (!(rate >= 0)) return formErr(f, L('दाम सही लिखें', 'Enter a valid price'));
    const ln = C().lines[S.sheet.i]; Object.assign(ln, { qty: Math.round(qty * 1000) / 1000, rate });
    if (route().name === 'onew') { if (d.date && d.date !== S.ord.day) ln.date = d.date; else delete ln.date; }
    closeSheet(); render();
  }
  if (kind === 'item') {
    const name = d.name.trim(), rate = toPaise(d.rate);
    if (!name) return formErr(f, L('नाम लिखें', 'Enter name'));
    if (!(rate > 0)) return formErr(f, L('दाम लिखें', 'Enter the price'));
    const dup = liveItems().find((i) => i.name.toLowerCase() === name.toLowerCase() && i.id !== S.sheet.id);
    if (dup) return formErr(f, L('यह सामान पहले से सूची में है', 'This item is already in the list'));
    const now = new Date().toISOString();
    if (isDist() && d.pk === 'crate' && !(Number(d.pp) > 0) && d.unit === 'लीटर') d.pp = '12'; // कैरेट में दूध हमेशा 12 लीटर
    if (isDist() && d.pk && !(Number(d.pp) > 0)) return formErr(f, L('1 कैरेट / पैकेट में कितने पीस, लिखें', 'Enter pieces per crate / packet'));
    const bc = (d.bc || '').trim(), cost = d.cost ? toPaise(d.cost) : 0;
    if (bc && liveItems().some((i) => i.bc === bc && i.id !== S.sheet.id)) return formErr(f, L('यह बारकोड पहले से किसी और सामान पर है', 'This barcode is already used'));
    const fx = S.set.mode === 'full' ? { cost: cost > 0 ? cost : 0, low: Number(d.low) > 0 ? Number(d.low) : 0, bc, ...(gstOn() ? { gst: GST_RATES.includes(Number(d.gst)) ? Number(d.gst) : 0, hsn: (d.hsn || '').replace(/\D/g, '').slice(0, 8) } : {}) } : {};
    const unit = d.unit || 'पीस', dx = isDist() ? { co: d.co || '', pk: d.pk && Number(d.pp) > 0 ? d.pk : '', pp: d.pk && Number(d.pp) > 0 ? Number(d.pp) : 0 } : {};
    if (isDist()) {
      const gp = !!d.gp, g = Math.round(Number(d.g) || 0);
      if (gp && g) return formErr(f, L('खुला सामान या पैकेट, कोई एक चुनें', 'Choose loose or packet, not both'));
      if (g && (g < 1 || g > 100000)) return formErr(f, L('पैकेट का वज़न ग्राम में सही लिखें', 'Enter packet weight in grams'));
      if (g && !d.pool) return formErr(f, L('पहले खुले पनीर का सामान बनाएँ', 'Add the loose paneer item first'));
      if (g && baseOf((S.items.find((x) => x.id === d.pool) || {}).unit) === 'pc') return formErr(f, L('पीस वाले स्टॉक से ग्राम के पैकेट नहीं बनते', 'Gram packets need a kg or litre stock'));
      if (S.sheet.id && !gp && S.items.some((x) => !x.del && x.pool === S.sheet.id)) return formErr(f, L('इस स्टॉक से पैकेट जुड़े हैं, इसे बंद नहीं कर सकते', 'Packets use this stock; cannot turn it off'));
      const gr = {}; for (const [k] of PGROUPS) { const v = String(d['gr_' + k] || '').trim(); if (v === '') continue; const r = toPaise(v); if (!(r >= 0)) return formErr(f, L('ग्रुप का दाम सही लिखें', 'Enter a valid group rate')); gr[k] = r; }
      Object.assign(dx, { dc: ['dairy', 'paneer', 'other'].includes(d.dc) ? d.dc : dcOf({ name }), gp, g: g || 0, pool: g ? d.pool : '', gr, cost: cost > 0 ? cost : 0 });
    }
    const it = S.sheet.id ? { ...S.items.find((x) => x.id === S.sheet.id), name, rate, unit, per: perOf(unit), ...dx, ...fx, updatedAt: now } : { id: db.newId(), name, rate, unit, per: perOf(unit), ...dx, ...fx, createdAt: now };
    if (d.milk !== undefined) { const mv = String(d.milk).trim(); if (mv === '') delete it.milk; else if (Number(mv.replace(',', '.')) >= 0) it.milk = Math.round(Number(mv.replace(',', '.')) * 1000) / 1000; }
    await putRec('items', it); onlineSoon();
    const toBill = S.sheet.from === 'bill' && C();
    if (toBill) { addLine(it); toBill.q = ''; }
    if (ev.submitter && ev.submitter.dataset.next) { S.sheet = { type: 'item', unit, co: dx.co }; render(); toast(L('जुड़ गया: ', 'Added: ') + name); return; }
    closeSheet(); render(); if (!toBill) toast(L('सेव हो गया', 'Saved'));
  }
  if (kind === 'qsale') {
    const amt = toPaise(d.amt); if (!(amt > 0)) return formErr(f, L('रकम सही लिखें', 'Enter a valid amount'));
    const key = S.sheet.key, day = S.days.find((x) => x.id === key) || { id: key }, qs = [...(day.qs || [])], i = qs.findIndex((x) => x.id === S.sheet.id);
    const rec = { ...(i >= 0 ? qs[i] : { id: db.newId(), at: key === todayKey() ? new Date().toISOString() : key + 'T12:00:00' }), amt, mode: pm3(d.mode).mode, note: (d.note || '').trim() };
    if (i >= 0) qs[i] = rec; else qs.push(rec);
    await qsSave(day, qs); closeSheet(); render(); toast(L('बिक्री लिखी गई', 'Sale saved') + ' · ' + fmt(amt));
    return;
  }
  if (kind === 'rng') { RNG.a = d.a || ''; RNG.b = d.b || ''; render(); return; }
  if (kind === 'fixed') {
    const fx = []; for (let i = 0; i < 12; i++) { const n = (d['n_' + i] || '').trim(), a = toPaise(d['a_' + i] || ''); if (n && a > 0) fx.push({ n, a }); }
    S.set.fixed = fx; S.set.budget = toPaise(d.budget || '') > 0 ? toPaise(d.budget) : 0; await saveSet(); closeSheet(); render(); toast(L('सेव हो गया', 'Saved'));
  }
  if (kind === 'exp') {
    const amt = toPaise(d.amt);
    if (!(amt > 0)) return formErr(f, L('रकम सही लिखें', 'Enter a valid amount'));
    const sh = S.sheet, key = route().q.get('d') || todayKey();
    const at = key === todayKey() ? new Date().toISOString() : new Date(key + 'T12:00:00').toISOString();
    const x = sh.id ? { ...S.expenses.find((e) => e.id === sh.id), amt, note: (d.note || '').trim(), ...(d.from ? { from: d.from } : {}) } : { id: db.newId(), at, amt, note: (d.note || '').trim(), kind: sh.k, ...(d.from ? { from: d.from } : {}) };
    await putRec('expenses', x); S.galla = {};
    closeSheet(); render(); toast(L('सेव हो गया', 'Saved'));
  }
  if (kind === 'olump') {
    const os = dueOrders(S.orders, S.sheet.id), tot = os.reduce((t, o) => t + oDue(o), 0), amt = toPaise(d.amt);
    if (!(amt > 0)) return formErr(f, L('रकम सही लिखें', 'Enter a valid amount'));
    if (amt > tot) return formErr(f, L(`कुल बाकी सिर्फ़ ${fmt(tot)} है, इससे ज़्यादा नहीं ले सकते`, `Total due is only ${fmt(tot)}`));
    const at = !d.date || d.date === todayStr() ? new Date().toISOString() : new Date(d.date + 'T12:00:00').toISOString(), note = (d.note || '').trim() || L('एक साथ जमा', 'Paid together');
    const { parts } = splitPay(os, amt);
    for (const p of parts) { const o = S.orders.find((x) => x.id === p.id); await putRec('orders', { ...o, pays: [...(o.pays || []), { id: db.newId(), at, amt: p.amt, note, lump: 1, ...pm3(d.mode) }] }); }
    closeSheet(); render(); toast(L(`${fmt(amt)} जमा हो गया (${parts.length} ऑर्डर में बँटा)`, `${fmt(amt)} saved (split over ${parts.length} orders)`)); return;
  }
  if (kind === 'ecalc') {
    const amt = toPaise(d.amt || '0');
    if (!(amt > 0) || amt > 999999999) return formErr(f, L('रकम सही लिखें', 'Enter a valid amount'));
    if (S.entry) S.entry.digits = amtStr(amt);
    closeSheet(); render(); return;
  }
  if (kind === 'opening') {
    const amt = toPaise(d.amt || '0');
    if (!(amt >= 0)) return formErr(f, L('रकम सही लिखें', 'Enter a valid amount'));
    const key = S.sheet.key, day = S.days.find((x) => x.id === key) || { id: key };
    await putRec('days', { ...day, opening: amt }); S.galla = {};
    closeSheet(); render();
  }
  if (kind === 'close' && xs()) {
    const moved = toPaise(d.moved || '0'), paytm = d.paytm ? toPaise(d.paytm) : 0, upc = d.upc ? toPaise(d.upc) : null;
    if (!(moved >= 0)) return formErr(f, L('ऊपर रखे नोट की रकम सही लिखें', 'Enter the notes moved'));
    if (d.paytm && !(paytm >= 0)) return formErr(f, L('UPI की रकम सही लिखें', 'Enter a valid UPI amount'));
    const key = route().q.get('d') || todayKey(), day = S.days.find((x) => x.id === key) || { id: key }, x = xsCalc(key, moved, paytm);
    await putRec('days', { ...day, moved, paytm: paytm || 0, xcash: x.xcash, xupi: x.xupi, ...(upc !== null && upc >= 0 ? { upc } : {}), closedAt: day.closedAt || new Date().toISOString() }); S.galla = {};
    render(); toast(L('आज का हिसाब बंद ✓', 'Day closed ✓') + ' · ' + L('नकद बिक्री', 'Cash sales') + ' ' + fmt(x.xcash) + ' · UPI ' + fmt(x.xupi));
  } else if (kind === 'close') {
    const counted = toPaise(d.counted), moved = d.moved ? toPaise(d.moved) : 0;
    if (!(counted >= 0)) return formErr(f, L('गिना हुआ पैसा लिखें', 'Enter the counted cash'));
    if (!(moved >= 0) || moved > counted) return formErr(f, L('ऊपर रखा पैसा, गिने हुए से ज़्यादा नहीं हो सकता', 'Moved cannot be more than counted'));
    const key = route().q.get('d') || todayKey(), day = S.days.find((x) => x.id === key) || { id: key };
    const paytm = d.paytm ? toPaise(d.paytm) : 0, x = xs() ? xsCalc(key, counted, paytm) : { xcash: 0, xupi: 0 };
    if (d.paytm && !(paytm >= 0)) return formErr(f, L('UPI की रकम सही लिखें', 'Enter a valid UPI amount'));
    await putRec('days', { ...day, counted, moved, paytm: paytm || 0, xcash: x.xcash, xupi: x.xupi, closedAt: day.closedAt || new Date().toISOString() }); S.galla = {};
    render(); toast(L('दिन बंद हो गया ✓', 'Day closed ✓'));
  }
  if (kind === 'entry-edit') {
    const e = S.entries.find((x) => x.id === S.sheet.id);
    const amt = toPaise(d.amt);
    if (!(amt > 0)) return formErr(f, L('रकम सही लिखें', 'Enter a valid amount'));
    const mode = e.kind === 'jama' && !e.open && !e.ret ? d.mode || 'cash' : undefined;
    const changed = amt !== e.amt || (d.note || '') !== (e.note || '') || (mode && mode !== (e.mode || 'cash'));
    if (changed) await putEntry({ ...e, amt, note: (d.note || '').trim(), ...(mode ? { mode } : {}), edits: [...(e.edits || []), { at: new Date().toISOString(), amt: e.amt, note: e.note || '', mode: e.mode }] });
    closeSheet(); render(); if (changed) toast(L('बदलाव सेव हो गया', 'Change saved'));
  }
}

const ACT = {
  'pick-mode': (t) => { S.pickMode = t.dataset.k; render(); },
  'ob-lang': (t) => { S.set.lang = t.dataset.k === 'en' ? 'en' : 'hi'; render(); },
  'ob-cat': (t) => { const ob = obDraft(); ob.cat = t.dataset.k; S.pickMode = suggestMode(ob.cat); render(); },
  'ob-next': () => { if (obDraft().cat) return go('#/setup?s=5'); const p = $app.querySelector('[data-err]'); if (p) p.textContent = L('दुकान का प्रकार चुनें', 'Choose the shop type'); },
  lang: async () => { S.set.lang = S.set.lang === 'en' ? 'hi' : 'en'; if (S.set.onboarded) await saveSet(); render(); },
  large: async () => { S.set.large = !S.set.large; await saveSet(); render(); },
  demo: async () => {
    const d = demoData();
    for (const k of db.DATA) for (const o of d[k] || []) await putRec(k, o);
    S.set = { ...S.set, onboarded: true, demo: true, welcome: 1, cat: S.set.cat || 'kirana', mode: S.pickMode, shop: { ...S.set.shop, name: S.set.shop.name || L('गुप्ता जनरल स्टोर (डेमो)', 'Gupta General Store (demo)') } };
    await saveSet(); go(homeRoute());
  },
  'demo-end': () => openSheet({ type: 'confirm', title: L('असली हिसाब शुरू करें?', 'Start real accounts?'), text: L('डेमो के सारे नमूना ग्राहक और एंट्री हट जाएँगी। आपका अपना कोई डेटा नहीं हटेगा।', 'All demo customers and entries will be removed. Your own data stays.'), yes: L('हाँ, शुरू करें', 'Yes, start'), run: async () => {
    for (const k of db.DATA) S[k] = S[k].filter((o) => !o.demo);
    await db.wipe(); for (const k of db.DATA) for (const o of S[k]) await db.put(k, o);
    S.set.demo = false; if (/\(डेमो\)|\(demo\)/.test(S.set.shop.name)) { S.set.shop.name = ''; S.set.onboarded = false; } await saveSet(); go(S.set.onboarded ? homeRoute() : '#/setup', true);
  } }),
  'confirm-yes': async () => { const r = S.sheet.run; await closeSheetWait(); await r(); },
  'sheet-close': closeSheet,
  'sheet-bg': (t, ev) => { if (ev.target === t) closeSheet(); },
  ktab: (t) => { S.ui.tab = S.ui.tab === t.dataset.k && t.dataset.k !== 'all' ? 'all' : t.dataset.k; render(); },
  'add-cust': () => openSheet({ type: 'cust' }),
  'cust-edit': () => openSheet({ type: 'cust', id: route().id }),
  'cust-del': () => { const id = S.sheet.id; openSheet({ type: 'confirm', title: L('ग्राहक हटाएँ?', 'Delete customer?'), text: L('ग्राहक और उसका हिसाब "हटाई गई एंट्री" में चला जाएगा, वहाँ से वापस ला सकते हैं।', 'The customer moves to Deleted items; you can restore later.'), yes: L('हटाएँ', 'Delete'), run: async () => { await putCust({ ...cust(id), del: true, delAt: new Date().toISOString() }); go('#/khata', true); toast(L('ग्राहक हटाया गया', 'Customer deleted'), async () => { await putCust({ ...cust(id), del: false }); render(); }); } }); },
  'entry-open': (t) => openSheet({ type: 'entry', id: t.dataset.id }),
  'entry-del': async () => { const e = S.entries.find((x) => x.id === S.sheet.id); await putEntry({ ...e, del: true, delAt: new Date().toISOString() }); closeSheet(); render(); toast(L('एंट्री हटाई गई', 'Entry deleted'), async () => { await putEntry({ ...e, del: false }); render(); }); },
  undo: async () => { const u = toast.undo; $toast.innerHTML = ''; toast.undo = null; if (u) await u(); },
  kind: (t) => { S.entry.kind = t.dataset.k; render(); },
  emode: (t) => { S.entry.mode = t.dataset.k; render(); },
  key: (t) => { const E = S.entry, k = t.dataset.k; if (k === '⌫') E.digits = E.digits.slice(0, -1); else if (!/\.\d\d$/.test(E.digits) && (E.digits + k).replace(/^0+/, '').split('.')[0].length <= 7) E.digits = (E.digits + k).replace(/^0+(?=\d)/, ''); render(); },
  'cust-pick': (t) => { S.entry.cid = t.dataset.id; S.entry.q = ''; render(); },
  'cust-clear': () => { S.entry.cid = null; render(); },
  'cust-new-q': () => openSheet({ type: 'cust', name: S.entry.q.trim(), from: 'entry' }),
  mic: () => startMic(),
  'wa-toggle': async () => { S.set.wa = !S.set.wa; await saveSet(); render(); },
  'rcpt-toggle': async () => { S.set.rcpt = S.set.rcpt === false; await saveSet(); renderSheet(); },
  'ent-rcpt': async () => { const e = S.entries.find((x) => x.id === S.sheet.id), c = e && cust(e.cid); if (!c) return; const t = timeline(entriesOf(c.id)).find((x) => x.id === e.id), after = t ? t.after : 0; S.sheet = { type: 'billimg', eid: e.id, cap: entryText({ shop: shopName(), name: c.name.split(' ')[0], kind: e.kind, amt: e.amt, after, lang: S.set.lang, link: payShort(after), app: APP_URL }) }; renderSheet(); },
  'khata-link': () => { const c = cust(route().id); if (!c) return; const link = khataLink(c), txt = L(`नमस्ते ${c.name.split(' ')[0]} जी, ${shopName()} में आपका पूरा हिसाब यहाँ देखें:\n${link}\nधन्यवाद।`, `Hi ${c.name.split(' ')[0]}, see your full account at ${shopName()}:\n${link}`); if (c.phone) waOpen(c.phone, txt); else shareText(txt, shopName()); },
  'rl-send': (t) => rlSend(t.dataset.id),
  'rl-next': () => { const n = rlList().find((r) => !rlSent().includes(r.c.id) && r.c.phone); if (n) rlSend(n.c.id); },
  'entry-save': saveEntry,
  'remind-wa': () => { const c = cust(route().id); waOpen(c.phone, reminder(c, account(entriesOf(c.id)).bal)); }, // सीधे ग्राहक की चैट; संदेश में भुगतान पेज का लिंक
  'rem-img-wa': () => { const c = cust(route().id); openSheet({ type: 'billimg', rcid: c.id, cap: reminder(c, account(entriesOf(c.id)).bal) }); },
  'remind-sms': () => { const c = cust(route().id); const body = encodeURIComponent(reminder(c, account(entriesOf(c.id)).bal)); location.href = c.phone ? `sms:+91${c.phone}?body=${body}` : `sms:?body=${body}`; },
  'upi-share': () => { if (!S.set.shop.vpa) { toast(L('पहले "और" में अपनी UPI ID जोड़ें', 'Add your UPI ID in More first')); openSheet({ type: 'shop' }); return; } const c = cust(route().id); shareText(reminder(c, account(entriesOf(c.id)).bal), shopName()); },
  'stmt-share': () => {
    const c = cust(route().id), tl = timeline(entriesOf(c.id)).slice(0, 20);
    const lines = tl.map((e) => `${new Date(e.at).toLocaleDateString('en-IN')}  ${e.kind === 'udhar' ? L('उधार', 'Credit') : L('जमा', 'Paid')} ${fmt(e.amt)}${e.note ? ' (' + e.note + ')' : ''}  → ${fmt(e.after)}`);
    shareText(`${shopName()} — ${c.name}\n${L('हिसाब', 'Statement')}\n\n${lines.join('\n')}\n\n${L('अभी बाकी', 'Balance now')}: ${fmt(account(entriesOf(c.id)).bal)}`, c.name);
  },
  'shop-edit': () => openSheet({ type: 'shop' }),
  'set-mode': async (t) => { S.set.mode = t.dataset.k; await saveSet(); render(); toast(t.dataset.k === 'udhar' ? L('अब सिर्फ़ उधार खाता दिखेगा', 'Now showing credit book only') : t.dataset.k === 'dist' ? L('अब वितरक वाला ऐप दिखेगा', 'Now showing distributor app') : L('अब पूरी दुकान दिखेगी', 'Now showing full shop')); },
  backup: async () => {
    const data = await db.exportAll();
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `dukandar-diary-backup-${todayStr()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    S.set.lastBackup = new Date().toISOString(); await saveSet();
    toast(L('बैकअप फ़ाइल बन गई — इसे Google Drive या WhatsApp पर खुद को भेज दें', 'Backup ready — save it to Drive or send to yourself'));
  },
  restore: () => document.getElementById('restore-file').click(),
  'go-trash': () => go('#/trash'),
  back: (t, ev) => { ev.preventDefault(); if (NAV.length > 1) history.back(); else go(t.getAttribute('href') || homeRoute(), true); },
  'restore-item': async (t) => {
    const id = t.dataset.id, k = t.dataset.t;
    if (k === 'c') await putCust({ ...cust(id), del: false });
    else if (k === 'b') await setBillDel(id, false);
    else if (k === 'x') await putRec('expenses', { ...S.expenses.find((e) => e.id === id), del: false });
    else if (k === 's') await putRec('suppliers', { ...S.suppliers.find((e) => e.id === id), del: false });
    else if (k === 't') await putRec('stx', { ...S.stx.find((e) => e.id === id), del: false });
    else await putEntry({ ...S.entries.find((e) => e.id === id), del: false });
    render(); toast(L('वापस आ गया', 'Restored'));
  },
  'pick-file': (t) => {
    if (t.dataset.k === 'logo-file') pickFile('image/*', async (f) => { try { S.brand.logo = await logoFromFile(f); S.brand.logoCfg = null; await saveBrand(); render(); toast(L('लोगो लग गया ✓', 'Logo added ✓')); } catch (e) { toast(L('यह फ़ोटो नहीं खुली', 'Could not open this image')); } });
    else pickFile('image/*', async (f) => { try { S.brand.sign = await signFromFile(f); await saveBrand(); render(); toast(L('सिग्नेचर लग गया ✓', 'Signature added ✓')); } catch (e) { toast(L('फ़ोटो में साइन नहीं मिला। सफ़ेद काग़ज़ पर गहरे पेन से साइन करके फ़ोटो लें।', 'No signature found. Sign on white paper with a dark pen.')); } });
  },
  'logo-del': async () => { S.brand.logo = ''; S.brand.logoCfg = null; await saveBrand(); render(); },
  'sign-del': async () => { S.brand.sign = ''; await saveBrand(); render(); },
  'sign-open': () => openSheet({ type: 'sign' }),
  'sig-clear': () => { const cv = $sheet.querySelector('#sigpad'); cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); sigDrawn = false; },
  'sig-save': async () => {
    const cv = $sheet.querySelector('#sigpad'), t = sigDrawn && trimCanvas(cv);
    if (!t) { toast(L('पहले साइन करें', 'Please sign first')); return; }
    S.brand.sign = t.toDataURL('image/png'); await saveBrand(); closeSheet(); render(); toast(L('सिग्नेचर सेव हो गया ✓', 'Signature saved ✓'));
  },
  'bill-theme': async (t) => { S.set.billTheme = t.dataset.k; await saveSet(); render(); },
  'bill-sample': () => openSheet({ type: 'billimg' }),
  'bill-photo': () => openSheet({ type: 'billimg', id: S.sheet.id }),
  'dlv-img': () => { const row = S.drows.find((x) => x.id === S.sheet.id), sc = row && cust(row.cid); openSheet({ type: 'billimg', did: S.sheet.id, ...(sc ? { cap: dlvMsg(row, sc).t } : {}) }); },
  'billimg-send': async () => {
    if (!BIMG.blob) { toast(L('फ़ोटो बन रही है, एक पल…', 'Preparing image…')); return; }
    const sh = S.sheet, no = sh.eid ? (cust((S.entries.find((x) => x.id === sh.eid) || {}).cid) || { name: '' }).name.replace(/\s+/g, '-') : sh.qamt ? String(sh.qamt / 100) : sh.rcid ? (cust(sh.rcid).name || '').replace(/\s+/g, '-') : sh.did ? sh.did.replace(/[^0-9a-z-]/gi, '-') : sh.cid ? (cust(sh.cid).name || '').replace(/\s+/g, '-') : sh.oid ? S.orders.find((x) => x.id === sh.oid).no : S.bills.find((x) => x.id === sh.id).no;
    const r = await shareFile(BIMG.blob, `${sh.eid ? 'rasid' : sh.qamt ? 'qr' : sh.rcid ? 'yaad' : sh.did ? 'bill' : sh.cid ? 'hisaab' : sh.oid ? 'order' : 'bill'}-${no}.png`, shopName(), sh.cap || '');
    if (r === 'download') {
      if (sh.cap) { try { await navigator.clipboard.writeText(sh.cap); } catch (e) { /* कॉपी न हो तो भी फ़ोटो तो है */ } }
      toast(sh.cap ? L('फ़ोटो डाउनलोड हो गई, संदेश कॉपी हो गया — WhatsApp में फ़ोटो जोड़कर भेजें', 'Image downloaded, message copied — attach the image in WhatsApp') : L('फ़ोटो डाउनलोड हो गई — WhatsApp में भेज दें', 'Image downloaded — send it on WhatsApp'));
    }
  },
  'billimg-chat': async () => { // सीधे ग्राहक की चैट: फ़ोटो क्लिपबोर्ड में, संदेश wa.me से (वेब ऐप फ़ोटो को किसी एक चैट में सीधे नहीं भेज सकता)
    if (!BIMG.blob) { toast(L('फ़ोटो बन रही है, एक पल…', 'Preparing image…')); return; }
    const sh = S.sheet, sc = sheetCust(sh); if (!sc || !sc.phone) return;
    if (await nativeShare(sc.phone, sh.cap || '', BIMG.blob)) return;
    let ok = false;
    try { if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write && BIMG.blob.type === 'image/png') { await navigator.clipboard.write([new ClipboardItem({ 'image/png': BIMG.blob })]); ok = true; } } catch (e) { ok = false; }
    waOpen(sc.phone, sh.cap || '');
    toast(ok ? L('फ़ोटो कॉपी हो गई — चैट में कीबोर्ड के क्लिपबोर्ड से फ़ोटो चिपकाएँ', 'Image copied — paste it in the chat from the keyboard clipboard') : L('फ़ोटो कॉपी नहीं हो पाई — "एक साथ" वाला बटन दबाएँ', 'Could not copy the image — use the "together" button'));
  },
  'sheet-go': (t, ev) => { ev.preventDefault(); closeSheetGo(t.getAttribute('href')); },
  wgo: (t, ev) => { ev.preventDefault(); go(t.getAttribute('href'), true); },
  'welcome-done': async () => { S.set.welcome = 1; await saveSet(); go(homeRoute(), true); toast(L('सब तैयार! अब पहला बिल बनाएँ', 'All set! Make your first bill')); },
  'welcome-hide': async () => { S.set.welcome = 1; await saveSet(); render(); },
  'cash-open': () => openSheet({ type: 'cashstart' }),
  'lg-icon': (t) => { LG.icon = t.dataset.k; render(); },
  'lg-n': (t) => { LG.n = Number(t.dataset.k); LG.sel = Math.min(LG.sel, LG.n - 1); render(); },
  'lg-pick': (t) => { LG.sel = Number(t.dataset.i); $app.querySelectorAll('[data-act="lg-pick"]').forEach((b) => { const on = b === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); },
  'lg-more': () => { LG.page++; LG.sel = 0; render(); },
  'lg-save': async () => {
    if (!(LG.name || '').trim()) { toast(L('दुकान का नाम लिखें', 'Type the shop name')); return; }
    const v = lgOpts()[LG.sel] || lgOpts()[0], cv = document.createElement('canvas'); cv.width = cv.height = 512; await fontsReady(); drawLogo2(cv, v);
    S.brand.logo = cv.toDataURL('image/png'); S.brand.logoCfg = { name: LG.name, tag: LG.tag, icon: LG.icon, layout: v.layout, pal: v.pal }; await saveBrand();
    toast(L('लोगो लग गया ✓', 'Logo set ✓'));
    if (NAV.length > 1) history.back(); else go('#/brand', true);
  },
  'o-save': saveOrder,
  'gst-open': () => pro('gst') && openSheet({ type: 'gst' }),
  'excel-open': () => pro('excel') && openSheet({ type: 'excel' }),
  'pin-open': () => openSheet({ type: 'pin' }),
  'pin-off': async () => { delete S.set.pin; LOCK.open = true; await saveSet(); closeSheet(); render(); toast(L('PIN हटा दिया', 'PIN removed')); },
  'pin-key': async (t) => {
    const k = t.dataset.k; LOCK.err = '';
    if (k === '⌫') LOCK.d = LOCK.d.slice(0, -1); else if (LOCK.d.length < 4) LOCK.d += k;
    render();
    if (LOCK.d.length === 4) {
      if (pinWait()) { LOCK.d = ''; LOCK.err = waitTxt(pinWait()); render(); return; }
      const h = await pinHash(LOCK.d, S.set.pin.s); LOCK.d = '';
      if (h !== S.set.pin.h) { await pinBad(); if (pinWait()) LOCK.err = L('5 बार ग़लत PIN। ', '5 wrong tries. ') + waitTxt(pinWait()); }
      else await pinGood();
      if (h === S.set.pin.h) { LOCK.open = true; if (LOCK.staffExit) { LOCK.staffExit = false; S.set.staff = { ...(S.set.staff || {}), on: false }; await saveSet(); toast(L('स्टाफ़ मोड बंद, सब खुल गया', 'Staff mode off')); } } else { if (!LOCK.err) LOCK.err = L('ग़लत PIN', 'Wrong PIN'); if (navigator.vibrate) navigator.vibrate(200); }
      render();
    }
  },
  'pin-forgot': () => openSheet({ type: 'pinforgot' }),
  'pin-newcode': async () => { if (!S.set.pin) return; const code = recNew(), rs = db.newId(); S.set.pin = { ...S.set.pin, r: await recHash(code, rs), rs }; await saveSet(); await closeSheetWait(); render(); openSheet({ type: 'pincode', code }); },
  'staff-open': () => openSheet({ type: 'staff' }),
  'staff-on': async () => { if (!S.set.pin || !hasRec()) return; S.set.staff = { ...(S.set.staff || {}), on: true }; LOCK.open = true; LOCK.staffExit = false; await saveSet(); await closeSheetWait(); go(homeRoute()); toast(L('स्टाफ़ मोड चालू', 'Staff mode on')); },
  'staff-exit': () => { if (!S.set.pin) { S.set.staff = { ...(S.set.staff || {}), on: false }; saveSet(); render(); return; } LOCK.staffExit = true; LOCK.open = false; LOCK.d = ''; LOCK.err = ''; render(); },
  'staff-stay': () => { LOCK.staffExit = false; LOCK.open = true; LOCK.d = ''; LOCK.err = ''; render(); },
  'dload-wa': () => shareText(dLoadText(route().q.get('d') || dLoadDay()), shopName()),
  'dload-print': async () => { const day = route().q.get('d') || dLoadDay(), R = loadSheet(S.drows.filter((x) => x.day === day), S.items, live(S.customers)); const rows = [...R.items.map((i) => [i.name, `${qn(i.qty)} ${i.unit || ''}`.trim(), true]), ...Object.entries(R.crates).filter(([, v]) => v).map(([co, v]) => [coName(co) + ' ' + L('कैरेट', 'crates'), String(v)]), ['', ''], ...R.shops.map((sh, i) => [`${i + 1}. ${sh.name}`, Object.values(sh.crates).reduce((a, b) => a + b, 0) ? Object.values(sh.crates).reduce((a, b) => a + b, 0) + ' ' + L('कैरेट', 'cr') : ''])]; btPrint(await prn.canvasBlob(prn.listCanvas({ title: L('लोडिंग शीट', 'Loading sheet'), sub: shopName() + ' · ' + dayAbs(day), rows }))); },
  'pin-google': async () => {
    if (staffOn() && hasRec()) return toast(L('स्टाफ़ मोड में सिर्फ़ रिकवरी कोड चलता है', 'In staff mode only the recovery code works'));
    try { const u = await cloud.login(); if (u && CL.st && u.uid === CL.st.uid) { await pinClear(); closeSheet(); render(); toast(L('PIN हटा दिया', 'PIN removed')); } else toast(L('यह वही Google खाता नहीं है', 'Not the same Google account')); }
    catch (e) { const m = cloudErr(e); if (m) toast(m); }
  },
  'app-share': () => waOpen('', L(`मैं अपनी दुकान का हिसाब "दुकानदार डायरी" ऐप में रखता हूँ — उधार खाता, बिल, गल्ला, ऑनलाइन ऑर्डर, सब हिंदी में 👍\nआप भी देखें: ${location.origin + location.pathname}`, `I run my shop's accounts on "Dukandar Diary" — credit, bills, cash, online orders. Try it: ${location.origin + location.pathname}`)),
  'bill-bt': async () => {
    const b = S.bills.find((x) => x.id === (S.sheet && S.sheet.id)); if (!b) return;
    const c = b.cid ? cust(b.cid) : null;
    try { await btPrint(await billImage({ bill: b, cust: c ? { name: c.name, phone: c.phone ? '+91 ' + c.phone : '' } : null, shop: shopForImg(), bal: c ? account(entriesOf(c.id)).bal : undefined, qr: b.pay === 'cash' ? null : qrFor(b.total, 'Bill ' + b.no), logo: S.brand.logo, theme: 'plain', en: S.set.lang === 'en' })); }
    catch (e) { logErr('bt-img', e); toast(L('बिल नहीं बन पाया', 'Could not make the bill')); }
  },
  'excel-dl': async (t) => {
    const m = (($sheet.querySelector('#xm') || {}).value || todayKey().slice(0, 7)), k = t.dataset.k, B = S.bills.filter((b) => !b.del && dayKey(b.at).startsWith(m)).sort((a, b) => (a.at < b.at ? -1 : 1));
    let rows, name;
    if (k === 'bills') { rows = [[L('तारीख़', 'Date'), L('बिल नं.', 'Bill no.'), L('ग्राहक', 'Customer'), L('भुगतान', 'Payment'), L('सामान', 'Items'), L('छूट ₹', 'Discount ₹'), 'GST ₹', L('कुल ₹', 'Total ₹')]]; for (const b of B) rows.push([dayKey(b.at), b.no, ((b.cid && cust(b.cid)) || {}).name || '', payName(b.pay), b.lines.map((l) => `${l.name} ${qtyTxt(l.qty)}${l.unit ? ' ' + l.unit : ''}`).join('; '), rup(b.disc || 0), rup(b.gst ? b.gst.tax : 0), rup(b.total)]); name = `bills-${m}.csv`; }
    else if (k === 'gst') {
      const G = gstMonth(S.bills, m);
      rows = [[shopName(), 'GSTIN', (S.set.gst || {}).gstin || '', m], [], [L('दर %', 'Rate %'), L('कर योग्य ₹', 'Taxable ₹'), 'CGST ₹', 'SGST ₹', L('कुल कर ₹', 'Total tax ₹')], ...G.rows.map((r) => [r.g, rup(r.taxable), rup(r.cgst), rup(r.sgst), rup(r.tax)]), [L('कुल', 'Total'), rup(G.taxable), '', '', rup(G.tax)], [], [L('तारीख़', 'Date'), L('बिल नं.', 'Bill no.'), L('दर %', 'Rate %'), L('कर योग्य ₹', 'Taxable ₹'), 'CGST ₹', 'SGST ₹', L('बिल कुल ₹', 'Bill total ₹')]];
      for (const b of B.filter((x) => x.gst)) for (const r of b.gst.rows) { const hh = half(r.tax); rows.push([dayKey(b.at), b.no, r.g, rup(r.taxable), rup(hh.cgst), rup(hh.sgst), rup(b.total)]); }
      name = `gst-${m}.csv`;
    } else if (k === 'khata') { rows = [[L('ग्राहक', 'Customer'), L('फ़ोन', 'Phone'), L('बाकी ₹', 'Balance ₹'), L('कितने दिन से', 'Days due')]]; for (const r of summary(S.customers, S.entries).rows.sort((a, b) => b.bal - a.bal)) rows.push([r.name, r.phone || '', rup(r.bal), r.bal > 0 ? r.dueDays : '']); name = `khata-${todayKey()}.csv`; }
    else { rows = [[L('सामान', 'Item'), L('यूनिट', 'Unit'), L('दाम ₹', 'Price ₹'), L('ख़रीद ₹', 'Cost ₹'), 'GST %', 'HSN', L('स्टॉक', 'Stock')]]; for (const i of liveItems()) { const st = S.set.mode === 'full' ? stk(i) : null; rows.push([i.name, i.unit, rup(i.rate), i.cost ? rup(i.cost) : '', i.gst || 0, i.hsn || '', st === null ? '' : qtyTxt(st)]); } name = `items-${todayKey()}.csv`; }
    const r = await shareFile(new Blob([csv(rows)], { type: 'text/csv' }), name, shopName());
    if (r === 'download') toast(L('फ़ाइल डाउनलोड हो गई', 'File downloaded'));
  },
  kot: async () => {
    const B = C(); if (!B || !B.table) return;
    const nl = B.lines.map((l) => ({ name: l.name, qty: Math.round(((Number(l.qty) || 0) - (Number(l.k) || 0)) * 1000) / 1000 })).filter((l) => l.qty > 0);
    if (!nl.length) { toast(L('KOT के लिए कोई नया सामान नहीं', 'Nothing new for the KOT')); return; }
    const no = (S.set.kotNo || 0) + 1; S.set.kotNo = no;
    B.lines.forEach((l) => { l.k = l.qty; });
    await tabHold(B, true);
    const blob = await prn.canvasBlob(prn.kotCanvas({ table: B.table, no, lines: nl, at: Date.now(), shop: shopName() }));
    if (KOTIMG) URL.revokeObjectURL(KOTIMG.url);
    KOTIMG = { blob, url: URL.createObjectURL(blob) };
    openSheet({ type: 'kot' });
  },
  'kot-bt': () => KOTIMG && btPrint(KOTIMG.blob),
  'kot-share': async () => { if (KOTIMG) await shareFile(KOTIMG.blob, 'kot.png', 'KOT'); },
  'tbl-hold': async () => { const B = C(); if (!B) return; await tabHold(B); S.bill = null; go('#/bill'); },
  'tbl-open': (t) => { const tb = t.dataset.t, d = tabsOf()[tb]; S.bill = { lines: d ? d.lines.map((l) => ({ ...l })) : [], pay: 'cash', cid: (d && d.cid) || null, q: '', cq: '', heard: '', listening: false, table: tb }; go('#/billnew'); },
  'tbl-more': async () => { S.set.tables = Math.max(S.set.tables || 8, ...Object.keys(tabsOf()).map(Number).filter(Boolean)) + 1; await saveSet(); render(); },
  'milk-add': () => pro('milk') && openSheet({ type: 'milkc' }),
  'milk-edit': (t) => openSheet({ type: 'milkc', id: t.dataset.id }),
  'milk-day': (t) => openSheet({ type: 'milkday', id: t.dataset.id, d: t.dataset.d }),
  'milk-off': async (t) => {
    const c = cust(t.dataset.id), D = t.dataset.d, x = milkDay(c.milk, D), m = pruneEx(c.milk, todayKey()), ex = { ...m.ex };
    if (x.ex && x.am + x.pm === 0) delete ex[D]; else ex[D] = [0, 0];
    await putCust({ ...c, milk: { ...m, ex }, updatedAt: new Date().toISOString() }); render();
  },
  'milk-reset': async (t) => { const c = cust(t.dataset.id), ex = { ...(c.milk.ex || {}) }; delete ex[t.dataset.d]; await putCust({ ...c, milk: { ...c.milk, ex }, updatedAt: new Date().toISOString() }); closeSheet(); render(); },
  'milk-stop': async () => { const c = cust(S.sheet.id); await putCust({ ...c, milk: { ...c.milk, on: false }, updatedAt: new Date().toISOString() }); closeSheet(); render(); toast(L('दूध बंद किया', 'Milk stopped')); },
  'milk-bill': async (t) => {
    const m = t.dataset.m, ids = t.dataset.id ? [t.dataset.id] : milkCusts().map((c) => c.id), T = todayKey(), [y, mo] = m.split('-').map(Number); let n = 0;
    for (const id of ids) {
      const c = cust(id); if (!c || !c.milk || (c.milk.billed || {})[m]) continue;
      const x = milkMonth(c.milk, m, T); if (!(x.amt > 0)) continue;
      const now = new Date().toISOString(), at = m < T.slice(0, 7) ? new Date(y, mo, 0, 20).toISOString() : now, eid = db.newId();
      await putEntry({ id: eid, cid: c.id, kind: 'udhar', amt: x.amt, note: `${L('दूध', 'Milk')} ${monthName(m)}: ${qtyTxt(x.liters)} L`, at, createdAt: now, milk: m });
      await putCust({ ...cust(id), milk: { ...c.milk, billed: { ...(c.milk.billed || {}), [m]: eid } }, updatedAt: now }); n++;
    }
    toast(L(`✓ ${n} ग्राहकों के खाते में जुड़ा`, `✓ Added for ${n} customers`)); render();
  },
  'milk-wa': (t) => {
    const c = cust(t.dataset.id), m = t.dataset.m, x = milkMonth(c.milk, m, todayKey()), off = x.days.filter((d) => d.l === 0).length, bal = account(entriesOf(c.id)).bal;
    waOpen(c.phone, dueHead(bal, S.set.lang) + L(`नमस्ते ${c.name} जी,\n${monthName(m)} का दूध: ${qtyTxt(x.liters)} लीटर${off ? ` (${off} दिन छुट्टी)` : ''}\nरकम: ${fmt(x.amt)}${bal > 0 ? `\nखाते में कुल बाकी: ${fmt(bal)}` : ''}${S.set.shop.vpa ? `\nUPI: ${S.set.shop.vpa}` : ''}\n— ${shopName()}`, `Hi ${c.name}, milk for ${monthName(m)}: ${qtyTxt(x.liters)} L = ${fmt(x.amt)} — ${shopName()}`));
  },
  'onl-start': async () => { if (!pro('online')) return; S.set.online = { on: true, open: true, home: true, pick: true, min: 0, note: '', ...(S.set.online || {}) }; await saveSet(); const ok = await onlinePublish(); render(); if (ok && !PUSH.st) toast(L('✓ लिंक बन गया — अब घंटी चालू कर लें', '✓ Link ready — now turn on alerts')); },
  'onl-set': async (t) => { const k = t.dataset.k, o = { ...onl() }; o[k] = o[k] === false; if (o.home === false && o.pick === false) o[k === 'home' ? 'pick' : 'home'] = true; S.set.online = o; await saveSet(); render(); onlinePublish(true); },
  'onl-out': async (t) => { const it = S.items.find((x) => x.id === t.dataset.id); if (!it) return; await putRec('items', { ...it, out: it.out === todayKey() ? '' : todayKey() }); render(); onlineSoon(); },
  calc: (t) => {
    const f = t.closest('form'), old = f && f.querySelector('[data-calc]'); if (old) { old.remove(); if (old.dataset.calc === t.dataset.for) return; }
    const box = document.createElement('div'); box.dataset.calc = t.dataset.for; box.style.cssText = 'display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.3rem';
    box.innerHTML = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', 'C', '0', '.', '+', '⌫', '='].map((c) => `<button type="button" class="btn small" data-act="calc-k" data-k="${c}" style="${c === '=' ? 'grid-column:span 3;background:var(--ink);color:#fff' : ''}">${c}</button>`).join('');
    document.getElementById(t.dataset.for).closest('.field').parentElement.after(box);
  },
  'amt-full': (t) => { const i = document.getElementById(t.dataset.for); if (!i) return; i.value = t.dataset.v; i.dispatchEvent(new Event('input', { bubbles: true })); i.focus(); },
  'ent-full': () => { const E = S.entry, c = E && E.cid ? cust(E.cid) : null; if (!c) return; const b = account(entriesOf(c.id)).bal; if (b > 0) { E.digits = amtStr(b); render(); } },
  olump: (t) => { const sh = { type: 'olump', id: t.dataset.id }; if (S.sheet) { S.sheet = sh; renderSheet(); } else openSheet(sh); },
  ecalc: () => openSheet({ type: 'ecalc', v: S.entry && S.entry.digits ? S.entry.digits : '' }),
  'dlv-full': (t) => { // नकद में इतना भरें कि इसके बाद बाकी 0 हो (UPI जो देखा जा चुका, वो घटाकर)
    const f = t.closest('form'), row = S.drows.find((x) => x.id === S.sheet.id); if (!f || !row) return;
    const lines = rowLines(row, S.items, cust(row.cid)), num = (n, dv) => { const v = f.elements[n] ? String(f.elements[n].value).trim() : ''; return v === '' ? dv : toPaise(v); };
    const gross = lines.reduce((s, l, i) => s + lineAmt({ ...l, qty: Number(f.elements['l' + i].value) || 0, rate: num('r' + i, l.rate) || 0 }), 0);
    const amt = Math.max(0, gross - (num('disc', 0) || 0)), oldEl = $sheet.querySelector('[data-dlvold]'), old = oldEl ? Number(oldEl.dataset.dlvold) || 0 : 0;
    const upi = f.elements.uok && f.elements.uok.checked ? num('pu', 0) || 0 : 0, want = Math.max(0, old + amt - upi);
    f.elements.pc.value = amtStr(want); f.elements.pc.dispatchEvent(new Event('input', { bubbles: true }));
  },
  'calc-k': (t) => {
    const inp = document.getElementById(t.closest('[data-calc]').dataset.calc), k = t.dataset.k;
    inp.value = k === 'C' ? '' : k === '⌫' ? inp.value.slice(0, -1) : k === '=' ? calcEval(inp.value) : inp.value + k;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  },
  'qs-add': () => openSheet({ type: 'qsale', key: route().name === 'galla' ? route().q.get('d') || todayKey() : todayKey() }),
  'qs-open': (t) => openSheet({ type: 'qsale', key: route().q.get('d') || todayKey(), id: t.dataset.id }),
  'qs-del': async () => { const day = S.days.find((x) => x.id === S.sheet.key); if (!day) return; await qsSave(day, (day.qs || []).filter((x) => x.id !== S.sheet.id)); closeSheet(); render(); toast(L('हटा दिया', 'Deleted')); },
  'hub-sup': (t) => { if (!S.suppliers.some((x) => !x.del)) { toast(L('पहले सप्लायर जोड़ें', 'Add a supplier first')); return go('#/sup'); } openSheet({ type: 'supPick', k: t.dataset.k }); },
  'sup-pick': (t) => openSheet({ type: 'stx', k: t.dataset.k, sid: t.dataset.id }),
  'fixed-edit': () => openSheet({ type: 'fixed' }),
  acct: (t) => { ASK.a = ''; ASK.q = ''; openSheet({ type: 'ask' }); askAI(t.dataset.q); },
  'gl-edit': () => { const f = document.querySelector('form[data-form="close"]'); if (f) { f.scrollIntoView({ behavior: 'smooth', block: 'center' }); const i = document.getElementById('gm'); if (i) setTimeout(() => i.focus(), 300); } },
  'ext-imp': () => pickFile('.pdf,.csv,.xlsx,application/pdf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', async (f) => {
    let L2 = null, SUP = [], R = { checks: [], warn: [] };
    toast(L('फ़ाइल पढ़ रहे हैं…', 'Reading file…'));
    try {
      if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') { const r = await parsePDF(await f.arrayBuffer()); L2 = r.customers; SUP = r.suppliers; }
      else {
        let sheets;
        if (/\.xlsx$/i.test(f.name)) sheets = await parseXLSXBook(await f.arrayBuffer());
        else { const d = decodeText(await f.arrayBuffer()); if (d.bad) R.warn.push(L('फ़ाइल के कुछ अक्षर टूटे हैं (UTF-8 नहीं), नाम जाँच लें', 'Some letters are broken (not UTF-8), check names')); sheets = [{ name: f.name, rows: parseCSV(d.text) }]; }
        const r = readBackup(sheets); L2 = r.customers; SUP = r.suppliers; R = { checks: r.checks, warn: [...R.warn, ...r.warn] };
      }
    } catch (e) { logErr('ext-imp', e); }
    if ((!L2 || !L2.length) && !SUP.length) return toast(L('इसमें ग्राहक का नाम वाला कॉलम नहीं मिला — Excel (.xlsx) या CSV डालें', 'No customer name column found — use .xlsx or CSV'));
    L2 = L2 || [];
    const nm = (x) => x.name.trim().toLowerCase(), ph = (x) => (x.phone || '').slice(-10);
    // पहले से है? नंबर हो तो नंबर से मिलाओ, नहीं तो नाम से। नाम वही पर नंबर अलग = नया ग्राहक (सूची में दिखेगा)
    const hasC = (x, list) => list.some((c) => x.phone ? ph(c) === x.phone : nm(c) === nm(x));
    const add = L2.filter((x) => !hasC(x, live(S.customers))), skipC = L2.filter((x) => !add.includes(x));
    const sNew = SUP.filter((x) => !hasC(x, S.suppliers.filter((s) => !s.del))), skipS = SUP.filter((x) => !sNew.includes(x));
    const same = add.filter((x) => x.phone && live(S.customers).some((c) => nm(c) === nm(x) && ph(c) && ph(c) !== x.phone));
    const P = (v) => Math.round(Math.abs(v) * 100), sum = (l, s) => l.filter((x) => s * x.bal > 0).reduce((a, x) => a + P(x.bal), 0);
    const chk = R.checks.map((c) => { const ok = checkOk(c), w = c.sec === 'suppliers' ? L('सप्लायर', 'Suppliers') : L('ग्राहक', 'Customers'); return ok === null ? '' : ok ? `<li>✓ ${w}: ${L('फ़ाइल के जोड़ से पूरा मिला', 'matches file totals')}</li>` : `<li class="due">⚠ ${w}: ${L(`फ़ाइल में बाकी ${fmt(P(c.file.dueAmt))} (${c.file.dueCount}), पढ़ा ${fmt(c.got.dueAmt)} (${c.got.dueCount})`, `file due ${fmt(P(c.file.dueAmt))}, read ${fmt(c.got.dueAmt)}`)}</li>`; }).join('');
    const warn = [...R.warn, ...same.map((x) => L(`"${x.name}" इसी नाम का ग्राहक पहले से है (अलग नंबर), नया जोड़ा`, `"${x.name}" exists with another number, added new`)), ...skipC.map((x) => L(`"${x.name}" पहले से है, छोड़ा`, `"${x.name}" already exists, skipped`)), ...skipS.map((x) => L(`सप्लायर "${x.name}" पहले से है, छोड़ा`, `Supplier "${x.name}" exists, skipped`))];
    const text = `<ul style="margin:.3rem 0;padding-left:1.1rem">
      <li>${L('ग्राहक', 'Customers')}: ${add.length} · ${L('लेना है', 'to get')} ${fmt(sum(add, 1))} (${add.filter((x) => x.bal > 0).length}) · ${L('एडवांस', 'advance')} ${fmt(sum(add, -1))} (${add.filter((x) => x.bal < 0).length})</li>
      ${SUP.length ? `<li>${L('सप्लायर', 'Suppliers')}: ${sNew.length} · ${L('देना है', 'to pay')} ${fmt(sum(sNew, 1))}${sum(sNew, -1) ? ` · ${L('एडवांस दिया', 'advance')} ${fmt(sum(sNew, -1))}` : ''}</li>` : ''}${chk}</ul>
      ${warn.length ? `<details${warn.length <= 3 ? ' open' : ''}><summary>⚠ ${L(`${warn.length} बातें देख लें`, `${warn.length} things to check`)}</summary><ul style="margin:.3rem 0;padding-left:1.1rem;max-height:9rem;overflow:auto">${warn.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></details>` : ''}
      <p class="sub" style="margin:.4rem 0 0">${L('पुराने ऐप की फ़ाइल में सिर्फ़ आज का बाकी है, पुराने लेन-देन नहीं। हर ग्राहक का बाकी "पुराना बाकी" बनकर जुड़ेगा, आज की बिक्री या गल्ले में नहीं गिनेगा। कुछ नहीं मिटेगा।', 'The old app file has only balances, not past transactions. Each balance is added as an opening balance and is not counted in today\'s sales or cash. Nothing is deleted.')}</p>`;
    if (!add.length && !sNew.length) return openSheet({ type: 'confirm', yes: L('ठीक है', 'OK'), title: L('सब पहले से मौजूद हैं', 'All already exist'), text, run: async () => {} });
    openSheet({ type: 'confirm', yes: L(`हाँ, ${add.length + sNew.length} डालें`, `Yes, import ${add.length + sNew.length}`), title: L(`${add.length} नए ग्राहक${sNew.length ? ` + ${sNew.length} सप्लायर` : ''} मिले`, `${add.length} new customers${sNew.length ? ` + ${sNew.length} suppliers` : ''}`), text,
      run: async () => {
        const now = new Date().toISOString(), note = L('पुराने ऐप से बाकी', 'Balance from old app');
        for (const x of add) {
          const c = { id: db.newId(), name: x.name, phone: x.phone, createdAt: now, src: 'ext' }; await putRec('customers', c);
          if (x.bal) await putEntry({ id: db.newId(), cid: c.id, kind: x.bal > 0 ? 'udhar' : 'jama', amt: P(x.bal), note, at: now, createdAt: now, open: true });
        }
        for (const x of sNew) { const sp = { id: db.newId(), name: x.name, phone: x.phone, items: [], createdAt: now, src: 'ext' }; await putRec('suppliers', sp); if (x.bal) await putRec('stx', { id: db.newId(), sid: sp.id, kind: x.bal > 0 ? 'buy' : 'pay', amt: P(x.bal), note, at: now, open: true }); }
        toast(L(`✓ ${add.length} ग्राहक${sNew.length ? ` + ${sNew.length} सप्लायर` : ''} आ गए`, `✓ ${add.length} customers imported`)); go('#/khata');
      } });
  }),
  'xn-chip': (t) => { const i = document.getElementById('xn'); if (i) { i.value = t.dataset.v; i.focus(); } },
  'dbk-now': () => driveBackup(false),
  'dbk-list': async () => {
    if (!CL.st) return toast(L('पहले Google से लॉगिन करें', 'Log in with Google first'));
    toast(L('Drive से सूची ला रहे हैं…', 'Loading list from Drive…'));
    try { const r = await cloud.srv('bklist', { tok: await cloud.token() }); if (!r || !r.ok) return toast(srvErr(r && r.error)); openSheet({ type: 'dbk', list: r.list || [] }); } catch { toast(L('नेट देखें', 'Check internet')); }
  },
  'dbk-get': (t) => openSheet({ type: 'confirm', yes: L('हाँ, वापस लाएँ', 'Yes, restore'), title: L('यह बैकअप वापस लाएँ?', 'Restore this backup?'), text: esc(t.dataset.n) + ' — ' + L('अभी का कोई डाटा नहीं मिटेगा, सिर्फ़ जो नहीं है वो जुड़ेगा', 'Nothing current is deleted; only missing records are added'),
    run: async () => { try { const r = await cloud.srv('bkget', { tok: await cloud.token(), id: t.dataset.id }); if (!r || !r.ok) return toast(srvErr(r && r.error)); const data = JSON.parse(r.data); if (!data || data.app !== 'dukandar-diary') return toast(L('फ़ाइल सही नहीं', 'Bad file')); const n = await db.importMerge(data); for (const k of db.DATA) S[k] = await db.all(k); S.galla = {}; closeSheet(); toast(L(`${n} चीज़ें वापस आईं`, `${n} items restored`)); go(homeRoute()); } catch { toast(L('वापस नहीं ला पाए — नेट देखें', 'Could not restore — check internet')); } } }),
  'onl-item': async (t) => { const it = S.items.find((x) => x.id === t.dataset.id); if (!it) return; await putRec('items', { ...it, web: it.web === false }); render(); onlineSoon(); },
  'onl-pub': () => onlinePublish(),
  'onl-share': () => waOpen('', isDist() ? L(`नमस्ते! अब ${shopName()} से माल मोबाइल पर मँगाएँ 📲\nसामान और मात्रा चुनें, भेजें — माल पहुँचा देंगे।\n👉 ${orderLink()}`, `Order from ${shopName()} on your phone: ${orderLink()}`) : L(`🛒 ${shopName()} — अब मोबाइल से ऑर्डर करें!\nसामान चुनें, ऑर्डर भेजें — ${onl().home !== false ? 'घर पर पहुँचा देंगे' : 'हम तैयार रखेंगे'} 🙏\n👉 ${orderLink()}`, `🛒 ${shopName()} — order on your phone: ${orderLink()}`)),
  'onl-copy': async () => { try { await navigator.clipboard.writeText(orderLink()); toast(L('लिंक कॉपी हो गया', 'Link copied')); } catch (e) { toast(orderLink()); } },
  'inbox-pull': () => inboxPull(true),
  'oin-ok': (t) => acceptOrder(t.dataset.id),
  'oin-no': (t) => rejectOrder(t.dataset.id),
  'oin-later': () => { ONL.snooze = Date.now() + 5 * 60000; render(); setTimeout(() => render(), 5 * 60000 + 500); },
  'oa-unlock': () => { ONL.lockHide = true; render(); },
  'promise-open': () => pro('promise') && openSheet({ type: 'promise', id: route().id }),
  'promise-d': (t) => { const el = $sheet.querySelector('#pd'); if (el) el.value = addDays(todayKey(), Number(t.dataset.n)); },
  'promise-del': async () => { const c = cust(S.sheet.id); const x = { ...c }; delete x.promise; await putCust({ ...x, updatedAt: new Date().toISOString() }); closeSheet(); render(); },
  'promise-wa': (t) => {
    const c = cust(t.dataset.id || route().id); if (!c || !c.phone) return;
    const p = c.promise || {}, bal = account(entriesOf(c.id)).bal;
    waOpen(c.phone, dueHead(bal, S.set.lang) + L(`नमस्ते ${c.name.split(' ')[0]} जी 🙏\nआपने ${p.day ? dayAbs(p.day) : ''} को ${p.amt ? fmt(p.amt) : 'बाकी पैसा'} देने का वादा किया था।\nकुल बाकी: ${fmt(bal)}${S.set.shop.vpa ? `\nUPI: ${S.set.shop.vpa}` : ''}\n— ${shopName()}`, `Hi ${c.name}, a reminder of your promise to pay ${p.amt ? fmt(p.amt) : ''} on ${p.day || ''}. Total due: ${fmt(bal)} — ${shopName()}`));
  },
  'bday-poster': async (t) => {
    if (!pro('bday')) return;
    const c = cust(t.dataset.id), bd = t.dataset.k === 'bday', off = S.set.bdayOff || 10;
    toast(L('पोस्टर बन रहा है…', 'Making poster…'));
    try {
      const blob = await statusImage({ kind: 'greet', fk: bd ? 'ny' : 'fest', title: L(bd ? `जन्मदिन मुबारक, ${c.name} जी! 🎂` : `सालगिरह मुबारक, ${c.name} जी! 💐`, bd ? `Happy birthday, ${c.name}! 🎂` : `Happy anniversary, ${c.name}! 💐`), sub: L(`${shopName()} की ओर से ढेरों शुभकामनाएँ। आज आपके लिए ख़ास ${off}% छूट 🎁`, `Best wishes from ${shopName()}. ${off}% off for you today 🎁`), shop: shopForImg(), logo: S.brand.logo, theme: S.set.billTheme || 'maroon', en: S.set.lang === 'en' });
      if (POSTER) URL.revokeObjectURL(POSTER.url);
      POSTER = { blob, url: URL.createObjectURL(blob) }; openSheet({ type: 'poster' });
      if (c.phone) setTimeout(() => toast(L('भेजें दबाकर WhatsApp में ' + c.name + ' को चुनें', 'Tap send and pick ' + c.name + ' in WhatsApp')), 900);
    } catch (e) { logErr('bday', e); toast(L('पोस्टर नहीं बन पाया', 'Could not make poster')); }
  },
  'slow-poster': (t) => { if (!pro('slow')) return; const it = S.items.find((x) => x.id === t.dataset.id); if (!it) return; S.poster = null; const P = posterInit('offer'); P.title = L(`ख़ास ऑफ़र: ${it.name}`, `Special offer: ${it.name}`).slice(0, 40); P.sub = L(`${it.name} पर 10% छूट — सीमित समय के लिए`, `10% off on ${it.name} — limited time`).slice(0, 90); go('#/poster'); },
  'fest-share': (t) => {
    const T = todayKey(), f = festSoon(T, 60).find((x) => x.d + '|' + x.hi === t.dataset.f); if (!f) return;
    const rows = festPrep({ bills: S.bills, orders: S.orders, items: S.items, today: T, fest: f, mult: Number(t.dataset.x), days: Number(t.dataset.n) }).filter((x) => x.need > 0);
    waOpen('', `*${shopName()} — ${f.hi} ${L('की तैयारी', 'prep')}*\n` + rows.map((x) => `• ${x.name}: ${qtyTxt(x.need)} ${x.unit}`).join('\n'));
  },
  ask: () => { if (!pro('voice')) return; ASK.a = ''; ASK.q = ''; openSheet({ type: 'ask' }); askMic(); },
  'ask-mic': () => askMic(),
  'ask-q': (t) => askRun(t.dataset.q),
  'gl-set': async (t) => { const k = t.dataset.k; S.set[k] = k === 'xsale' ? !xs() : !S.set[k]; await saveSet(); S.galla = {}; render(); },
  'cloud-login': () => cloudLogin(false),
  'push-on': async () => {
    if (!CL.st) { toast(L('पहले Google से लॉगिन करें', 'Log in with Google first')); return; }
    if (!notifOK()) { await ACT['rem-perm'](); if (!notifOK()) return; }
    try {
      toast(L('जोड़ रहे हैं…', 'Connecting…'));
      const ping = await cloud.srv('ping'); if (!ping || !ping.vapid) throw new Error('server');
      const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration()), key = b64u8(ping.vapid);
      if (!reg || !reg.pushManager) { toast(L('ऐप पूरा लोड नहीं हुआ — बंद करके दोबारा खोलें', 'App not fully loaded — reopen it')); return; }
      let sub = await reg.pushManager.getSubscription();
      const ak = sub && sub.options && sub.options.applicationServerKey;
      if (sub && ak && new Uint8Array(ak).join() !== key.join()) { await sub.unsubscribe(); sub = null; }
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      const j = sub.toJSON(), p = pushPayload(currentPlan()), old = PUSH.st && PUSH.st.ep !== j.endpoint ? PUSH.st.ep : '';
      const r = await cloud.srv('sub', { tok: await cloud.token(), sub: j, old, ...p });
      if (!r || !r.ok) { toast(srvErr(r && r.error)); return; }
      PUSH.st = { ep: j.endpoint, at: Date.now() }; PUSH.last = JSON.stringify(p); await db.putLocal('push', PUSH.st);
      render(); toast(L('✓ अब ऐप बंद होने पर भी घंटी बजेगी', '✓ Alerts on even when the app is closed'));
    } catch (e) { logErr('push-on', e); toast(L('घंटी नहीं जुड़ पाई — इंटरनेट देखें', 'Could not turn on — check internet')); }
  },
  'push-off': async () => {
    try { if (PUSH.st && CL.st) await cloud.srv('unsub', { tok: await cloud.token(), ep: PUSH.st.ep }); const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration()), sub = reg && reg.pushManager && (await reg.pushManager.getSubscription()); if (sub) await sub.unsubscribe(); } catch (e) { logErr('push-off', e); }
    PUSH.st = null; PUSH.last = ''; await db.putLocal('push', null); render(); toast(L('बंद हो गई', 'Turned off'));
  },
  'scan-pick': () => pro('scan') && pickFile('image/*', async (f) => {
    SC.busy = true; render();
    try {
      const img = await imgB64(f), r = await cloud.srv('scan', { tok: await cloud.token(), img, mime: 'image/jpeg' });
      if (!r || !r.ok) { toast(srvErr(r && r.error)); return; }
      SC.rows = (r.rows || []).map((x) => ({ ...x, on: true }));
    } catch (e) { logErr('scan', e); toast(L('फ़ोटो नहीं पढ़ी जा सकी — इंटरनेट देखें', 'Could not read — check internet')); }
    finally { SC.busy = false; render(); }
  }),
  'scan-on': (t) => { const r = SC.rows[+t.dataset.i]; r.on = !r.on; render(); },
  'scan-type': (t) => { const r = SC.rows[+t.dataset.i]; r.type = r.type === 'jama' ? 'udhar' : 'jama'; render(); },
  'scan-reset': () => { SC.rows = null; render(); },
  'bs-pick': (t) => pro('scan') && pickFile('image/*', async (f) => {
    try { const src = await fileToCanvas(f); bsReset(); Object.assign(BS, { k: t.dataset.k === 'cust' ? 'cust' : 'sup', pid: t.dataset.pid || '', step: 'prep', src }); bsPrep(); go('#/scan'); }
    catch (e) { logErr('bs-pick', e); toast(L('फ़ोटो नहीं खुली — दूसरी फ़ोटो लें', 'Could not open the photo — try another')); }
  }),
  'bs-cancel': () => { bsReset(); render(); },
  'bs-back': () => openSheet({ type: 'confirm', title: L('बिना सेव किए वापस जाएँ?', 'Go back without saving?'), text: L('भरी हुई जानकारी हट जाएगी।', 'What you filled will be cleared.'), yes: L('वापस', 'Back'), run: async () => { if (BS.src) { BS.step = 'prep'; BS.bill = null; } else bsReset(); render(); } }),
  'bs-rot': () => { BS.rot = (BS.rot + 1) % 4; BS.crop = null; BS.auto = true; bsPrep(); render(); },
  'bs-full': () => { BS.crop = null; BS.auto = false; bsPrep(); render(); },
  'bs-clean': () => { BS.cleanOn = !BS.cleanOn; bsPrep(); render(); },
  'bs-k': (t) => { BS.k = t.dataset.k === 'cust' ? 'cust' : 'sup'; render(); },
  'bs-read': () => bsRead(),
  'bs-manual': () => { bsReview(cleanBill({ lines: [] }, todayKey())); BS.bill.lines.push({ name: '', qty: '', unit: '', rate: '', amt: '', on: true, iid: '', sr: '', uns: [] }); render(); },
  'bs-qread': async (t) => { const id = t.dataset.id, r = await photoGet('q_' + id); if (!r || !r.prep) { await bsQDrop(id); render(); toast(L('फ़ोटो नहीं मिली', 'Photo not found')); return; } bsReset(); Object.assign(BS, { k: r.k, pid: r.pid || '', prep: r.prep, qid: id }); await bsRead(); },
  'bs-qman': async (t) => { const id = t.dataset.id, r = await photoGet('q_' + id); if (!r || !r.prep) { await bsQDrop(id); render(); return; } bsReset(); Object.assign(BS, { k: r.k, pid: r.pid || '', prep: r.prep, qid: id }); ACT['bs-manual'](); },
  'bs-qdel': (t) => openSheet({ type: 'confirm', title: L('यह फ़ोटो हटाएँ?', 'Remove this photo?'), text: L('यह बिल पढ़ा नहीं गया है। हटाने पर फ़ोटो चली जाएगी।', 'This bill has not been read. The photo will be removed.'), yes: L('हटाएँ', 'Remove'), run: async () => { await bsQDrop(t.dataset.id); render(); } }),
  'bs-on': (t) => { const l = BS.bill.lines[+t.dataset.i]; l.on = !l.on; render(); },
  'bs-add': () => { BS.bill.lines.push({ name: '', qty: '', unit: '', rate: '', amt: '', on: true, iid: '', sr: '', uns: [] }); render(); },
  'bs-zoom': (t) => { BS.zoom = Math.min(4, Math.max(1, BS.zoom + Number(t.dataset.z))); render(); },
  'bs-kind': (t) => { const k = t.dataset.k === 'cust' ? 'cust' : 'sup'; BS.k = k; BS.bill.kind = k; const items = bsItems();
    if (k === 'sup' && bsStockOn()) for (const l of BS.bill.lines) if (!l.iid) { const m = bestMatch(l.name, items, (x) => x.name, 0.78); if (m) l.iid = m.x.id; }
    const list = k === 'cust' ? S.customers.filter((c) => !c.del) : liveSup(); if (BS.bill.party && !bsFind(BS.bill.party)) { const m = bestMatch(BS.bill.party, list, (x) => x.name, 0.8); if (m) BS.bill.party = m.x.name; }
    render(); },
  'bs-from': (t) => { BS.from = t.dataset.k; },
  'bs-mode': (t) => { BS.mode = t.dataset.k; },
  'bs-save': () => bsSave(),
  'att-open': (t) => attShow(t.dataset.id),
  'att-zoom': (t) => { if (S.sheet && S.sheet.type === 'attview') { S.sheet.z = Math.min(4, Math.max(1, (S.sheet.z || 1) + Number(t.dataset.z))); renderSheet(); } },
  'scan-save': async () => {
    const rows = SC.rows.filter((r) => r.on && r.name.trim() && toPaise(String(r.amt)) > 0);
    if (!rows.length) { toast(L('सही नाम और रकम वाली एंट्री चुनें', 'Choose entries with name and amount')); return; }
    const now = new Date().toISOString(), made = new Map();
    for (const r of rows) {
      let c = scMatch(r.name) || made.get(normName(r.name));
      if (!c) { c = { id: db.newId(), name: r.name.trim().slice(0, 40), phone: '', ...(isDist() ? { route: '', cycle: 'day' } : {}), createdAt: now }; await putCust(c); made.set(normName(r.name), c); }
      const at = r.date && r.date <= todayKey() ? new Date(r.date + 'T12:00:00').toISOString() : now;
      await putEntry({ id: db.newId(), cid: c.id, kind: r.type === 'jama' ? 'jama' : 'udhar', amt: toPaise(String(r.amt)), note: (r.note || L('कॉपी से', 'From register')).slice(0, 80), at, createdAt: now, ...(r.type === 'jama' ? { mode: 'cash' } : {}) });
    }
    SC.rows = null; toast(L(`✓ ${rows.length} एंट्री जुड़ गईं, ${made.size} नए ग्राहक`, `✓ ${rows.length} entries added, ${made.size} new customers`)); go('#/khata');
  },
  'cloud-restore': () => cloudLogin(true),
  'ob-google': () => cloudLogin('ob'),
  'cloud-sync': async () => { await cloudSync(); toast(CL.err || L('✓ सिंक हो गया', '✓ Synced')); },
  'cloud-logout': () => openSheet({ type: 'confirm', title: L('क्लाउड से लॉगआउट करें?', 'Log out of cloud?'), text: L('इस फ़ोन का हिसाब फ़ोन में ही रहेगा, बस आगे के बदलाव क्लाउड पर नहीं जाएँगे।', 'Data stays on this phone; new changes will not go to the cloud.'), yes: L('लॉगआउट', 'Log out'),
    run: async () => { try { await cloud.logout(); } catch (e) { /* ऑफ़लाइन भी चलेगा */ } if (CL.st && CL.st.uid) { CL.prev = CL.st.uid; await db.putLocal('cloudPrev', CL.prev); } CL.st = null; CL.err = ''; await cloudSave(); render(); toast(L('लॉगआउट हो गया', 'Logged out')); } }),
  'stk-in': (t) => openSheet({ type: 'stkin', id: t.dataset.id }),
  'stk-set': (t) => openSheet({ type: 'stkset', id: t.dataset.id }),
  'scan-open': () => openSheet({ type: 'scan' }),
  'scan-bc': () => { const f = $sheet.querySelector('form'), prev = { ...S.sheet, name: f.elements.name.value, unit: (f.querySelector('input[name=unit]:checked') || {}).value }; S.sheet = { type: 'scan', mode: 'item', prev }; renderSheet(); },
  'bill-print': () => printBill(S.bills.find((x) => x.id === S.sheet.id)),
  paper: async () => { S.set.paper = S.set.paper === '80' ? '58' : '80'; await saveSet(); render(); },
  redeem: (t) => { S.bill.redeem = Number(t.dataset.n); render(); },
  'loyal-open': () => openSheet({ type: 'loyal' }),
  'rep-share': () => shareText(repText(route().q.get('m') || todayKey().slice(0, 7)), shopName()),
  'pk-kind': (t) => { S.poster.kind = t.dataset.k; render(); },
  'pk-q': (t) => { S.poster.qi += Number(t.dataset.d); S.poster.qt = null; render(); },
  'pk-fest': (t) => { S.poster.fd = t.dataset.f; S.poster.gt = null; render(); },
  'st-quick': (t) => { S.poster = null; const P = posterInit(t.dataset.k); if (t.dataset.f) P.fd = t.dataset.f; return ACT['pk-make'](); },
  'pk-sel': (t) => { const P = S.poster, id = t.dataset.id; P.sel = P.sel.includes(id) ? P.sel.filter((x) => x !== id) : P.sel.length < 14 ? [...P.sel, id] : P.sel; render(); },
  'pk-make': async () => {
    if (!pro('poster')) return;
    const P = S.poster, its = P.sel.map((id) => S.items.find((i) => i.id === id)).filter((i) => i && !i.del);
    if (P.kind === 'rate' && !its.length) { toast(L('पहले सामान चुनें', 'Choose items first')); return; }
    if (P.kind === 'offer' && !P.title.trim()) { toast(L('ऑफ़र की बड़ी लाइन लिखें', 'Write the offer headline')); return; }
    const so = (P.kind === 'quote' || P.kind === 'greet') ? stOpts(P) : null;
    if ((P.kind === 'quote' || P.kind === 'greet') && !so) { toast(P.kind === 'greet' ? L('पहले त्योहार चुनें', 'Choose a festival') : L('सुविचार लिखें', 'Write a thought')); return; }
    toast(L('पोस्टर बन रहा है…', 'Making poster…'));
    try {
      const blob = so ? await statusImage(so) : await posterImage({ kind: P.kind, title: P.title.trim(), sub: P.sub.trim(), valid: P.valid.trim(), lines: its.map((i) => ({ name: i.name, price: rateTxt(i.rate, i.unit, i.per || 1) })), shop: { ...S.set.shop, name: shopName() }, logo: S.brand.logo, theme: S.set.billTheme || 'maroon', en: S.set.lang === 'en' });
      if (POSTER) URL.revokeObjectURL(POSTER.url);
      POSTER = { blob, url: URL.createObjectURL(blob) }; openSheet({ type: 'poster' });
    } catch (e) { toast(L('पोस्टर नहीं बन पाया', 'Could not make poster')); }
  },
  'dp-share': async () => { if (!DP.blob || dpStale()) { await dpMake(true); if (!DP.blob) return; } const r = await shareFile(DP.blob, `poster-${DP.key}.jpg`, shopName()); if (r === 'download') toast(L('फ़ोटो डाउनलोड हो गई — WhatsApp स्टेटस में लगाएँ', 'Downloaded — post it on WhatsApp status')); },
  'dp-next': async () => { DP.v++; DP.title = null; DP.sub = null; await dpMake(true); },
  'dp-apply': async () => { await dpMake(true); toast(L('बदलाव लग गया ✓', 'Updated ✓')); },
  'dp-own-add': () => pickFile('image/*', async (f) => { try { await dpLoad(); const d = await photoFromFile(f); DP.own = [...DP.own, { id: db.newId(), d }].slice(-8); await db.setKV('posterPhotos', DP.own); toast(L('फ़ोटो जुड़ गई ✓', 'Photo added ✓')); await dpMake(true); render(); } catch (e) { toast(L('यह फ़ोटो नहीं खुली', 'Could not open this image')); } }),
  'dp-own-del': async (t) => { await dpLoad(); DP.own = DP.own.filter((x) => x.id !== t.dataset.id); await db.setKV('posterPhotos', DP.own); await dpMake(true); render(); },
  'pk-send': async () => { if (!POSTER) return; const r = await shareFile(POSTER.blob, 'poster.png', shopName()); if (r === 'download') toast(L('फ़ोटो डाउनलोड हो गई — WhatsApp स्टेटस में लगाएँ', 'Downloaded — post it on WhatsApp status')); },
  dshop: (t) => { S.ui.dopen = S.ui.dopen === t.dataset.id ? '' : t.dataset.id; render(); },
  'dco-f': (t) => { S.ui.dco = t.dataset.k; render(); },
  dcopy1: async (t) => {
    const day = route().q.get('d') || addDays(todayKey(), 1), cid = t.dataset.c, q = prevQ(S.drows, cid, day);
    if (!q) { toast(L('पहले का कोई ऑर्डर नहीं मिला', 'No earlier order found')); return; }
    const row = dRow(day, cid) || { id: rowId(day, cid), day, cid, q: {}, sp: [] }; await putRec('drows', { ...row, q }); render();
  },
  'dcopy-all': async () => {
    const day = route().q.get('d') || addDays(todayKey(), 1); let n = 0;
    for (const s of live(S.customers)) { const row = dRow(day, s.id); if (!rowEmpty(row)) continue; const q = prevQ(S.drows, s.id, day); if (!q) continue; await putRec('drows', { ...(row || { id: rowId(day, s.id), day, cid: s.id, sp: [] }), q }); n++; }
    render(); toast(n ? `${n} ${L('दुकानों में पिछले दिन जैसा भरा', 'shops filled')}` : L('भरने को कुछ नहीं मिला', 'Nothing to fill'));
  },
  'dsp-add': (t) => openSheet({ type: 'dsp', cid: t.dataset.c, day: route().q.get('d') || addDays(todayKey(), 1) }),
  'dsp-del': async (t) => { const day = route().q.get('d') || addDays(todayKey(), 1), row = dRow(day, t.dataset.c); await putRec('drows', { ...row, sp: row.sp.filter((x) => x.id !== t.dataset.id) }); render(); },
  'dco-open': (t) => openSheet({ type: 'dco', id: t.dataset.k, day: route().q.get('d') || addDays(todayKey(), 1) }),
  'dco-send': async () => {
    const sh = S.sheet, c = cosList().find((x) => x.id === sh.id), t = coTotals(S.drows.filter((x) => x.day === sh.day), S.items.filter((i) => !i.del), cosList())[c.id];
    waOpen(c.phone || '', coOrderText(t, sh.day, shopName()));
    S.set.dsent = { ...(S.set.dsent || {}), [sh.day + '|' + c.id]: new Date().toISOString() }; await saveSet(); render();
  },
  'dcat-open': () => openSheet({ type: 'dcat' }),
  'gmv': (t) => openSheet({ type: 'gmv', id: t.dataset.id, k: t.dataset.k }),
  'dlv-open': (t) => { const sh = { type: 'dlv', id: t.dataset.id }; if (S.sheet) { S.sheet = sh; renderSheet(); } else openSheet(sh); },
  'drep-wa': (t) => waOpen('', dRepText(t.dataset.d)),
  'dlv-wa': () => { const row = S.drows.find((x) => x.id === S.sheet.id), sc = cust(row.cid); waOpen(sc.phone || '', dlvMsg(row, sc).t); },
  'co-add': () => openSheet({ type: 'co' }),
  'co-edit': (t) => openSheet({ type: 'co', id: t.dataset.k }),
  'show-qr': (t) => { if (needVpa()) return; const sh = { type: 'qr', amt: +t.dataset.amt, note: t.dataset.note || 'Bill' }; if (S.sheet) { S.sheet = sh; renderSheet(); } else openSheet(sh); },
  'qr-cust': () => { if (needVpa()) return; const c = cust(route().id); openSheet({ type: 'qr', amt: account(entriesOf(c.id)).bal, note: 'Khata ' + c.name, cid: c.id }); },
  'qr-share': () => { // कच्चा upi:// टेक्स्ट नहीं: QR वाली फ़ोटो, संदेश उसके साथ
    const sh = S.sheet, c = sh.cid && cust(sh.cid);
    S.sheet = c ? { type: 'billimg', rcid: c.id, cap: reminder(c, sh.amt) } : { type: 'billimg', qamt: sh.amt, qnote: sh.note, cap: qrCaption({ shop: shopName(), paise: sh.amt, vpa: S.set.shop.vpa, lang: S.set.lang, link: payShort(sh.amt), app: APP_URL }) };
    renderSheet();
  },
  'stmt-img': () => openSheet({ type: 'billimg', cid: route().id }),
  'rem-img': () => { const c = cust(route().id); openSheet({ type: 'billimg', rcid: c.id, cap: reminder(c, account(entriesOf(c.id)).bal) }); },
  'dret-open': () => openSheet({ type: 'dret', cid: route().id }),
  'bdisc-type': (t) => { S.bill.dtype = t.dataset.k; render(); },
  'rem-toggle': async (t) => { const k = t.dataset.k, c = remCfg(S.set); S.set.rem = { ...(S.set.rem || {}), [k]: { ...((S.set.rem || {})[k] || {}), on: !c[k].on } }; await saveSet(); render(); },
  'rem-ack': async () => { NOTE.ack = { day: todayKey(), ids: [...ackIds(), ...dueNow(todayRems(), Date.now(), ackIds()).map((r) => r.id.split('@')[0])] }; await db.putLocal('ack', NOTE.ack); render(); notifyTick(); },
  'rem-perm': async () => {
    if (!('Notification' in window)) { toast(L('इस फ़ोन/ब्राउज़र में सूचना नहीं चलती', 'Notifications not supported here')); return; }
    const p = await Notification.requestPermission(); render();
    if (p === 'granted') { toast(L('सूचना चालू ✓', 'Notifications on ✓')); periodicOn(); notifyTick(); }
  },
  'rem-test': async () => {
    try { const reg = await navigator.serviceWorker.getRegistration(), opt = { body: L('घंटी ठीक काम कर रही है ✓', 'Notifications work ✓'), tag: 'dd-test', icon: 'icons/icon-192.png', data: { url: '#/notify' } };
      if (reg && reg.showNotification) await reg.showNotification(shopName(), opt); else new Notification(shopName(), opt); toast(L('भेज दिया — ऊपर देखें', 'Sent — check the top of your screen'));
    } catch (e) { toast(L('सूचना नहीं भेज पाए', 'Could not send')); }
  },
  'oadv-mode': (t) => { S.ord.mode = t.dataset.k; render(); },
  'o-done': async (t) => {
    const o = curOrder(), i = +t.dataset.i, items = o.items.map((x, j) => (j === i ? { ...x, done: !x.done, doneAt: !x.done ? new Date().toISOString() : undefined } : x));
    await putRec('orders', { ...o, items }); render();
    if (items.every((x) => x.done)) webSt(S.orders.find((x) => x.id === o.id), 'delivered');
  },
  'web-out': () => webSt(curOrder(), 'out'),
  'mbi-pick': () => pickFile('application/json,.json', async (f) => {
    let st; try { st = JSON.parse(await f.text()); } catch (e) { toast(L('यह फ़ाइल पढ़ी नहीं गई', 'Could not read this file')); return; }
    toast(L('फ़ाइल पढ़ रहे हैं…', 'Reading…'));
    const milk = await mbCatalogMilk();
    try { MBI.R = mbToDD(st, { today: todayKey(), skip: mbSkip(), milk: milk || MB_MILK }); MBI.file = f.name; MBI.done = null; render(); }
    catch (e) { logErr('mbi', e); toast(L('यह MB ऐप की बैकअप फ़ाइल नहीं लगती', 'This does not look like an MB backup')); }
  }),
  'mbi-reset': () => { MBI.R = null; MBI.done = null; render(); },
  'mbi-go': async () => {
    const R = MBI.R; if (!R || MBI.busy) return;
    MBI.busy = true; render();
    try {
      if (!S.set.onboarded) S.set = { ...S.set, onboarded: true, mode: 'full', cat: 'sweets', since: new Date().toISOString(), welcome: 9 };
      // सिर्फ़ जो नहीं है वो जुड़ेगा — डायरी में पहले से जो है (और उसमें किए बदलाव) वैसे ही रहेगा
      for (const k of ['items', 'customers', 'entries', 'orders', 'suppliers', 'stx', 'days', 'expenses']) {
        const have = new Map(S[k].map((x) => [x.id, x]));
        for (const o of R[k] || []) { const old = have.get(o.id); if (!old) await putRec(k, o); else if (k === 'days' && !old.closedAt && !(old.qs || []).length && (o.qs || []).length) await putRec('days', { ...old, qs: o.qs, closedAt: o.closedAt, src: 'mb' }); }
      }
      if (R.hist) for (const t of S.stx.filter((x) => /^mb-[oa]-/.test(x.id) && !x.del)) await putRec('stx', { ...t, del: true });
      const sh = S.set.shop || {};
      S.set.shop = { ...sh, name: sh.name || R.shop.name, phone: sh.phone || R.shop.phone, addr: sh.addr || R.shop.addr, owner: sh.owner || R.shop.owner, vpa: sh.vpa || R.shop.vpa, fssai: sh.fssai || R.shop.fssai };
      if (R.loyalOn) S.set.loyal = { ...loyal(), on: true, per: 50 };
      if (S.set.xsale === undefined) S.set.xsale = true;
      if (S.set.ordUp === undefined) S.set.ordUp = true;
      S.set.mbImported = { at: new Date().toISOString(), file: MBI.file, n: R.customers.length }; if (R.hist) S.set.mbDone = true;
      await saveSet(); normalize();
      MBI.done = mbOnlyTotals(); toast(L('✓ हिसाब आ गया', '✓ Imported'));
    } catch (e) { logErr('mbi-go', e); toast(L('पूरा नहीं हो पाया — फिर “डायरी में डालें” दबाएँ (दोहराव नहीं होगा)', 'Not finished — tap import again (no duplicates)')); }
    MBI.busy = false; render();
  },
  'ask-ai': () => askAI(ASK.q),
  'ai-mem-del': async (t) => { S.set.aiMem = (S.set.aiMem || []).filter((_, i) => i !== +t.dataset.i); await saveSet(); renderSheet(); },
  'rep-pdf': () => {
    let el = document.getElementById('print'); if (!el) { el = document.createElement('div'); el.id = 'print'; document.body.appendChild(el); }
    const m = $app.querySelector('main').cloneNode(true); m.querySelectorAll('button, .icon-btn, script').forEach((x) => x.remove());
    el.innerHTML = `<div style="width:186mm;font:12px/1.45 Mukta,sans-serif;color:#000"><h2 style="margin:0 0 4mm">${esc(shopName())}</h2>${m.innerHTML}</div>`;
    window.print();
  },
  'o-alldone': async () => { const o = curOrder(), now = new Date().toISOString(); await putRec('orders', { ...o, items: o.items.map((x) => (x.done ? x : { ...x, done: true, doneAt: now })) }); render(); toast(L('सब दे दिया ✓', 'All delivered ✓')); webSt(S.orders.find((x) => x.id === o.id), 'delivered'); },
  'o-pay': () => openSheet({ type: 'opay', id: route().id }),
  'o-wa': () => { const o = curOrder(), c = cust(o.cid); waOpen(c ? c.phone : '', orderMsg(o)); },
  'o-photo': () => openSheet({ type: 'billimg', oid: route().id }),
  'pay-open': (t) => {
    const o = curOrder(), p = o.pays.find((x) => x.id === t.dataset.id);
    openSheet({ type: 'confirm', title: L('यह जमा मिटाएँ?', 'Delete this payment?'), text: `${fmt(Math.abs(p.amt))} · ${esc(dateLabel(p.at))}${p.mode === 'khata' ? ' — ' + L('ग्राहक के उधार खाते से भी हटेगा', 'also removed from the credit khata') : ''}`, yes: L('मिटाएँ', 'Delete'),
      run: async () => {
        await putRec('orders', { ...o, pays: o.pays.filter((x) => x.id !== p.id) });
        if (p.eid) { const e = S.entries.find((x) => x.id === p.eid); if (e) await putEntry({ ...e, del: true, delAt: new Date().toISOString() }); }
        S.galla = {}; render(); toast(L('जमा मिटाया', 'Payment deleted'));
      } });
  },
  'o-khata': () => {
    const o = curOrder(), due = oDue(o), c = cust(o.cid);
    openSheet({ type: 'confirm', title: L('बाकी उधार खाते में डालें?', 'Move balance to credit khata?'), text: `${fmt(due)} ${L('रुपये', '')} ${esc(c ? c.name : '')} ${L('के खाते में उधार लिखा जाएगा और ऑर्डर का पैसा पूरा दिखेगा।', 'will be added as credit; the order shows as paid.')}`, yes: L('हाँ, डालें', 'Yes, move'),
      run: async () => {
        const now = new Date().toISOString(), eid = db.newId();
        await putEntry({ id: eid, cid: o.cid, kind: 'udhar', amt: due, note: (L('ऑर्डर #', 'Order #') + o.no + ': ' + o.items.map((i) => i.name).join(', ')).slice(0, 80), at: now, createdAt: now, orderId: o.id });
        await putRec('orders', { ...o, pays: [...o.pays, { id: db.newId(), at: now, amt: due, mode: 'khata', eid }] });
        render(); toast(L('उधार खाते में डाला', 'Moved to khata'));
      } });
  },
  'o-cancel': () => openSheet({ type: 'ocancel', id: route().id }),
  'ocancel-yes': async (t) => {
    const o = S.orders.find((x) => x.id === S.sheet.id), now = new Date().toISOString();
    let pays = o.pays || [];
    for (const p of pays) if (p.mode === 'khata' && p.eid) { const e = S.entries.find((x) => x.id === p.eid); if (e) await putEntry({ ...e, del: true, delAt: now }); }
    pays = pays.filter((p) => p.mode !== 'khata');
    const cashPaid = pays.reduce((x, p) => x + p.amt, 0);
    if (t.dataset.r === '1' && cashPaid > 0) pays = [...pays, { id: db.newId(), at: now, amt: -cashPaid, mode: 'cash', refund: true }];
    await putRec('orders', { ...o, pays, cancel: true, cancelAt: now });
    S.galla = {}; closeSheet(); render(); toast(L('ऑर्डर रद्द हुआ', 'Order cancelled'));
  },
  starter: (t) => openSheet({ type: 'item', name: t.dataset.n, unit: t.dataset.u }),
  'cat-open': () => openSheet({ type: 'cat' }),
  'sup-add': () => openSheet({ type: 'sup' }),
  'sup-edit': () => openSheet({ type: 'sup', id: route().id }),
  'sup-del': () => {
    const id = S.sheet.id;
    openSheet({ type: 'confirm', title: L('सप्लायर हटाएँ?', 'Delete supplier?'), text: L('सप्लायर "हटाई गई एंट्री" में चला जाएगा, वहाँ से वापस ला सकते हैं।', 'Moves to Deleted items; you can restore it.'), yes: L('हटाएँ', 'Delete'),
      run: async () => { const x = S.suppliers.find((y) => y.id === id); await putRec('suppliers', { ...x, del: true, delAt: new Date().toISOString() }); go('#/sup', true); toast(L('सप्लायर हटाया', 'Supplier deleted'), async () => { await putRec('suppliers', { ...x, del: false }); render(); }); } });
  },
  'stx-add': (t) => openSheet({ type: 'stx', k: t.dataset.k }),
  'srate-open': () => openSheet({ type: 'srate' }),
  'srate-edit': (t) => { S.sheet = { type: 'srate', edit: t.dataset.id }; renderSheet(); },
  'srate-del': async (t) => { const sup = S.suppliers.find((y) => y.id === route().id); await putRec('suppliers', { ...sup, items: (sup.items || []).filter((i) => i.id !== t.dataset.id) }); S.sheet = { type: 'srate' }; render(); },
  'stx-open': (t) => openSheet({ type: 'stxview', id: t.dataset.id }),
  'stx-del': async () => { const x = S.stx.find((y) => y.id === S.sheet.id); await putRec('stx', { ...x, del: true, delAt: new Date().toISOString() }); S.galla = {}; closeSheet(); render(); toast(L('एंट्री मिटाई', 'Entry deleted'), async () => { await putRec('stx', { ...x, del: false }); render(); }); },
  'bill-add': (t) => { addLine(S.items.find((i) => i.id === t.dataset.id)); C().q = ''; render(); },
  'bill-amt': () => { addLine({ name: L('खुला सामान', 'Loose item'), rate: toPaise(C().q.trim()) }); C().q = ''; render(); },
  'item-new-q': () => openSheet({ type: 'item', name: C().q.trim(), from: 'bill' }),
  qty: (t) => { const B = C(), i = +t.dataset.i, l = B.lines[i]; l.qty = Math.round((l.qty + Number(t.dataset.d) * stepOf(l.unit)) * 1000) / 1000; if (l.qty <= 0) B.lines.splice(i, 1); render(); },
  'line-edit': (t) => openSheet({ type: 'line', i: +t.dataset.i }),
  'line-del': () => { C().lines.splice(S.sheet.i, 1); closeSheet(); render(); },
  'bill-pay': (t) => { S.bill.pay = t.dataset.k; render(); },
  'bill-cust': (t) => { C().cid = t.dataset.id; C().cq = ''; render(); },
  'bill-cust-clear': () => { C().cid = null; if (C().redeem) C().redeem = 0; render(); },
  'bill-cust-new': () => openSheet({ type: 'cust', name: C().cq.trim(), from: 'bill' }),
  'bill-save': saveBill,
  'bill-mic': () => startBillMic(),
  'bill-open': (t) => openSheet({ type: 'bill', id: t.dataset.id }),
  'bill-wa': () => { const b = S.bills.find((x) => x.id === S.sheet.id), c = b.cid && cust(b.cid); waOpen(c ? c.phone : '', billMsg(b)); },
  'bill-share': () => { const b = S.bills.find((x) => x.id === S.sheet.id); shareText(billMsg(b), L('बिल #', 'Bill #') + b.no); },
  'bill-del': () => {
    const id = S.sheet.id;
    openSheet({ type: 'confirm', title: L('बिल रद्द करें?', 'Cancel this bill?'), text: L('बिल "हटाई गई एंट्री" में चला जाएगा। उधार का बिल हो तो ग्राहक के खाते से भी हट जाएगा।', 'The bill moves to Deleted items. A credit bill is also removed from the customer account.'), yes: L('रद्द करें', 'Cancel bill'),
      run: async () => { await setBillDel(id, true); render(); toast(L('बिल रद्द हुआ', 'Bill cancelled'), async () => { await setBillDel(id, false); render(); }); } });
  },
  'item-add': (t) => openSheet({ type: 'item', co: t.dataset.co }),
  'item-open': (t) => openSheet({ type: 'item', id: t.dataset.id }),
  'item-del': async () => { const it = S.items.find((x) => x.id === S.sheet.id); if (S.items.some((x) => !x.del && x.pool === it.id)) return toast(L('इस स्टॉक से पैकेट जुड़े हैं, पहले पैकेट हटाएँ', 'Packets use this stock; delete them first')); await putRec('items', { ...it, del: true }); closeSheet(); render(); toast(L('सामान हटाया गया', 'Item deleted'), async () => { await putRec('items', { ...it, del: false }); render(); }); },
  'open-edit': () => openSheet({ type: 'opening', key: route().q.get('d') || todayKey() }),
  'exp-add': (t) => openSheet({ type: 'exp', k: t.dataset.k }),
  'exp-open': (t) => openSheet({ type: 'exp', id: t.dataset.id }),
  'exp-del': async () => { const x = S.expenses.find((e) => e.id === S.sheet.id); await putRec('expenses', { ...x, del: true, delAt: new Date().toISOString() }); S.galla = {}; closeSheet(); render(); toast(L('खर्च हटाया गया', 'Expense deleted'), async () => { await putRec('expenses', { ...x, del: false }); S.galla = {}; render(); }); }
};

document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-act]');
  if (!t) return;
  const fn = ACT[t.dataset.act];
  if (fn && staffOn() && staffActNo(t.dataset.act)) { staffNoToast(); return; }
  if (fn) { try { const r = fn(t, ev); if (r && r.catch) r.catch((e) => { logErr('act ' + t.dataset.act, e); toast(L('कुछ गड़बड़ हुई — दोबारा कोशिश करें', 'Something went wrong — please try again')); }); } catch (e) { logErr('act ' + t.dataset.act, e); toast(L('कुछ गड़बड़ हुई — दोबारा कोशिश करें', 'Something went wrong — please try again')); } }
});
document.addEventListener('submit', (ev) => { onSubmit(ev).catch((e) => { logErr('form', e); toast(L('सेव करते समय गड़बड़ — दोबारा कोशिश करें', 'Error while saving — please try again')); }); });
document.addEventListener('input', (ev) => {
  const k = ev.target.dataset.in; if (!k) return;
  if (k === 'q') { S.ui.q = ev.target.value; const pos = ev.target.selectionStart; render(); const el = $app.querySelector('[data-in="q"]'); if (el) { el.focus(); el.setSelectionRange(pos, pos); } }
  if (k === 'eq') { S.entry.q = ev.target.value; const pos = ev.target.selectionStart; render(); const el = $app.querySelector('[data-in="eq"]'); if (el) { el.focus(); el.setSelectionRange(pos, pos); } }
  const keep = (obj, field) => { obj[field] = ev.target.value; const pos = ev.target.selectionStart; render(); const el = $app.querySelector(`[data-in="${k}"]`); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) {} } };
  if (k === 'bq') keep(C(), 'q');
  if (k === 'obq') keep(obDraft(), 'q');
  if (k === 'obname') { obDraft().name = ev.target.value; const v = ev.target.value.trim() || L('आपकी दुकान', 'Your shop'); for (const el of $app.querySelectorAll('[data-obname]')) el.textContent = v; }
  if (k === 'dq') {
    const day = route().q.get('d') || addDays(todayKey(), 1), cid = ev.target.dataset.c, iid = ev.target.dataset.i, v = Number(ev.target.value);
    const row = dRow(day, cid) || { id: rowId(day, cid), day, cid, q: {}, sp: [] }, q = { ...row.q };
    if (v > 0) q[iid] = v; else delete q[iid];
    const nrow = { ...row, q }; putRec('drows', nrow);
    const el = $app.querySelector(`[data-sum="${cid}"]`); if (el) el.textContent = dSum(nrow);
  }
  if (k === 'sq') {
    const f = ev.target.form, sup = S.suppliers.find((y) => y.id === route().id), inp = {};
    for (const i of sup.items || []) inp[i.id] = { c: f.elements['c_' + i.id] && f.elements['c_' + i.id].value, q: f.elements['q_' + i.id].value };
    const el = $sheet.querySelector('[data-stot]'); if (el) el.textContent = fmt(buyLines(sup.items || [], inp).amt);
  }
  if (k === 'rti') { const o = ev.target.selectedOptions[0], r = ev.target.form && ev.target.form.elements.rate; if (o && r) r.value = String((Number(o.dataset.r) || 0) / 100); }
  if (k === 'spn') { // सूची का सामान चुना: दाम और यूनिट भरें
    const f = ev.target.form, v = ev.target.value.trim().toLowerCase(), it = v && liveItems().find((i) => i.name.toLowerCase() === v);
    if (it && f) { if (!String(f.elements.rate.value).trim()) f.elements.rate.value = String(rateFor(it, cust(S.sheet.cid)) / 100); const u = [...f.querySelectorAll('input[name="unit"]')].find((x) => x.value === it.unit); if (u) u.checked = true; }
  }
  if (k === 'dlvq') {
    const row = S.drows.find((x) => x.id === S.sheet.id), f = ev.target.form, lines = rowLines(row, S.items, cust(row.cid));
    const num = (n, dv) => { const v = f.elements[n] ? String(f.elements[n].value).trim() : ''; return v === '' ? dv : toPaise(v); };
    const gross = lines.reduce((t, l, i) => t + lineAmt({ ...l, qty: Number(f.elements['l' + i].value) || 0, rate: num('r' + i, l.rate) || 0 }), 0);
    const amt = Math.max(0, gross - (num('disc', 0) || 0)), oldEl = $sheet.querySelector('[data-dlvold]'), old = oldEl ? Number(oldEl.dataset.dlvold) || 0 : 0;
    const set = (a, v) => { const el = $sheet.querySelector(`[${a}]`); if (el) el.textContent = fmt(v); };
    set('data-dlvgross', gross); set('data-dlvamt', amt); set('data-dlvrest', old + amt - (num('pc', 0) || 0) - (f.elements.uok && f.elements.uok.checked ? num('pu', 0) || 0 : 0));
  }
  if (k === 'oday') { S.ord.day = ev.target.value || S.ord.day; render(); }
  if (k === 'otime') S.ord.time = ev.target.value;
  if (k === 'oprep') S.ord.prepDays = ev.target.value;
  if (k === 'oprepnote') S.ord.prepNote = ev.target.value;
  if (k === 'rem') { const rk = ev.target.dataset.k, f = ev.target.dataset.f; S.set.rem = { ...(S.set.rem || {}), [rk]: { ...((S.set.rem || {})[rk] || {}), [f]: f === 't' ? ev.target.value || '09:00' : Number(ev.target.value) } }; saveSet(); }
  if (k === 'onote') S.ord.note = ev.target.value;
  if (k === 'oadv') S.ord.adv = ev.target.value;
  if (k === 'btable') S.bill.table = ev.target.value.trim();
  if (k === 'pt') S.poster.title = ev.target.value;
  if (k === 'dpt') DP.title = ev.target.value;
  if (k === 'dps') DP.sub = ev.target.value;
  if (k === 'dpp') DP.price = ev.target.value;
  if (k === 'pq') S.poster.qt = ev.target.value;
  if (k === 'onl-min' || k === 'onl-note') { S.set.online = { ...onl(), ...(k === 'onl-min' ? { min: toPaise(ev.target.value || '0') || 0 } : { note: ev.target.value.slice(0, 140) }) }; clearTimeout(ONL.sv); ONL.sv = setTimeout(() => { saveSet(); onlinePublish(true); }, 1500); }
  if (k === 'scn' && SC.rows) SC.rows[+ev.target.dataset.i].name = ev.target.value;
  if (k === 'sca' && SC.rows) SC.rows[+ev.target.dataset.i].amt = ev.target.value;
  if (k === 'bsl' && BS.bill) {
    const i = +ev.target.dataset.i, f = ev.target.dataset.f, l = BS.bill.lines[i]; if (!l) return;
    l[f] = ev.target.value; l.uns = (l.uns || []).filter((x) => x !== f); ev.target.style.background = ''; ev.target.style.borderColor = '';
    if (f === 'qty' || f === 'rate') { const q = bsNum(l.qty), r = bsNum(l.rate); if (q > 0 && r > 0) { l.amt = String(Math.round(q * r * 100) / 100); const a = $app.querySelector(`[data-in="bsl"][data-i="${i}"][data-f="amt"]`); if (a) { a.value = l.amt; a.style.background = ''; } l.uns = l.uns.filter((x) => x !== 'amt'); } }
    if (f === 'qty' || f === 'rate' || f === 'amt') l.off = false;
    bsSumPaint();
  }
  if (k === 'bsi' && BS.bill) { BS.bill.lines[+ev.target.dataset.i].iid = ev.target.value; render(); }
  if (k === 'bsp' && BS.bill) { BS.bill.uns = BS.bill.uns.filter((x) => x !== 'party'); keep(BS.bill, 'party'); }
  if (k === 'bsd' && BS.bill) { BS.bill.date = ev.target.value; BS.bill.uns = BS.bill.uns.filter((x) => x !== 'date'); }
  if (k === 'bsn' && BS.bill) BS.bill.billNo = ev.target.value;
  if (k === 'bst' && BS.bill) { BS.bill.total = ev.target.value; BS.bill.uns = BS.bill.uns.filter((x) => x !== 'total'); bsSumPaint(); }
  if (k === 'bspd' && BS.bill) { BS.bill.paid = ev.target.value; BS.bill.uns = BS.bill.uns.filter((x) => x !== 'paid'); }
  if (k === 'pg') S.poster.gt = ev.target.value;
  if (k === 'ps') S.poster.sub = ev.target.value;
  if (k === 'pv') S.poster.valid = ev.target.value;
  if (k === 'bdisc') keep(S.bill, 'disc');
  if (k === 'lgn') { LG.name = ev.target.value; drawLogos(250); }
  if (k === 'lgt') { LG.tag = ev.target.value; drawLogos(250); }
  if (k === 'unit') { const lb = $sheet.querySelector('[data-ratelbl]'); if (lb) lb.textContent = rateLbl(ev.target.value); }
  if (k === 'bcq') keep(C(), 'cq');
  if (k === 'iq') keep(S.ui, 'iq');
  if (k === 'stq') keep(S.ui, 'stq');
  if (k === 'gc' || k === 'gm' || k === 'gp' || k === 'gu') {
    S.galla[{ gc: 'counted', gm: 'moved', gp: 'paytm', gu: 'upc' }[k]] = ev.target.value;
    const g = dayCash(S.galla.key, S), c = S.galla.counted === '' ? null : toPaise(S.galla.counted), mv = S.galla.moved === '' ? null : toPaise(S.galla.moved);
    $app.querySelector('[data-diff]').innerHTML = xs() ? xsTxt(S.galla.key, mv, S.galla.paytm) : diffTxt(c === null ? null : c - g.expected);
    const up = $app.querySelector('[data-upi]'); if (up) up.innerHTML = upiTxt(S.galla.key, S.galla.paytm);
    $app.querySelector('[data-next]').innerHTML = xs() ? upTxt(S.galla.key, S.galla.moved) : nextTxt(c, S.galla.moved);
    const uc = $app.querySelector('[data-upc]'); if (uc) uc.innerHTML = upcTxt(S.galla.key, S.galla.moved, S.galla.upc);
  }
  if (k === 'note') S.entry.note = ev.target.value;
  if (k === 'date') S.entry.date = ev.target.value || todayStr();
});
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && S.sheet) closeSheet(); });
document.getElementById('restore-file').addEventListener('change', async (ev) => {
  const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (data && data.app !== 'dukandar-diary' && S.set.mbDone) return toast(L('MB का हिसाब पहले ही आ चुका है', 'MB data already imported'));
    if (data && data.app !== 'dukandar-diary') {   // पुराने MB Sweets ऐप की फ़ाइल? → सीधे "MB से हिसाब लाएँ" पर
      try { MBI.R = mbToDD(data, { today: todayKey(), skip: mbSkip(), milk: (await mbCatalogMilk()) || MB_MILK }); MBI.file = f.name; MBI.done = null; go('#/mbimport'); toast(L('यह MB ऐप की फ़ाइल है — मिलान देखकर “डायरी में डालें” दबाएँ', 'This is an MB app file — check and tap Import')); return; } catch (x) { /* MB की भी नहीं */ }
    }
    const n = await db.importMerge(data);
    const set = (data.kv || []).find((x) => x.k === 'settings');
    if (set && !S.set.onboarded) { S.set = { ...S.set, ...set.v, onboarded: true }; await saveSet(); }
    const br = (data.kv || []).find((x) => x.k === 'brand');
    if (br && !S.brand.logo && !S.brand.sign) { S.brand = { ...S.brand, ...br.v }; await saveBrand(); }
    for (const k of db.DATA) S[k] = await db.all(k);
    toast(L(`${n} चीज़ें वापस आईं`, `${n} items restored`)); go(homeRoute());
  } catch (e) { toast(e.message || L('फ़ाइल नहीं पढ़ पाए', 'Could not read the file')); }
});
window.addEventListener('hashchange', () => { if (rec) rec.stop(); if (route().name !== 'galla') S.galla = {}; trackNav(); render(); });
// डबल बैक से ऐप बंद: होम पर एक "पहरा" entry रहती है — पहला बैक = सूचना, 2 सेकंड में दूसरा बैक = ऐप बंद
const EXIT = { wait: false, t: 0 };
const isHomeH = (x) => x === homeRoute() || x === '#/' || x === '#' || x === '';
function armGuard() {
  if (EXIT.wait || S.sheet || !S.set.onboarded || !isHomeH(location.hash) || (history.state && (history.state.ddGuard || history.state.ddSheet))) return;
  history.pushState({ ddGuard: 1 }, '', location.hash || '#/');
}
window.addEventListener('popstate', (ev) => {
  SHEET_POP = false;
  if (S.sheet) return hideSheet();
  if (S.set.onboarded && isHomeH(location.hash) && !(ev.state && (ev.state.ddGuard || ev.state.ddSheet))) {
    EXIT.wait = true; clearTimeout(EXIT.t); toast(L('ऐप बंद करने के लिए फिर से बैक दबाएँ', 'Press back again to exit'));
    EXIT.t = setTimeout(() => { EXIT.wait = false; armGuard(); }, 2000);
  }
});
// नीचे के टैब: एक टैब से दूसरे पर जाने से history में ढेर न लगे — किसी भी टैब से बैक = होम, होम से बैक = ऐप बंद
document.addEventListener('click', (ev) => {
  const a = ev.target.closest && ev.target.closest('a.tab'); if (!a || ev.defaultPrevented || ev.ctrlKey || ev.metaKey) return;
  const h = a.getAttribute('href'), cur = location.hash || '#/', home = homeRoute(), isHome = (x) => x === home || x === '#/' || x === '#';
  const roots = [...document.querySelectorAll('a.tab')].map((x) => x.getAttribute('href'));
  ev.preventDefault();
  if (h === cur || (isHome(h) && isHome(cur))) return;
  if (S.sheet) hideSheet();
  if (rec) rec.stop();
  if (isHome(h) && NAV.length > 1 && isHome(NAV[NAV.length - 2])) return history.back();
  if (roots.includes(cur) && !isHome(cur)) { if (cur === '#/galla') S.galla = {}; return go(h, true); }
  go(h);
}, true);

window.addEventListener('error', (e) => logErr('error', e.error || e.message));
window.addEventListener('unhandledrejection', (e) => logErr('promise', e.reason));
function hideSplash() { const sp = document.getElementById('splash'); if (sp) setTimeout(() => { sp.classList.add('out'); setTimeout(() => sp.remove(), 400); }, Math.max(0, 700 - performance.now())); }
(async function start() {
  await load();
  // घंटी/लिंक से सीधे किसी स्क्रीन पर खुले तो पहला बैक होम पर ले जाए, ऐप बंद न करे
  try { const h0 = location.hash; if (S.set && S.set.onboarded && h0 && !isHomeH(h0) && !/^#\/(setup|welcome|mbimport)/.test(h0) && history.length <= 2) { history.replaceState(null, '', homeRoute()); history.pushState(null, '', h0); } } catch {}
  try { const kv = await db.all('kv'); const g = (k) => (kv.find((x) => x.k === k) || {}).v; NOTE.shown = g('shown') || []; NOTE.ack = g('ack') || NOTE.ack; CL.st = g('cloud') || null; CL.prev = g('cloudPrev') || ''; PUSH.st = g('push') || null; ONL.list = Array.isArray(g('oin')) ? g('oin') : []; } catch (e) {}
  if (db.blocked) { hideSplash(); $app.innerHTML = `<main class="screen"><div class="card gold"><b>${L('ऐप नया हो रहा है', 'App is updating')}</b><p style="margin:.4rem 0 0">${L('दुकानदार डायरी किसी दूसरी टैब या खिड़की में भी खुली है। उसे बंद करके यह पेज फिर खोलें। आपका हिसाब सुरक्षित है।', 'Dukandar Diary is open in another tab. Close it and reopen this page. Your data is safe.')}</p></div></main>`; return; }
  S.pickMode = S.set.mode || 'full';
  if (S.set.onboarded && !S.set.since) { S.set.since = new Date().toISOString(); saveSet(); }
  trackNav();
  render();
  hideSplash();
  if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window) navigator.serviceWorker.register('sw.js').then(() => { if (notifOK()) periodicOn(); }).catch(() => {});
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (!S.sheet && !['entry', 'billnew', 'onew', 'dorder'].includes(route().name)) location.reload(); else toast(L('ऐप का नया वर्शन आ गया — अगली बार खोलने पर लगेगा', 'New version ready — applies next time')); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.type === 'dd-go') location.hash = e.data.url; });
  notifyTick(); setInterval(() => { notifyTick(); if (route().name === 'home' && !S.sheet) render(); }, 60000);
  if (CL.st) { setTimeout(() => cloudSync(), 2500); CL.iv = setInterval(() => cloudSync(), 180000); }
  window.addEventListener('online', () => cloudSoon(1500));
  setTimeout(() => inboxPull(true), 3000); setInterval(() => { if (document.visibilityState === 'visible') inboxPull(); }, 60000);
  if (onl().code && Date.now() - (onl().at || 0) > 6 * 3600e3) setTimeout(() => onlinePublish(true), 6000);
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.type === 'dd-order') inboxPull(true); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { LOCK.hid = Date.now(); return; }
    inboxPull(true);
    if (S.set.pin && !staffOn() && LOCK.hid && Date.now() - LOCK.hid > 120000) { LOCK.open = false; LOCK.d = ''; render(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { notifyTick(); cloudSoon(1500); if (!S.sheet && !['entry', 'billnew', 'onew'].includes(route().name)) render(); } });
})();
