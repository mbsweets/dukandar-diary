/* ================= दुकानदार डायरी — सर्वर (Google Apps Script) =================
   1) ऐप बंद हो तब भी तय समय पर घंटी (Web Push — MB Sweets वाला आज़माया हुआ कोड)
   2) कॉपी/रजिस्टर की फ़ोटो से खाता (Gemini AI) + बिल की फ़ोटो से माल/उधार (पूरा पन्ना + ज़ूम वाले टुकड़े)
   3) ऑनलाइन दुकान: ग्राहक लिंक से ऑर्डर दे → दुकानदार के फ़ोन पर घंटी (30 मिनट तक हर 5 मिनट, जब तक ऐप ऑर्डर न ले ले)
   4) ग्राहक अपने ऑर्डर की हालत देखे (मंज़ूर / रास्ते में / पहुँचा) — सर्वर पर सिर्फ़ id + हालत, 14 दिन
   5) सहायक AI (Gemini) — ऐप सिर्फ़ गिनती/रकम/नाम भेजता है, फ़ोन नंबर या पता कभी नहीं
   सुरक्षा:
   - हर अनुरोध Firebase लॉगिन टोकन से जाँचा जाता है (बिना लॉगिन कुछ नहीं)
   - याद के लिए सर्वर पर सिर्फ़ id + समय रहता है
   - ऑनलाइन ऑर्डर सिर्फ़ तब तक रहता है जब तक दुकान का ऐप उसे ले न ले (फिर मिट जाता है; 7 दिन से पुराना अपने-आप मिटता है)
   - घंटी में ग्राहक का नाम, फ़ोन या पता कभी नहीं जाता
   - Gemini की चाबी सिर्फ़ Script properties (GEMINI_KEY) में — कोड या ऐप में कभी नहीं
   पहली बार: setup() चलाएँ → Deploy → Web app (Execute as: Me, Who has access: Anyone) */
var VERSION = 5;
var BK_DIR = 'Dukandar Diary Backup';
var FB_API_KEY = 'AIzaSyC_wUadj-Zoapie-XoPVnnnTghjJZGB60I';   // Firebase की सार्वजनिक web key (गुप्त नहीं)
var APP_URL = 'https://mbsweets.github.io/dukandar-diary/';
var MODELS = ['gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-2.5-flash'];
var SCAN_PER_DAY = 40;          // एक दुकानदार दिन में कितनी फ़ोटो पढ़वा सके (कॉपी और बिल अलग-अलग गिने)
var WIN_MS = 20 * 60000;        // समय निकलने के 20 मिनट तक ही घंटी (देर रात पुरानी घंटी नहीं)
var GENERIC = {                 // ऐप कई दिन न खुले तो रोज़ वाली याद — बिना किसी हिसाब के
  galla: ['गल्ला मिलान का समय', 'आज की बिक्री और गल्ला मिलाकर दिन बंद करें', '#/galla'],
  status: ['आज का स्टेटस लगाएँ', 'सुविचार या त्योहार का पोस्टर एक टैप में — WhatsApp स्टेटस', '#/poster'],
  orders: ['आज के ऑर्डर देखें', 'आज, कल और परसों की डिलीवरी', '#/orders'],
  dlv: ['आज की डिलीवरी', 'रूट के हिसाब से लिस्ट देखें', '#/deliver'],
  dorder: ['दुकानों का ऑर्डर लेने का समय', 'कल के लिए ऑर्डर भरें', '#/dorder'],
  collect: ['वसूली का समय', 'आज जिन दुकानों से पैसा लेना है', '#/collect']
};
var PUSH_HOSTS = /^https:\/\/(fcm\.googleapis\.com|[a-z0-9.-]*push\.services\.mozilla\.com|[a-z0-9.-]*\.notify\.windows\.com|web\.push\.apple\.com|[a-z0-9.-]*\.push\.apple\.com)\//i;
var HEAD = ['uid', 'endpoint', 'p256dh', 'auth', 'plan', 'upto', 'daily', 'sent', 'updated'];

/* ---------- एक बार चलाएँ ---------- */
function setup() {
  sheet_(); wpVapid_();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'tick') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('tick').timeBased().everyMinutes(5).create();
  Logger.log('✓ तैयार — हर 5 मिनट वाली घंटी चालू');
  Logger.log(props_().getProperty('GEMINI_KEY') ? '✓ Gemini चाबी मिल गई' : '⚠ Gemini चाबी नहीं — Project Settings → Script properties → GEMINI_KEY डालें');
}

/* ---------- छोटे काम ---------- */
function props_() { return PropertiesService.getScriptProperties(); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function str_(v, max) { v = (v === null || v === undefined) ? '' : String(v); v = v.replace(/[\u0000-\u0008\u000B-\u001F]/g, ''); return v.length > max ? v.slice(0, max) : v; }
function js_(v, d) { try { var x = JSON.parse(v || 'null'); return x == null ? d : x; } catch (e) { return d; } }
function rate_(bucket, limit, seconds) { var c = CacheService.getScriptCache(), n = parseInt(c.get(bucket) || '0', 10); if (n >= limit) return false; c.put(bucket, String(n + 1), seconds); return true; }
function pad2_(n) { return (n < 10 ? '0' : '') + n; }
function istKey_(ms) { var d = new Date(ms + 330 * 60000); return d.getUTCFullYear() + '-' + pad2_(d.getUTCMonth() + 1) + '-' + pad2_(d.getUTCDate()); }
function istAt_(key, hm) { var a = key.split('-'), b = String(hm || '09:00').split(':'); return Date.UTC(+a[0], +a[1] - 1, +a[2], +b[0], +b[1]) - 330 * 60000; }
function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('Push');
  if (!sh) { sh = ss.insertSheet('Push'); sh.appendRow(HEAD); sh.setFrozenRows(1); }
  return sh;
}

/* ---------- लॉगिन टोकन की जाँच (Firebase) ---------- */
function uid_(tok) {
  tok = String(tok || '');
  if (tok.length < 100 || tok.length > 4000) return '';
  var c = CacheService.getScriptCache(), ck = 'tk_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, tok)).slice(0, 40);
  var hit = c.get(ck);
  if (hit) return hit;
  var r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FB_API_KEY,
    { method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: tok }), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return '';
  var u = (js_(r.getContentText(), {}).users || [])[0];
  if (!u || !u.localId) return '';
  c.put(ck, u.localId, 1800);
  return u.localId;
}

/* ---------- ऐप से ---------- */
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.a === 'shop') {                       // ग्राहक का ऑर्डर पेज: दुकान की सूची (बिना लॉगिन)
    var s = shopGet_(p.c);
    return out_(s ? { ok: true, shop: s.data } : { ok: false, error: 'shop' });
  }
  if (p.a === 'st') return out_(stGet_(p.c, p.t, p.k));   // ग्राहक: मेरे ऑर्डर की हालत
  return out_({ ok: true, v: VERSION, vapid: wpVapid_().pub, ai: !!props_().getProperty('GEMINI_KEY') });
}
function doPost(e) {
  var b = js_(e && e.postData && e.postData.contents, null);
  if (!b) return out_({ ok: false, error: 'json' });
  try {
    if (b.action === 'ping') return doGet();
    if (b.action === 'order') return out_(order_(b));            // ग्राहक (बिना लॉगिन)
    var uid = uid_(b.tok);
    if (!uid) return out_({ ok: false, error: 'login' });
    if (!rate_('rq_' + uid, 120, 600)) return out_({ ok: false, error: 'busy' });
    if (b.action === 'sub') return out_(sub_(uid, b));
    if (b.action === 'plan') return out_(plan_(uid, b));
    if (b.action === 'unsub') return out_(unsub_(uid, b));
    if (b.action === 'scan') return out_(scan_(uid, b));
    if (b.action === 'bill') return out_(bill_(uid, b));
    if (b.action === 'shop') return out_(shopSave_(uid, b));
    if (b.action === 'inbox') return out_({ ok: true, list: inbox_(uid) });
    if (b.action === 'ack') return out_(ack_(uid, b.ids));
    if (b.action === 'st') return out_(stSet_(uid, b));
    if (b.action === 'ai') return out_(ai_(uid, b));
    if (b.action === 'bk') return out_(bk_(uid, b));
    if (b.action === 'bklist') return out_(bkList_(uid));
    if (b.action === 'bkget') return out_(bkGet_(uid, b));
    return out_({ ok: false, error: 'action' });
  } catch (err) {
    return out_({ ok: false, error: 'server', detail: str_(err && err.message || err, 200) });
  }
}

