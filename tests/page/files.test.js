/*
 * Saving a PDF or a backup on Android. Run with: node tests/page/files.test.js
 *
 * Inside the app the file is written to the cache and the share sheet
 * opens. Closing the sheet does not pretend the file was kept. Without
 * the app, the browser download remains.
 */
'use strict';
const { check, same, section, done, loadPage } = require('./harness.js');
const p = loadPage();

function plugins(share) {
  p.run(`
    window.__files = [];
    window.__shared = null;
    window.__dl = null;
    window.Capacitor = { Plugins: {
      Filesystem: { writeFile: function (o) { window.__files.push(o); return Promise.resolve({ uri: 'file://cache/' + o.path }); } },
      Share: { share: ${share} }
    }};
  `);
}

(async () => {
  section('1. The Android app uses the share sheet');
  plugins('function (o) { window.__shared = o; return Promise.resolve(); }');
  const shared = await p.run(`shareOrDownload(new Blob(['hello'], {type:'application/pdf'}), 'cardiac-summary-x.pdf', 'Visit summary')`);
  same('the page reports that it was shared', shared, 'shared');
  const written = p.get('__files[0]');
  same('the file goes to the cache', written && written.directory, 'CACHE');
  same('the name is kept', written && written.path, 'cardiac-summary-x.pdf');
  same('the bytes are the file, not a web address', written && written.data, Buffer.from('hello').toString('base64'));
  same('the sheet receives that cache file', p.get('__shared.files'), ['file://cache/cardiac-summary-x.pdf']);

  section('2. Closing the sheet is not a saved file');
  plugins('function () { return Promise.reject(new Error("Share canceled")); }');
  const cancelled = await p.run(`shareOrDownload(new Blob(['{"a":1}'], {type:'application/json'}), 'backup.json', 'Back up')`);
  same('cancelled', cancelled, 'cancelled');
  same('no browser download was started', p.get('__dl'), null);

  section('3. A browser still downloads');
  p.run(`
    window.Capacitor = { Plugins: {} };
    window.__dl = null;
    document.createElement = function () {
      var a = { href:'', download:'', click: function () { window.__dl = this.download; }, remove: function () {} };
      return a;
    };
    document.body.appendChild = function () {};
    if (typeof URL === 'undefined') window.URL = {};
    URL.createObjectURL = function () { return 'blob:local'; };
    URL.revokeObjectURL = function () {};
  `);
  const downloaded = await p.run(`shareOrDownload(new Blob(['hello'], {type:'application/pdf'}), 'note.pdf', 'Visit summary')`);
  same('downloaded', downloaded, 'downloaded');
  same('the browser is asked to keep note.pdf', p.get('__dl'), 'note.pdf');

  done();
})().catch(err => {
  console.error(err);
  process.exit(1);
});
