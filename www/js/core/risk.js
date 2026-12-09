/*
 * risk.js: a gentle reminder from the person's own log
 *
 * A small logistic model, trained on made-up logs (tools/train-risk.js).
 * It can remind the person that doses were often not marked, or that the
 * supply they entered may run low. It never reads a dose size, and it
 * never suggests one.
 *
 * Runs in the app (window.CC.risk) and in Node (npm test).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./calendar.js'), require('./doses.js'), require('./supply.js'), require('../risk-weights.js'));
  else (root.CC = root.CC || {}).risk = factory(root.CC.calendar, root.CC.doses, root.CC.supply, root.RiskWeights);
}(typeof self !== 'undefined' ? self : this, function (calendar, doses, supply, weights) {
  'use strict';
  const { addDays, todayKey } = calendar;
  const { tally } = doses;
  const { daysLeft, medDailyTabs, warfarinDailyTabs } = supply;

  const MIN_MARKS = 4;
  const SUPPLY_CAP = 30;

  function supplyDays(Sx) {
    let best = null;
    (Sx.meds || []).filter(m => !m.removed && typeof m.supply === 'number').forEach(m => {
      const left = daysLeft(m.supply, medDailyTabs(m));
      if (left != null && (best == null || left < best)) best = left;
    });
    if (Sx.warfarin && Sx.warfarin.enabled && typeof Sx.warfarin.supply === 'number') {
      const left = daysLeft(Sx.warfarin.supply, warfarinDailyTabs(Sx));
      if (left != null && (best == null || left < best)) best = left;
    }
    if (best == null) return SUPPLY_CAP;
    if (best < 0) return 0;
    if (best > SUPPLY_CAP) return SUPPLY_CAP;
    return best;
  }

  // null when the log is too short to say anything.
  function features(Sx, today) {
    const end = today || todayKey();
    const days = [];
    for (let i = 13; i >= 0; i--) days.push(addDays(end, -i));
    const t = tally(Sx, days);
    if (t.recorded < MIN_MARKS) return null;
    return [
      t.missed / t.recorded,
      t.notRec / t.recorded,
      supplyDays(Sx) / SUPPLY_CAP
    ];
  }

  function probability(x, w) {
    let s = w.bias;
    for (let i = 0; i < x.length; i++) s += w.weights[i] * (x[i] - w.mean[i]) / w.std[i];
    return 1 / (1 + Math.exp(-s));
  }

  // { kind, p } or null. kind picks a fixed sentence. No dose is attached.
  function remind(Sx, today) {
    const w = weights;
    if (!w || w.kind !== 'logistic' || !Array.isArray(w.weights)) return null;
    const x = features(Sx, today);
    if (!x) return null;
    const p = probability(x, w);
    if (p < (w.threshold == null ? 0.5 : w.threshold)) return null;
    const missed = x[0] >= 0.2 || x[1] >= 0.35;
    const low = x[2] * SUPPLY_CAP <= 7;
    const kind = missed && low ? 'both' : low ? 'supply' : missed ? 'missed' : 'mark';
    return { kind, p };
  }

  return { features, remind, probability, MIN_MARKS, SUPPLY_CAP };
}));
