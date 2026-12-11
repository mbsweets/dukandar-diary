import test from 'node:test';
import assert from 'node:assert/strict';
import { readBackup, checkOk, normPhone, decodeText, toParties } from '../js/extimport.js';
import { dayIndex } from '../js/shop.js';

// नकली (synthetic) OkCredit जैसी फ़ाइल: शीर्षक, दुकान, सार, फिर Name/Mobile/Balance; − = बाकी
const okc = (title, sum, rows) => [[title], ['Test Shop', 'Mobile: 9000000000'], ['Created on: 1 Jan 2026'],
  ['Due Count', 'Due Amount', 'Advance Count', 'Advance Amount', 'Net Balance'], sum, ['Name', 'Mobile', 'Balance'], ...rows];
const book = [
  { name: 'Customers', rows: okc('CUSTOMER BACKUP REPORT', ['2', '-1500.00', '1', '40.00', '-1460.00'], [['Ram Test', '9876543210', '-1000'], ['श्याम टेस्ट', '9.87654322E9', '-500'], ['Advance Wala', '', '40']]) },
  { name: 'Suppliers', rows: okc('SUPPLIER BACKUP REPORT', ['1', '-2000.00', '0', '0.00', '-2000.00'], [['Dairy Test', '+91 98765 43299', '-2000']]) }
];

test('शीर्षक को हेडर नहीं मानता, दोनों शीट पढ़ता है, साइन सही', () => {
  const r = readBackup(book);
  assert.deepEqual(r.customers.map((x) => [x.name, x.phone, x.bal]), [['Ram Test', '9876543210', 1000], ['श्याम टेस्ट', '9876543220', 500], ['Advance Wala', '', -40]]);
  assert.deepEqual(r.suppliers.map((x) => [x.name, x.phone, x.bal]), [['Dairy Test', '9876543299', 2000]]);
  assert.equal(r.checks.length, 2);
  assert.ok(r.checks.every((c) => checkOk(c) === true));
});

test('एक ही शीट में दोनों टेबल (CSV)', () => {
  const r = readBackup([{ name: '', rows: [...book[0].rows, ...book[1].rows] }]);
  assert.equal(r.customers.length, 3); assert.equal(r.suppliers.length, 1);
  assert.ok(r.checks.every((c) => checkOk(c)));
});

test('जोड़ न मिले तो पकड़ता है', () => {
  const bad = [{ name: 'Customers', rows: okc('CUSTOMER BACKUP REPORT', ['3', '-1600.00', '0', '0', ''], [['A', '', '-1000'], ['B', '', '-500']]) }];
  assert.equal(checkOk(readBackup(bad).checks[0]), false);
});

test('कुछ भी चुपचाप नहीं छूटता: बिना नाम, ग़लत नंबर, दोहराव, एक नाम दो नंबर', () => {
  const r = readBackup([{ name: '', rows: [['Name', 'Mobile', 'Balance'], ['', '', '300'], ['X', '12345', '10'], ['Y', '9876500000', '5'], ['Y', '9876500000', '5'], ['Y', '9876500001', '7'], ['Z', '', 'abc']] }]);
  assert.deepEqual(r.customers.map((x) => [x.name, x.phone, x.bal]), [['X', '', 10], ['Y', '9876500000', 5], ['Y', '9876500001', 7], ['Z', '', 0]]);
  assert.equal(r.warn.length, 5);
});

test('सादा CSV (+ = लेना) और Get/Give कॉलम पहले जैसे', () => {
  assert.deepEqual(toParties([['Customer Name', 'Phone', 'Balance'], ['A', '9876543210', '250']]), [{ name: 'A', phone: '9876543210', bal: 250 }]);
  assert.deepEqual(toParties([['Name', 'You will get', 'You will give'], ['B', '100', '0'], ['C', '0', '30']]).map((x) => x.bal), [100, -30]);
});

test('मोबाइल नंबर साफ़ करना', () => {
  assert.equal(normPhone('919876543210').phone, '9876543210');
  assert.equal(normPhone('09876543210').phone, '9876543210');
  assert.equal(normPhone('12345').bad, true);
});

test('हिंदी UTF-8 और UTF-16 पढ़ना', () => {
  const u8 = new TextEncoder().encode('﻿नाम,बाकी\nराम,10');
  assert.equal(decodeText(u8.buffer).text.split('\n')[1], 'राम,10');
  const s = 'नाम', b = new Uint8Array(2 + s.length * 2); b[0] = 0xFF; b[1] = 0xFE; for (let i = 0; i < s.length; i++) { b[2 + i * 2] = s.charCodeAt(i) & 255; b[3 + i * 2] = s.charCodeAt(i) >> 8; }
  assert.equal(decodeText(b.buffer).text, 'नाम');
  assert.equal(decodeText(new Uint8Array([0xff, 0x41]).buffer).bad, true);
});

test('पुराना बाकी (open) आज के गल्ले/जमा में नहीं गिनता', () => {
  const at = new Date().toISOString();
  const m = dayIndex({ entries: [{ kind: 'jama', amt: 4000, at, open: true }, { kind: 'jama', amt: 100, at, mode: 'cash' }], stx: [{ kind: 'pay', amt: 900, at, open: true }] });
  const d = [...m.values()][0];
  assert.equal(d.cashCollect, 100); assert.equal(d.supCash || 0, 0);
});
