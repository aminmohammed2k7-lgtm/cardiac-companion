/*
 * Camera pulse against a pulse oximeter. Run with:
 *   node tests/core/bench.test.js
 *
 * Mean difference and the agreement band. No dose is involved.
 */
'use strict';
const { check, same, section, done, core } = require('./harness.js');
const B = core('bench');

const fill = (n, cam, ox) => {
  let list = [];
  for (let i = 0; i < n; i++) {
    const r = B.add(list, cam, ox);
    list = r.list;
  }
  return list;
};

section('1. What can be entered');
same('19 and 251 are refused', B.add([], 19, 80).reason, 'range');
same('a fraction is refused', B.add([], 72.4, 70).ok, false);
same('20 and 250 are kept', B.add([], 20, 250).list, [{ cam: 20, ox: 250 }]);
const full = fill(20, 70, 72);
same('the 21st person is refused', B.add(full, 70, 72).reason, 'full');
same('removing one makes room again', B.add(B.removeAt(full, 0), 71, 72).list.length, 20);

section('2. The difference card');
same('one pair: no card yet', B.agreement([{ cam: 80, ox: 78 }]), null);
const three = [{ cam: 81, ox: 80 }, { cam: 82, ox: 80 }, { cam: 83, ox: 80 }];
same('three pairs: mean 2, band about 0 to 4, not enough people', B.agreement(three),
  { n: 3, mean: 2, sd: 1, low: 0, high: 4, ready: false });
const fifteen = fill(15, 80, 78);
same('fifteen equal pairs: mean 2, band is that same 2, ready', B.agreement(fifteen),
  { n: 15, mean: 2, sd: 0, low: 2, high: 2, ready: true });
check('the card has no dose field', !('dose' in (B.agreement(fifteen) || {})));

done();
