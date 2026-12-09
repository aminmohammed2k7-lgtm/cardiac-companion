/*
 * alarms.js: which alarms to hand to the phone, for one person
 *
 * The phone rings these even when the app is closed. This file only lists
 * the times. It never includes a dose, a tablet count, or the nurse's
 * order. index.html puts the words on them, and js/platform/notify.js
 * gives them to Android.
 *
 * Runs in the app (window.CC.alarms) and in Node (npm test).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./calendar.js'), require('./doses.js'));
  else (root.CC = root.CC || {}).alarms = factory(root.CC.calendar, root.CC.doses);
}(typeof self !== 'undefined' ? self : this, function (calendar, doses) {
  'use strict';
  const { addDays, daysBetween, isDateKey, toMin } = calendar;
  const { computePlan, keyInfo } = doses;

  const MAX_ITEMS = 48;
  const INJ_HORIZON = 60;
  const INJ_TIME = '09:00';

  // A stable number for one alarm. The same tag always gets the same id,
  // so replacing the list updates that alarm instead of adding a second.
  function id(tag) {
    let h = 2166136261;
    const s = String(tag);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) % 900000 + 1000;
  }

  // opt: { today, nowMin, days, warfarinName }
  // Returns { kind, day, time, at, n, names, overdue } with no dose in it.
  function plan(Sx, opt) {
    const o = opt || {};
    if (!Sx || !isDateKey(o.today)) return [];
    const today = o.today;
    const nowMin = typeof o.nowMin === 'number' ? o.nowMin : -1;
    const span = o.days > 0 ? o.days : 7;
    const warfarinName = o.warfarinName || 'Warfarin';
    const state = {
      meds: Sx.meds || [],
      warfarin: Sx.warfarin || { enabled: false, doses: [null, null, null, null, null, null, null], time: '18:00' }
    };
    if (!state.warfarin.doses) state.warfarin.doses = [null, null, null, null, null, null, null];
    const items = [];
    for (let i = 0; i < span; i++) {
      const day = addDays(today, i);
      let keys = [];
      try { keys = computePlan(state, day); } catch (e) { keys = []; }
      const byTime = {};
      keys.forEach(function (key) {
        const info = keyInfo(state, key);
        const m = toMin(info && info.time);
        if (m == null) return;
        if (i === 0 && m <= nowMin) return;
        const slot = byTime[info.time] || (byTime[info.time] = { n: 0, names: [] });
        slot.n++;
        if (key === 'W') slot.names.push(warfarinName);
        else if (info.med && info.med.name) slot.names.push(String(info.med.name));
      });
      Object.keys(byTime).sort().forEach(function (tm) {
        items.push({ kind: 'dose', day: day, time: tm, at: day + 'T' + tm, n: byTime[tm].n, names: byTime[tm].names });
      });
    }
    const inj = Sx.injection;
    if (inj && inj.enabled && isDateKey(inj.lastDate) && inj.interval > 0) {
      const due = addDays(inj.lastDate, inj.interval);
      const when = due < today ? addDays(today, 1) : due;
      const injMin = toMin(INJ_TIME);
      if (daysBetween(today, when) <= INJ_HORIZON && !(when === today && injMin <= nowMin)) {
        items.push({ kind: 'inj', day: when, time: INJ_TIME, at: when + 'T' + INJ_TIME, n: 1, names: [], overdue: due < today });
      }
    }
    return items.slice(0, MAX_ITEMS);
  }

  return { plan: plan, id: id, MAX_ITEMS: MAX_ITEMS };
}));
