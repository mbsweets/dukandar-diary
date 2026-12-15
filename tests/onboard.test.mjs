import test from 'node:test';
import assert from 'node:assert/strict';
import { OB_CATS, OB_ICON, suggestMode, obStep, firstGap, obMatch, finishSetup } from '../js/onboard.js';
import { CATS } from '../js/orders.js';

test('हर टाइल की कैटेगरी और निशान मौजूद', () => {
  for (const k of OB_CATS) { assert.ok(OB_ICON[k], k); if (k !== 'dist') assert.ok(CATS[k], k); }
  assert.equal(OB_CATS.at(-1), 'other');
});
test('सुझाया तरीका', () => {
  assert.equal(suggestMode('dist'), 'dist');
  assert.equal(suggestMode('kirana'), 'full');
  assert.equal(suggestMode(''), 'full');
});
test('कदम 1-4 के बीच', () => {
  assert.equal(obStep(undefined), 1); assert.equal(obStep('3'), 3); assert.equal(obStep('9'), 4); assert.equal(obStep('-2'), 1); assert.equal(obStep('x'), 1);
});
test('नाम और प्रकार के बिना आगे नहीं, मोबाइल ज़रूरी नहीं', () => {
  assert.equal(firstGap({}), 2);
  assert.equal(firstGap({ name: '  ' }), 2);
  assert.equal(firstGap({ name: 'गुप्ता स्टोर' }), 3);
  assert.equal(firstGap({ name: 'गुप्ता स्टोर', cat: 'kirana' }), 0);
});
test('खोज', () => {
  assert.ok(obMatch('kirana', 'किराना / जनरल स्टोर grocery', 'किराना'));
  assert.ok(obMatch('kirana', 'किराना / जनरल स्टोर Grocery', 'GROC'));
  assert.ok(!obMatch('sweets', 'मिठाई sweets', 'जूते'));
  assert.ok(obMatch('other', 'दूसरी दुकान', 'जूते'));
  assert.ok(obMatch('sweets', 'मिठाई', ''));
});
test('पूरा होने पर सेटिंग', () => {
  const set = { lang: 'en', shop: { name: '', owner: '', phone: '', vpa: 'a@b' } };
  const ob = { name: ' गुप्ता स्टोर ', owner: 'सुनील', phone: '9876543210', cat: 'kirana' };
  const s = finishSetup(set, ob, 'full', 'T');
  assert.equal(s.onboarded, true); assert.equal(s.mode, 'full'); assert.equal(s.cat, 'kirana'); assert.equal(s.lang, 'en'); assert.equal(s.since, 'T');
  assert.deepEqual(s.shop, { name: 'गुप्ता स्टोर', owner: 'सुनील', phone: '9876543210', vpa: 'a@b' });
  assert.equal(s.dcat, undefined);
  const d = finishSetup(set, { name: 'राज', cat: 'dist', dcat: 'paneer' }, 'dist', 'T');
  assert.equal(d.cat, 'dist'); assert.equal(d.dcat, 'paneer'); assert.equal(d.mode, 'dist');
  const u = finishSetup(set, { name: 'राज', cat: 'dist' }, 'udhar', 'T');
  assert.equal(u.cat, 'other'); assert.equal(u.mode, 'udhar');
  assert.equal(finishSetup({ ...set, since: 'OLD' }, ob, 'bad', 'T').since, 'OLD');
  assert.equal(finishSetup(set, ob, 'bad', 'T').mode, 'full');
  assert.equal(finishSetup(set, { name: 'x' }, 'full', 'T').cat, 'other');
});
