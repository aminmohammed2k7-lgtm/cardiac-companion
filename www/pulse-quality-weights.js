/*
 * Weights for the camera pulse signal-quality model (pulse-quality.js).
 *
 * Written by tools/train-but-ppg.js on 2026-12-09.
 * 4195 windows (915 good, 3280 poor).
 * Most rows are BUT PPG quality marks (1 good, 0 poor). Synthetic camera windows are mixed in, each counted three times: 40 clean, 40 poor (noise or movement) and 40 slow pressure changes. They are not patients. They keep a clean phone reading on screen, and keep a slow pressure change off screen. On BUT PPG alone, 5-fold accuracy was about 80 percent before the mix.
 * Set WEIGHTS back to null to return to the fixed rules.
 *
 * Do not edit by hand.
 */
(function (root) {
  'use strict';
  var WEIGHTS = {
    "kind": "logistic",
    "inputs": [
      "snrDb",
      "concentration",
      "intervalCv",
      "log1p(bpmDiff)",
      "redMean/255",
      "redShare",
      "saturation",
      "log1p(perfusion)",
      "log1p(drift)",
      "log1p(motion)"
    ],
    "mean": [
      15.3503,
      0.714537,
      0.317946,
      1.76823,
      0.702344,
      0.781945,
      0,
      1.27571,
      1.69547,
      1.31043
    ],
    "std": [
      6.9485,
      0.171868,
      0.206973,
      1.05396,
      0.0410479,
      0.0154532,
      1,
      1.09836,
      1.25173,
      0.49366
    ],
    "weights": [
      0.420814,
      0.118632,
      -0.347541,
      -0.241004,
      -0.282928,
      -0.0664684,
      0,
      -0.346191,
      -0.627419,
      -0.1866
    ],
    "bias": -0.379847,
    "threshold": 0.6,
    "version": 1,
    "trainedAt": "2026-12-09",
    "samples": {
      "n": 4195,
      "good": 915,
      "poor": 3280
    },
    "note": "Most rows are BUT PPG quality marks (1 good, 0 poor). Synthetic camera windows are mixed in, each counted three times: 40 clean, 40 poor (noise or movement) and 40 slow pressure changes. They are not patients. They keep a clean phone reading on screen, and keep a slow pressure change off screen. On BUT PPG alone, 5-fold accuracy was about 80 percent before the mix."
  };
  if (typeof module === 'object' && module.exports) module.exports = WEIGHTS;
  else root.PulseQualityWeights = WEIGHTS;
}(typeof self !== 'undefined' ? self : this));
