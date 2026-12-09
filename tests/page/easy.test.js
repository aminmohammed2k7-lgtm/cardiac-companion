/*
 * Picture mode. Run with: node tests/page/easy.test.js
 *
 * Off by default, so the usual Today page stays. When it is on, Today
 * is big taps. The dose on screen is the one already saved.
 */
'use strict';
const { check, same, section, done, loadPage } = require('./harness.js');
const p = loadPage();

function open() {
  p.at(2026, 10, 3, 9, 0);
  p.person({
    created: '2026-09-01',
    meds: [{ id: 'm1', name: 'Furosemide', dose: '40 mg', times: ['08:00'], sched: { type: 'daily', days: [], start: '2026-09-01' }, perDose: 1, supply: 30, created: '2026-09-01' }],
    warfarin: { enabled: true, doses: [5, 5, 5, 5, 5, 5, 5], strength: 5, time: '18:00', target: { lo: 2, hi: 3 } },
    planDay: '2026-10-03',
    dayPlan: { '2026-10-03': ['m1@08:00', 'W'] }
  });
  p.open([{ id: 'p1', name: 'Abebe' }], 'p1');
  p.run('ensurePlans(S)');
}

section('1. Off until it is turned on');
open();
p.call('renderEasy');
same('the picture page is hidden', p.get("$('easyToday').hidden"), true);
same('the usual Today page is showing', p.get("$('todayDetail').hidden"), false);
check('picture mode is not on', p.get('G.easyMode') !== true);

section('2. One tap, and the saved dose');
p.call('setEasyMode', true);
const html = p.html('easyToday');
check('the medicine name is there', html.indexOf('Furosemide') >= 0);
check('the saved warfarin number is there', html.indexOf('>5<') >= 0);
check('taken is one tap', html.indexOf('data-act="take"') >= 0);
check('the taken button still has words for a screen reader', html.indexOf('aria-label="Taken"') >= 0);
same('the usual page is hidden', p.get("$('todayDetail').hidden"), true);
p.call('markDose', 'm1@08:00', 'taken');
same('the dose text was not changed', p.get('S.meds[0].dose'), '40 mg');
same('the tap is marked taken', p.get('S.doseLog["2026-10-03"]["m1@08:00"].s'), 'taken');
p.call('setEasyMode', false);
same('turning it off brings the usual page back', p.get("$('todayDetail').hidden"), false);

done();
