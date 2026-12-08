// नाम मिलाना — हिंदी में बोला "रमेश" और English में लिखा "Ramesh" एक ही माने जाएँ।
// दोनों लिपियों को व्यंजनों के एक "ढांचे" में बदलते हैं: रमेश → rms, Ramesh → rms, सुनीता → snt, Suneeta → snt।

const DEV = {
  'क': 'k', 'ख': 'k', 'ग': 'g', 'घ': 'g', 'ङ': 'n', 'च': 'c', 'छ': 'c', 'ज': 'j', 'झ': 'j', 'ञ': 'n',
  'ट': 't', 'ठ': 't', 'ड': 'd', 'ढ': 'd', 'ण': 'n', 'त': 't', 'थ': 't', 'द': 'd', 'ध': 'd', 'न': 'n',
  'प': 'p', 'फ': 'p', 'ब': 'b', 'भ': 'b', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 's',
  'ष': 's', 'स': 's', 'ह': 'h', 'ं': 'n', 'ँ': 'n', 'ळ': 'l', 'ज़': 'j', 'फ़': 'p', 'ड़': 'r', 'ढ़': 'r', 'क़': 'k', 'ख़': 'k', 'ग़': 'g'
};
const HONOR = /^(मो\.?|मोहम्मद|श्री|श्रीमती|डॉ\.?|md\.?|mohd\.?|mohammad|mohammed|shri|sri|smt\.?|dr\.?|mr\.?|mrs\.?)\s+/i;

function latinSkel(w) {
  let s = w.toLowerCase().replace(/[^a-z]/g, '');
  s = s.replace(/x/g, 'ks').replace(/q/g, 'k').replace(/w/g, 'v').replace(/z/g, 'j').replace(/f/g, 'p').replace(/ck/g, 'k');
  s = s.replace(/c(?!h)/g, 'k').replace(/([kgcjtdpbs])h/g, '$1');
  s = s.replace(/(?<=[^aeiou])y$/, '');
  s = s.replace(/[aeiou]/g, '');
  return s.replace(/(.)\1+/g, '$1');
}

function devSkel(w) {
  const s = w.normalize('NFC');
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const two = s[i] + (s[i + 1] || '');
    if (DEV[two]) { out += DEV[two]; i++; continue; }
    if (s[i] + '़' === two) continue;
    if (DEV[s[i]]) out += DEV[s[i]];
  }
  return out.replace(/(.)\1+/g, '$1');
}

/** एक शब्द या पूरे नाम का ढांचा। */
export function skel(name) {
  const n = String(name || '').trim().replace(HONOR, '');
  return n.split(/\s+/).map((w) => (/[ऀ-ॿ]/.test(w) ? devSkel(w) : latinSkel(w))).join('');
}
export const skelFirst = (name) => skel(String(name || '').trim().replace(HONOR, '').split(/\s+/)[0] || '');

/** खोज: नाम में सीधा मिले, या दोनों लिपियों का ढांचा मिले। */
export function nameMatches(name, q) {
  const n = String(name || '').toLowerCase(), s = String(q || '').trim().toLowerCase();
  if (!s) return true;
  if (n.includes(s)) return true;
  const ks = skel(s);
  return ks.length >= 2 && skel(name).includes(ks);
}
