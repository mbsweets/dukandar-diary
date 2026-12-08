import * as db from './store.js';
import { toPaise, fmt } from './money.js';
import { summary, account, timeline, filterRows, reminderText, entryText, cleanPhone, live } from './ledger.js';
import { parseSpeech } from './voice.js';
import { demoData } from './demo.js';
import { nameMatches } from './names.js';

const VERSION = '0.1.1';
const DEF = { lang: 'hi', mode: 'full', shop: { name: '', owner: '', phone: '', vpa: '' }, large: false, demo: false, onboarded: false, wa: true };
const S = { set: structuredClone(DEF), customers: [], entries: [], ui: { q: '', tab: 'all' }, entry: null, sheet: null, pickMode: 'full' };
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
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'
};
const ic = (n, s = 22, c = 'currentColor', w = 2) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

// ---------- डेटा ----------
async function load() {
  await db.open();
  const kv = await db.all('kv');
  const set = kv.find((x) => x.k === 'settings');
  if (set) S.set = { ...structuredClone(DEF), ...set.v, shop: { ...DEF.shop, ...(set.v.shop || {}) } };
  S.customers = await db.all('customers');
  S.entries = await db.all('entries');
}
const saveSet = () => db.setKV('settings', S.set);
async function putCust(c) { const i = S.customers.findIndex((x) => x.id === c.id); if (i >= 0) S.customers[i] = c; else S.customers.push(c); await db.put('customers', c); }
async function putEntry(e) { const i = S.entries.findIndex((x) => x.id === e.id); if (i >= 0) S.entries[i] = e; else S.entries.push(e); await db.put('entries', e); }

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

function render() {
  document.documentElement.classList.toggle('large', !!S.set.large);
  document.documentElement.lang = S.set.lang === 'en' ? 'en' : 'hi';
  const r = route();
  let html;
  if (!S.set.onboarded) html = r.name === 'setup' ? vSetup() : vStart();
  else switch (r.name) {
    case 'home': html = S.set.mode === 'udhar' ? vKhata() : vHome(); break;
    case 'khata': html = vKhata(); break;
    case 'c': html = cust(r.id) ? vCustomer(r.id) : vKhata(); break;
    case 'entry': html = vEntry(r); break;
    case 'more': html = vMore(); break;
    case 'trash': html = vTrash(); break;
    case 'soon': html = vSoon(r.id); break;
    default: history.replaceState(null, '', homeRoute()); html = S.set.mode === 'udhar' ? vKhata() : vHome();
  }
  const banner = S.set.onboarded && S.set.demo ? `<div class="banner" role="status">${ic('spark', 18)}<span class="grow">${L('यह डेमो दुकान है — नमूने का हिसाब।', 'This is a demo shop with sample data.')}</span><button class="btn small" data-act="demo-end">${L('असली हिसाब शुरू करें', 'Start real')}</button></div>` : '';
  const memo = db.isMemory() ? `<div class="banner" role="alert">${L('इस ब्राउज़र में डेटा सेव नहीं हो पा रहा। बैकअप फ़ाइल ज़रूर बनाएँ।', 'Data cannot be saved in this browser. Please make a backup file.')}</div>` : '';
  $app.innerHTML = banner + memo + html + (S.set.onboarded && !['entry', 'c', 'trash'].includes(r.name) ? vTabs(r) : '');
  renderSheet();
  const f = $app.querySelector('[data-autofocus]'); if (f) f.focus();
  window.scrollTo(0, 0);
  if (r.name === 'entry' && S.entry && S.entry.autoVoice) { S.entry.autoVoice = false; setTimeout(startMic, 250); }
}

// ---------- हिस्से ----------
function vTabs(r) {
  const cur = r.name || (S.set.mode === 'udhar' ? 'khata' : 'home');
  const T = S.set.mode === 'udhar'
    ? [['khata', 'book', L('उधार खाता', 'Khata'), '#/khata'], ['more', 'more', L('और', 'More'), '#/more']]
    : [['home', 'home', L('होम', 'Home'), '#/home'], ['khata', 'book', L('खाता', 'Khata'), '#/khata'], ['bill', 'bill', L('बिल', 'Bill'), '#/soon/bill'], ['galla', 'galla', L('गल्ला', 'Cash'), '#/soon/galla'], ['more', 'more', L('और', 'More'), '#/more']];
  const on = (k) => cur === k || (cur === 'soon' && route().id === k);
  return `<nav class="tabbar" aria-label="${L('मुख्य मेनू', 'Main menu')}"><div class="tabbar-in">${T.map(([k, i, t, h]) => `<a class="tab ${on(k) ? 'on' : ''}" href="${h}" ${on(k) ? 'aria-current="page"' : ''}>${ic(i, 24, 'currentColor', on(k) ? 2.3 : 2)}${t}</a>`).join('')}</div></nav>`;
}

