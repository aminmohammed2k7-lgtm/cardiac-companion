/*
 * The oximeter check screen. Run with: node tests/page/bench.test.js
 *
 * Pairs stay in their own storage key. The card states the mean
 * difference and says it is not a clinical study. A medicine record
 * is not changed, and the card has no tablet size.
 */
'use strict';
const { check, same, section, done, loadPage } = require('./harness.js');
const p = loadPage();

function open() {
  p.at(2026, 10, 3, 9, 0);
  p.person({ created: '2026-01-01', meds: [{ id: 'm1', name: 'Furosemide', dose: '40 mg', times: ['08:00'], sched: { type: 'daily', days: [], start: '2026-01-01' }, perDose: 1, supply: 10, created: '2026-01-01' }] });
  p.open([{ id: 'p1', name: 'Abebe' }], 'p1');
  p.run('localStorage.removeItem(BENCH_KEY)');
}
function add(cam, ox) {
  p.el('benchCam').value = String(cam);
  p.el('benchOx').value = String(ox);
  p.call('addBenchPair');
}

section('1. The screen is a panel the back button can close');
const html = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'www', 'index.html'), 'utf8');
check('benchPanel is in the panel list', /benchPanel/.test(html.match(/const PANELS=\[[^\]]+\]/)[0]));

section('2. Two people, then fifteen');
open();
p.call('openBench');
add(80, 78);
same('one pair: no difference yet', p.html('benchBody').indexOf('Add at least two people') >= 0, true);
add(80, 78);
const two = p.html('benchBody');
check('the mean of two equal pairs is 2', two.indexOf('Mean difference, camera minus oximeter: 2') >= 0);
check('it says this is not a clinical study', two.indexOf('not a clinical study') >= 0);
check('the card has no mg', two.indexOf('mg') < 0);
same('the medicine record still has the entered dose', p.get('S.meds[0].dose'), '40 mg');
same('the pairs are not inside the person record', p.get('JSON.stringify(S)').indexOf('"cam"') < 0, true);
for (let i = 0; i < 13; i++) add(80, 78);
const many = p.html('benchBody');
check('fifteen people: the count says 15', many.indexOf('15 people so far') >= 0);
same('a 21st pair is refused', (() => { add(80, 78); add(80, 78); add(80, 78); add(80, 78); add(80, 78); add(90, 70); return p.rec.toasts.pop(); })(), '20 people is the most this check holds.');

done();
