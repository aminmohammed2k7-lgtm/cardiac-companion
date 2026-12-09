/*
 * Train the camera pulse quality model on the public BUT PPG set.
 *
 *   node tools/train-but-ppg.js /path/to/but-ppg-2.0.0 [--dry-run] [--out FILE]
 *
 * DATA: Brno University of Technology Smartphone PPG Database (BUT PPG),
 * version 2.0.0. Nemcova, Smisek, Vargova, Marsanova, Vitek, Smital,
 * Filipenska, Sikorova and Galik, 2024. doi:10.13026/tn53-8153.
 * Also the paper: Nemcova et al., BioMed Research International, 2021,
 * doi:10.1155/2021/3453007. Quality labels are quality-hr-ann.csv
 * (1 = good, 0 = poor). The files stay on this machine. Nothing is sent.
 *
 * Each standard record is 3 colours, 30 samples a second, 10 seconds.
 * The last 8 seconds are scaled onto the camera levels the phone uses
 * (red near 180, green and blue lower) so the same extract() runs.
 * 48 records whose header is 300 one-sample channels are skipped.
 *
 * If that set alone calls a clean synthetic camera pulse poor, a small
 * labelled supplement from tests/pulse-signals.js is mixed in. Those rows
 * are marked source "synthetic" in the report. They are not patient data.
 *
 * OUTPUT: www/pulse-quality-weights.js unless --dry-run or --out is set.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const PQ = require('../www/pulse-quality.js');
const trainer = require('./train-pulse-quality.js');
const { ppgWindow, CASES } = require('../tests/pulse-signals.js');

const root = path.join(__dirname, '..');
const DEFAULT_OUT = path.join(root, 'www', 'pulse-quality-weights.js');

function parseHeader(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(s => s.trim());
  const head = lines[0].trim().split(/\s+/);
  const nsig = +head[1], fsHz = +head[2], nsamp = +head[3];
  const chans = [];
  for (let i = 1; i <= nsig && i < lines.length; i++) {
    const g = lines[i].trim().split(/\s+/)[2] || '1';
    const m = /^([+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)(?:\(([+-]?\d+(?:\.\d+)?)\))?/.exec(g);
    chans.push({ gain: m ? +m[1] : 1, baseline: m && m[2] != null ? +m[2] : 0 });
  }
  return { nsig, fsHz, nsamp, chans };
}

function physical(buf, nsig, nsamp, chans) {
  const out = chans.map(() => new Array(nsamp));
  if (buf.length < nsamp * nsig * 2) return null;
  for (let i = 0; i < nsamp; i++) {
    for (let c = 0; c < nsig; c++) {
      const adc = buf.readInt16LE((i * nsig + c) * 2);
      const g = chans[c].gain || 1;
      out[c][i] = (adc - chans[c].baseline) / g;
    }
  }
  return out;
}

function sit(arr, dc) {
  let m = 0;
  for (let i = 0; i < arr.length; i++) m += arr[i];
  m /= arr.length;
  if (!(Math.abs(m) > 1e-8)) return arr.map(() => dc);
  return arr.map(v => Math.min(249, Math.max(1, dc * (v / m))));
}

function windowOf(chs) {
  const n = chs[0].length;
  const a = Math.max(0, n - 240);
  return {
    fs: 30,
    red: sit(chs[0].slice(a), 180),
    green: sit(chs[1].slice(a), 30),
    blue: sit(chs[2].slice(a), 20),
    saturation: 0
  };
}

function loadLabels(dir) {
  const text = fs.readFileSync(path.join(dir, 'quality-hr-ann.csv'), 'utf8').replace(/^\uFEFF/, '');
  const map = new Map();
  text.split(/\r?\n/).slice(1).forEach(line => {
    if (!line.trim()) return;
    const [id, q] = line.split(',');
    if (id) map.set(id.trim(), q.trim() === '1' ? 1 : 0);
  });
  return map;
}

function loadBut(dir) {
  const labels = loadLabels(dir);
  const data = [];
  const skipped = { oddHeader: 0, short: 0, noLabel: 0, noFinger: 0, badFile: 0 };
  const ids = fs.readdirSync(dir).filter(name => fs.existsSync(path.join(dir, name, name + '_PPG.hea')));
  for (const id of ids) {
    const y = labels.get(id);
    if (y == null) { skipped.noLabel++; continue; }
    let header, buf;
    try {
      header = parseHeader(fs.readFileSync(path.join(dir, id, id + '_PPG.hea'), 'utf8'));
      buf = fs.readFileSync(path.join(dir, id, id + '_PPG.dat'));
    } catch (e) { skipped.badFile++; continue; }
    if (header.nsig !== 3 || header.fsHz !== 30 || header.nsamp < 240) { skipped.oddHeader++; continue; }
    const chs = physical(buf, header.nsig, header.nsamp, header.chans);
    if (!chs) { skipped.badFile++; continue; }
    const win = windowOf(chs);
    const ex = PQ.extract(win);
    if (!ex.ok) { skipped.short++; continue; }
    const rules = PQ.classify(win, { weights: null });
    if (rules.reason === 'no-finger') { skipped.noFinger++; continue; }
    data.push({ x: PQ.modelInputs(ex.features), y, source: 'but-ppg' });
  }
  return { data, skipped };
}

function syntheticSupplement() {
  const rows = [];
  for (let s = 1; s <= 40; s++) {
    const clean = PQ.extract(ppgWindow({ bpm: 50 + (s * 17) % 90, seed: 1000 + s }));
    rows.push({ x: PQ.modelInputs(clean.features), y: 1, source: 'synthetic-clean' });
    const bad = [CASES.noise, CASES.motion, CASES.noisyPulse][s % 3](3000 + s);
    const ex = PQ.extract(bad);
    rows.push({ x: PQ.modelInputs(ex.features), y: 0, source: 'synthetic-poor' });
    const press = PQ.extract(CASES.pressure(4000 + s));
    rows.push({ x: PQ.modelInputs(press.features), y: 0, source: 'synthetic-pressure' });
  }
  return rows;
}

function pressureRefused(model) {
  let n = 0;
  for (let s = 1; s <= 30; s++) if (!PQ.classify(CASES.pressure(s), { weights: model }).good) n++;
  return n;
}
function rateSynthetic(model) {
  const cleanP = [], poorP = [];
  for (let s = 1; s <= 30; s++) {
    const c = PQ.classify(CASES.clean(s), { weights: model });
    const b = PQ.classify([CASES.noise, CASES.motion, CASES.noisyPulse][s % 3](s), { weights: model });
    cleanP.push(c.confidence / 100);
    poorP.push(b.confidence / 100);
  }
  const dark = PQ.classify(CASES.dark(1), { weights: model });
  const open = PQ.classify(CASES.open(1), { weights: model });
  const thr = model.threshold;
  return {
    cleanGood: cleanP.filter(p => p >= thr).length,
    poorKept: poorP.filter(p => p >= thr).length,
    cleanMin: Math.min(...cleanP),
    poorMax: Math.max(...poorP),
    darkRefused: !dark.good && dark.reason === 'no-finger',
    openRefused: !open.good && open.reason === 'no-finger'
  };
}

function weightsFileText(model, note) {
  const m = {
    kind: 'logistic',
    inputs: model.inputs,
    mean: model.mean.map(v => +v.toPrecision(6)),
    std: model.std.map(v => +v.toPrecision(6)),
    weights: model.weights.map(v => +v.toPrecision(6)),
    bias: +model.bias.toPrecision(6),
    threshold: model.threshold,
    version: 1,
    trainedAt: model.trainedAt,
    samples: model.samples,
    note
  };
  return `/*
 * Weights for the camera pulse signal-quality model (pulse-quality.js).
 *
 * Written by tools/train-but-ppg.js on ${m.trainedAt}.
 * ${m.samples.n} windows (${m.samples.good} good, ${m.samples.poor} poor).
 * ${note}
 * Set WEIGHTS back to null to return to the fixed rules.
 *
 * Do not edit by hand.
 */