function vStart() {
  const m = S.pickMode;
  const card = (k, icon, bg, col, title, desc, tag, tagCls) => `<button class="mode-card ${m === k ? 'on' : ''}" data-act="pick-mode" data-k="${k}" aria-pressed="${m === k}">
    <span class="mode-ic" style="background:${bg}">${ic(icon, 26, col)}</span>
    <span class="grow"><span class="row between"><span class="h2">${title}</span><span class="dot"></span></span>
    <span style="display:block;color:#4A5060;margin-top:.2rem">${desc}</span><span class="tag ${tagCls}" style="margin-top:.55rem">${tag}</span></span></button>`;
  return `<main class="screen no-tabs" style="padding-top:1.6rem">
  <div class="row between"><div class="row"><span class="mode-ic" style="background:var(--brand);width:2.75rem;height:2.75rem">${ic('diary', 24, '#F4C46B')}</span>
  <div><div class="num" style="font-weight:800;font-size:1.4rem;line-height:1;color:var(--ink)">${L('दुकानदार डायरी', 'Dukandar Diary')}</div><div class="sub">${L('हर दुकान का पक्का हिसाब', 'Every shop’s trusted ledger')}</div></div></div>
  <button class="btn small" data-act="lang">${S.set.lang === 'en' ? 'हिंदी' : 'English'}</button></div>
  <h1 class="h1" style="color:var(--text);margin-top:1.6rem">${L('आप ऐप कैसे चलाना चाहते हैं?', 'How do you want to use the app?')}</h1>
  <p class="muted" style="margin:0 0 .4rem">${L('बाद में कभी भी बदल सकते हैं — कोई हिसाब नहीं खोएगा।', 'You can change this anytime — nothing is lost.')}</p>
  ${card('udhar', 'book', '#FDF0DA', '#B26A00', L('सिर्फ़ उधार खाता', 'Credit book only'), L('ग्राहकों का उधार-जमा, WhatsApp रिमाइंडर और UPI से वसूली', 'Customer credit, WhatsApp reminders, UPI collection'), L('हमेशा मुफ़्त', 'Always free'), 'got')}
  ${card('full', 'store', '#E6ECF6', '#1C3D6E', L('पूरी दुकान', 'Full shop'), L('बिल, गल्ला, सप्लायर, स्टॉक और रिपोर्ट — सब एक जगह। उधार खाता भी साथ में।', 'Bills, cash, suppliers, stock and reports — plus the credit book.'), L('30 दिन मुफ़्त, फिर ₹99/महीना', '30 days free, then ₹99/month'), 'gold')}
  <div class="card sand row">${ic('shield', 20, '#1C3D6E')}<span style="font-size:.9rem">${L('आपका हिसाब आपके फ़ोन में सुरक्षित। कोई विज्ञापन नहीं।', 'Your data stays safe on your phone. No ads.')}</span></div>
  <div class="grow"></div>
  <a class="btn primary block" href="#/setup">${L('आगे बढ़ें', 'Continue')}</a>
  <div class="grid2"><button class="btn ghost" data-act="demo">${L('डेमो दुकान देखें', 'See demo shop')}</button><button class="btn ghost" data-act="restore">${L('पुराना खाता वापस लाएँ', 'Restore backup')}</button></div>
  </main>`;
}

function vSetup() {
  const s = S.set.shop;
  return `<main class="screen no-tabs"><div class="row"><a class="icon-btn plain" data-act="back" href="#/start" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a><h1 class="h1">${L('अपनी दुकान', 'Your shop')}</h1></div>
  <form data-form="setup" class="row" style="flex-direction:column;align-items:stretch;gap:.9rem">
  <div><label class="lbl" for="sn">${L('दुकान का नाम', 'Shop name')} *</label><div class="field"><input id="sn" name="name" required maxlength="40" value="${esc(s.name)}" placeholder="${L('जैसे: गुप्ता जनरल स्टोर', 'e.g. Gupta General Store')}" data-autofocus></div></div>
  <div><label class="lbl" for="so">${L('आपका नाम', 'Your name')}</label><div class="field"><input id="so" name="owner" maxlength="40" value="${esc(s.owner)}"></div></div>
  <div><label class="lbl" for="sp">${L('दुकान का मोबाइल नंबर', 'Shop mobile number')}</label><div class="field"><span class="muted">+91</span><input id="sp" name="phone" inputmode="tel" maxlength="16" value="${esc(s.phone)}"></div><div class="sub" style="margin-top:.3rem">${L('ग्राहकों को जाने वाले संदेश में दिखेगा।', 'Shown in messages to customers.')}</div></div>
  <p class="due" data-err style="margin:0;font-weight:600"></p>
  <button class="btn primary block" type="submit" style="margin-top:.4rem">${L('शुरू करें', 'Start')}</button></form></main>`;
}