/* ---------- घंटी: फ़ोन जोड़ना और याद का समय ---------- */
function cleanPlan_(b) {
  var plan = (Array.isArray(b.plan) ? b.plan : []).slice(0, 80).map(function (x) { return [str_(x && x[0], 60), Number(x && x[1]) || 0]; }).filter(function (x) { return x[0] && x[1] > 0; });
  var daily = (Array.isArray(b.daily) ? b.daily : []).slice(0, 8).filter(function (x) { return x && GENERIC[x[0]] && /^\d{2}:\d{2}$/.test(String(x[1])); }).map(function (x) { return [x[0], String(x[1])]; });
  var upto = /^\d{4}-\d{2}-\d{2}$/.test(String(b.upto)) ? String(b.upto) : '';
  return { plan: JSON.stringify(plan), daily: JSON.stringify(daily), upto: upto };
}
function findRow_(sh, ep) {
  var v = sh.getDataRange().getValues();
  for (var r = 1; r < v.length; r++) if (v[r][1] === ep) return { n: r + 1, row: v[r] };
  return null;
}
function sub_(uid, b) {
  var s = b.sub || {}, k = s.keys || {}, ep = str_(s.endpoint, 800);
  if (!PUSH_HOSTS.test(ep)) return { ok: false, error: 'endpoint' };
  var p = str_(k.p256dh, 200), a = str_(k.auth, 60);
  if (!wpPoint_(wpUnB64u_(p)) || wpUnB64u_(a).length !== 16) return { ok: false, error: 'keys' };
  var c = cleanPlan_(b), lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = sheet_(), old = str_(b.old, 800);
    if (old && old !== ep) { var o = findRow_(sh, old); if (o && o.row[0] === uid) sh.deleteRow(o.n); }
    var f = findRow_(sh, ep), row = [uid, ep, p, a, c.plan, c.upto, c.daily, f ? f.row[7] : '[]', new Date()];
    if (f) sh.getRange(f.n, 1, 1, HEAD.length).setValues([row]); else sh.appendRow(row);
    return { ok: true };
  } finally { lock.releaseLock(); }
}
function plan_(uid, b) {
  var ep = str_(b.ep, 800), c = cleanPlan_(b), lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = sheet_(), f = findRow_(sh, ep);
    if (!f || f.row[0] !== uid) return { ok: false, error: 'nosub' };
    sh.getRange(f.n, 5, 1, 3).setValues([[c.plan, c.upto, c.daily]]);
    sh.getRange(f.n, 9).setValue(new Date());
    return { ok: true };
  } finally { lock.releaseLock(); }
}
function unsub_(uid, b) {
  var ep = str_(b.ep, 800), lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try { var sh = sheet_(), f = findRow_(sh, ep); if (f && f.row[0] === uid) sh.deleteRow(f.n); return { ok: true }; }
  finally { lock.releaseLock(); }
}

/* हर 5 मिनट: जिनकी याद का समय हुआ, उनके फ़ोन पर घंटी */
function tick() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    var sh = sheet_(), v = sh.getDataRange().getValues(), now = Date.now(), D = istKey_(now), dead = [], t0 = Date.now();
    for (var r = 1; r < v.length; r++) {
      if (Date.now() - t0 > 270000) break;            // Apps Script की समय सीमा से पहले रुकें
      var row = v[r]; if (!row[1]) continue;
      var plan = js_(row[4], []), upto = String(row[5] || ''), daily = js_(row[6], []), sent = js_(row[7], []), due = [];
      plan.forEach(function (x) {
        if (x[1] <= now && now - x[1] < WIN_MS && sent.indexOf(x[0]) < 0) { var g = GENERIC[String(x[0]).split(':')[0]] || ['दुकानदार डायरी', 'आपकी याद का समय — देखें', '#/notify']; due.push({ i: x[0], t: g[0], b: g[1], u: g[2] }); }
      });
      if (!upto || D > upto) daily.forEach(function (x) {
        var at = istAt_(D, x[1]), id = x[0] + ':' + D, g = GENERIC[x[0]];
        if (g && at <= now && now - at < WIN_MS && sent.indexOf(id) < 0) due.push({ i: id, t: g[0], b: g[1], u: g[2] });
      });
      if (!due.length) continue;
      var gone = false;
      due.slice(0, 4).forEach(function (d) {
        if (gone) return;
        var res = pushOne_({ e: row[1], p: row[2], a: row[3] }, d);
        if (res.code === 404 || res.code === 410) gone = true;
        sent.push(d.i);
      });
      if (gone) dead.push(r + 1); else sh.getRange(r + 1, 8).setValue(JSON.stringify(sent.slice(-60)));
    }
    dead.reverse().forEach(function (n) { sh.deleteRow(n); });
    orderRepeat_(now);
  } finally { lock.releaseLock(); }
}

/* एक फ़ोन पर घंटी: पहले संदेश के साथ (encrypted), न चले तो खाली घंटी — फ़ोन ख़ुद अपनी याद से संदेश दिखाता है */
function pushOne_(sub, data) {
  var aud = (sub.e.match(/^https:\/\/[^\/]+/) || [''])[0];
  var pr = props_(), mode = pr.getProperty('PUSH_MODE') === 'bare' ? 'bare' : 'enc', code = 0, err = '';
  for (var attempt = 0; attempt < 2; attempt++) {
    err = '';
    try {
      var headers = { TTL: '3600', Urgency: 'high', Authorization: 'vapid t=' + wpJwt_(aud) + ', k=' + wpVapid_().pub };
      var opt = { method: 'post', headers: headers, muteHttpExceptions: true, contentType: 'application/octet-stream' };
      if (mode === 'enc') {
        headers['Content-Encoding'] = 'aes128gcm';
        opt.payload = wpS8_(wpEncrypt_(wpUnB64u_(sub.p), wpUnB64u_(sub.a), wpUtf8_(JSON.stringify(data))));
      } else opt.payload = '';
      code = UrlFetchApp.fetch(sub.e, opt).getResponseCode();
    } catch (e) { code = 0; err = String(e && e.message || e).slice(0, 80); }
    if (code >= 200 && code < 300) { if (pr.getProperty('PUSH_MODE') !== mode) pr.setProperty('PUSH_MODE', mode); return { code: code, mode: mode }; }
    if (attempt === 0 && (code === 0 || code === 400 || code === 411 || code === 413 || code === 415)) { mode = mode === 'enc' ? 'bare' : 'enc'; continue; }
    break;
  }
  return { code: code, mode: mode, err: err };
}

/* ---------- कॉपी की फ़ोटो से खाता (Gemini) ---------- */
var SCAN_PROMPT = 'यह एक भारतीय दुकानदार की उधार-खाता कॉपी (रजिस्टर) के पन्ने की फ़ोटो है। हर एंट्री निकालो: ग्राहक का नाम, रुपये की रकम, ' +
  'और यह उधार दिया (उधार/बाकी/बकाया/नाम/-) है या पैसा जमा हुआ (जमा/दिया/मिला/+/paid)। तारीख़ लिखी हो तो YYYY-MM-DD में दो, नहीं तो खाली। ' +
  'नाम वैसा ही लिखो जैसा कॉपी में है (हिंदी हो तो देवनागरी में)। फ़ोन नंबर और पता कभी मत लिखना। जो पढ़ा न जाए उसे छोड़ दो, अंदाज़ा मत लगाना। ' +
  'सिर्फ़ JSON दो: {"rows":[{"name":"","amt":0,"type":"udhar","date":"","note":""}]} — type सिर्फ़ "udhar" या "jama"।';
