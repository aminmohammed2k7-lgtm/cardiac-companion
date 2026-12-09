/*
 * The gentle reminder on the week page. Run with:
 *   node tests/page/risk.test.js
 *
 * A new record shows nothing. After enough missed marks, the fixed
 * sentence appears. That sentence has no tablet size in it.
 */
'use strict';
const { check, same, section, done, loadPage } = require('./harness.js');
const p = loadPage();

function open(over) {
  p.at(2026, 10, 3, 9, 0);
  p.person(Object.assign({ created: '2026-01-01' }, over || {}));
  p.open([{ id: 'p1', name: 'Abebe' }], 'p1');
}
function daysBack(n) {
  const out = [];
  for (let i = 1; i <= n; i++) out.push(p.get('addDays("2026-10-03", -' + i + ')'));
  return out;
}
function marked(days, status) {
  const dayPlan = {}, doseLog = {};
  days.forEach(d => {
    dayPlan[d] = ['m1@08:00'];
    doseLog[d] = { 'm1@08:00': { s: status } };
  });
  return { dayPlan, doseLog };
}
const med = supply => ({
  id: 'm1', name: 'Furosemide', dose: '40 mg', purpose: '',
  times: ['08:00'], sched: { type: 'daily', days: [], start: '2026-01-01' },
  perDose: 1, supply, created: '2026-01-01', removed: null, history: []
});

section('1. A new record stays quiet');
open({});
p.call('renderInsights');
const quiet = p.html('insightList');
check('no reminder line', quiet.indexOf('only a reminder') < 0);
check('the medicine dose is not invented here', quiet.indexOf('40 mg') < 0);

section('2. Missed marks show the fixed sentence');
open(Object.assign({ meds: [med(90)] }, marked(daysBack(10), 'missed')));
p.call('renderInsights');
const line = p.get('L("riskMissed")');
const html = p.html('insightList');
check('the missed reminder is on the page', html.indexOf(line) >= 0);
check('that sentence has no mg', line.indexOf('mg') < 0);
check('the entered 40 mg is not inside the reminder', line.indexOf('40') < 0);
same('a full supply with every dose marked stays quiet', (() => {
  open(Object.assign({ meds: [med(90)] }, marked(daysBack(10), 'taken')));
  p.call('renderInsights');
  return p.html('insightList').indexOf('only a reminder') < 0;
})(), true);

done();
