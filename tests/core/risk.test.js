/*
 * Gentle reminder from the person's own log. Run with:
 *   node tests/core/risk.test.js
 *
 * The model was trained on made-up logs only (tools/train-risk.js).
 * A short log says nothing. Many missed marks, or a supply the person
 * entered that is nearly gone, can show a reminder. The reminder never
 * carries a dose.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { check, same, section, done, core, at } = require('./harness.js');
const R = core('risk');
const C = core('calendar');

at(2026, 10, 3, 9, 0);
const TODAY = '2026-10-03';

function med(over) {
  return Object.assign({
    id: 'm1', name: 'Med', times: ['08:00'],
    sched: { type: 'daily', days: [], start: '2026-01-01' },
    perDose: 1, created: '2026-01-01', removed: null
  }, over || {});
}
function rec(over) {
  return Object.assign({
    meds: [], dayPlan: {}, doseLog: {}, legacyAdherence: {},
    warfarin: { enabled: false, doses: [null, null, null, null, null, null, null], time: '18:00', supply: null, strength: null }
  }, over || {});
}
function marked(days, status) {
  const dayPlan = {}, doseLog = {};
  days.forEach(d => {
    dayPlan[d] = ['m1@08:00'];
    doseLog[d] = { 'm1@08:00': { s: status } };
  });
  return { dayPlan, doseLog };
}
const past = [];
for (let i = 1; i <= 10; i++) past.push(C.addDays(TODAY, -i));

section('1. A short log says nothing');
same('three marked days: no reminder', R.remind(rec(Object.assign({ meds: [med()] }, marked(past.slice(0, 3), 'missed'))), TODAY), null);
same('nothing recorded: no reminder', R.remind(rec({ meds: [med({ supply: 3 })] }), TODAY), null);

section('2. Missed marks, never a dose');
const missed = R.remind(rec(Object.assign({ meds: [med({ supply: 90 })] }, marked(past, 'missed'))), TODAY);
same('many missed marks: kind missed', missed && missed.kind, 'missed');
same('the reminder has no dose field', missed && Object.keys(missed).sort(), ['kind', 'p']);
check('the score is only a number past the line', !!(missed && typeof missed.p === 'number' && missed.p >= 0.35 && missed.p <= 1));

section('3. A steady log with plenty left stays quiet');
same('taken each day, 90 tablets: no reminder',
  R.remind(rec(Object.assign({ meds: [med({ supply: 90 })] }, marked(past, 'taken'))), TODAY), null);

section('4. A low supply the person entered');
const low = R.remind(rec(Object.assign({ meds: [med({ supply: 3 })] }, marked(past, 'taken'))), TODAY);
same('taken each day, 3 tablets: kind supply', low && low.kind, 'supply');

section('5. The two weight files stay small and offline');
const root = path.join(__dirname, '..', '..');
const riskBytes = fs.statSync(path.join(root, 'www/js/risk-weights.js')).size;
const pulseBytes = fs.statSync(path.join(root, 'www/pulse-quality-weights.js')).size;
check('both weight files together are under 25 KB', riskBytes + pulseBytes < 25000, (riskBytes + pulseBytes) + ' bytes');
const weightsText = fs.readFileSync(path.join(root, 'www/js/risk-weights.js'), 'utf8');
check('the weights file names no web address', !/https?:/.test(weightsText) && !/\bfetch\(/.test(weightsText));
const strings = fs.readFileSync(path.join(root, 'www/js/strings.js'), 'utf8');
['riskMissed', 'riskSupply', 'riskBoth', 'riskMark'].forEach(key => {
  const m = strings.match(new RegExp(key + ':"([^"]*)"'));
  check(key + ' says no tablet size', !!(m && m[1].indexOf('mg') < 0 && !/\d/.test(m[1])), m && m[1]);
});

section('6. The shipped weights still match the training probes');
const w = require(path.join(root, 'www/js/risk-weights.js'));
[
  ['safe', [0, 0, 1], false],
  ['missed a little', [0.1, 0, 1], false],
  ['missed half', [0.5, 0, 1], true],
  ['some unmarked', [0, 0.2, 1], false],
  ['half unmarked', [0, 0.5, 1], true],
  ['supply 3 days', [0, 0, 3 / 30], true],
  ['supply 7 days', [0, 0, 7 / 30], true],
  ['supply 20 days', [0, 0, 20 / 30], false]
].forEach(row => {
  same(row[0], R.probability(row[1], w) >= w.threshold, row[2]);
});

done();
