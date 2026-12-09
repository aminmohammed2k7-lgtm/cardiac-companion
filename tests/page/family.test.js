/*
 * Send to family. Run with: node tests/page/family.test.js
 *
 * On Android the words go to the share sheet. The words are the family
 * summary the page already builds. Nothing is uploaded by the app.
 */
'use strict';
const { same, section, done, loadPage } = require('./harness.js');

function person(p) {
  p.at(2026, 10, 21, 9, 0);
  p.person({
    meds: [{ id: 'fur', name: 'Furosemide', dose: '40 mg', times: ['08:00'], sched: { type: 'daily', days: [], start: '2026-01-01' }, perDose: 1, created: '2026-01-01', removed: null }]
  }, { id: 'p1' });
  p.open([{ id: 'p1', name: 'Abebe' }], 'p1');
}

section('1. Android opens the share sheet with the family update');
const p = loadPage();
person(p);
p.run(`__seen=null; Platform.files.text=function(title, text){ __seen={title, text}; return Promise.resolve('shared'); };`);
p.run('shareFamily()').then(() => {
  const seen = p.get('__seen');
  const want = p.get("blocksToText(summaryBlocks('family', sumRangeDates().from, sumRangeDates().to))");
  same('the title is the family update', seen.title, p.get('L("familyTitle")'));
  same('the words are the family summary, not a new one', seen.text, want);
  same('no toast, the sheet did the sending', p.rec.toasts, []);

  section('2. Closing the sheet is not a sent message');
  p.rec.toasts = [];
  p.run(`__seen=null; __clip='untouched'; Platform.files.text=function(){ return Promise.resolve('cancelled'); };`);
  p.run('shareFamily()').then(() => {
    same('nothing was copied', p.get('__clip'), 'untouched');
    same('no toast', p.rec.toasts, []);

    section('3. A browser still copies the same words');
    const q = loadPage();
    person(q);
    q.run(`Platform.files.text=function(){ return Promise.resolve(null); }; navigator.share=undefined; __clip=null; navigator.clipboard={ writeText(t){ __clip=t; return Promise.resolve(); } };`);
    q.run('shareFamily()').then(() => {
      same('the copy is the family summary', q.get('__clip'), q.get("blocksToText(summaryBlocks('family', sumRangeDates().from, sumRangeDates().to))"));
      same('the person is told it was copied', q.rec.toasts, [q.get('L("shareCopied")')]);
      done();
    }).catch(err => { console.error(err); process.exit(1); });
  }).catch(err => { console.error(err); process.exit(1); });
}).catch(err => { console.error(err); process.exit(1); });
