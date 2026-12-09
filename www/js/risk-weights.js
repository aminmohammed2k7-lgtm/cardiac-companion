/*
 * Weights for the gentle reminder (js/core/risk.js).
 *
 * Written by tools/train-risk.js on 2026-12-09.
 * 144 made-up logs (72 remind, 72 quiet).
 * Trained on made-up logs only. A remind label means the made-up person missed at least a fifth of marked doses, left 35 percent unmarked, or the entered supply had 7 days or fewer. No dose size was used.
 *
 * Do not edit by hand.
 */
(function (root) {
  'use strict';
  var WEIGHTS = {
    "kind": "logistic",
    "inputs": [
      "missedFrac",
      "notRecFrac",
      "supplyDays/30"
    ],
    "mean": [
      0.134167,
      0.165278,
      0.683333
    ],
    "std": [
      0.241651,
      0.25989,
      0.325652
    ],
    "weights": [
      3.49227,
      2.77363,
      -2.04117
    ],
    "bias": 0.323053,
    "threshold": 0.35,
    "trainedAt": "2026-12-09",
    "samples": {
      "n": 144,
      "remind": 72,
      "quiet": 72
    },
    "note": "Trained on made-up logs only. A remind label means the made-up person missed at least a fifth of marked doses, left 35 percent unmarked, or the entered supply had 7 days or fewer. No dose size was used."
  };
  if (typeof module === 'object' && module.exports) module.exports = WEIGHTS;
  else root.RiskWeights = WEIGHTS;
}(typeof self !== 'undefined' ? self : this));
