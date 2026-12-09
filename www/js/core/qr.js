/*
 * qr.js: a QR symbol for plain text, drawn on the phone
 *
 * A clinic camera reads the text. There is no web address in the symbol
 * and nothing is sent anywhere. The words are whatever the page hands in
 * (the visit summary it already builds). This file does not read a record
 * and does not work out a dose.
 *
 * Byte mode, error correction M, versions 1 to 20. A longer text is split
 * by pieces() into several symbols the clinic scans in order.
 *
 * Runs in the app (window.CC.qr) and in Node (npm test).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.CC = root.CC || {}).qr = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_VERSION = 20;
  // M is the middle error-correction level: a smudged print still scans,
  // and one symbol still holds a useful slice of the summary.
  const LEVEL_INDEX = 1;
  const LEVEL_BIT = 0;

  // Total codewords (data plus error correction) for versions 1 to 40.
  const TOTAL = [0,
    26, 44, 70, 100, 134, 172, 196, 242, 292, 346,
    404, 466, 532, 581, 655, 733, 815, 901, 991, 1085,
    1156, 1258, 1364, 1474, 1588, 1706, 1828, 1921, 2051, 2185,
    2323, 2465, 2611, 2761, 2876, 3034, 3196, 3362, 3532, 3706];

  // Block counts, then error-correction codeword counts.
  // Four numbers per version, in order L, M, Q, H. Versions 1 to 40.
  const BLOCKS = [
    1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 1, 2, 2, 4, 1, 2, 4, 4,
    2, 4, 4, 4, 2, 4, 6, 5, 2, 4, 6, 6, 2, 5, 8, 8, 4, 5, 8, 8,
    4, 5, 8, 11, 4, 8, 10, 11, 4, 9, 12, 16, 4, 9, 16, 16, 6, 10, 12, 18,
    6, 10, 17, 16, 6, 11, 16, 19, 6, 13, 18, 21, 7, 14, 21, 25, 8, 16, 20, 25,
    8, 17, 23, 25, 9, 17, 23, 34, 9, 18, 25, 30, 10, 20, 27, 32, 12, 21, 29, 35,
    12, 23, 34, 37, 12, 25, 34, 40, 13, 26, 35, 42, 14, 28, 38, 45, 15, 29, 40, 48,
    16, 31, 43, 51, 17, 33, 45, 54, 18, 35, 48, 57, 19, 37, 51, 60, 19, 38, 53, 63,
    20, 40, 56, 66, 21, 43, 59, 70, 22, 45, 62, 74, 24, 47, 65, 77, 25, 49, 68, 81
  ];
  const ECC = [
    7, 10, 13, 17, 10, 16, 22, 28, 15, 26, 36, 44, 20, 36, 52, 64, 26, 48, 72, 88,
    36, 64, 96, 112, 40, 72, 108, 130, 48, 88, 132, 156, 60, 110, 160, 192, 72, 130, 192, 224,
    80, 150, 224, 264, 96, 176, 260, 308, 104, 198, 288, 352, 120, 216, 320, 384, 132, 240, 360, 432,
    144, 280, 408, 480, 168, 308, 448, 532, 180, 338, 504, 588, 196, 364, 546, 650, 224, 416, 600, 700,
    224, 442, 644, 750, 252, 476, 690, 816, 270, 504, 750, 900, 300, 560, 810, 960, 312, 588, 870, 1050,
    336, 644, 952, 1110, 360, 700, 1020, 1200, 390, 728, 1050, 1260, 420, 784, 1140, 1350, 450, 812, 1200, 1440,
    480, 868, 1290, 1530, 510, 924, 1350, 1620, 540, 980, 1440, 1710, 570, 1036, 1530, 1800, 570, 1064, 1590, 1890,
    600, 1120, 1680, 1980, 630, 1204, 1770, 2100, 660, 1260, 1860, 2220, 720, 1316, 1950, 2310, 750, 1372, 2040, 2430
  ];

  function tableAt(table, version) { return table[(version - 1) * 4 + LEVEL_INDEX]; }
  function symbolSize(version) { return version * 4 + 17; }
  function countBits(version) { return version < 10 ? 8 : 16; }
  function dataCodewords(version) { return TOTAL[version] - tableAt(ECC, version); }

  // How many text bytes one symbol of this version can hold, in byte mode.
  function maxBytes(version) {
    const bits = dataCodewords(version) * 8 - 4 - countBits(version);
    return Math.floor(bits / 8);
  }

  function utf8(text) {
    return new TextEncoder().encode(String(text));
  }
  function utf8Text(bytes) {
    return new TextDecoder().decode(bytes);
  }

  function versionFor(byteLength) {
    for (let v = 1; v <= MAX_VERSION; v++) if (byteLength <= maxBytes(v)) return v;
    return 0;
  }

  // ---- Reed-Solomon over the QR field (byte-wise modulo 0x11D) ----
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initField() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11D;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();
  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }
  const genCache = {};
  function generator(degree) {
    if (genCache[degree]) return genCache[degree];
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], EXP[i]);
      }
      poly = next;
    }
    genCache[degree] = poly;
    return poly;
  }
  function rsRemainder(data, degree) {
    const gen = generator(degree);
    const result = data.concat(new Array(degree).fill(0));
    for (let i = 0; i < data.length; i++) {
      const coeff = result[i];
      if (coeff === 0) continue;
      for (let j = 0; j < gen.length; j++) result[i + j] ^= gfMul(gen[j], coeff);
    }
    return result.slice(data.length);
  }

  function bchDigit(data) {
    let n = 0;
    let v = data >>> 0;
    while (v !== 0) { n++; v >>>= 1; }
    return n;
  }
  function formatBits(mask) {
    const G15 = 0x537;
    const data = (LEVEL_BIT << 3) | mask;
    let d = data << 10;
    while (bchDigit(d) - bchDigit(G15) >= 0) d ^= G15 << (bchDigit(d) - bchDigit(G15));
    return (((data << 10) | d) ^ 0x5412) & 0x7FFF;
  }
  function versionBits(version) {
    const G18 = 0x1F25;
    let d = version << 12;
    while (bchDigit(d) - bchDigit(G18) >= 0) d ^= G18 << (bchDigit(d) - bchDigit(G18));
    return ((version << 12) | d) & 0x3FFFF;
  }

  function codewords(bytes, version) {
    const dataCw = dataCodewords(version);
    const bits = [];
    const put = (value, length) => {
      for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
    };
    put(0x4, 4);
    put(bytes.length, countBits(version));
    for (let i = 0; i < bytes.length; i++) put(bytes[i], 8);
    const capacity = dataCw * 8;
    const term = Math.min(4, capacity - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let k = 0; k < 8; k++) b = (b << 1) | bits[i + k];
      data.push(b);
    }
    let pad = 0;
    for (let i = data.length; i < dataCw; i++) data.push(pad++ % 2 === 0 ? 0xEC : 0x11);

    const total = TOTAL[version];
    const blocks = tableAt(BLOCKS, version);
    const group2 = total % blocks;
    const group1 = blocks - group2;
    const data1 = Math.floor(dataCw / blocks);
    const ecCount = Math.floor(total / blocks) - data1;
    const dc = [];
    const ec = [];
    let offset = 0;
    for (let b = 0; b < blocks; b++) {
      const size = b < group1 ? data1 : data1 + 1;
      const chunk = data.slice(offset, offset + size);
      dc.push(chunk);
      ec.push(rsRemainder(chunk, ecCount));
      offset += size;
    }
    const out = [];
    const maxData = data1 + (group2 ? 1 : 0);
    for (let i = 0; i < maxData; i++) {
      for (let b = 0; b < blocks; b++) if (i < dc[b].length) out.push(dc[b][i]);
    }
    for (let i = 0; i < ecCount; i++) {
      for (let b = 0; b < blocks; b++) out.push(ec[b][i]);
    }
    return out;
  }

  function alignmentCenters(version) {
    if (version === 1) return [];
    const size = symbolSize(version);
    const posCount = Math.floor(version / 7) + 2;
    const intervals = size === 145 ? 26 : Math.ceil((size - 13) / (2 * posCount - 2)) * 2;
    const positions = [size - 7];
    for (let i = 1; i < posCount - 1; i++) positions[i] = positions[i - 1] - intervals;
    positions.push(6);
    return positions.reverse();
  }

  function buildMatrix(version, words) {
    const size = symbolSize(version);
    const dark = new Uint8Array(size * size);
    const reserved = new Uint8Array(size * size);
    const at = (r, c) => r * size + c;
    const set = (r, c, value) => { const i = at(r, c); dark[i] = value ? 1 : 0; reserved[i] = 1; };

    // Finders and the white separator around each one.
    const finders = [[0, 0], [size - 7, 0], [0, size - 7]];
    finders.forEach(p => {
      for (let r = -1; r <= 7; r++) {
        if (p[0] + r < 0 || p[0] + r >= size) continue;
        for (let c = -1; c <= 7; c++) {
          if (p[1] + c < 0 || p[1] + c >= size) continue;
          const edge = (r >= 0 && r <= 6 && (c === 0 || c === 6)) ||
            (c >= 0 && c <= 6 && (r === 0 || r === 6)) ||
            (r >= 2 && r <= 4 && c >= 2 && c <= 4);
          set(p[0] + r, p[1] + c, edge);
        }
      }
    });
    for (let i = 8; i < size - 8; i++) {
      const on = i % 2 === 0;
      set(i, 6, on);
      set(6, i, on);
    }
    const centers = alignmentCenters(version);
    for (let i = 0; i < centers.length; i++) {
      for (let j = 0; j < centers.length; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === centers.length - 1) || (i === centers.length - 1 && j === 0)) continue;
        const row = centers[i], col = centers[j];
        for (let r = -2; r <= 2; r++) {
          for (let c = -2; c <= 2; c++) {
            const on = r === -2 || r === 2 || c === -2 || c === 2 || (r === 0 && c === 0);
            set(row + r, col + c, on);
          }
        }
      }
    }
    const putFormat = mask => {
      const bits = formatBits(mask);
      for (let i = 0; i < 15; i++) {
        const on = ((bits >> i) & 1) === 1;
        if (i < 6) set(i, 8, on);
        else if (i < 8) set(i + 1, 8, on);
        else set(size - 15 + i, 8, on);
        if (i < 8) set(8, size - i - 1, on);
        else if (i < 9) set(8, 15 - i - 1 + 1, on);
        else set(8, 15 - i - 1, on);
      }
      set(size - 8, 8, 1);
    };
    putFormat(0);
    if (version >= 7) {
      const bits = versionBits(version);
      for (let i = 0; i < 18; i++) {
        const on = ((bits >> i) & 1) === 1;
        const row = Math.floor(i / 3);
        const col = i % 3 + size - 11;
        set(row, col, on);
        set(col, row, on);
      }
    }

    // Data bits, two columns at a time, from the bottom right, skipping timing column 6.
    let inc = -1, row = size - 1, bit = 7, byte = 0;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (;;) {
        for (let c = 0; c < 2; c++) {
          const i = at(row, col - c);
          if (!reserved[i]) {
            dark[i] = byte < words.length && ((words[byte] >>> bit) & 1) ? 1 : 0;
            bit--;
            if (bit < 0) { byte++; bit = 7; }
          }
        }
        row += inc;
        if (row < 0 || row >= size) { row -= inc; inc = -inc; break; }
      }
    }

    const maskAt = (pattern, r, c) => {
      switch (pattern) {
        case 0: return (r + c) % 2 === 0;
        case 1: return r % 2 === 0;
        case 2: return c % 3 === 0;
        case 3: return (r + c) % 3 === 0;
        case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        case 5: return (r * c) % 2 + (r * c) % 3 === 0;
        case 6: return ((r * c) % 2 + (r * c) % 3) % 2 === 0;
        default: return ((r * c) % 3 + (r + c) % 2) % 2 === 0;
      }
    };
    const apply = pattern => {
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          const i = at(r, c);
          if (!reserved[i] && maskAt(pattern, r, c)) dark[i] ^= 1;
        }
      }
    };
    const penalty = () => {
      let points = 0;
      for (let r = 0; r < size; r++) {
        let runC = 0, runR = 0, lastC = -1, lastR = -1;
        for (let c = 0; c < size; c++) {
          const mc = dark[at(r, c)];
          if (mc === lastC) runC++;
          else { if (runC >= 5) points += 3 + (runC - 5); lastC = mc; runC = 1; }
          const mr = dark[at(c, r)];
          if (mr === lastR) runR++;
          else { if (runR >= 5) points += 3 + (runR - 5); lastR = mr; runR = 1; }
        }
        if (runC >= 5) points += 3 + (runC - 5);
        if (runR >= 5) points += 3 + (runR - 5);
      }
      for (let r = 0; r < size - 1; r++) {
        for (let c = 0; c < size - 1; c++) {
          const s = dark[at(r, c)] + dark[at(r, c + 1)] + dark[at(r + 1, c)] + dark[at(r + 1, c + 1)];
          if (s === 0 || s === 4) points += 3;
        }
      }
      for (let r = 0; r < size; r++) {
        let bitsC = 0, bitsR = 0;
        for (let c = 0; c < size; c++) {
          bitsC = ((bitsC << 1) & 0x7FF) | dark[at(r, c)];
          if (c >= 10 && (bitsC === 0x5D0 || bitsC === 0x05D)) points += 40;
          bitsR = ((bitsR << 1) & 0x7FF) | dark[at(c, r)];
          if (c >= 10 && (bitsR === 0x5D0 || bitsR === 0x05D)) points += 40;
        }
      }
      let darkCount = 0;
      for (let i = 0; i < dark.length; i++) darkCount += dark[i];
      const k = Math.abs(Math.ceil((darkCount * 100 / dark.length) / 5) - 10);
      return points + k * 10;
    };

    let best = 0, bestScore = Infinity;
    for (let p = 0; p < 8; p++) {
      putFormat(p);
      apply(p);
      const score = penalty();
      apply(p);
      if (score < bestScore) { bestScore = score; best = p; }
    }
    apply(best);
    putFormat(best);

    const modules = [];
    for (let r = 0; r < size; r++) modules.push(Array.from(dark.subarray(r * size, (r + 1) * size)));
    return { version, size, mask: best, modules };
  }

  // One symbol. Returns null when the text is too long for a single symbol.
  function encode(text) {
    const bytes = utf8(text);
    const version = versionFor(bytes.length);
    if (!version) return null;
    return buildMatrix(version, codewords(bytes, version));
  }

  // Read a symbol this file wrote. Used by the tests. A damaged print is
  // the camera app's job; this only checks a clean symbol.
  function decode(modules) {
    const size = modules.length;
    const version = (size - 17) / 4;
    if (version < 1 || version > MAX_VERSION || version !== (version | 0)) return null;
    const dark = new Uint8Array(size * size);
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) dark[r * size + c] = modules[r][c] ? 1 : 0;
    const get = (r, c) => dark[r * size + c];
    let bits = 0;
    for (let i = 0; i < 15; i++) {
      let r;
      if (i < 6) r = i;
      else if (i < 8) r = i + 1;
      else r = size - 15 + i;
      if (get(r, 8)) bits |= 1 << i;
    }
    const raw = bits ^ 0x5412;
    const mask = (raw >> 10) & 7;
    const maskAt = (pattern, r, c) => {
      switch (pattern) {
        case 0: return (r + c) % 2 === 0;
        case 1: return r % 2 === 0;
        case 2: return c % 3 === 0;
        case 3: return (r + c) % 3 === 0;
        case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        case 5: return (r * c) % 2 + (r * c) % 3 === 0;
        case 6: return ((r * c) % 2 + (r * c) % 3) % 2 === 0;
        default: return ((r * c) % 3 + (r + c) % 2) % 2 === 0;
      }
    };
    // Rebuild which modules are function patterns, so the mask is lifted
    // only where it was applied.
    const reserved = new Uint8Array(size * size);
    const mark = (r, c) => { reserved[r * size + c] = 1; };
    [[0, 0], [size - 7, 0], [0, size - 7]].forEach(p => {
      for (let r = -1; r <= 7; r++) {
        if (p[0] + r < 0 || p[0] + r >= size) continue;
        for (let c = -1; c <= 7; c++) {
          if (p[1] + c < 0 || p[1] + c >= size) continue;
          mark(p[0] + r, p[1] + c);
        }
      }
    });
    for (let i = 8; i < size - 8; i++) { mark(i, 6); mark(6, i); }
    const centers = alignmentCenters(version);
    for (let i = 0; i < centers.length; i++) {
      for (let j = 0; j < centers.length; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === centers.length - 1) || (i === centers.length - 1 && j === 0)) continue;
        for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) mark(centers[i] + r, centers[j] + c);
      }
    }
    for (let i = 0; i < 15; i++) {
      if (i < 6) mark(i, 8); else if (i < 8) mark(i + 1, 8); else mark(size - 15 + i, 8);
      if (i < 8) mark(8, size - i - 1); else if (i < 9) mark(8, 15 - i - 1 + 1); else mark(8, 15 - i - 1);
    }
    mark(size - 8, 8);
    if (version >= 7) {
      for (let i = 0; i < 18; i++) {
        const row = Math.floor(i / 3);
        const col = i % 3 + size - 11;
        mark(row, col); mark(col, row);
      }
    }
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!reserved[r * size + c] && maskAt(mask, r, c)) dark[r * size + c] ^= 1;
      }
    }
    const total = TOTAL[version];
    const words = new Array(total).fill(0);
    let inc = -1, row = size - 1, bit = 7, byte = 0;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (;;) {
        for (let c = 0; c < 2; c++) {
          if (!reserved[row * size + (col - c)]) {
            if (byte < total && get(row, col - c)) words[byte] |= 1 << bit;
            bit--;
            if (bit < 0) { byte++; bit = 7; }
          }
        }
        row += inc;
        if (row < 0 || row >= size) { row -= inc; inc = -inc; break; }
      }
    }
    const dataCw = dataCodewords(version);
    const blocks = tableAt(BLOCKS, version);
    const group2 = total % blocks;
    const group1 = blocks - group2;
    const data1 = Math.floor(dataCw / blocks);
    const ecCount = Math.floor(total / blocks) - data1;
    const sizes = [];
    for (let b = 0; b < blocks; b++) sizes.push(b < group1 ? data1 : data1 + 1);
    const dc = sizes.map(() => []);
    let index = 0;
    const maxData = data1 + (group2 ? 1 : 0);
    for (let i = 0; i < maxData; i++) {
      for (let b = 0; b < blocks; b++) if (i < sizes[b]) dc[b].push(words[index++]);
    }
    const data = [];
    dc.forEach(chunk => chunk.forEach(b => data.push(b)));
    let pos = 0;
    const take = n => {
      let v = 0;
      for (let i = 0; i < n; i++) {
        const bi = pos >> 3, bo = 7 - (pos & 7);
        v = (v << 1) | ((data[bi] >> bo) & 1);
        pos++;
      }
      return v;
    };
    if (take(4) !== 4) return null;
    const len = take(countBits(version));
    const out = new Uint8Array(len);
    for (let i = 0; i < len; i++) out[i] = take(8);
    return utf8Text(out);
  }

  // Split text so each piece fits in one symbol. A single piece has no
  // header. Several pieces start with "CC 2/5" so the clinic can keep order.
  // The header is plain text, not a web address.
  function pieces(text) {
    const src = String(text);
    if (versionFor(utf8(src).length)) return [src];
    const room = maxBytes(MAX_VERSION) - 12;
    const chunks = [];
    let cur = '', bytes = 0;
    for (const ch of src) {
      const n = utf8(ch).length;
      if (cur && bytes + n > room) { chunks.push(cur); cur = ''; bytes = 0; }
      cur += ch;
      bytes += n;
    }
    if (cur) chunks.push(cur);
    const n = chunks.length;
    return chunks.map((c, i) => 'CC ' + (i + 1) + '/' + n + '\n' + c);
  }
  function join(parts) {
    return parts.map(p => String(p).replace(/^CC \d+\/\d+\n/, '')).join('');
  }

  return { encode, decode, pieces, join, maxBytes, MAX_VERSION };
}));