function scan_(uid, b) {
  var key = props_().getProperty('GEMINI_KEY');
  if (!key) return { ok: false, error: 'nokey' };
  var img = String(b.img || '');
  if (img.length < 2000 || img.length > 1500000 || !/^[A-Za-z0-9+\/=]+$/.test(img.slice(0, 200))) return { ok: false, error: 'img' };
  if (!rate_('sc_' + uid + '_' + istKey_(Date.now()), SCAN_PER_DAY, 86400)) return { ok: false, error: 'limit' };
  var mime = /^image\/(jpeg|png|webp)$/.test(String(b.mime)) ? String(b.mime) : 'image/jpeg';
  var body = JSON.stringify({ contents: [{ role: 'user', parts: [{ text: SCAN_PROMPT }, { inlineData: { mimeType: mime, data: img } }] }],
    generationConfig: { temperature: 0.1, responseMimeType: 'application/json' } });
  var last = 'ai';
  for (var i = 0; i < MODELS.length; i++) {
    var r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + MODELS[i] + ':generateContent',
      { method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key }, payload: body, muteHttpExceptions: true });
    var code = r.getResponseCode();
    if (code === 200) {
      var j = js_(r.getContentText(), {}), c = (j.candidates || [])[0], txt = '';
      ((c && c.content && c.content.parts) || []).forEach(function (p) { txt += p.text || ''; });
      var x = js_(txt.replace(/^```(json)?|```$/g, '').trim(), null), rows = (x && (x.rows || x)) || [];
      if (!Array.isArray(rows)) rows = [];
      rows = rows.slice(0, 60).map(function (q) {
        return { name: str_(q && q.name, 40).replace(/\+?\d[\d\s-]{5,}\d/g, '').trim(), amt: Math.round(Number(q && q.amt) * 100) / 100,
          type: q && q.type === 'jama' ? 'jama' : 'udhar', date: /^\d{4}-\d{2}-\d{2}$/.test(String(q && q.date)) ? String(q.date) : '', note: str_(q && q.note, 40).replace(/\+?\d[\d\s-]{5,}\d/g, '').trim() };
      }).filter(function (q) { return q.name && q.amt > 0 && q.amt < 10000000; });
      return { ok: true, rows: rows, model: MODELS[i] };
    }
    if (code === 400 && /API key|API_KEY/i.test(r.getContentText())) return { ok: false, error: 'key' };
    if (code === 403) return { ok: false, error: 'key' };
    last = code === 429 ? 'quota' : 'ai';
  }
  return { ok: false, error: last };
}

/* ---------- बिल की फ़ोटो (सप्लायर का बिल → माल + स्टॉक; ग्राहक का बिल → उधार) ---------- */
var BILL_PROMPT = 'तुम भारतीय दुकानों के बिल पढ़ने में माहिर हो। पहली फ़ोटो पूरा बिल है, बाकी फ़ोटो उसी बिल के बड़े (ज़ूम) टुकड़े हैं — ' +
  'लिखावट उन्हीं टुकड़ों में ध्यान से पढ़ो और पूरे बिल से मिलाओ; एक ही लाइन दो टुकड़ों में दिखे तो एक ही बार गिनो। ' +
  'बिल छपा हो या हाथ से लिखा, हिंदी, अंग्रेज़ी या दोनों में हो सकता है। हर अंक अलग-अलग ध्यान से पढ़ो: 1 और 7, 4 और 9, 5 और 6, 0 और 6, ' +
  'हिंदी अंक (०१२३४५६७८९) भी। "/-" और "=" रकम के बाद आते हैं, उन्हें अंक मत समझो। कटा हुआ (काटकर दोबारा लिखा) हो तो नया वाला लो। ' +
  'हर सामान की लाइन: नाम (जैसा लिखा है, हिंदी हो तो देवनागरी में; आम छोटे नाम पूरे कर सकते हो जैसे "चीनी", पर नया सामान मत गढ़ो), ' +
  'मात्रा, इकाई (kg, ग्राम, लीटर, ml, पीस, पैकेट, दर्जन, बोरी आदि), रेट (एक इकाई का दाम) और उस लाइन की रकम। ' +
  'जाँचो: मात्रा × रेट = रकम हो, और सब लाइनों का जोड़ = बिल का कुल। न मिले तो फिर से पढ़ो; फिर भी पक्का न हो तो अंदाज़े से सही मत बनाओ — ' +
  'जो पढ़ा वही लिखो और उस खाने का नाम unsure में डालो ("name","qty","rate","amt")। ' +
  'ऊपर से: पार्टी का नाम (बिल देने वाली दुकान/सप्लायर, या जिसके नाम बिल बना — ग्राहक), तारीख़ (YYYY-MM-DD; साल न लिखा हो तो इस साल का), बिल नंबर, ' +
  'कुल रकम (total) और जितना पैसा उसी समय दे दिया/मिल गया (paid: "जमा", "नकद मिला", "advance", "paid"; न लिखा हो तो 0)। ' +
  'पक्का न हो तो "party","date","total","paid" में से नाम ऊपर वाली unsure सूची में डालो। ' +
  'kind: बिल किसी सप्लायर/थोक वाले ने दुकान को दिया (माल ख़रीदा) तो "sup", दुकान ने ग्राहक को दिया (उधार/बेचा) तो "cust"; पक्का न हो तो hint वाला। ' +
  'फ़ोन नंबर, पता, GSTIN, बैंक खाता कभी मत लिखना। पढ़ा ही न जाए तो वह लाइन छोड़ दो। ' +
  'सिर्फ़ JSON दो: {"kind":"sup","party":"","date":"","billNo":"","lines":[{"name":"","qty":0,"unit":"","rate":0,"amt":0,"unsure":[]}],"total":0,"paid":0,"unsure":[],"note":""}';
