/*
 * Android reminders that ring when the app is closed.
 * Uses @capacitor/local-notifications. Outside the app every call does
 * nothing, and the page keeps using the browser's own notifications.
 *
 * A reminder never carries a dose. The page builds the words.
 */
(function (w) {
  'use strict';
  var P = w.Platform = w.Platform || {};

  function toNative(note) {
    return {
      id: note.id,
      title: note.title,
      body: note.body,
      channelId: note.channel || 'meds',
      smallIcon: 'ic_stat_heartbeat',
      schedule: { at: new Date(note.at), allowWhileIdle: true },
      extra: { tag: 'cc' }
    };
  }

  P.notify = {
    // True only inside the Android app, where the plugin is installed.
    inApp: function () {
      return !!P.plugin('LocalNotifications');
    },
    request: function () {
      return P.call('LocalNotifications', 'requestPermissions');
    },
    // Replace every pending reminder with this list. Passing [] clears them.
    replace: function (notes) {
      if (!P.notify.inApp()) return Promise.resolve(null);
      var list = notes || [];
      return P.call('LocalNotifications', 'createChannel', {
        id: 'meds', name: 'Medicine reminders', description: 'Times you entered for medicines and warfarin', importance: 5, visibility: 1
      }).then(function () {
        return P.call('LocalNotifications', 'createChannel', {
          id: 'upcoming', name: 'Coming up', description: 'The penicillin date you entered', importance: 3, visibility: 1
        });
      }).then(function () {
        return P.call('LocalNotifications', 'getPending');
      }).then(function (pending) {
        var old = pending && pending.notifications ? pending.notifications : [];
        if (!old.length) return null;
        return P.call('LocalNotifications', 'cancel', { notifications: old.map(function (n) { return { id: n.id }; }) });
      }).then(function () {
        if (!list.length) return [];
        return P.call('LocalNotifications', 'schedule', { notifications: list.map(toNative) }).then(function () { return list; });
      });
    },
    // One extra reminder, without clearing the others. Used for the test.
    ping: function (note) {
      if (!P.notify.inApp()) return Promise.resolve(null);
      return P.call('LocalNotifications', 'schedule', { notifications: [toNative(note)] });
    }
  };
})(window);
