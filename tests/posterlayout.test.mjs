import test from 'node:test';
import assert from 'node:assert/strict';
import { posterTextTop } from '../js/brand.js';

// photoPoster जैसा ही हिसाब दोहराकर हर लाइन का निचला किनारा निकालो
function bottoms(o) {
  let y = posterTextTop(o); const out = [];
  for (let i = 0; i < o.lines; i++) { out.push(y + o.hs * 0.25); y += o.hs + 6; }
  y += 4; for (let i = 0; i < o.subs; i++) { out.push(y + 16); y += 70; }
  if (o.by) { out.push(y + 4 + 12); y += 64; }
  if (o.price) out.push(y + 4 + 100);
  return { top: posterTextTop(o), bottoms: out };
}
const fy = 1920 - 330;
for (const c of [
  { name: 'सुविचार, 2 बड़ी लाइन, 5 संदेश, लेखक', lines: 2, hs: 104, subs: 5, by: true, price: false },
  { name: 'आज की ख़ास, कीमत के साथ', lines: 1, hs: 128, subs: 3, by: false, price: true },
  { name: 'आज की ख़ास, 2 लाइन, कीमत', lines: 2, hs: 104, subs: 3, by: false, price: true },
  { name: 'दिन वाला, 1 लाइन, 2 संदेश', lines: 1, hs: 128, subs: 2, by: false, price: false },
  { name: 'सिर्फ़ बड़ी लाइन', lines: 1, hs: 128, subs: 0, by: false, price: false },
]) {
  test('poster text stays above shop card: ' + c.name, () => {
    const r = bottoms({ ...c, fy });
    for (const b of r.bottoms) assert.ok(b <= fy - 20, `bottom ${b} overlaps card at ${fy}`);
    assert.ok(r.top - c.hs >= 160, `top ${r.top} hits the date pill`);
  });
}