var PII_ = /\+?\d[\d\s-]{8,}\d/g;
function bill_(uid, b) {
  var key = props_().getProperty('GEMINI_KEY');
  if (!key) return { ok: false, error: 'nokey' };
  var imgs = Array.isArray(b.imgs) ? b.imgs.slice(0, 5) : [];
  if (!imgs.length) return { ok: false, error: 'img' };
  for (var k = 0; k < imgs.length; k++) { var im = String(imgs[k] || ''); if (im.length < 2000 || im.length > 1800000 || !/^[A-Za-z0-9+\/=]+$/.test(im.slice(0, 200))) return { ok: false, error: 'img' }; }
  if (!rate_('bl_' + uid + '_' + istKey_(Date.now()), SCAN_PER_DAY, 86400)) return { ok: false, error: 'limit' };
  var hint = b.hint === 'cust' ? 'cust' : 'sup';
  var names = (Array.isArray(b.items) ? b.items : []).slice(0, 200).map(function (x) { return str_(x, 40).replace(PII_, ''); }).filter(String);
  var parts = [{ text: BILL_PROMPT + ' hint: "' + hint + '". इस साल: ' + istKey_(Date.now()).slice(0, 4) + '.' + (names.length ? ' दुकान की सामान सूची (नाम मिलते हों तो इन्हीं जैसे लिखो): ' + names.join(', ') : '') }];
  imgs.forEach(function (im) { parts.push({ inlineData: { mimeType: 'image/jpeg', data: String(im) } }); });
  var body = JSON.stringify({ contents: [{ role: 'user', parts: parts }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } });
  var last = 'ai';
  for (var i = 0; i < MODELS.length; i++) {
    var r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + MODELS[i] + ':generateContent',
      { method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key }, payload: body, muteHttpExceptions: true });
    var code = r.getResponseCode();
    if (code === 200) {
      var j = js_(r.getContentText(), {}), c = (j.candidates || [])[0], txt = '';
      ((c && c.content && c.content.parts) || []).forEach(function (p) { if (!p.thought) txt += p.text || ''; });
      var x = js_(txt.replace(/^```(json)?|```$/g, '').trim(), null);
      if (!x || typeof x !== 'object') { last = 'ai'; continue; }
      var n2 = function (v) { var n = Number(String(v == null ? '' : v).replace(/,/g, '').replace(/[^\d.\-]/g, '')); return isFinite(n) && n >= 0 && n < 10000000 ? Math.round(n * 1000) / 1000 : 0; };
      var un = function (a, ok) { return (Array.isArray(a) ? a : []).map(String).filter(function (f) { return ok.indexOf(f) >= 0; }); };
      var lines = (Array.isArray(x.lines) ? x.lines : []).slice(0, 80).map(function (l) {
        return { name: str_(l && l.name, 60).replace(PII_, '').trim(), qty: n2(l && l.qty), unit: str_(l && l.unit, 12).trim(), rate: n2(l && l.rate), amt: n2(l && l.amt), unsure: un(l && l.unsure, ['name', 'qty', 'rate', 'amt']) };
      }).filter(function (l) { return l.name || l.amt > 0; });
      return { ok: true, model: MODELS[i], bill: { kind: x.kind === 'cust' ? 'cust' : x.kind === 'sup' ? 'sup' : hint, party: str_(x.party, 40).replace(PII_, '').trim(),
        date: /^\d{4}-\d{2}-\d{2}$/.test(String(x.date)) ? String(x.date) : '', billNo: str_(x.billNo, 20).trim(), lines: lines,
        total: n2(x.total), paid: n2(x.paid), unsure: un(x.unsure, ['party', 'date', 'total', 'paid']), note: str_(x.note, 120).replace(PII_, '').trim() } };
    }
    if (code === 400 && /API key|API_KEY/i.test(r.getContentText())) return { ok: false, error: 'key' };
    if (code === 403) return { ok: false, error: 'key' };
    last = code === 429 ? 'quota' : 'ai';
  }
  return { ok: false, error: last };
}

/* ---------- ऑनलाइन दुकान ---------- */
var SHOP_HEAD = ['code', 'uid', 'data', 'updated'];
var ORD_HEAD = ['id', 'code', 'uid', 'data', 'created', 'pushes', 'last'];
function tab_(name, head) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(head); sh.setFrozenRows(1); }
  return sh;
}
function shopRow_(code) {
  var sh = tab_('Shops', SHOP_HEAD), v = sh.getDataRange().getValues();
  for (var r = 1; r < v.length; r++) if (v[r][0] === code) return { n: r + 1, row: v[r], sh: sh };
  return { n: 0, row: null, sh: sh };
}
function newCode_() { var a = 'abcdefghjkmnpqrstuvwxyz23456789', s = ''; for (var i = 0; i < 6; i++) s += a.charAt(Math.floor(Math.random() * a.length)); return s; }
function cleanShop_(d) {
  d = d || {};
  var items = (Array.isArray(d.items) ? d.items : []).slice(0, 400).map(function (x) {
    return { n: str_(x && x.n, 40), r: Math.max(0, Math.round(Number(x && x.r) || 0)), u: str_(x && x.u, 8), p: Number(x && x.p) > 0 ? Number(x.p) : 1, g: str_(x && x.g, 30) };
  }).filter(function (x) { return x.n && x.r > 0; });
  return { name: str_(d.name, 60), phone: (String(d.phone || '').replace(/\D/g, '').match(/\d{10}$/) || [''])[0], addr: str_(d.addr, 90), note: str_(d.note, 140),
    open: d.open !== false, dist: !!d.dist, home: d.home !== false, pick: d.pick !== false, min: Math.max(0, Math.round(Number(d.min) || 0)),
    vpa: /^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(String(d.vpa || '')) ? String(d.vpa) : '', items: items };
}
function shopSave_(uid, b) {
  var data = cleanShop_(b.data), lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var code = /^[a-z0-9]{6}$/.test(String(b.code || '')) ? String(b.code) : '', f = code ? shopRow_(code) : null;
    if (f && f.row && f.row[1] !== uid) return { ok: false, error: 'code' };
    if (!f || !f.row) { do { code = newCode_(); f = shopRow_(code); } while (f.row); f.sh.appendRow([code, uid, JSON.stringify(data), new Date()]); }
    else f.sh.getRange(f.n, 3, 1, 2).setValues([[JSON.stringify(data), new Date()]]);
    CacheService.getScriptCache().remove('shop_' + code);
    return { ok: true, code: code };
  } finally { lock.releaseLock(); }
}
function shopGet_(code) {
  code = String(code || '');
  if (!/^[a-z0-9]{6}$/.test(code)) return null;
  var c = CacheService.getScriptCache(), hit = c.get('shop_' + code);
  if (hit) return js_(hit, null);
  var f = shopRow_(code);
  if (!f.row) return null;
  var o = { uid: f.row[1], data: js_(f.row[2], {}) };
  try { c.put('shop_' + code, JSON.stringify(o), 600); } catch (e) { /* बड़ी सूची — कैश नहीं */ }
  return o;
}
function ordMsg_(d) {
  return { i: 'ord:' + d.id, t: '🔔 नया ऑर्डर — ₹' + Math.round(d.total / 100), b: d.lines.length + ' सामान · ' + (d.mode === 'home' ? 'घर पर देना है' : 'दुकान से ले जाएँगे') + ' · ऐप खोलकर मंज़ूर करें', u: '#/inbox', o: 1 };
}
function order_(b) {
  var s = shopGet_(b.code);
  if (!s) return { ok: false, error: 'shop' };
  var d = s.data, o = b.o || {};
  if (!d.open) return { ok: false, error: 'closed' };
  var phone = (String(o.phone || '').replace(/\D/g, '').match(/[6-9]\d{9}$/) || [''])[0];
  if (!phone) return { ok: false, error: 'phone' };
  var name = str_(o.name, 40).trim();
  if (!name) return { ok: false, error: 'name' };
  var mode = o.mode === 'home' && d.home ? 'home' : (d.pick ? 'pick' : 'home');
  var addr = mode === 'home' ? str_(o.addr, 140).trim() : '';
  if (mode === 'home' && !addr) return { ok: false, error: 'addr' };
  var by = {}; (d.items || []).forEach(function (x) { by[x.n] = x; });
  var lines = [], total = 0;
  (Array.isArray(o.lines) ? o.lines : []).slice(0, 60).forEach(function (l) {
    var it = by[str_(l && l.n, 40)], q = Math.round(Number(l && l.q) * 1000) / 1000;
    if (it && q > 0 && q <= 1000) { var amt = Math.round(q * it.r / (it.p || 1)); lines.push({ n: it.n, q: q, u: it.u, r: it.r, p: it.p, a: amt }); total += amt; }
  });
  if (!lines.length) return { ok: false, error: 'empty' };
  if (d.min && total < d.min) return { ok: false, error: 'min', min: d.min };
  if (!rate_('op_' + phone, 5, 3600) || !rate_('os_' + b.code, 80, 3600)) return { ok: false, error: 'busy' };
  var id = Utilities.getUuid().replace(/-/g, '').slice(0, 10);
  var dd = /^\d{4}-\d{2}-\d{2}$/.test(String(o.dd)) ? String(o.dd) : '', sl = /^\d{2}:\d{2}$/.test(String(o.tm)) ? String(o.tm) : '';
  var loc = /^-?\d{1,2}\.\d{3,7},-?\d{1,3}\.\d{3,7}$/.test(String(o.loc)) ? String(o.loc) : '';
  var data = { id: id, at: Date.now(), name: name, phone: phone, mode: mode, addr: addr, when: str_(o.when, 40), dd: dd, tm: sl, loc: mode === 'home' ? loc : '', note: str_(o.note, 140), lines: lines, total: total };
  var k = Utilities.getUuid().replace(/-/g, '').slice(0, 10);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try { tab_('Orders', ORD_HEAD).appendRow([id, b.code, s.uid, JSON.stringify(data), new Date(), 1, Date.now()]); tab_('Status', ST_HEAD).appendRow([id, b.code, k, 'new', new Date()]); }
  finally { lock.releaseLock(); }
  pushUid_(s.uid, ordMsg_(data));
  return { ok: true, no: id.slice(0, 4).toUpperCase(), total: total, t: id, k: k };
}
function pushUid_(uid, data) {
  var sh = sheet_(), v = sh.getDataRange().getValues(), dead = [], n = 0;
  for (var r = 1; r < v.length; r++) {
    if (v[r][0] !== uid || !v[r][1]) continue;
    var res = pushOne_({ e: v[r][1], p: v[r][2], a: v[r][3] }, data);
    if (res.code === 404 || res.code === 410) dead.push(r + 1); else n++;
  }
  dead.reverse().forEach(function (x) { sh.deleteRow(x); });
  return n;
}
function inbox_(uid) {
  var v = tab_('Orders', ORD_HEAD).getDataRange().getValues(), out = [];
  for (var r = 1; r < v.length; r++) if (v[r][2] === uid) { var d = js_(v[r][3], null); if (d) out.push(d); }
  return out;
}
function ack_(uid, ids) {
  ids = (Array.isArray(ids) ? ids : []).map(function (x) { return String(x); });
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = tab_('Orders', ORD_HEAD), v = sh.getDataRange().getValues(), n = 0;
    for (var r = v.length - 1; r >= 1; r--) if (v[r][2] === uid && ids.indexOf(String(v[r][0])) >= 0) { sh.deleteRow(r + 1); n++; }
    return { ok: true, n: n };
  } finally { lock.releaseLock(); }
}
/* जो ऑर्डर ऐप ने अभी तक नहीं लिया — 30 मिनट तक हर 5 मिनट घंटी; 7 दिन पुराना मिटाओ */
function orderRepeat_(now) {
  var sh = tab_('Orders', ORD_HEAD), v = sh.getDataRange().getValues(), old = [];
  for (var r = 1; r < v.length; r++) {
    var made = new Date(v[r][4]).getTime() || 0, pushes = Number(v[r][5]) || 0, last = Number(v[r][6]) || 0;
    if (now - made > 7 * 86400000) { old.push(r + 1); continue; }
    if (pushes >= 7 || now - last < 270000) continue;
    var d = js_(v[r][3], null);
    if (d) pushUid_(v[r][2], ordMsg_(d));
    sh.getRange(r + 1, 6, 1, 2).setValues([[pushes + 1, now]]);
  }
  old.reverse().forEach(function (n) { sh.deleteRow(n); });
}

