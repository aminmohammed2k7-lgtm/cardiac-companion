/*
 * Saving a file on Android.
 *
 * A blob address does nothing inside the app's page, so a PDF or a backup
 * is written to the app cache and handed to the phone's share sheet.
 * Outside the app this does nothing, and the page downloads the file
 * the way a browser always has.
 *
 * The page calls Platform.files. It does not call the plugins itself.
 */
(function (w) {
  'use strict';
  var P = w.Platform = w.Platform || {};

  function safeName(filename) {
    var name = String(filename || 'cardiac-companion').replace(/[\\/]/g, '-');
    name = name.replace(/[^\w.\-\u1200-\u137F]+/g, '-');
    if (!name || name === '.' || name === '..') name = 'cardiac-companion';
    return name.slice(0, 80);
  }

  function bytesToBase64(bytes) {
    var bin = '';
    var step = 0x8000;
    for (var i = 0; i < bytes.length; i += step) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
    }
    return btoa(bin);
  }

  function blobToBase64(blob) {
    if (blob && typeof blob.arrayBuffer === 'function') {
      return blob.arrayBuffer().then(function (buf) {
        return bytesToBase64(new Uint8Array(buf));
      });
    }
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var s = String(reader.result || '');
        var cut = s.indexOf(',');
        resolve(cut >= 0 ? s.slice(cut + 1) : s);
      };
      reader.onerror = function () { reject(reader.error || new Error('unreadable')); };
      reader.readAsDataURL(blob);
    });
  }

  P.files = {
    inApp: function () {
      return !!(P.plugin('Filesystem') && P.plugin('Share'));
    },
    // 'shared', 'cancelled', or null when the sheet could not open.
    share: function (blob, filename, title) {
      if (!P.files.inApp()) return Promise.resolve(null);
      var name = safeName(filename);
      return blobToBase64(blob).then(function (data) {
        return P.plugin('Filesystem').writeFile({
          path: name,
          data: data,
          directory: 'CACHE'
        });
      }).then(function (written) {
        if (!written || !written.uri) return null;
        return P.plugin('Share').share({
          title: title || name,
          files: [written.uri],
          dialogTitle: title || name
        }).then(function () { return 'shared'; });
      }).catch(function (e) {
        var msg = (e && (e.message || e.errorMessage)) || '';
        if (/cancel/i.test(String(msg))) return 'cancelled';
        return null;
      });
    },
    // Plain words, such as the family update. Same results as share.
    // A browser has no Share plugin, so this returns null and the page
    // keeps its own copy or share.
    text: function (title, text) {
      var share = P.plugin('Share');
      if (!share || typeof share.share !== 'function') return Promise.resolve(null);
      return share.share({
        title: title || '',
        text: String(text == null ? '' : text),
        dialogTitle: title || ''
      }).then(function () { return 'shared'; }).catch(function (e) {
        var msg = (e && (e.message || e.errorMessage)) || '';
        if (/cancel/i.test(String(msg))) return 'cancelled';
        return null;
      });
    }
  };
})(typeof window !== 'undefined' ? window : this);
