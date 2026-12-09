/*
 * Alarms for when the app is closed. Run with: node tests/core/alarms.test.js
 *
 * The list is times only. A dose the doctor wrote must not appear in it.
 */
'use strict';
const { same, check, section, done, core, at } = require('./harness.js');
const A = core('alarms');

function state() {
  return {
    meds: [{
      id: 'fur', name: 'Furosemide', dose: '40 mg', times: ['08:00'],
      sched: { type: 'daily', days: [], start: '2026-01-01' }, removed: null
    }],
    warfarin: { enabled: true, doses: [5, 5, 2.5, 5, 5, 2.5, 5], time: '18:00', strength: 5 },
    injection: { enabled: true, interval: 28, lastDate: '2026-09-25', order: 'Benzathine penicillin G 1.2 million units into the muscle every 28 days' }
  };
}

section('1. Medicines and warfarin, with no dose in the list');
at(2026, 10, 21, 7, 0);
{
  const items = A.plan(state(), { today: '2026-10-21', nowMin: 7 * 60, days: 2, warfarinName: 'Warfarin' });
  const doses = items.filter(x => x.kind === 'dose');
  same('two days, morning medicine and evening warfarin', doses.map(x => x.at + ' ' + x.names.join('+')), [
    '2026-10-21T08:00 Furosemide',
    '2026-10-21T18:00 Warfarin',
    '2026-10-22T08:00 Furosemide',
    '2026-10-22T18:00 Warfarin'
  ]);
  const text = JSON.stringify(items);
  check('the written doses are not in the alarm', !/40 mg|2\.5|1\.2 million|million units/.test(text), text);
  check('warfarin is named, not measured', doses.some(x => x.names.indexOf('Warfarin') >= 0) && !/"5"/.test(text));
}

section('2. A time that has already passed today is not set again');
{
  const items = A.plan(state(), { today: '2026-10-21', nowMin: 12 * 60, days: 1, warfarinName: 'Warfarin' });
  same('after noon, only the evening warfarin remains today', items.filter(x => x.kind === 'dose').map(x => x.at), ['2026-10-21T18:00']);
}

section('3. The penicillin date, still with no dose');
{
  // last 25 Sep + 28 days = 23 Oct, two days after the 21st
  const items = A.plan(state(), { today: '2026-10-21', nowMin: 10 * 60, days: 1, warfarinName: 'Warfarin' });
  const inj = items.filter(x => x.kind === 'inj');
  same('one alarm on the due morning', inj.map(x => [x.at, x.overdue]), [['2026-10-23T09:00', false]]);
  check('the order is not copied into the alarm', !JSON.stringify(inj).includes('1.2'));
  const late = A.plan({
    meds: [], warfarin: { enabled: false, doses: [] },
    injection: { enabled: true, interval: 28, lastDate: '2026-08-01', order: '1.2 million units' }
  }, { today: '2026-10-21', nowMin: 8 * 60, days: 1 });
  same('overdue: one alarm tomorrow morning, and the order is still left out', [late[0].at, late[0].overdue, JSON.stringify(late).includes('million')], ['2026-10-22T09:00', true, false]);
}

section('4. The same tag keeps the same id');
same('stable id', A.id('p1|dose|2026-10-21T08:00'), A.id('p1|dose|2026-10-21T08:00'));
check('a different tag is a different id', A.id('p1|dose|2026-10-21T08:00') !== A.id('p1|inj|2026-10-23T09:00'));
check('ids stay in the range the phone accepts', A.id('anything') >= 1000 && A.id('anything') < 901000);

done();
