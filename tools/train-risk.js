/*
 * Train the gentle reminder model on made-up logs.
 *
 *   node tools/train-risk.js [--dry-run] [--out FILE]
 *
 * Every row is synthetic and labelled in this file. A row is "remind" when
 * the made-up log missed at least a fifth of marked doses, left at least
 * 35 percent unmarked, or the entered supply had 7 days or fewer left.
 * There is no dose size in the features. Nothing is sent anywhere.
 *
 * Writes www/js/risk-weights.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const trainer = require('./train-pulse-quality.js');

function rows() {
  const out = [];
  // The same number of each reason, so one feature cannot drown the others.
  for (let i = 0; i < 24; i++) {
    out.push({ x: [0.25 + (i / 23) * 0.75, 0, 1], y: 1 });
    out.push({ x: [0, 0.4 + (i / 23) * 0.6, 1], y: 1 });
    out.push({ x: [0, 0, (i % 8) / 30], y: 1 });
  }
  for (let i = 0; i < 72; i++) {
    const missed = (i % 4) * 0.04;
    const notRec = (Math.floor(i / 4) % 4) * 0.07;
    const days = 12 + (i % 5) * 4;
    out.push({ x: [missed, notRec, days / 30], y: 0 });
  }
  return out;
}

function scoreOf(model, x) {
  let s = model.bias;
  for (let i = 0; i < x.length; i++) s += model.weights[i] * (x[i] - model.mean[i]) / model.std[i];
  return 1 / (1 + Math.exp(-s));
}

function main(argv) {
  const args = argv.slice(2);
  const dry = args.includes('--dry-run');
  const outIdx = args.indexOf('--out');
  const out = outIdx >= 0 ? path.resolve(args[outIdx + 1]) : path.join(__dirname, '..', 'www', 'js', 'risk-weights.js');
  const data = rows();
  const model = trainer.fit(data, { iterations: 8000, rate: 0.8, lambda: 0 });
  model.kind = 'logistic';
  model.inputs = ['missedFrac', 'notRecFrac', 'supplyDays/30'];
  model.threshold = 0.35;
  model.trainedAt = '2026-12-09';
  model.samples = { n: data.length, remind: data.filter(d => d.y === 1).length, quiet: data.filter(d => d.y === 0).length };
  model.note = 'Trained on made-up logs only. A remind label means the made-up person missed at least a fifth of marked doses, left 35 percent unmarked, or the entered supply had 7 days or fewer. No dose size was used.';
  const round = v => +v.toPrecision(6);
  model.mean = model.mean.map(round);
  model.std = model.std.map(round);
  model.weights = model.weights.map(round);
  model.bias = round(model.bias);
  const probes = [
    ['safe', [0, 0, 1], false],
    ['missed a little', [0.1, 0, 1], false],
    ['missed half', [0.5, 0, 1], true],
    ['some unmarked', [0, 0.2, 1], false],
    ['half unmarked', [0, 0.5, 1], true],
    ['supply 3 days', [0, 0, 3 / 30], true],
    ['supply 7 days', [0, 0, 7 / 30], true],
    ['supply 20 days', [0, 0, 20 / 30], false]
  ];
  probes.forEach(p => console.log(p[0], scoreOf(model, p[1]).toFixed(3), p[2] ? 'remind' : 'quiet'));
  const badProbe = probes.filter((p) => (scoreOf(model, p[1]) >= model.threshold) !== p[2]);
  if (badProbe.length) {
    console.log('A made-up case was scored the wrong way: ' + badProbe.map(p => p[0] + ' ' + scoreOf(model, p[1]).toFixed(2)).join(', '));
    return 1;
  }
  const text = `/*
 * Weights for the gentle reminder (js/core/risk.js).
 *
 * Written by tools/train-risk.js on ${model.trainedAt}.
 * ${model.samples.n} made-up logs (${model.samples.remind} remind, ${model.samples.quiet} quiet).
 * ${model.note}
 *
 * Do not edit by hand.
 */
(function (root) {
  'use strict';
  var WEIGHTS = ${JSON.stringify(model, null, 2).replace(/\n/g, '\n  ')};
  if (typeof module === 'object' && module.exports) module.exports = WEIGHTS;
  else root.RiskWeights = WEIGHTS;
}(typeof self !== 'undefined' ? self : this));
`;
  if (/https?:\/\//.test(text) || /\bfetch\(/.test(text)) {
    console.log('Refusing to write a weights file that names the network.');
    return 1;
  }
  console.log('Weights file ' + text.length + ' bytes');
  if (dry) return 0;
  fs.writeFileSync(out, text);
  console.log('Wrote ' + out);
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv);
module.exports = { rows, main };