/* ---------- ग्राहक के ऑर्डर की हालत (सिर्फ़ id + हालत; 14 दिन) ---------- */
var ST_HEAD = ['id', 'code', 'k', 'st', 'updated'];
var ST_OK = ['new', 'accepted', 'out', 'delivered', 'rejected'];
function stGet_(code, id, k) {
  var v = tab_('Status', ST_HEAD).getDataRange().getValues();
  for (var r = 1; r < v.length; r++) if (v[r][0] === String(id) && v[r][1] === String(code) && v[r][2] === String(k)) return { ok: true, st: v[r][3], at: new Date(v[r][4]).getTime() || 0 };
  return { ok: false, error: 'st' };
}
function stSet_(uid, b) {
  var st = String(b.st || ''), id = String(b.id || '');
  if (ST_OK.indexOf(st) < 0 || !id) return { ok: false, error: 'st' };
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = tab_('Status', ST_HEAD), v = sh.getDataRange().getValues(), now = Date.now(), old = [];
    for (var r = 1; r < v.length; r++) {
      if (now - (new Date(v[r][4]).getTime() || 0) > 14 * 86400000) { old.push(r + 1); continue; }
      if (v[r][0] === id) { var s = shopGet_(v[r][1]); if (!s || s.uid !== uid) return { ok: false, error: 'owner' }; sh.getRange(r + 1, 4, 1, 2).setValues([[st, new Date()]]); }
    }
    old.reverse().forEach(function (n) { sh.deleteRow(n); });
    return { ok: true };
  } finally { lock.releaseLock(); }
}

/* ---------- सहायक AI ---------- */
var AI_PER_DAY = 150;
var AI_SYS = 'तुम एक भारतीय दुकान के मालिक के समझदार सहायक हो। सिर्फ़ नीचे दिए दुकान के आँकड़ों (JSON) से जवाब दो — कोई रकम या बात अंदाज़े से मत बनाओ; ' +
  'जो आँकड़ों में नहीं है, साफ़ कहो कि ऐप में यह जानकारी नहीं है। आसान हिंदी (देवनागरी), छोटे वाक्य, ज़रूरत हो तो 3-5 छोटे पॉइंट। रकम ₹ में। ' +
  'सलाह माँगी जाए तो आँकड़ों के हिसाब से ठोस सलाह दो। "mem" में मालिक की सिखाई बातें हैं — उन्हें मानो।';
function ai_(uid, b) {
  var key = props_().getProperty('GEMINI_KEY');
  if (!key) return { ok: false, error: 'nokey' };
  var q = str_(b.q, 500).trim(), ctx = str_(b.ctx, 24000);
  if (!q) return { ok: false, error: 'empty' };
  if (/\b[6-9]\d{9}\b/.test(ctx)) return { ok: false, error: 'pii' };          // फ़ोन नंबर कभी नहीं
  if (!rate_('ai_' + uid + '_' + istKey_(Date.now()), AI_PER_DAY, 86400)) return { ok: false, error: 'limit' };
  var hist = (Array.isArray(b.hist) ? b.hist : []).slice(-6).map(function (h) { return { role: h && h.r === 'a' ? 'model' : 'user', parts: [{ text: str_(h && h.t, 800) }] }; });
  var body = JSON.stringify({ systemInstruction: { parts: [{ text: AI_SYS }] }, contents: hist.concat([{ role: 'user', parts: [{ text: 'दुकान के आँकड़े:\n' + ctx + '\n\nसवाल: ' + q }] }]), generationConfig: { temperature: 0.3, maxOutputTokens: 700 } });
  var last = 'ai';
  for (var i = 0; i < MODELS.length; i++) {
    var r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + MODELS[i] + ':generateContent', { method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key }, payload: body, muteHttpExceptions: true });
    var code = r.getResponseCode();
    if (code === 200) {
      var j = js_(r.getContentText(), {}), c = (j.candidates || [])[0], txt = '';
      ((c && c.content && c.content.parts) || []).forEach(function (p) { txt += p.text || ''; });
      if (txt.trim()) return { ok: true, a: str_(txt.trim(), 3000), model: MODELS[i] };
    }
    if (code === 403 || (code === 400 && /API key|API_KEY/i.test(r.getContentText()))) return { ok: false, error: 'key' };
    last = code === 429 ? 'quota' : 'ai';
  }
  return { ok: false, error: last };
}

/* ================= 🔔 Web Push का गणित (MB Sweets के सर्वर से जस का तस) =================
   P-256 / ECDSA / AES-GCM — इसमें कुछ बदलना नहीं है।
   Apps Script में BigInt नहीं चलता, इसलिए 256-bit संख्याएँ 16 हिस्सों (16-bit) में रखी हैं। */