function vHome() {
  const s = summary(S.customers, S.entries);
  const old = filterRows(s.rows, { tab: 'old' })[0];
  const tile = (href, icon, col, t, gold) => `<a class="card ${gold ? 'gold' : ''}" href="${href}" style="text-decoration:none;color:inherit;display:flex;flex-direction:column;gap:.5rem">${ic(icon, 28, col)}<span class="num" style="font-weight:700;font-size:1.08rem">${t}</span></a>`;
  return `<main class="screen"><div class="row between"><div><div class="sub">${new Date().toLocaleDateString(S.set.lang === 'en' ? 'en-IN' : 'hi-IN', { weekday: 'long', day: 'numeric', month: 'long' })} · <span class="got" style="font-weight:700">${L('फ़ोन में सुरक्षित', 'Saved on phone')}</span></div>
  <h1 class="h1">${esc(shopName())}</h1></div></div>
  <div class="grid2"><a class="card" href="#/khata" style="text-decoration:none;color:inherit"><div class="sub">${L('लेना है', 'To collect')}</div><div class="big due">${fmt(s.lena)}</div><div class="sub">${s.dueCount} ${L('ग्राहकों से', 'customers')}</div></a>
  <div class="card"><div class="sub">${L('आज मिला', 'Received today')}</div><div class="big got">${fmt(s.todayGot)}</div><div class="sub">${L('आज उधार दिया', 'Given today')} ${fmt(s.todayGave)}</div></div></div>
  <div class="card ink"><div class="row between"><span style="color:#C9D6EA">${L('बिक्री और गल्ला', 'Sales & cash')}</span><span class="tag gold">${L('अगले हिस्से में', 'Coming next')}</span></div>
  <div style="color:#DDE6F3;font-size:.9rem;margin-top:.3rem">${L('बिल, नकद-UPI बिक्री और दिन बंद करने का हिसाब यहाँ दिखेगा।', 'Bills, cash/UPI sales and day-close will show here.')}</div></div>
  <div class="grid2">${tile('#/entry', 'bookplus', '#B3261E', L('उधार लिखो', 'Add credit'))}${tile('#/entry?voice=1', 'mic', '#B26A00', L('बोलकर लिखो', 'Speak to add'), 1)}${tile('#/soon/bill', 'bill', '#1C3D6E', L('बिल बनाओ', 'Make bill'))}${tile('#/soon/scan', 'cam', '#B26A00', L('कॉपी स्कैन करो', 'Scan register'), 1)}</div>
  ${old ? `<div class="card row"><span class="mode-ic" style="background:var(--ink-soft);width:2.5rem;height:2.5rem">${ic('spark', 22, '#1C3D6E')}</span><span class="grow" style="font-size:.92rem"><b>${L('मुनीम जी:', 'Munim ji:')}</b> ${esc(old.name)} ${L('का', '')} ${fmt(old.bal)} ${L(`उधार ${old.dueDays} दिन पुराना है।`, `is due for ${old.dueDays} days.`)}</span><a class="btn small" style="background:var(--got-soft);border-color:var(--got-soft);color:var(--got)" href="#/c/${esc(old.id)}">${L('याद दिलाओ', 'Remind')}</a></div>` : ''}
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
    <span><span class="amt ${k === 'due' ? 'due' : k === 'got' ? 'got' : 'muted'}" style="display:block">${fmt(Math.abs(r.bal))}</span><span style="font-size:.78rem;display:block;text-align:right" class="muted">${tag}</span></span></a>`;
  }).join('');
  const empty = S.customers.filter((c) => !c.del).length === 0;
  return `<main class="screen"><div class="row between"><h1 class="h1">${L('उधार खाता', 'Credit book')}</h1><button class="btn small" data-act="add-cust">${ic('plus', 18)} ${L('ग्राहक', 'Customer')}</button></div>
  ${empty ? `<div class="card empty"><div class="h2" style="color:var(--text)">${L('अभी कोई ग्राहक नहीं', 'No customers yet')}</div><p>${L('पहला ग्राहक जोड़िए या पुरानी कॉपी से सबको एक साथ लाइए।', 'Add your first customer or bring everyone from your old register.')}</p>
  <div class="grid2"><button class="btn primary" data-act="add-cust">${L('ग्राहक जोड़ें', 'Add customer')}</button><a class="btn" href="#/soon/scan">${ic('cam', 20)} ${L('कॉपी से', 'From register')}</a></div></div>` : `
  <div class="card row between"><div><div class="sub">${L('कुल लेना है', 'Total to collect')}</div><div class="big due">${fmt(s.lena)}</div></div><div style="text-align:right"><div class="sub">${L('आज मिला', 'Received today')}</div><div class="num got" style="font-weight:700;font-size:1.25rem">${fmt(s.todayGot)}</div></div></div>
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
  const rows = tl.map((e) => `<button class="item" data-act="entry-open" data-id="${esc(e.id)}"><span class="grow"><span style="display:block;font-weight:600">${e.kind === 'udhar' ? L('उधार', 'Credit') : L('जमा', 'Paid')}${e.note ? ' — ' + esc(e.note) : ''}${e.edits ? ` <span class="tag gold">${L('बदला गया', 'edited')}</span>` : ''}</span>
    <span class="sub">${dateLabel(e.at)} · ${L('बाकी', 'bal')} ${fmt(e.after)}</span></span><span class="amt ${e.kind === 'udhar' ? 'due' : 'got'}">${e.kind === 'udhar' ? '+' : '−'} ${fmt(e.amt)}</span></button>`).join('');
  return `<main class="screen no-tabs" style="padding-bottom:6.5rem"><div class="row"><a class="icon-btn plain" data-act="back" href="#/khata" aria-label="${L('वापस', 'Back')}">${ic('back', 24)}</a>
  <span class="av ${k}">${esc(ini(c.name))}</span><div class="grow"><h1 class="h2">${esc(c.name)}</h1><div class="sub">${esc(phone)}</div></div>
  ${c.phone ? `<a class="icon-btn" href="tel:+91${esc(c.phone)}" aria-label="${L('कॉल करें', 'Call')}">${ic('call', 20)}</a>` : ''}<button class="icon-btn" data-act="cust-edit" aria-label="${L('ग्राहक बदलें', 'Edit customer')}">${ic('edit', 20)}</button></div>
  <div class="card"><div class="row between"><span class="muted">${a.bal > 0 ? L('लेना है', 'To collect') : a.bal < 0 ? L('एडवांस जमा है', 'Advance') : L('हिसाब बराबर', 'Settled')}</span>${a.dueDays >= 1 ? `<span class="tag ${a.dueDays >= 30 ? 'due' : 'gold'}">${a.dueDays} ${L('दिन से बकाया', 'days due')}</span>` : ''}</div>
  <div class="big ${k === 'due' ? 'due' : k === 'got' ? 'got' : ''}" style="font-size:2.1rem">${fmt(Math.abs(a.bal))}</div></div>
  ${a.bal > 0 ? `<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.5rem">${act('remind-wa', 'wa', 'WhatsApp', 'background:var(--got-soft);border-color:var(--got-soft);color:var(--got)')}${act('remind-sms', 'sms', 'SMS')}${act('upi-share', 'upi', L('UPI', 'UPI'))}${act('stmt-share', 'doc', L('पूरा खाता', 'Statement'))}</div>
  <div class="card sand"><div class="sub" style="font-weight:700">${L('रिमाइंडर ऐसा जाएगा', 'Reminder preview')}</div><div style="font-size:.92rem;white-space:pre-line">${esc(reminder(c, a.bal))}</div></div>` : ''}
  <div class="sub" style="font-weight:700">${L('लेन-देन', 'Transactions')} (${tl.length})</div>
  <div class="list">${rows || `<div class="empty">${L('अभी कोई लेन-देन नहीं', 'No transactions yet')}</div>`}</div></main>
  <div style="position:fixed;left:0;right:0;bottom:0;z-index:20;background:var(--paper);border-top:1px solid var(--line);padding:.7rem 1.15rem calc(1rem + env(safe-area-inset-bottom))"><div class="grid2" style="max-width:490px;margin:0 auto">
  <a class="btn due" href="#/entry?c=${esc(id)}&k=udhar">${L('उधार दिया', 'Gave credit')}</a><a class="btn got" href="#/entry?c=${esc(id)}&k=jama">${L('पैसा मिला', 'Got payment')}</a></div></div>`;
}

