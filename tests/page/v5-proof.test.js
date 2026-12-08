/*
 * Version 5 proof pack: the "What is new" page, and one tap that reloads
 * the made-up sample. A real record must not change.
 * Run with: node tests/page/v5-proof.test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { check, same, section, done, loadPage } = require('./harness.js');

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'www', 'index.html'), 'utf8');

section('1. The page is in the markup');
check('the sample banner has a reload button', /onclick="resetDemo\(\)"[^>]*data-t="demoResetBtn"/.test(html));
check('settings opens the version 5 page', /onclick="openWhatsNew\(\)"/.test(html) && /id="whatsNewPanel"/.test(html));
check('the back button can close that page', /whatsNewPanel/.test(html.match(/const PANELS=\[[^\]]+\]/)[0]));

const p = loadPage();
p.at(2026, 10, 21, 9, 0);

section('2. Reload sample puts the made-up record back');
p.person({ clinicalInfo: 'REAL-MARKER', meds: [{ id: 'm1', name: 'Aspirin', dose: '75 mg', purpose: '', times: ['08:00'], sched: { type: 'daily', days: [], start: '2026-01-01' }, perDose: 1, supply: 10, created: '2026-01-01', removed: null, history: [] }] }, { id: 'p1' });
p.open([{ id: 'p1', name: 'Abebe' }], 'p1');
const realBefore = p.get('localStorage.getItem("cc-state-v3:p1")');
p.call('startDemo');
p.run('S.clinicalInfo = "EDITED SAMPLE"; S.notes = []; save();');
same('the edit is on the sample', p.get('S.clinicalInfo'), 'EDITED SAMPLE');
same('reload returns true', p.call('resetDemo'), true);
check('the sample text is back', p.get('S.clinicalInfo').indexOf('SAMPLE RECORD') === 0);
check('today\'s warfarin is unmarked again, as the sample builds it', p.get('!(S.doseLog[todayKey()] && S.doseLog[todayKey()].W)'));
same('the real record was not written', p.get('localStorage.getItem("cc-state-v3:p1")'), realBefore);
same('still on the sample profile', p.get('profiles.active'), 'demo');
same('a toast says the sample was reloaded', p.rec.toasts[p.rec.toasts.length - 1], 'Sample record reloaded');

section('3. Reload refuses a real record');
p.call('exitDemo');
const again = p.get('localStorage.getItem("cc-state-v3:p1")');
same('reload on a real record does nothing', p.call('resetDemo'), false);
same('the real record is still itself', p.get('localStorage.getItem("cc-state-v3:p1")'), again);
check('no sample key was created', p.get('localStorage.getItem("cc-state-v3:demo")') == null);

section('4. The version 5 page lists what it claims, in each language');
p.call('startDemo');
for (const lang of ['en', 'am', 'or']) {
  p.lang(lang);
  p.call('openWhatsNew');
  const body = p.html('whatsNewBody');
  const intro = p.get('L("whatsNewIntro")');
  check(lang + ': the introduction is on the page', body.indexOf(intro) >= 0);
  for (const key of p.get('WHATS_NEW_KEYS')) {
    const listed = p.run('$("whatsNewBody").innerHTML.indexOf(esc(L(' + JSON.stringify(key) + '))) >= 0');
    check(lang + ': ' + key + ' is listed', listed === true);
  }
}
same('the page is open', p.get("$('whatsNewPanel').hidden"), false);

done();
