/*
 * bench.js: camera pulse compared with a pulse oximeter
 *
 * The numbers are typed in by hand, for 15 to 20 people. This file only
 * does the arithmetic: mean difference, and the band most differences
 * fall in (mean plus or minus 1.96 standard deviations). It does not
 * read a dose, and it does not say a reading is good or bad.
 *
 * Runs in the app (window.CC.bench) and in Node (npm test).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./checks.js'));
  else (root.CC = root.CC || {}).bench = factory(root.CC.checks);
}(typeof self !== 'undefined' ? self : this, function (checks) {
  'use strict';
  const MIN_N = 15;
  const MAX_N = 20;
  const LO = checks.VITAL_LIMITS.pulse.min;
  const HI = checks.VITAL_LIMITS.pulse.max;

  function whole(n) {
    return typeof n === 'number' && n === Math.round(n) && n >= LO && n <= HI;
  }

  function add(list, cam, ox) {
    const cur = Array.isArray(list) ? list.slice() : [];
    if (cur.length >= MAX_N) return { ok: false, reason: 'full', list: cur };
    if (!whole(cam) || !whole(ox)) return { ok: false, reason: 'range', list: cur };
    cur.push({ cam: cam, ox: ox });
    return { ok: true, list: cur };
  }

  function removeAt(list, index) {
    const cur = Array.isArray(list) ? list.slice() : [];
    if (index < 0 || index >= cur.length) return cur;
    cur.splice(index, 1);
    return cur;
  }

  function round1(v) { return Math.round(v * 10) / 10; }

  // null until two pairs exist. ready is true once 15 people are entered.
  function agreement(list) {
    const rows = Array.isArray(list) ? list : [];
    const n = rows.length;
    if (n < 2) return null;
    const diffs = rows.map(p => p.cam - p.ox);
    const mean = diffs.reduce((a, b) => a + b, 0) / n;
    let spread = 0;
    diffs.forEach(d => { spread += (d - mean) * (d - mean); });
    const sd = Math.sqrt(spread / (n - 1));
    return {
      n: n,
      mean: round1(mean),
      sd: round1(sd),
      low: round1(mean - 1.96 * sd),
      high: round1(mean + 1.96 * sd),
      ready: n >= MIN_N
    };
  }

  return { add, removeAt, agreement, MIN_N, MAX_N, LO, HI };
}));