function reminder(c, bal) {
  return reminderText({ shop: shopName(), name: c.name.split(' ')[0], bal, lang: S.set.lang, link: S.set.shop.vpa ? `UPI ${S.set.shop.vpa}` : '' });
}

function vEntry(r) {
  const key = r.raw;
  if (!S.entry || S.entry.key !== key) {
    S.entry = { key, cid: r.q.get('c') || null, kind: r.q.get('k') === 'jama' ? 'jama' : 'udhar', digits: '', note: '', date: todayStr(), q: '', heard: '', listening: false, autoVoice: r.q.get('voice') === '1' };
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
  <div style="text-align:center"><div class="big ${col}" style="font-size:2.2rem" aria-live="polite">${fmt(amt)}</div></div>
  <div class="grid2"><label class="field">${ic('edit', 18, '#6B7080')}<span class="sr">${L('क्या सामान', 'Note')}</span><input data-in="note" value="${esc(E.note)}" maxlength="80" placeholder="${L('क्या सामान (ज़रूरी नहीं)', 'Items (optional)')}"></label>
  <label class="field"><span class="sr">${L('तारीख़', 'Date')}</span><input type="date" data-in="date" value="${esc(E.date)}" max="${todayStr()}"></label></div>
  <div class="keypad">${keys.map((k) => `<button data-act="key" data-k="${k}" aria-label="${k === '⌫' ? L('मिटाएँ', 'Delete') : k}">${k}</button>`).join('')}</div>
  <div class="foot-sticky"><div class="row between" style="padding:0 .2rem"><span style="font-weight:600;color:#3D4352">${L('ग्राहक को WhatsApp पर भी बताएँ', 'Also tell customer on WhatsApp')}</span><button class="toggle ${S.set.wa ? 'on' : ''}" data-act="wa-toggle" aria-pressed="${!!S.set.wa}" aria-label="${L('WhatsApp पर बताएँ', 'Tell on WhatsApp')}"></button></div>
  <button class="btn ${col} block" data-act="entry-save" ${c && amt > 0 ? '' : 'disabled'}>${L('सेव करें', 'Save')}</button></div></main>`;
}

function vMore() {
  const s = S.set;
  const del = S.customers.filter((c) => c.del).length + S.entries.filter((e) => e.del).length;
  const rowBtn = (act, t, v = '') => `<button class="item" data-act="${act}"><span class="grow" style="font-weight:600">${t}</span><span class="sub">${v}</span></button>`;
  return `<main class="screen"><h1 class="h1">${L('और', 'More')}</h1>
  <div class="card row"><span class="mode-ic" style="background:var(--brand)">${ic('diary', 26, '#F4C46B')}</span><span class="grow"><span class="num" style="display:block;font-weight:700;font-size:1.12rem">${esc(shopName())}</span><span class="sub">${s.shop.phone ? '+91 ' + esc(s.shop.phone) : ''} ${s.shop.vpa ? '· UPI ' + esc(s.shop.vpa) : ''}</span></span><button class="btn small" data-act="shop-edit">${L('बदलें', 'Edit')}</button></div>
  <div class="card"><div style="font-weight:700">${L('ऐप का मोड', 'App mode')}</div><div class="seg" style="margin-top:.5rem"><button class="${s.mode === 'udhar' ? 'on' : ''}" data-act="set-mode" data-k="udhar">${L('सिर्फ़ उधार खाता', 'Credit only')}</button><button class="${s.mode === 'full' ? 'on' : ''}" data-act="set-mode" data-k="full">${L('पूरी दुकान', 'Full shop')}</button></div>
  <div class="sub" style="margin-top:.5rem">${s.mode === 'udhar' ? L('अभी सिर्फ़ ग्राहक, उधार-जमा और रिमाइंडर दिख रहे हैं। बाकी छिपा है, मिटा नहीं।', 'Showing only customers, credit and reminders. Nothing is deleted.') : L('सब दिख रहा है। बदलने से कोई हिसाब नहीं खोता।', 'Everything is visible. Switching never loses data.')}</div></div>
  <div class="card ${db.isMemory() ? '' : 'got'} row" style="align-items:flex-start">${ic('shield', 22, db.isMemory() ? '#B3261E' : '#14633A')}<div style="font-size:.9rem"><b>${db.isMemory() ? L('डेटा सेव नहीं हो रहा', 'Data is not being saved') : L('सारा हिसाब इस फ़ोन में सुरक्षित', 'All data safe on this phone')}</b><br>${L('क्लाउड बैकअप और फ़ोन बदलने पर वापस लाना — अगले हिस्से में (मोबाइल नंबर लॉगिन के साथ)। तब तक बैकअप फ़ाइल बनाते रहें।', 'Cloud backup with mobile login comes next. Until then, keep making backup files.')}</div></div>
  <div class="list">${rowBtn('backup', L('बैकअप फ़ाइल बनाएँ', 'Make backup file'))}${rowBtn('restore', L('बैकअप फ़ाइल से वापस लाएँ', 'Restore from backup file'))}${rowBtn('go-trash', L('हटाई गई एंट्री', 'Deleted items'), del || '')}</div>
  <div class="list">${rowBtn('lang', L('भाषा', 'Language'), s.lang === 'en' ? 'English' : 'हिंदी')}${rowBtn('large', L('बड़े अक्षर', 'Large text'), s.large ? L('चालू', 'On') : L('बंद', 'Off'))}${s.demo ? rowBtn('demo-end', L('डेमो हटाकर असली हिसाब शुरू करें', 'Clear demo and start real')) : ''}</div>
  <div class="sub" style="text-align:center">${L('दुकानदार डायरी', 'Dukandar Diary')} · ${VERSION}</div></main>`;
}

function vTrash() {
  const cs = S.customers.filter((c) => c.del);
  const es = S.entries.filter((e) => e.del);
  const items = [...cs.map((c) => ({ t: 'c', id: c.id, title: c.name, sub: L('ग्राहक', 'Customer') })), ...es.map((e) => ({ t: 'e', id: e.id, title: `${cust(e.cid)?.name || ''} · ${e.kind === 'udhar' ? L('उधार', 'Credit') : L('जमा', 'Paid')} ${fmt(e.amt)}`, sub: dateLabel(e.at) }))];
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
  if (!sh) { $sheet.innerHTML = ''; return; }
  let body = '';
  if (sh.type === 'cust') {
    const c = sh.id ? cust(sh.id) : { name: sh.name || '', phone: '' };
    body = `<h2 class="h2">${sh.id ? L('ग्राहक बदलें', 'Edit customer') : L('नया ग्राहक', 'New customer')}</h2>
    <form data-form="cust" style="display:flex;flex-direction:column;gap:.8rem">
    <div><label class="lbl" for="cn">${L('नाम', 'Name')} *</label><div class="field"><input id="cn" name="name" required maxlength="40" value="${esc(c.name)}" data-autofocus></div></div>
    <div><label class="lbl" for="cp">${L('मोबाइल नंबर', 'Mobile number')}</label><div class="field"><span class="muted">+91</span><input id="cp" name="phone" inputmode="tel" maxlength="16" value="${esc(c.phone || '')}"></div></div>
    ${sh.id ? '' : `<div><label class="lbl" for="co">${L('पुराना बाकी (अगर है)', 'Old balance (if any)')}</label><div class="field"><span class="muted">₹</span><input id="co" name="old" inputmode="decimal" maxlength="9" placeholder="0"></div></div>`}
    <p class="due" data-err style="margin:0;font-weight:600"></p>
    <button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button>
    ${sh.id ? `<button class="btn block" type="button" data-act="cust-del" style="color:var(--due)">${L('ग्राहक हटाएँ', 'Delete customer')}</button>` : ''}</form>`;
  } else if (sh.type === 'entry') {
    const e = S.entries.find((x) => x.id === sh.id);
    body = `<h2 class="h2">${e.kind === 'udhar' ? L('उधार', 'Credit') : L('जमा', 'Payment')} · ${fmt(e.amt)}</h2><div class="sub">${dateLabel(e.at)}${e.note ? ' · ' + esc(e.note) : ''}</div>
    <form data-form="entry-edit" style="display:flex;flex-direction:column;gap:.8rem">
    <div><label class="lbl" for="ea">${L('रकम', 'Amount')}</label><div class="field"><span class="muted">₹</span><input id="ea" name="amt" inputmode="decimal" value="${esc((e.amt / 100).toString())}"></div></div>
    <div><label class="lbl" for="en">${L('सामान / नोट', 'Items / note')}</label><div class="field"><input id="en" name="note" maxlength="80" value="${esc(e.note || '')}"></div></div>
    ${e.edits ? `<div class="sub">${L('पहले', 'Before')}: ${e.edits.map((x) => fmt(x.amt)).join(' → ')}</div>` : ''}
    <p class="due" data-err style="margin:0;font-weight:600"></p>
    <div class="grid2"><button class="btn" type="button" data-act="entry-del" style="color:var(--due)">${L('मिटाएँ', 'Delete')}</button><button class="btn primary" type="submit">${L('बदलाव सेव', 'Save change')}</button></div></form>`;
  } else if (sh.type === 'shop') {
    const s = S.set.shop;
    body = `<h2 class="h2">${L('दुकान की जानकारी', 'Shop details')}</h2><form data-form="shop" style="display:flex;flex-direction:column;gap:.8rem">
    <div><label class="lbl" for="hn">${L('दुकान का नाम', 'Shop name')} *</label><div class="field"><input id="hn" name="name" required maxlength="40" value="${esc(s.name)}"></div></div>
    <div><label class="lbl" for="ho">${L('मालिक का नाम', 'Owner name')}</label><div class="field"><input id="ho" name="owner" maxlength="40" value="${esc(s.owner)}"></div></div>
    <div><label class="lbl" for="hp">${L('मोबाइल नंबर', 'Mobile')}</label><div class="field"><span class="muted">+91</span><input id="hp" name="phone" inputmode="tel" maxlength="16" value="${esc(s.phone)}"></div></div>
    <div><label class="lbl" for="hv">${L('UPI ID (रिमाइंडर में जाएगा)', 'UPI ID (sent in reminders)')}</label><div class="field"><input id="hv" name="vpa" maxlength="60" value="${esc(s.vpa)}" placeholder="name@bank"></div></div>
    <p class="due" data-err style="margin:0;font-weight:600"></p><button class="btn primary block" type="submit">${L('सेव करें', 'Save')}</button></form>`;
  } else if (sh.type === 'confirm') {
    body = `<h2 class="h2">${sh.title}</h2><p style="margin:0">${sh.text}</p><div class="grid2"><button class="btn" data-act="sheet-close">${L('रहने दें', 'Cancel')}</button><button class="btn due" data-act="confirm-yes">${sh.yes}</button></div>`;
  }
  $sheet.innerHTML = `<div class="sheet-bg" data-act="sheet-bg"><div class="sheet" role="dialog" aria-modal="true"><div class="grip"></div>${body}</div></div>`;
  const f = $sheet.querySelector('[data-autofocus]'); if (f) setTimeout(() => f.focus(), 50);
}
const openSheet = (s) => { if (!S.sheet) history.pushState({ ddSheet: 1 }, ''); S.sheet = s; renderSheet(); };
const hideSheet = () => { S.sheet = null; renderSheet(); };
/** खिड़की बंद: फ़ोन का बैक दबाने जैसा ही, ताकि history साफ़ रहे। */
const closeSheet = () => { hideSheet(); if (history.state && history.state.ddSheet) history.back(); };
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
  if (!p.sure) toast(p.cid ? L('रकम या उधार/जमा जाँच लें', 'Please check amount / type') : L('ग्राहक चुनें या नया जोड़ें', 'Choose or add the customer'));
}

async function saveEntry() {
  const E = S.entry, c = cust(E.cid), amt = toPaise(E.digits || '0');
  if (!c || !(amt > 0)) return;
  const now = new Date();
  const at = E.date === todayStr() ? now.toISOString() : new Date(E.date + 'T12:00:00').toISOString();
  const e = { id: db.newId(), cid: c.id, kind: E.kind, amt, note: E.note.trim(), at, createdAt: now.toISOString() };
  const after = account(entriesOf(c.id)).bal + (e.kind === 'udhar' ? amt : -amt);
  const p = putEntry(e);
  if (S.set.wa && c.phone) waOpen(c.phone, entryText({ shop: shopName(), name: c.name.split(' ')[0], kind: e.kind, amt, after, lang: S.set.lang }));
  await p;
  S.entry = null;
  toast(L('सेव हो गया', 'Saved') + ' · ' + fmt(amt));
  if (NAV.length > 1 && NAV[NAV.length - 2] === '#/c/' + c.id) history.back(); else go('#/c/' + c.id, true);
}

function readForm(f) { return Object.fromEntries(new FormData(f).entries()); }
function formErr(f, msg) { const p = f.querySelector('[data-err]'); if (p) p.textContent = msg; }

async function onSubmit(ev) {
  const f = ev.target.closest('form[data-form]'); if (!f) return;
  ev.preventDefault();
  const d = readForm(f);
  const kind = f.dataset.form;
  if (kind === 'setup' || kind === 'shop') {
    const phone = d.phone ? cleanPhone(d.phone) : '';
    if (!d.name.trim()) return formErr(f, L('दुकान का नाम लिखें', 'Enter shop name'));
    if (d.phone && !phone) return formErr(f, L('मोबाइल नंबर 10 अंक का हो', 'Mobile must be 10 digits'));
    if (d.vpa && !/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(d.vpa.trim())) return formErr(f, L('UPI ID ऐसी हो: name@bank', 'UPI ID like name@bank'));
    S.set.shop = { ...S.set.shop, name: d.name.trim(), owner: (d.owner || '').trim(), phone, ...(kind === 'shop' ? { vpa: (d.vpa || '').trim() } : {}) };
    if (kind === 'setup') { S.set.onboarded = true; S.set.mode = S.pickMode; }
    await saveSet(); closeSheet();
    if (kind === 'setup') go(homeRoute(), true); else { render(); toast(L('सेव हो गया', 'Saved')); }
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
    if (S.sheet.id) { await putCust({ ...cust(S.sheet.id), name, phone, updatedAt: now }); closeSheet(); render(); toast(L('सेव हो गया', 'Saved')); return; }
    const c = { id: db.newId(), name, phone, createdAt: now };
    await putCust(c);
    if (old > 0) await putEntry({ id: db.newId(), cid: c.id, kind: 'udhar', amt: old, note: L('पुराना बाकी', 'Old balance'), at: now, createdAt: now });
    const from = S.sheet.from;
    if (from === 'entry' && S.entry) { closeSheet(); S.entry.cid = c.id; S.entry.q = ''; render(); } else closeSheetGo('#/c/' + c.id);
  }
  if (kind === 'entry-edit') {
    const e = S.entries.find((x) => x.id === S.sheet.id);
    const amt = toPaise(d.amt);
    if (!(amt > 0)) return formErr(f, L('रकम सही लिखें', 'Enter a valid amount'));
    const changed = amt !== e.amt || (d.note || '') !== (e.note || '');
    if (changed) await putEntry({ ...e, amt, note: (d.note || '').trim(), edits: [...(e.edits || []), { at: new Date().toISOString(), amt: e.amt, note: e.note || '' }] });
    closeSheet(); render(); if (changed) toast(L('बदलाव सेव हो गया', 'Change saved'));
  }
}

const ACT = {
  'pick-mode': (t) => { S.pickMode = t.dataset.k; render(); },
  lang: async () => { S.set.lang = S.set.lang === 'en' ? 'hi' : 'en'; if (S.set.onboarded) await saveSet(); render(); },
  large: async () => { S.set.large = !S.set.large; await saveSet(); render(); },
  demo: async () => {
    const d = demoData();
    for (const c of d.customers) await putCust(c);
    for (const e of d.entries) await putEntry(e);
    S.set = { ...S.set, onboarded: true, demo: true, mode: S.pickMode, shop: { ...S.set.shop, name: S.set.shop.name || L('गुप्ता जनरल स्टोर (डेमो)', 'Gupta General Store (demo)') } };
    await saveSet(); go(homeRoute());
  },
  'demo-end': () => openSheet({ type: 'confirm', title: L('असली हिसाब शुरू करें?', 'Start real accounts?'), text: L('डेमो के सारे नमूना ग्राहक और एंट्री हट जाएँगी। आपका अपना कोई डेटा नहीं हटेगा।', 'All demo customers and entries will be removed. Your own data stays.'), yes: L('हाँ, शुरू करें', 'Yes, start'), run: async () => {
    S.customers = S.customers.filter((c) => !c.demo); S.entries = S.entries.filter((e) => !e.demo);
    await db.wipe(); for (const c of S.customers) await db.put('customers', c); for (const e of S.entries) await db.put('entries', e);
    S.set.demo = false; if (/\(डेमो\)|\(demo\)/.test(S.set.shop.name)) { S.set.shop.name = ''; S.set.onboarded = false; } await saveSet(); go(S.set.onboarded ? homeRoute() : '#/setup', true);
  } }),
  'confirm-yes': async () => { const r = S.sheet.run; hideSheet(); if (history.state && history.state.ddSheet) history.replaceState(null, ''); await r(); },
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
  key: (t) => { const E = S.entry, k = t.dataset.k; if (k === '⌫') E.digits = E.digits.slice(0, -1); else if ((E.digits + k).replace(/^0+/, '').length <= 7) E.digits = (E.digits + k).replace(/^0+(?=\d)/, ''); render(); },
  'cust-pick': (t) => { S.entry.cid = t.dataset.id; S.entry.q = ''; render(); },
  'cust-clear': () => { S.entry.cid = null; render(); },
  'cust-new-q': () => openSheet({ type: 'cust', name: S.entry.q.trim(), from: 'entry' }),
  mic: () => startMic(),
  'wa-toggle': async () => { S.set.wa = !S.set.wa; await saveSet(); render(); },
  'entry-save': saveEntry,
  'remind-wa': () => { const c = cust(route().id); waOpen(c.phone, reminder(c, account(entriesOf(c.id)).bal)); },
  'remind-sms': () => { const c = cust(route().id); const body = encodeURIComponent(reminder(c, account(entriesOf(c.id)).bal)); location.href = c.phone ? `sms:+91${c.phone}?body=${body}` : `sms:?body=${body}`; },
  'upi-share': () => { if (!S.set.shop.vpa) { toast(L('पहले "और" में अपनी UPI ID जोड़ें', 'Add your UPI ID in More first')); openSheet({ type: 'shop' }); return; } const c = cust(route().id); shareText(reminder(c, account(entriesOf(c.id)).bal), shopName()); },
  'stmt-share': () => {
    const c = cust(route().id), tl = timeline(entriesOf(c.id)).slice(0, 20);
    const lines = tl.map((e) => `${new Date(e.at).toLocaleDateString('en-IN')}  ${e.kind === 'udhar' ? L('उधार', 'Credit') : L('जमा', 'Paid')} ${fmt(e.amt)}${e.note ? ' (' + e.note + ')' : ''}  → ${fmt(e.after)}`);
    shareText(`${shopName()} — ${c.name}\n${L('हिसाब', 'Statement')}\n\n${lines.join('\n')}\n\n${L('अभी बाकी', 'Balance now')}: ${fmt(account(entriesOf(c.id)).bal)}`, c.name);
  },
  'shop-edit': () => openSheet({ type: 'shop' }),
  'set-mode': async (t) => { S.set.mode = t.dataset.k; await saveSet(); render(); toast(t.dataset.k === 'udhar' ? L('अब सिर्फ़ उधार खाता दिखेगा', 'Now showing credit book only') : L('अब पूरी दुकान दिखेगी', 'Now showing full shop')); },
  backup: async () => {
    const data = await db.exportAll();
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `dukandar-diary-backup-${todayStr()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast(L('बैकअप फ़ाइल बन गई — इसे Google Drive या WhatsApp पर खुद को भेज दें', 'Backup ready — save it to Drive or send to yourself'));
  },
  restore: () => document.getElementById('restore-file').click(),
  'go-trash': () => go('#/trash'),
  back: (t, ev) => { ev.preventDefault(); if (NAV.length > 1) history.back(); else go(t.getAttribute('href') || homeRoute(), true); },
  'restore-item': async (t) => { if (t.dataset.t === 'c') await putCust({ ...cust(t.dataset.id), del: false }); else await putEntry({ ...S.entries.find((e) => e.id === t.dataset.id), del: false }); render(); toast(L('वापस आ गया', 'Restored')); }
};

document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-act]');
  if (!t) return;
  const fn = ACT[t.dataset.act];
  if (fn) fn(t, ev);
});
document.addEventListener('submit', onSubmit);
document.addEventListener('input', (ev) => {
  const k = ev.target.dataset.in; if (!k) return;
  if (k === 'q') { S.ui.q = ev.target.value; const pos = ev.target.selectionStart; render(); const el = $app.querySelector('[data-in="q"]'); if (el) { el.focus(); el.setSelectionRange(pos, pos); } }
  if (k === 'eq') { S.entry.q = ev.target.value; const pos = ev.target.selectionStart; render(); const el = $app.querySelector('[data-in="eq"]'); if (el) { el.focus(); el.setSelectionRange(pos, pos); } }
  if (k === 'note') S.entry.note = ev.target.value;
  if (k === 'date') S.entry.date = ev.target.value || todayStr();
});
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && S.sheet) closeSheet(); });
document.getElementById('restore-file').addEventListener('change', async (ev) => {
  const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    const n = await db.importMerge(data);
    const set = (data.kv || []).find((x) => x.k === 'settings');
    if (set && !S.set.onboarded) { S.set = { ...S.set, ...set.v, onboarded: true }; await saveSet(); }
    S.customers = await db.all('customers'); S.entries = await db.all('entries');
    toast(L(`${n} चीज़ें वापस आईं`, `${n} items restored`)); go(homeRoute());
  } catch (e) { toast(e.message || L('फ़ाइल नहीं पढ़ पाए', 'Could not read the file')); }
});
window.addEventListener('hashchange', () => { if (rec) rec.stop(); trackNav(); render(); });
window.addEventListener('popstate', () => { if (S.sheet) hideSheet(); });

(async function start() {
  await load();
  S.pickMode = S.set.mode || 'full';
  trackNav();
  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
