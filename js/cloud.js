// क्लाउड बैकअप: Google लॉगिन + Firestore। Firebase SDK सिर्फ़ ज़रूरत पड़ने पर (लॉगिन/सिंक) CDN से लोड होता है,
// ताकि बिना इंटरनेट ऐप पहले जैसा चले। हर दुकानदार का हिसाब users/{uid}/r/ में — नियम: सिर्फ़ वही ख़ुद पढ़/लिख सके।
// एक रिकॉर्ड = एक दस्तावेज़ { s: store, i: id, j: JSON, u: सर्वर का समय } — u से "इसके बाद क्या बदला" निकलता है।
export const FB_CONFIG = {
  apiKey: 'AIzaSyC_wUadj-Zoapie-XoPVnnnTghjJZGB60I',
  authDomain: 'dukandar-diary.firebaseapp.com',
  projectId: 'dukandar-diary',
  storageBucket: 'dukandar-diary.firebasestorage.app',
  messagingSenderId: '864521159731',
  appId: '1:864521159731:web:31a45b0c320cf2e6930f46'
};
const CDNS = ['13.4.0', '12.4.0'].map((v) => `https://www.gstatic.com/firebasejs/${v}/`); // पहला न मिले तो दूसरा
let F = null;

async function load() {
  if (F) return F;
  let m = window.__ddFireMock, err = null;
  for (const C of CDNS) {
    if (m) break;
    try { m = Object.assign({}, await import(C + 'firebase-app.js'), await import(C + 'firebase-auth.js'), await import(C + 'firebase-firestore.js')); } catch (e) { err = e; }
  }
  if (!m) throw err || new Error('import');
  const app = m.initializeApp(FB_CONFIG), auth = m.getAuth(app), fs = m.getFirestore(app);
  F = { m, auth, fs };
  return F;
}
export const docKey = (s, i) => `${s}~${String(i).replace(/\//g, '_')}`;

export async function user() { const f = await load(); if (f.auth.authStateReady) await f.auth.authStateReady(); return f.auth.currentUser; }
export async function login() {
  const f = await load(), p = new f.m.GoogleAuthProvider();
  if (window.DDN) { // Play ऐप: फ़ोन का अपना "Google से साइन इन" पर्दा, फिर वही Firebase खाता
    const v = await window.DDN.call('signIn');
    if (!v || !v.token) { const e = new Error(v && v.error || 'native-login'); e.code = v && v.cancel ? 'auth/popup-closed-by-user' : 'auth/native'; throw e; }
    const r = await f.m.signInWithCredential(f.auth, f.m.GoogleAuthProvider.credential(v.token));
    return r.user;
  }
  p.setCustomParameters({ prompt: 'select_account' });
  const r = await f.m.signInWithPopup(f.auth, p);
  return r.user;
}
export async function logout() { const f = await load(); await f.m.signOut(f.auth); if (window.DDNative) try { window.DDNative.signOut(); } catch (e) { /* कुछ नहीं */ } }

/** recs = [{ s, i, d }] — 400 के बैच में ऊपर भेजो */
export async function push(uid, recs) {
  const f = await load(), m = f.m, col = m.collection(f.fs, 'users', uid, 'r');
  for (let k = 0; k < recs.length; k += 400) {
    const b = m.writeBatch(f.fs);
    for (const r of recs.slice(k, k + 400)) b.set(m.doc(col, docKey(r.s, r.i)), { s: r.s, i: String(r.i), j: JSON.stringify(r.d), u: m.serverTimestamp() });
    await b.commit();
  }
}
/** since (ms) के बाद बदले रिकॉर्ड: [{ s, i, d, u }] */
export async function pull(uid, since) {
  const f = await load(), m = f.m, col = m.collection(f.fs, 'users', uid, 'r'), out = [];
  let from = m.Timestamp.fromMillis(Math.max(0, since));
  for (let page = 0; page < 50; page++) {
    const snap = await m.getDocs(m.query(col, m.where('u', '>', from), m.orderBy('u'), m.limit(500)));
    for (const x of snap.docs) { const v = x.data(); try { out.push({ s: v.s, i: v.i, d: JSON.parse(v.j), u: v.u ? v.u.toMillis() : 0 }); } catch (e) { /* टूटा दस्तावेज़ छोड़ो */ } }
    if (snap.docs.length < 500) break;
    from = snap.docs[snap.docs.length - 1].data().u;
  }
  return out;
}

// ---------- अपना सर्वर (Google Apps Script): ऐप बंद होने पर घंटी + कॉपी की फ़ोटो से खाता ----------
// Deploy के बाद मिला Web app URL यहाँ डालें। ख़ाली हो तो ये दोनों सुविधाएँ "जल्द" दिखती हैं।
export const SERVER_URL = 'https://script.google.com/macros/s/AKfycbyqOfm7ph5E8PsuUwsQpaeDNGtowKWXqBG6Yz8LqyAuHamba3A2sEnJqzYzCgpBECPF/exec';
export const srvOn = () => !!(window.__ddSrv || SERVER_URL);
export async function srv(action, body = {}) {
  if (window.__ddSrv) return window.__ddSrv(action, body);
  const r = await fetch(SERVER_URL, { method: 'POST', body: JSON.stringify({ action, ...body }) }); // text/plain — बिना preflight
  return r.json();
}
export async function token() { const u = await user(); return u ? u.getIdToken() : ''; }
