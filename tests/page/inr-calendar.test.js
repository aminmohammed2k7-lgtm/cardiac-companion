/*
 * Time in range, drawn once more on the Ethiopian calendar.
 * Run with: node tests/page/inr-calendar.test.js
 *
 * The bar repeats the percent already on the page. It is not a new result
 * and it does not suggest a dose.
 */
'use strict';
const { check, same, section, done, loadPage } = require('./harness.js');
const p = loadPage();

const W = { enabled: true, doses: [5, 5, 5, 5, 5, 5, 5], strength: 5, time: '18:00', target: { lo: 2, hi: 3 } };

function open(log) {
  p.at(2026, 10, 3, 9, 0);
  p.person({
    created: '2026-01-01',
    warfarin: W,
    inrLog: log.map(([date, value], i) => ({ id: 'r' + i, date, value }))
  });
  p.open([{ id: 'p1', name: 'Abebe' }], 'p1');
  p.call('renderWarfarinSetup');
}

section('1. The bar repeats the same percent');
open([['2026-09-01', 2.5], ['2026-09-11', 2.5]]);
const body = p.html('warfarinSetupBody');
const stat = (/Time in target range: <b>(\d+)%<\/b>/.exec(body) || [])[1];
const bar = (/same time in range, (\d+)%/.exec(body) || [])[1];
same('the bar percent is the line percent', bar, stat);
check('that percent is 100 for two results inside the range', stat === '100');
check('an Ethiopian month is named', /Meskerem|Tikimt|Hidar|Nehase|Pagume/.test(body));
check('it says this is not a new result', body.indexOf('not a new result') >= 0);
check('the bar does not mention mg', body.indexOf('ttr-chart') >= 0 && (body.split('ttr-chart')[1] || '').indexOf('mg') < 0);

section('2. No target, no bar');
open([]);
p.run('S.warfarin.target={lo:null,hi:null}');
p.call('renderWarfarinSetup');
same('without a target there is no bar', p.html('warfarinSetupBody').indexOf('ttr-chart') < 0, true);

done();
