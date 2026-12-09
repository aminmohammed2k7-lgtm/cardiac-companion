/*
 * The visit summary as one QR code. Run with: node tests/page/qr.test.js
 *
 * The code carries a short list: name, latest INR and target, medicines
 * as entered, and the last few readings. The PDF keeps the full summary.
 * The code is not a web link and not a new dose.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { check, same, section, done, loadPage } = require('./harness.js');

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'www', 'index.html'), 'utf8');

section('1. The button and the panel are on the page');
check('the summary has a clinic QR button', /data-act="openQr"/.test(html));
check('the QR panel is one the back button can close', /id="qrPanel"/.test(html) && /qrPanel/.test(html.match(/const PANELS=\[[^\]]+\]/)[0]));

const p = loadPage();
p.at(2026, 10, 21, 9, 0);
p.person({
  meds: [{ id: 'm1', name: 'Aspirin', dose: '75 mg', purpose: 'as written', times: ['08:00'], sched: { type: 'daily', days: [], start: '2026-01-01' }, perDose: 1, supply: 10, created: '2026-01-01', removed: null, history: [] }],
  warfarin: { enabled: true, doses: [5, 5, 2.5, 5, 5, 2.5, 5], strength: 5, time: '18:00', target: { lo: 2, hi: 3 }, doseHistory: [] },
  inrLog: [
    { id: 'i1', date: '2026-09-01', value: 1.8 },
    { id: 'i2', date: '2026-10-11', value: 2.4 }
  ],
  injection: { enabled: true, interval: 28, lastDate: '2026-10-01', order: 'Benzathine penicillin G 1.2 million units into the muscle every 28 days', history: [] },
  vitals: {
    '2026-10-01': [{ id: 'v0', t: '08:00', k: 'pulse', v: 60 }],
    '2026-10-18': [{ id: 'v1', t: '08:00', k: 'bp', v: '120/80' }],
    '2026-10-19': [{ id: 'v2', t: '08:00', k: 'spo2', v: 98 }],
    '2026-10-20': [{ id: 'v3', t: '08:00', k: 'temp', v: 36.5 }]
  },
  notes: [{ id: 'n1', date: '2026-10-02', time: '09:00', text: 'UNIQUE NOTE FOR THE PDF ONLY' }]
}, { id: 'p1' });
p.open([{ id: 'p1', name: 'Abebe' }], 'p1');

section('2. One short code, and the PDF still has the full summary');
const text = p.call('visitQrText');
check('the name is on the code', text.indexOf('Abebe') >= 0);
check('the latest INR is on the code', text.indexOf('INR 2.4 on 2026-10-11') >= 0);
check('the older INR is not on the code', text.indexOf('1.8') < 0);
check('the target range is on the code', text.indexOf('Target 2.0-3.0') >= 0);
check('the medicine is listed as entered', text.indexOf('Aspirin 75 mg') >= 0);
check('the entered warfarin doses are listed in weekday order', text.indexOf('Warfarin Sun-Sat mg: 5, 5, 2.5, 5, 5, 2.5, 5') >= 0);
check('no weekly total is added', text.indexOf('30') < 0);
check('penicillin is the interval that was entered', text.indexOf('Penicillin every 28 days') >= 0);
check('the long order is not copied onto the code', text.indexOf('million units') < 0);
check('the last readings are on the code', text.indexOf('20 Oct Temp 36.5') >= 0 && text.indexOf('120/80') >= 0 && text.indexOf('98%') >= 0);
check('an older reading is left off', text.indexOf('Pulse 60') < 0);
check('a note stays off the code', text.indexOf('UNIQUE NOTE') < 0);
check('there is no web address', !/https?:\/\//.test(text));
const full = p.run("blocksToText(doctorBlocks())");
check('the PDF text still has the note', full.indexOf('UNIQUE NOTE FOR THE PDF ONLY') >= 0);
check('the PDF text is the long summary', full.length > text.length && full !== text);
const parts = p.call('visitQrPieces');
same('there is one piece', parts, [text]);
const version = p.get('CC.qr.encode(visitQrText()).version');
check('the symbol is version 10 or smaller', version >= 1 && version <= 10, 'version ' + version);
same('the symbol reads back as that short text', p.run('CC.qr.decode(CC.qr.encode(visitQrText()).modules)'), text);

section('3. A long record still fits in that one code');
const many = [];
for (let i = 0; i < 25; i++) many.push({ id: 'm' + i, name: 'Medicine number ' + i + ' with a long label', dose: '10 mg', times: ['08:00'], sched: { type: 'daily', days: [], start: '2026-01-01' }, perDose: 1, created: '2026-01-01', removed: null, history: [] });
const vitals = {};
for (let i = 0; i < 20; i++) {
  const day = '2026-09-' + String(i + 1).padStart(2, '0');
  vitals[day] = [{ id: 'vx' + i, t: '08:00', k: 'pulse', v: 70 + i }, { id: 'vy' + i, t: '09:00', k: 'bp', v: '120/80' }];
}
p.person({
  meds: many,
  warfarin: { enabled: true, doses: [5, 5, 2.5, 5, 5, 2.5, 5], strength: 5, time: '18:00', target: { lo: 2, hi: 3 }, doseHistory: [] },
  inrLog: [{ id: 'i9', date: '2026-10-11', value: 2.4 }],
  vitals: vitals
}, { id: 'p1' });
p.open([{ id: 'p1', name: 'Abebe Bekele' }], 'p1');
const packed = p.call('visitQrText');
same('still one piece', p.call('visitQrPieces'), [packed]);
const packedVersion = p.get('CC.qr.encode(visitQrText()).version');
check('a crowded record still fits version 10', packedVersion >= 1 && packedVersion <= 10, 'version ' + packedVersion);
same('a crowded record reads back', p.run('CC.qr.decode(CC.qr.encode(visitQrText()).modules)'), packed);
check('the name and latest INR stay', packed.indexOf('Abebe Bekele') >= 0 && packed.indexOf('INR 2.4') >= 0);
check('not every medicine is forced in', packed.indexOf('Medicine number 24') < 0);
check('still no web address', !/https?:\/\//.test(packed));

section('4. The words on screen follow the language. The code stays plain');
p.lang('am');
check('the short code stays in clinic English', p.call('visitQrText').indexOf('Medicines') >= 0);
p.lang('or');
check('Afaan Oromo does not change the code', p.call('visitQrText').indexOf('Readings') >= 0);
p.lang('en');

section('5. The screen shows one symbol');
p.call('renderVisit');
check('the visit card offers the QR', p.html('visitBody').indexOf('data-act="openQr"') >= 0);
p.call('openQr');
const body = p.html('qrBody');
check('a symbol is drawn', body.indexOf('<svg') >= 0 && body.indexOf('<path') >= 0);
check('there is no next-code button', body.indexOf('qrNext') < 0 && body.indexOf('qrPrev') < 0);
check('the screen says what the symbol is', body.indexOf(p.get('L("qrIntro")')) >= 0);
same('the panel is open', p.get("$('qrPanel').hidden"), false);

done();
