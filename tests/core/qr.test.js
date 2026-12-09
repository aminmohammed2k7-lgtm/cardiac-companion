/*
 * Clinic QR symbols. Run with: node tests/core/qr.test.js
 *
 * The symbol is plain text in byte mode. A camera app can read it with no
 * internet. These checks round-trip the text and pin a few symbols to
 * values checked against a separate QR encoder, so a quiet change in the
 * drawing still fails here.
 */
'use strict';
const { check, same, section, done } = require('./harness.js');
const Q = require('../../www/js/core/qr.js');

function fingerprint(text) {
  const m = Q.encode(text);
  let h = 0;
  m.modules.forEach(row => row.forEach(v => { h = Math.imul(h, 33) + v; }));
  return [m.version, m.mask, m.size, h >>> 0];
}

section('1. A short text is one symbol, and it reads back');
const hello = Q.encode('HELLO');
same('version 1, 21 modules', [hello.version, hello.size], [1, 21]);
same('the three finder corners are dark', [hello.modules[0][0], hello.modules[0][20], hello.modules[20][0]], [1, 1, 1]);
same('HELLO reads back', Q.decode(hello.modules), 'HELLO');
same('a frozen drawing of HELLO', fingerprint('HELLO'), [1, 4, 21, 959302788]);
same('Ethiopic reads back', Q.decode(Q.encode('ሀ').modules), 'ሀ');
same('a frozen drawing of one Ethiopic letter', fingerprint('ሀ'), [1, 0, 21, 1284793426]);

section('2. A longer text still reads back');
const block = 'x'.repeat(120);
same('120 bytes reads back', Q.decode(Q.encode(block).modules), block);
same('a frozen drawing of 120 bytes', fingerprint(block), [7, 2, 45, 3911480226]);
same('one symbol holds 666 bytes at version 20', Q.maxBytes(20), 666);
same('667 bytes does not fit in one symbol', Q.encode('x'.repeat(667)), null);

section('3. A long text is split, then joined, with no web address');
same('a short text is not split', Q.pieces('HELLO'), ['HELLO']);
const long = 'Warfarin '.repeat(400);
const parts = Q.pieces(long);
check('a long text becomes several symbols', parts.length > 1, parts.length + ' pieces');
same('the pieces join back to the same text', Q.join(parts), long);
check('each piece fits, reads back, and is not a web address', parts.every(p => {
  const m = Q.encode(p);
  return m && Q.decode(m.modules) === p && !/^https?:/i.test(p);
}));
check('a split piece is numbered in plain text', /^CC 1\/\d+\n/.test(parts[0]) && /^CC 2\/\d+\n/.test(parts[1]));

done();