var WP_HEX_P = 'ffffffff00000001000000000000000000000000ffffffffffffffffffffffff';
var WP_HEX_N = 'ffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551';
var WP_HEX_B = '5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b';
var WP_HEX_GX = '6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296';
var WP_HEX_GY = '4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5';
var WP_SBOX = '637c777bf26b6fc53001672bfed7ab76ca82c97dfa5947f0add4a2af9ca472c0b7fd9326363ff7cc34a5e5f171d8311504c723c31896059a071280e2eb27b27509832c1a1b6e5aa0523bd6b329e32f8453d100ed20fcb15b6acbbe394a4c58cfd0efaafb434d338545f9027f503c9fa851a3408f929d38f5bcb6da2110fff3d2cd0c13ec5f974417c4a77e3d645d197360814fdc222a908846eeb814de5e0bdbe0323a0a4906245cc2d3ac629195e479e7c8376d8dd54ea96c56f4ea657aae08ba78252e1ca6b4c6e8dd741f4bbd8b8a703eb5664803f60e613557b986c11d9ee1f8981169d98e949b1e87e9ce5528df8ca1890dbfe6426841992d0fb054bb16';

/* ---- bytes ---- */
function wpU8_(a) { var r = []; for (var i = 0; i < a.length; i++) r.push(a[i] & 255); return r; }
function wpS8_(a) { var r = []; for (var i = 0; i < a.length; i++) { var v = a[i] & 255; r.push(v > 127 ? v - 256 : v); } return r; }
function wpUtf8_(s) {
  var out = [];
  for (var i = 0; i < s.length; i++) {
    var c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
      var d = s.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i++; }
    }
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
}
function wpB64u_(bytes) { return Utilities.base64EncodeWebSafe(wpS8_(bytes)).replace(/=+$/, ''); }
function wpB64uStr_(s) { return wpB64u_(wpUtf8_(s)); }
function wpUnB64u_(s) {
  s = String(s || '').replace(/[^A-Za-z0-9_-]/g, '');
  while (s.length % 4) s += '=';
  return wpU8_(Utilities.base64DecodeWebSafe(s));
}
function wpSha256_(bytes) { return wpU8_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, wpS8_(bytes))); }
function wpHmac_(key, data) { return wpU8_(Utilities.computeHmacSha256Signature(wpS8_(data), wpS8_(key))); }
function wpRand32_(extra) {
  var seed = Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid() + Date.now() + Math.random() + (extra || '');
  return wpSha256_(wpUtf8_(seed));
}

/* ---- 256-bit numbers: 16 little-endian 16-bit limbs ---- */
function wpFromHex_(h) { var a = []; for (var i = 0; i < 16; i++) a.push(parseInt(h.substr(60 - 4 * i, 4), 16)); return a; }
function wpFromBytes_(b) { var a = []; for (var i = 0; i < 16; i++) a.push((b[30 - 2 * i] << 8) | b[31 - 2 * i]); return a; }
function wpToBytes_(a) { var out = []; for (var i = 15; i >= 0; i--) out.push(a[i] >> 8, a[i] & 255); return out; }
function wpCmp_(a, b) { for (var i = 15; i >= 0; i--) if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1; return 0; }
function wpIsZero_(a) { for (var i = 0; i < 16; i++) if (a[i]) return false; return true; }
function wpSub_(a, b) { var r = [], c = 0; for (var i = 0; i < 16; i++) { var s = a[i] - b[i] - c; if (s < 0) { s += 65536; c = 1; } else c = 0; r.push(s); } return { r: r, c: c }; }
function wpAdd_(a, b) { var r = [], c = 0; for (var i = 0; i < 16; i++) { var s = a[i] + b[i] + c; if (s > 65535) { s -= 65536; c = 1; } else c = 0; r.push(s); } return { r: r, c: c }; }
function wpBit_(k, i) { return (k[i >> 4] >> (i & 15)) & 1; }

/* Montgomery arithmetic modulo N (R = 2^256) */
function wpCtx_(hexN, hexR2, np) {
  var M = { N: wpFromHex_(hexN), R2: wpFromHex_(hexR2), np: np };
  var one = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  M.ONE = one;
  M.oneM = wpMul_(M.R2, one, M);
  M.Nm2 = wpSub_(M.N, [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]).r;
  return M;
}
function wpMul_(a, b, M) {
  var N = M.N, np = M.np, t = WP_T_, i, j, s, C, m, lo;
  for (i = 0; i < 18; i++) t[i] = 0;
  for (i = 0; i < 16; i++) {
    var bi = b[i];
    C = 0;
    for (j = 0; j < 16; j++) { s = t[j] + a[j] * bi + C; lo = s & 0xffff; t[j] = lo; C = (s - lo) * 0.0000152587890625; }
    s = t[16] + C; lo = s & 0xffff; t[16] = lo; t[17] = (s - lo) * 0.0000152587890625;
    m = Math.imul(t[0], np) & 0xffff;
    s = t[0] + m * N[0]; C = (s - (s & 0xffff)) * 0.0000152587890625;
    for (j = 1; j < 16; j++) { s = t[j] + m * N[j] + C; lo = s & 0xffff; t[j - 1] = lo; C = (s - lo) * 0.0000152587890625; }
    s = t[16] + C; lo = s & 0xffff; t[15] = lo; C = (s - lo) * 0.0000152587890625;
    t[16] = t[17] + C; t[17] = 0;
  }
  var r = [t[0], t[1], t[2], t[3], t[4], t[5], t[6], t[7], t[8], t[9], t[10], t[11], t[12], t[13], t[14], t[15]];
  if (t[16] || wpCmp_(r, N) >= 0) r = wpSub_(r, N).r;
  return r;
}
var WP_T_ = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
function wpMAdd_(a, b, M) { var x = wpAdd_(a, b); return (x.c || wpCmp_(x.r, M.N) >= 0) ? wpSub_(x.r, M.N).r : x.r; }
function wpMSub_(a, b, M) { var x = wpSub_(a, b); return x.c ? wpAdd_(x.r, M.N).r : x.r; }
function wpTo_(a, M) { return wpMul_(a, M.R2, M); }
function wpFrom_(a, M) { return wpMul_(a, M.ONE, M); }
function wpPow_(aM, e, M) { var r = M.oneM; for (var i = 255; i >= 0; i--) { r = wpMul_(r, r, M); if (wpBit_(e, i)) r = wpMul_(r, aM, M); } return r; }
function wpInv_(aM, M) { return wpPow_(aM, M.Nm2, M); }
function wpReduce_(a, M) { return wpCmp_(a, M.N) >= 0 ? wpSub_(a, M.N).r : a; }

var WP_ = null;
function wp_() {
  if (WP_) return WP_;
  var P = wpCtx_(WP_HEX_P, '00000004fffffffdfffffffffffffffefffffffbffffffff0000000000000003', 1);
  var N = wpCtx_(WP_HEX_N, '66e12d94f3d956202845b2392b6bec594699799c49bd6fa683244c95be79eea2', 48207);
  WP_ = { P: P, N: N, B: wpTo_(wpFromHex_(WP_HEX_B), P),
    G: { X: wpTo_(wpFromHex_(WP_HEX_GX), P), Y: wpTo_(wpFromHex_(WP_HEX_GY), P), Z: P.oneM } };
  return WP_;
}

