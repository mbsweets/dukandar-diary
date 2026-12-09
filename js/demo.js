// डेमो दुकान — नमूने का डेटा, ताकि दुकानदार बिना डरे ऐप चलाकर देख सके।
const DAY = 86400000;

export function demoData(now = Date.now()) {
  const at = (daysAgo, h = 11) => { const d = new Date(now - daysAgo * DAY); d.setHours(h, 15, 0, 0); return d.toISOString(); };
  const C = [
    ['d1', 'रमेश यादव', '9876500011'], ['d2', 'किशन लाल', '9876500012'], ['d3', 'सुनीता देवी', '9876500013'],
    ['d4', 'अनीता सिंह', ''], ['d5', 'मो. आलम', '9876500015'], ['d6', 'विकास कुमार', '9876500016'],
    ['d7', 'पूजा शर्मा', '9876500017'], ['d8', 'राजू पान भंडार', '9876500018']
  ];
  const customers = C.map(([id, name, phone], i) => ({ id, name, phone, createdAt: at(70 - i), demo: true }));
  let n = 0;
  const E = (cid, kind, rs, daysAgo, note = '', h) => ({ id: 'de' + (++n), cid, kind, amt: rs * 100, note, at: at(daysAgo, h), createdAt: at(daysAgo, h), demo: true });
  const entries = [
    E('d1', 'udhar', 1800, 61, 'महीने का राशन'), E('d1', 'jama', 500, 53, 'UPI'), E('d1', 'udhar', 1100, 45, 'तेल, चीनी'),
    E('d2', 'udhar', 2000, 20, 'आटा, दाल'), E('d2', 'udhar', 1100, 12, 'सामान'),
    E('d3', 'udhar', 1250, 1, 'दूध, ब्रेड', 18), E('d3', 'jama', 200, 0, 'नकद', 9),
    E('d4', 'udhar', 1980, 3, 'राशन'),
    E('d5', 'udhar', 860, 0, 'चाय पत्ती, चीनी', 9),
    E('d6', 'jama', 450, 5, 'एडवांस'),
    E('d7', 'udhar', 600, 9, 'सब्ज़ी'), E('d7', 'jama', 600, 2, 'UPI'),
    E('d8', 'udhar', 720, 33, 'बीड़ी, माचिस'), E('d8', 'jama', 500, 0, 'नकद', 10)
  ];
  const I = [['i1', 'आटा 5 kg', 275, 'पीस'], ['i2', 'चीनी', 46, 'kg'], ['i3', 'सरसों तेल', 175, 'लीटर'], ['i4', 'बिस्कुट', 10, 'पीस'],
    ['i5', 'दूध 500 ml', 30, 'पीस'], ['i6', 'ब्रेड', 40, 'पीस'], ['i7', 'अंडा', 7, 'पीस'], ['i8', 'चाय पत्ती', 48, 'ग्राम'], ['i9', 'साबुन', 38, 'पीस'], ['i10', 'नमकीन', 20, 'पीस'], ['i11', 'काजू', 100, 'ग्राम']];
  const items = I.map(([id, name, rs, unit]) => ({ id, name, rate: rs * 100, unit, per: unit === 'ग्राम' || unit === 'ml' ? 100 : 1, demo: true }));
  const it = Object.fromEntries(items.map((x) => [x.id, x]));
  const L = (iid, qty) => ({ iid, name: it[iid].name, unit: it[iid].unit, rate: it[iid].rate, per: it[iid].per, qty });
  let b = 0;
  const B = (daysAgo, h, pay, lines, cid) => ({ id: 'db' + (++b), no: b, at: at(daysAgo, h), cid: cid || null, pay, lines, total: lines.reduce((s, l) => s + Math.round((l.qty * l.rate) / (l.per || 1)), 0), demo: true });
  const bills = [
    B(1, 9, 'cash', [L('i5', 4), L('i6', 2)]), B(1, 18, 'upi', [L('i1', 1), L('i2', 2)]),
    B(0, 7, 'cash', [L('i5', 2), L('i6', 1)]), B(0, 9, 'upi', [L('i1', 1), L('i3', 1), L('i8', 250)]), B(0, 10, 'cash', [L('i4', 4), L('i10', 3)]),
    B(0, 11, 'udhar', [L('i2', 1.5), L('i9', 2)], 'd5'), B(0, 12, 'cash', [L('i7', 12), L('i5', 2)])
  ];
  const udharBill = bills[5];
  entries.push({ id: 'de-bill', cid: 'd5', kind: 'udhar', amt: udharBill.total, note: 'बिल #' + udharBill.no, at: udharBill.at, createdAt: udharBill.at, billId: udharBill.id, demo: true });
  const yday = new Date(now - DAY);
  const key = `${yday.getFullYear()}-${String(yday.getMonth() + 1).padStart(2, '0')}-${String(yday.getDate()).padStart(2, '0')}`;
  const days = [{ id: key, counted: 640000, moved: 500000, closedAt: at(1, 21), demo: true }];
  const expenses = [{ id: 'dx1', at: at(0, 10), amt: 3000, note: 'चाय', kind: 'shop', demo: true }, { id: 'dx2', at: at(0, 11), amt: 50000, note: 'घर का राशन', kind: 'home', demo: true }];
  const dk = (n) => { const d = new Date(now + n * DAY); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const OL = (iid, qty, date) => ({ ...L(iid, qty), ...(date ? { date } : {}) });
  const orders = [
    { id: 'do1', no: 1, cid: 'd2', at: at(2, 10), day: dk(0), time: '17:00', note: 'घर पर पहुँचाना', items: [OL('i2', 10), OL('i1', 4)], pays: [{ id: 'dp1', at: at(2, 10), amt: 50000, mode: 'cash' }], demo: true },
    { id: 'do2', no: 2, cid: 'd4', at: at(1, 12), day: dk(3), time: '10:00', note: 'शादी — 300 लोग', items: [OL('i4', 60), OL('i10', 40, dk(4)), OL('i3', 15, dk(4))], pays: [{ id: 'dp2', at: at(1, 12), amt: 100000, mode: 'upi' }], demo: true },
    { id: 'do3', no: 3, cid: 'd6', at: at(3, 9), day: dk(-1), time: '', note: '', items: [OL('i5', 10)], pays: [], demo: true }
  ];
  const suppliers = [{ id: 'ds1', name: 'अग्रवाल ट्रेडर्स', phone: '', createdAt: at(30), demo: true }, { id: 'ds2', name: 'पारले एजेंसी', phone: '', createdAt: at(30), demo: true }];
  const stx = [
    { id: 'dt1', sid: 'ds1', kind: 'buy', amt: 2500000, note: 'आटा, चीनी, दाल', at: at(6, 11), demo: true }, { id: 'dt2', sid: 'ds1', kind: 'pay', amt: 1000000, from: 'upi', at: at(3, 11), demo: true },
    { id: 'dt3', sid: 'ds2', kind: 'buy', amt: 480000, note: 'बिस्कुट', at: at(1, 16), demo: true }
  ];
  return { customers, entries, items, bills, days, expenses, orders, suppliers, stx, billNo: b };
}