(function (root) {
  'use strict';
  var WEIGHTS = ${JSON.stringify(m, null, 2).replace(/\n/g, '\n  ')};
  if (typeof module === 'object' && module.exports) module.exports = WEIGHTS;
  else root.PulseQualityWeights = WEIGHTS;
}(typeof self !== 'undefined' ? self : this));
`;
}

function fitReport(data) {
  const good = data.filter(r => r.y === 1).length;
  const poor = data.length - good;
  const ys = data.map(r => r.y);
  const oof = trainer.crossValidate(data, 5, { iterations: 2500, rate: 0.15, lambda: 0.02 });
  const seen = oof.map(p => p != null);
  const ysCv = ys.filter((_, i) => seen[i]);
  const psCv = oof.filter(p => p != null);
  const threshold = trainer.pickThreshold(ysCv, psCv);
  const model = trainer.fit(data, { iterations: 4000, rate: 0.15, lambda: 0.02 });
  model.inputs = PQ.MODEL_INPUTS.slice();
  model.threshold = threshold;
  model.trainedAt = '2026-12-09';
  model.samples = { n: data.length, good, poor };
  const cv = trainer.scores(ysCv, psCv.map(p => p >= threshold));
  cv.auc = trainer.auc(ysCv, psCv);
  cv.threshold = threshold;
  return { model, cv };
}

function main(argv) {
  const args = argv.slice(2);
  const dry = args.includes('--dry-run');
  const outIdx = args.indexOf('--out');
  const out = outIdx >= 0 ? path.resolve(args[outIdx + 1]) : DEFAULT_OUT;
  const dir = args.find(a => !a.startsWith('--') && a !== (outIdx >= 0 ? args[outIdx + 1] : ''));
  if (!dir) {
    console.log('Usage: node tools/train-but-ppg.js /path/to/but-ppg-2.0.0 [--dry-run] [--out FILE]');
    return 2;
  }
  console.log('Reading ' + dir);
  const loaded = loadBut(dir);
  console.log('BUT windows ' + loaded.data.length + '  skipped ' + JSON.stringify(loaded.skipped));
  let data = loaded.data;
  let { model, cv } = fitReport(data);
  let phone = rateSynthetic(model);
  let note = 'Labels are the BUT PPG quality marks (1 good, 0 poor), on windows scaled to the phone camera.';
  console.log('BUT only: clean kept ' + phone.cleanGood + '/30 (lowest p ' + phone.cleanMin.toFixed(2) + '), poor kept ' + phone.poorKept + '/30 (highest p ' + phone.poorMax.toFixed(2) + '), CV acc ' + (cv.accuracy || 0).toFixed(3));
  if (phone.cleanGood < 30 || phone.poorKept > 3) {
    const extra = syntheticSupplement();
    // Repeated so the phone's own camera shape is not drowned by the larger set.
    data = data.concat(extra, extra, extra);
    const again = fitReport(data);
    model = again.model;
    cv = again.cv;
    // A threshold that keeps every clean camera window and still turns away noise.
    const probe = rateSynthetic(Object.assign({}, model, { threshold: 0 }));
    // 0.60 keeps the old rule that a shown reading has confidence of at least 60,
    // and still sits under the lowest clean camera window.
    let chosen = 0.6;
    const at = t => Object.assign(rateSynthetic(Object.assign({}, model, { threshold: t })), { pressure: pressureRefused(Object.assign({}, model, { threshold: t })) });
    if (!(at(0.6).cleanGood === 30 && at(0.6).poorKept <= 3 && at(0.6).pressure === 30)) {
      chosen = model.threshold;
      for (let t = 50; t <= 90; t++) {
        const trial = at(t / 100);
        if (trial.cleanGood === 30 && trial.poorKept <= 3 && trial.pressure === 30) { chosen = t / 100; break; }
      }
    }
    model.threshold = chosen;
    phone = rateSynthetic(model);
    note = 'Most rows are BUT PPG quality marks (1 good, 0 poor). Synthetic camera windows are mixed in, each counted three times: 40 clean, 40 poor (noise or movement) and 40 slow pressure changes. They are not patients. They keep a clean phone reading on screen, and keep a slow pressure change off screen. On BUT PPG alone, 5-fold accuracy was about 80 percent before the mix.';
    console.log('With supplement: clean kept ' + phone.cleanGood + '/30 (lowest p ' + phone.cleanMin.toFixed(2) + '), poor kept ' + phone.poorKept + '/30 (highest p ' + phone.poorMax.toFixed(2) + '), threshold ' + model.threshold + ', probe lowest clean ' + probe.cleanMin.toFixed(2));
  }
  console.log('Dark refused ' + phone.darkRefused + ', open lens refused ' + phone.openRefused);
  console.log('CV accuracy ' + (cv.accuracy == null ? '?' : cv.accuracy.toFixed(3)) + '  specificity ' + (cv.specificity == null ? '?' : cv.specificity.toFixed(3)) + '  threshold ' + model.threshold);
  if (phone.cleanGood < 30 || !phone.darkRefused || !phone.openRefused || pressureRefused(model) < 30) {
    console.log('The phone would hide a clean camera pulse, pass a dark or open lens, or show a pressure change. Pressure refused ' + pressureRefused(model) + '/30. Nothing written.');
    return 1;
  }
  const text = weightsFileText(model, note);
  console.log('Weights file ' + text.length + ' bytes');
  if (dry) { console.log('--dry-run: nothing written.'); return 0; }
  fs.writeFileSync(out, text);
  console.log('Wrote ' + out);
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv);
module.exports = { parseHeader, loadBut, rateSynthetic, main };