/* ---- P-256 points (Jacobian, Montgomery form), a = -3 ---- */
function wpDbl_(p) {
  var F = wp_().P;
  if (wpIsZero_(p.Z)) return p;
  var delta = wpMul_(p.Z, p.Z, F), gamma = wpMul_(p.Y, p.Y, F), beta = wpMul_(p.X, gamma, F);
  var t = wpMul_(wpMSub_(p.X, delta, F), wpMAdd_(p.X, delta, F), F);
  var alpha = wpMAdd_(wpMAdd_(t, t, F), t, F);
  var beta4 = wpMAdd_(beta, beta, F); beta4 = wpMAdd_(beta4, beta4, F);
  var X3 = wpMSub_(wpMul_(alpha, alpha, F), wpMAdd_(beta4, beta4, F), F);
  var yz = wpMAdd_(p.Y, p.Z, F);
  var Z3 = wpMSub_(wpMSub_(wpMul_(yz, yz, F), gamma, F), delta, F);
  var g2 = wpMul_(gamma, gamma, F); var g8 = wpMAdd_(g2, g2, F); g8 = wpMAdd_(g8, g8, F); g8 = wpMAdd_(g8, g8, F);
  var Y3 = wpMSub_(wpMul_(alpha, wpMSub_(beta4, X3, F), F), g8, F);
  return { X: X3, Y: Y3, Z: Z3 };
}
function wpAddPt_(p, q) {
  var F = wp_().P;
  if (wpIsZero_(p.Z)) return q;
  if (wpIsZero_(q.Z)) return p;
  var z1z1 = wpMul_(p.Z, p.Z, F), z2z2 = wpMul_(q.Z, q.Z, F);
  var u1 = wpMul_(p.X, z2z2, F), u2 = wpMul_(q.X, z1z1, F);
  var s1 = wpMul_(wpMul_(p.Y, q.Z, F), z2z2, F), s2 = wpMul_(wpMul_(q.Y, p.Z, F), z1z1, F);
  var h = wpMSub_(u2, u1, F), rr = wpMSub_(s2, s1, F);
  if (wpIsZero_(h)) {
    if (wpIsZero_(rr)) return wpDbl_(p);
    return { X: F.oneM, Y: F.oneM, Z: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
  }
  var h2 = wpMAdd_(h, h, F), i = wpMul_(h2, h2, F), j = wpMul_(h, i, F);
  var r = wpMAdd_(rr, rr, F), v = wpMul_(u1, i, F);
  var X3 = wpMSub_(wpMSub_(wpMul_(r, r, F), j, F), wpMAdd_(v, v, F), F);
  var s1j = wpMul_(s1, j, F);
  var Y3 = wpMSub_(wpMul_(r, wpMSub_(v, X3, F), F), wpMAdd_(s1j, s1j, F), F);
  var zz = wpMAdd_(p.Z, q.Z, F);
  var Z3 = wpMul_(wpMSub_(wpMSub_(wpMul_(zz, zz, F), z1z1, F), z2z2, F), h, F);
  return { X: X3, Y: Y3, Z: Z3 };
}
function wpMulPt_(k, pt) {
  /* 4-bit window: 64 doublings + at most 64 additions */
  var tbl = pt === wp_().G ? wpGTable_() : wpTable_(pt);
  var R = { X: wp_().P.oneM, Y: wp_().P.oneM, Z: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
  for (var w = 63; w >= 0; w--) {
    if (w < 63) { R = wpDbl_(R); R = wpDbl_(R); R = wpDbl_(R); R = wpDbl_(R); }
    var nib = (k[w >> 2] >> ((w & 3) * 4)) & 15;
    if (nib) R = wpAddPt_(R, tbl[nib]);
  }
  return R;
}
function wpTable_(pt) {
  var t = [null, pt];
  for (var i = 2; i < 16; i++) t.push(i % 2 ? wpAddPt_(t[i - 1], pt) : wpDbl_(t[i / 2]));
  return t;
}
function wpGTable_() { var W = wp_(); if (!W.GT) W.GT = wpTable_(W.G); return W.GT; }
function wpAffine_(p) {
  var F = wp_().P;
  if (wpIsZero_(p.Z)) return null;
  var zi = wpInv_(p.Z, F), zi2 = wpMul_(zi, zi, F);
  return { x: wpFrom_(wpMul_(p.X, zi2, F), F), y: wpFrom_(wpMul_(p.Y, wpMul_(zi2, zi, F), F), F) };
}
function wpOnCurve_(x, y) {
  var F = wp_().P;
  if (wpCmp_(x, F.N) >= 0 || wpCmp_(y, F.N) >= 0) return false;
  var X = wpTo_(x, F), Y = wpTo_(y, F);
  var rhs = wpMul_(wpMul_(X, X, F), X, F);
  rhs = wpMSub_(rhs, wpMAdd_(wpMAdd_(X, X, F), X, F), F);
  rhs = wpMAdd_(rhs, wp_().B, F);
  return wpCmp_(wpMul_(Y, Y, F), rhs) === 0;
}
/* public key bytes (65: 04||x||y) → point, or null if invalid */
function wpPoint_(bytes) {
  if (!bytes || bytes.length !== 65 || bytes[0] !== 4) return null;
  var x = wpFromBytes_(bytes.slice(1, 33)), y = wpFromBytes_(bytes.slice(33, 65));
  if (!wpOnCurve_(x, y)) return null;
  var F = wp_().P;
  return { X: wpTo_(x, F), Y: wpTo_(y, F), Z: F.oneM };
}
function wpNewKey_(extra) {
  var N = wp_().N, d;
  do { d = wpReduce_(wpFromBytes_(wpRand32_(extra)), N); } while (wpIsZero_(d));
  var q = wpAffine_(wpMulPt_(d, wp_().G));
  return { d: d, pub: [4].concat(wpToBytes_(q.x), wpToBytes_(q.y)) };
}
/* ECDSA P-256 / SHA-256 → 64 bytes r||s */
function wpSign_(hash, d) {
  var N = wp_().N, z = wpReduce_(wpFromBytes_(hash), N), dBytes = wpToBytes_(d);
  for (var tries = 0; tries < 10; tries++) {
    var k = wpReduce_(wpFromBytes_(wpSha256_(dBytes.concat(hash, wpRand32_('k' + tries)))), N);
    if (wpIsZero_(k)) continue;
    var R = wpAffine_(wpMulPt_(k, wp_().G));
    var r = wpReduce_(R.x, N);
    if (wpIsZero_(r)) continue;
    var sum = wpMAdd_(wpTo_(z, N), wpMul_(wpTo_(r, N), wpTo_(d, N), N), N);
    var s = wpFrom_(wpMul_(wpInv_(wpTo_(k, N), N), sum, N), N);
    if (wpIsZero_(s)) continue;
    return wpToBytes_(r).concat(wpToBytes_(s));
  }
  throw new Error('sign failed');
}

/* ---- AES-128 + GCM ---- */
var WP_AES_ = null;
function wpAesTables_() {
  if (WP_AES_) return WP_AES_;
  var sb = [];
  for (var i = 0; i < 256; i++) sb.push(parseInt(WP_SBOX.substr(i * 2, 2), 16));
  WP_AES_ = { sbox: sb };
  return WP_AES_;
}
function wpXt_(a) { return ((a << 1) ^ (a & 0x80 ? 0x1b : 0)) & 0xff; }
function wpAesKey_(key) {
  var sb = wpAesTables_().sbox, w = key.slice(0, 16), rcon = 1;
  for (var i = 16; i < 176; i += 4) {
    var t = w.slice(i - 4, i);
    if (i % 16 === 0) { t = [sb[t[1]] ^ rcon, sb[t[2]], sb[t[3]], sb[t[0]]]; rcon = wpXt_(rcon); }
    for (var j = 0; j < 4; j++) w.push(w[i - 16 + j] ^ t[j]);
  }
  return w;
}
function wpAesBlock_(w, inp) {
  var sb = wpAesTables_().sbox, s = [], r, c, i;
  for (i = 0; i < 16; i++) s.push(inp[i] ^ w[i]);
  for (r = 1; r <= 10; r++) {
    for (i = 0; i < 16; i++) s[i] = sb[s[i]];
    s = [s[0], s[5], s[10], s[15], s[4], s[9], s[14], s[3], s[8], s[13], s[2], s[7], s[12], s[1], s[6], s[11]];
    if (r < 10) {
      for (c = 0; c < 4; c++) {
        var a0 = s[4 * c], a1 = s[4 * c + 1], a2 = s[4 * c + 2], a3 = s[4 * c + 3], x = a0 ^ a1 ^ a2 ^ a3;
        s[4 * c] = a0 ^ x ^ wpXt_(a0 ^ a1);
        s[4 * c + 1] = a1 ^ x ^ wpXt_(a1 ^ a2);
        s[4 * c + 2] = a2 ^ x ^ wpXt_(a2 ^ a3);
        s[4 * c + 3] = a3 ^ x ^ wpXt_(a3 ^ a0);
      }
    }
    for (i = 0; i < 16; i++) s[i] ^= w[16 * r + i];
  }
  return s;
}
function wpGmul_(x, y) {
  var z = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], v = y.slice(), i, j;
  for (i = 0; i < 128; i++) {
    if ((x[i >> 3] >> (7 - (i & 7))) & 1) for (j = 0; j < 16; j++) z[j] ^= v[j];
    var lsb = v[15] & 1;
    for (j = 15; j > 0; j--) v[j] = (v[j] >> 1) | ((v[j - 1] & 1) << 7);
    v[0] >>= 1;
    if (lsb) v[0] ^= 0xe1;
  }
  return z;
}
/* AES-128-GCM encrypt (no AAD) → ciphertext || 16-byte tag */
function wpGcm_(key, iv, pt) {
  var w = wpAesKey_(key), zero = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  var H = wpAesBlock_(w, zero), j0 = iv.concat([0, 0, 0, 1]), ctr = j0.slice(), out = [], i, j;
  for (i = 0; i < pt.length; i += 16) {
    for (j = 15; j >= 12; j--) { ctr[j] = (ctr[j] + 1) & 255; if (ctr[j]) break; }
    var ks = wpAesBlock_(w, ctr);
    for (j = 0; j < 16 && i + j < pt.length; j++) out.push(pt[i + j] ^ ks[j]);
  }
  var g = zero.slice();
  for (i = 0; i < out.length; i += 16) {
    var blk = out.slice(i, i + 16); while (blk.length < 16) blk.push(0);
    for (j = 0; j < 16; j++) g[j] ^= blk[j];
    g = wpGmul_(g, H);
  }
  var bits = out.length * 8, len = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    Math.floor(bits / 16777216) & 255, (bits >> 16) & 255, (bits >> 8) & 255, bits & 255];
  for (j = 0; j < 16; j++) g[j] ^= len[j];
  g = wpGmul_(g, H);
  var ek = wpAesBlock_(w, j0);
  for (j = 0; j < 16; j++) out.push(g[j] ^ ek[j]);
  return out;
}

