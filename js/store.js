// फ़ोन के अंदर डेटा (IndexedDB)। हर बदलाव "ops" में भी दर्ज होता है — आगे क्लाउड सिंक इसी से होगा।
// IndexedDB न मिले (प्राइवेट मोड आदि) तो मेमोरी में चलता है और ऐप बता देता है।

const NAME = 'dukandar-diary';
const VERSION = 4;
const STORES = { kv: 'k', customers: 'id', entries: 'id', ops: 'id', items: 'id', bills: 'id', expenses: 'id', days: 'id', orders: 'id', suppliers: 'id', stx: 'id', drows: 'id' };
export const DATA = ['customers', 'entries', 'items', 'bills', 'expenses', 'days', 'orders', 'suppliers', 'stx', 'drows'];

let db = null;
let mem = null;
export let persistentOk = false;
export let blocked = false; // पुराना वर्शन दूसरी टैब में खुला है

export function newId() {
  const r = crypto.getRandomValues(new Uint8Array(6));
  return Date.now().toString(36) + Array.from(r, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 8);
}

export async function open() {
  try {
    db = await new Promise((res, rej) => {
      const r = indexedDB.open(NAME, VERSION);
      r.onupgradeneeded = () => {
        for (const [s, key] of Object.entries(STORES)) {
          if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: key });
        }
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => { blocked = true; rej(new Error('blocked')); };
    });
    db.onversionchange = () => { db.close(); location.reload(); };
  } catch (e) {
    db = null;
    mem = Object.fromEntries(Object.keys(STORES).map((s) => [s, new Map()]));
  }
  try { persistentOk = !!(await navigator.storage?.persist?.()); } catch (e) { persistentOk = false; }
  return !!db;
}

export const isMemory = () => !db;

function req(r) {
  return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}

export async function all(store) {
  if (!db) return [...mem[store].values()].map((x) => structuredClone(x));
  return req(db.transaction(store).objectStore(store).getAll());
}

/** रिकॉर्ड सेव करो + ops में दर्ज करो (एक ही transaction में, ताकि आधा-अधूरा न रहे)। */
export async function put(store, obj, action = 'put') {
  const op = { id: newId(), store, rid: obj.id ?? obj.k, action, at: new Date().toISOString(), data: obj };
  if (!db) { mem[store].set(obj.id ?? obj.k, structuredClone(obj)); mem.ops.set(op.id, op); return obj; }
  await new Promise((res, rej) => {
    const t = db.transaction([store, 'ops'], 'readwrite');
    t.objectStore(store).put(obj);
    t.objectStore('ops').put(op);
    t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  });
  return obj;
}

export async function getKV(k, def = null) {
  const list = await all('kv');
  const x = list.find((r) => r.k === k);
  return x ? x.v : def;
}
export const setKV = (k, v) => put('kv', { k, v });
/** सिर्फ़ इस फ़ोन की छोटी चीज़ें (सूचना की योजना, दिखाई गई सूचनाएँ) — sync के ops में नहीं जातीं */
export async function putLocal(k, v) {
  if (!db) { mem.kv.set(k, { k, v }); return; }
  await new Promise((res) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put({ k, v }); t.oncomplete = res; t.onerror = res; t.onabort = res; });
}

/** बैकअप: सब कुछ एक JSON में। */
export async function exportAll() {
  const out = { app: 'dukandar-diary', v: 1, at: new Date().toISOString() };
  for (const s of ['kv', ...DATA]) out[s] = await all(s);
  return out;
}

/** बैकअप से वापस: जो पहले से है वो नहीं बदलता, सिर्फ़ नया जुड़ता है। */
export async function importMerge(data) {
  if (!data || data.app !== 'dukandar-diary') throw new Error('यह दुकानदार डायरी की बैकअप फ़ाइल नहीं है');
  let added = 0;
  for (const s of DATA) {
    const have = new Set((await all(s)).map((x) => x.id));
    for (const r of data[s] || []) if (r && r.id && !have.has(r.id)) { await put(s, r, 'import'); added++; }
  }
  return added;
}

export async function wipe(stores = DATA) {
  for (const s of stores) {
    if (!db) { mem[s].clear(); continue; }
    await new Promise((res, rej) => { const t = db.transaction(s, 'readwrite'); t.objectStore(s).clear(); t.oncomplete = res; t.onerror = () => rej(t.error); });
  }
}

// ---------- क्लाउड सिंक के लिए ----------
/** क्लाउड से आया रिकॉर्ड — ops में दर्ज नहीं (वरना वापस ऊपर चला जाता) */
export async function rawPut(store, obj) {
  if (!db) { mem[store].set(obj.id ?? obj.k, structuredClone(obj)); return; }
  await new Promise((res, rej) => { const t = db.transaction(store, 'readwrite'); t.objectStore(store).put(obj); t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
}
export const opsAll = () => all('ops');
export async function delOps(ids) {
  if (!ids.length) return;
  if (!db) { ids.forEach((i) => mem.ops.delete(i)); return; }
  await new Promise((res, rej) => { const t = db.transaction('ops', 'readwrite'), s = t.objectStore('ops'); ids.forEach((i) => s.delete(i)); t.oncomplete = res; t.onerror = () => rej(t.error); });
}
