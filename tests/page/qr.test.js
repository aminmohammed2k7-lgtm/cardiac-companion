/*
 * The visit summary as QR codes. Run with: node tests/page/qr.test.js
 *
 * The codes carry the English visit summary the page already builds.
 * They are not a second summary and not a web link.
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
  meds: [{ id: 'm1', name: 'Aspirin', dose: '75 mg', purpose: '', times: ['08:00'], sched: { type: 'daily', days: [], start: '2026-01-01' }, perDose: 1, supply: 10, created: '2026-01-01', removed: null, history: [] }]
}, { id: 'p1' });
p.open([{ id: 'p1', name: 'Abebe' }], 'p1');

section('2. The code is the visit summary, not a new one');
const text = p.call('visitQrText');
const direct = p.run("withLang('en', () => { const rg = sumRangeDates(); return blocksToText(summaryBlocks('doctor', rg.from, rg.to)); })");
same('the QR text is the English visit summary', text, direct);
check('the recorded dose is in it because the summary already shows it', text.indexOf('75 mg') >= 0);
check('there is no web address', !/https?:\/\//.test(text));
const parts = p.call('visitQrPieces');
same('the pieces join back to that summary', p.run('CC.qr.join(visitQrPieces())'), text);
same('the first piece reads back out of its symbol', p.run('CC.qr.decode(CC.qr.encode(visitQrPieces()[0]).modules)'), parts[0]);

section('3. The screen shows a symbol');
p.call('renderVisit');
check('the visit card offers the QR', p.html('visitBody').indexOf('data-act="openQr"') >= 0);
p.call('openQr');
const body = p.html('qrBody');
check('a symbol is drawn', body.indexOf('<svg') >= 0 && body.indexOf('<path') >= 0);
check('the screen says what the symbol is', body.indexOf(p.get('L("qrIntro")')) >= 0);
same('the panel is open', p.get("$('qrPanel').hidden"), false);

done();
