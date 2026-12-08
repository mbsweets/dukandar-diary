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
  return { customers, entries };
}
