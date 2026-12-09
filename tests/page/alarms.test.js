/*
 * The closed-app alarm list the page builds. Run with:
 *   node tests/page/alarms.test.js
 *
 * Outside Android nothing is scheduled. The list itself must not carry a dose.
 */
'use strict';
const { check, same, section, done, loadPage } = require('./harness.js');

const p = loadPage();
p.at(2026, 10, 21, 7, 0);
p.person({
  meds: [{ id: 'fur', name: 'Furosemide', dose: '40 mg', times: ['08:00'], sched: { type: 'daily', days: [], start: '2026-01-01' }, perDose: 1, created: '2026-01-01', removed: null }],
  warfarin: { enabled: true, doses: [5, 5, 2.5, 5, 5, 2.5, 5], strength: 5, time: '18:00' },
  injection: { enabled: true, interval: 28, lastDate: '2026-09-25', order: 'Benzathine penicillin G 1.2 million units into the muscle every 28 days' },
  settings: { calNames: true, lowDays: 14, clock: 'both' }
}, { id: 'p1' });
p.open([{ id: 'p1', name: 'Abebe' }], 'p1');

section('1. The list has times, not doses');
const notes = p.call('nativeAlarmNotes');
check('there is a morning medicine, evening warfarin and the injection morning', notes.length >= 3, String(notes.length));
const text = JSON.stringify(notes);
check('no dose and no order in the words', !/40 mg|2\.5|1\.2|million/.test(text), text);
check('warfarin is named', notes.some(n => /Warfarin/.test(n.title + n.body)));
check('the injection is named', notes.some(n => n.channel === 'upcoming'));
same('outside the Android app, nothing is sent', p.call('syncNativeAlarms'), undefined);
const beforeDemo = notes.length;
p.call('startDemo');
const withSample = p.call('nativeAlarmNotes');
same('the made-up sample adds no alarm of its own', withSample.length, beforeDemo);
check('no sample name in an alarm', !/Hana|SAMPLE/.test(JSON.stringify(withSample)));

done();