/* ---- RFC 8291 (aes128gcm) — push message encryption ---- */
function wpEncrypt_(uaPub, auth, plaintext) {
  var ua = wpPoint_(uaPub);
  if (!ua) throw new Error('bad p256dh');
  var eph = wpNewKey_('e');
  var shared = wpToBytes_(wpAffine_(wpMulPt_(eph.d, ua)).x);
  var prkKey = wpHmac_(auth, shared);
  var ikm = wpHmac_(prkKey, wpUtf8_('WebPush: info').concat([0], uaPub, eph.pub, [1]));
  var salt = wpRand32_('s').slice(0, 16);
  var prk = wpHmac_(salt, ikm);
  var cek = wpHmac_(prk, wpUtf8_('Content-Encoding: aes128gcm').concat([0, 1])).slice(0, 16);
  var nonce = wpHmac_(prk, wpUtf8_('Content-Encoding: nonce').concat([0, 1])).slice(0, 12);
  var ct = wpGcm_(cek, nonce, plaintext.concat([2]));
  return salt.concat([0, 0, 16, 0], [65], eph.pub, ct);   // rs = 4096
}

/* ---- VAPID keys + JWT ---- */
function wpVapid_() {
  var pr = props_(), d = pr.getProperty('VAPID_D'), pub = pr.getProperty('VAPID_PUB');
  if (!d || !pub) {
    var k = wpNewKey_('vapid');
    d = wpToBytes_(k.d).map(function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join('');
    pub = wpB64u_(k.pub);
    pr.setProperty('VAPID_D', d);
    pr.setProperty('VAPID_PUB', pub);
  }
  return { d: wpFromHex_(d), pub: pub };
}
function wpJwt_(aud) {
  var c = CacheService.getScriptCache(), ck = 'jwt_' + aud.replace(/[^a-z0-9]/gi, '').slice(0, 60);
  var hit = c.get(ck);
  if (hit) return hit;
  var v = wpVapid_();
  var input = wpB64uStr_(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' +
    wpB64uStr_(JSON.stringify({ aud: aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: APP_URL }));
  var jwt = input + '.' + wpB64u_(wpSign_(wpSha256_(wpUtf8_(input)), v.d));
  c.put(ck, jwt, 6 * 3600);
  return jwt;
}

/* ---------- Google Drive बैकअप (सिर्फ़ मालिक — पहली बार बैकअप करने वाला) ---------- */
function bkOwner_(uid) {
  var p = props_(), o = p.getProperty('OWNER_UID');
  if (!o) { p.setProperty('OWNER_UID', uid); return true; }
  return o === uid;
}
function bkDir_() { var it = DriveApp.getFoldersByName(BK_DIR); return it.hasNext() ? it.next() : DriveApp.createFolder(BK_DIR); }
function bkFiles_(dir) {
  var out = [], it = dir.getFiles();
  while (it.hasNext()) { var f = it.next(); if (/^dd-\d{4}-\d{2}-\d{2}\.json$/.test(f.getName())) out.push(f); }
  return out.sort(function (a, b) { return a.getName() < b.getName() ? 1 : -1; });
}
function bkPrune_(dir, day) {
  var c = new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)) - 40);
  var cut = Utilities.formatDate(c, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  bkFiles_(dir).forEach(function (f) { var d = f.getName().slice(3, 13); if (d < cut && d.slice(8) !== '01') f.setTrashed(true); });
}
function bk_(uid, b) {
  if (!bkOwner_(uid)) return { ok: false, error: 'owner' };
  var day = /^\d{4}-\d{2}-\d{2}$/.test(String(b.day)) ? String(b.day) : Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  var data = String(b.data || ''), n = Number(b.n) || 0;
  if (data.length < 20 || data.length > 45000000) return { ok: false, error: 'size' };
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var dir = bkDir_(), last = bkFiles_(dir)[0], name = 'dd-' + day + '.json';
    if (n === 0 && last && Number(last.getDescription() || 0) > 0) return { ok: false, error: 'bkempty' };   // खाली डाटा से पुराना बैकअप न बिगड़े
    var it = dir.getFilesByName(name), f;
    if (it.hasNext()) { f = it.next(); f.setContent(data); } else f = dir.createFile(name, data, 'application/json');
    f.setDescription(String(n));
    bkPrune_(dir, day);
    return { ok: true, name: name };
  } finally { lock.releaseLock(); }
}
function bkList_(uid) {
  if (!bkOwner_(uid)) return { ok: false, error: 'owner' };
  return { ok: true, list: bkFiles_(bkDir_()).slice(0, 60).map(function (f) { return { id: f.getId(), name: f.getName(), n: Number(f.getDescription() || 0), size: f.getSize() }; }) };
}
function bkGet_(uid, b) {
  if (!bkOwner_(uid)) return { ok: false, error: 'owner' };
  var dir = bkDir_(), id = String(b.id || ''), f = bkFiles_(dir).filter(function (x) { return x.getId() === id; })[0];
  if (!f) return { ok: false, error: 'file' };
  return { ok: true, name: f.getName(), data: f.getBlob().getDataAsString() };
}
