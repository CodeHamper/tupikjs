// The QR code generator (src/qr.js, @tupik/ui/js/qr), run as people load it: readable and minified, in a fresh global.
// The golden vectors below were checked outside this repository: an independent decoder read back the text and the
// error correction level of each one, and two independent encoders produced bit-identical matrices.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { buildQrScript, buildScript, minifyScript } from '../scripts/build.mjs';
import { runPage } from './mini-dom.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const readable = await buildQrScript();
const minified = await minifyScript(readable);

/** Runs the script in a new global, with no DOM unless `extra` brings one. The errors are this realm's, for toThrow(). */
function load(source = readable, extra = {}) {
  const context = vm.createContext({ TextEncoder, TypeError, RangeError, ...extra });
  const before = new Set(Object.keys(context));
  vm.runInContext(source, context);
  return { qr: context.TupikUI.qr, context, globals: () => Object.keys(context).filter((key) => !before.has(key)) };
}

const { qr } = load();
const rows = (modules) => modules.map((row) => row.map((dark) => (dark ? '1' : '0')).join(''));
const sha = (modules) => createHash('sha256').update(rows(modules).join('\n')).digest('hex');
const at = (code, x, y) => code.modules[y][x];

const ACCENTED = 'Olá, ação: café com pão ✓ 日本語';
// [text, ecc, version, mask, sha-256 of the rows joined by \n]
const GOLDEN = [
  ['HELLO WORLD', 'L', 1, 0, 'fcf618c7c5eff92bae86e504a81a125d4a53264770b891c0ac7c3e3da17c73c6'],
  ['HELLO WORLD', 'M', 1, 4, '2d21897bf5a7ac606d02da07bdd5e7f02a8b90097f12404b1f7d764f18ef618c'],
  ['HELLO WORLD', 'Q', 1, 7, '37f15f65c379cd70a87010f7f75eaebaddaf3c0809c0f5ba46e8ef5fa3d5c047'],
  ['HELLO WORLD', 'H', 2, 3, 'c786977d15ebe5b21ec6bbf276008659b177327af314ce69bc76574078d09b97'],
  [ACCENTED, 'L', 3, 2, '7a2398294f3e3db6f900530c30b3b6b116900243314be8c72e0aeb09922ba186'],
  [ACCENTED, 'M', 3, 2, '3e0f0f678132fbbef5e866d2461b52e536513ee5902436110fbfc8b0e4f3466d'],
  [ACCENTED, 'Q', 4, 4, 'a9df5ac8d83f245102f74309bb77b87f3f3b06d66656b1adfc16f15301dab490'],
  [ACCENTED, 'H', 5, 2, '08656fa5d4e0dc81d87515ea59f94ac4e996796390593cc1fc16c4a792bff244'],
  ['Tupik '.repeat(18), 'M', 7, 6, '5c04f2ca1eb4b68809e4f5b52721afc25ff5a4726243fd87fb040f03c32a2499'],
  ['a'.repeat(300), 'L', 11, 1, '05d878285ce2a1e9268f6f7e534f288a7bdf36bdeab55da549e6abca7f6a0f6d'],
  ['https://tupik.org/ui/', 'M', 2, 1, 'aada2554bd092a64d42a9d725a9e6d5467d920648a2a06fbe50b48a9fd225891'],
  ['a'.repeat(2953), 'L', 40, 1, '6620e9cef6a5e3b03c0500f72006c3c2537d18a0cc202b02d9849ab0c1f46afb'],
  // The edge where the byte count grows from 8 to 16 bits (version 9 to 10), at M and at L.
  ['a'.repeat(180), 'M', 9, 1, '1b7b323979f38a62436f25e51f9c44695141028c4a7e9708e94d93bf9dc48f00'],
  ['a'.repeat(181), 'M', 10, 1, '2b37fb4ed6b1ebcfa9611873f1081d6de91a021139e31c346fa75c3619cae790'],
  ['a'.repeat(230), 'L', 9, 1, '6e0b0e0a6113f4a861b88e32c5398f0f3d339491b4193841ecde88786b0dfe90'],
  ['a'.repeat(231), 'L', 10, 1, 'cd7cf4ddc49781dca523b7c05c41af7143f7f61416a531f2e4d276fdc55faa41'],
];

/** BCH(15,5) of the format information, written here apart from the script. */
function formatWord(ecc, mask) {
  const data = ({ L: 1, M: 0, Q: 3, H: 2 }[ecc] << 3) | mask;
  let rem = data << 10;
  for (let bit = 14; bit >= 10; bit--) if ((rem >>> bit) & 1) rem ^= 0x537 << (bit - 10);
  return ((data << 10) | rem) ^ 0x5412;
}

/** The two copies of the format information, bit 14 first, as the standard places them. */
function readFormat(code) {
  const n = code.size;
  const first = [[0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [7, 8], [8, 8], [8, 7], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0]];
  const second = [[8, n - 1], [8, n - 2], [8, n - 3], [8, n - 4], [8, n - 5], [8, n - 6], [8, n - 7], [n - 8, 8], [n - 7, 8], [n - 6, 8], [n - 5, 8], [n - 4, 8], [n - 3, 8], [n - 2, 8], [n - 1, 8]];
  const word = (cells) => cells.reduce((acc, [x, y]) => (acc << 1) | (at(code, x, y) ? 1 : 0), 0);
  return [word(first), word(second)];
}

/** The 18 version bits of both blocks (bottom-left and top-right), bit 0 first in the order of the standard. */
function readVersion(code) {
  const n = code.size;
  let a = 0;
  let b = 0;
  for (let i = 17; i >= 0; i--) {
    const row = Math.floor(i / 3);
    const col = n - 11 + (i % 3);
    a = (a << 1) | (at(code, row, col) ? 1 : 0);
    b = (b << 1) | (at(code, col, row) ? 1 : 0);
  }
  return [a, b];
}

/** The 7×7 finder with its centre at (cx, cy), and the light separator around it inside the symbol. */
function expectFinder(code, cx, cy) {
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx;
      const y = cy + dy;
      if (x < 0 || y < 0 || x >= code.size || y >= code.size) continue;
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      expect(at(code, x, y), `finder ${cx},${cy} at ${x},${y}`).toBe(d !== 2 && d !== 4);
    }
  }
}

/** Rebuilds the matrix from the path of the SVG: each `M x y h w v1 h-w z` is a run of dark modules. */
function fromPath(d, size, margin) {
  const grid = Array.from({ length: size }, () => new Array(size).fill(false));
  for (const [, x, y, w, back] of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-(\d+)z/g)) {
    expect(back).toBe(w);
    for (let i = 0; i < Number(w); i++) grid[Number(y) - margin][Number(x) - margin + i] = true;
  }
  expect(d.replace(/M\d+ \d+h\d+v1h-\d+z/g, '')).toBe('');
  return grid;
}

/** A DOM with only what svg() may use. innerHTML and friends throw, so user text can only arrive through textContent. */
function fakeDocument() {
  const created = [];
  const node = (ns, tag) => {
    const el = {
      namespaceURI: ns,
      tagName: tag,
      attributes: new Map(),
      children: [],
      textContent: '',
      setAttribute(name, value) {
        expect(typeof value).toBe('string');
        this.attributes.set(name, value);
      },
      getAttribute(name) {
        return this.attributes.get(name) ?? null;
      },
      appendChild(child) {
        this.children.push(child);
        return child;
      },
    };
    for (const name of ['innerHTML', 'outerHTML']) {
      Object.defineProperty(el, name, { set: () => { throw new Error(`${name} used`); }, get: () => { throw new Error(`${name} read`); } });
    }
    el.insertAdjacentHTML = () => { throw new Error('insertAdjacentHTML used'); };
    created.push(el);
    return el;
  };
  return {
    created,
    createElementNS: node,
    createElement: () => { throw new Error('createElement makes HTML, not SVG'); },
  };
}

// Bytes that fit in each version (index 0 = version 1), from the capacity table of the standard.
const CAPACITY = {
  L: [17, 32, 53, 78, 106, 134, 154, 192, 230, 271, 321, 367, 425, 458, 520, 586, 644, 718, 792, 858, 929, 1003, 1091, 1171, 1273, 1367, 1465, 1528, 1628, 1732, 1840, 1952, 2068, 2188, 2303, 2431, 2563, 2699, 2809, 2953],
  M: [14, 26, 42, 62, 84, 106, 122, 152, 180, 213, 251, 287, 331, 362, 412, 450, 504, 560, 624, 666, 711, 779, 857, 911, 997, 1059, 1125, 1190, 1264, 1370, 1452, 1538, 1628, 1722, 1809, 1911, 1989, 2099, 2213, 2331],
  Q: [11, 20, 32, 46, 60, 74, 86, 108, 130, 151, 177, 203, 241, 258, 292, 322, 364, 394, 442, 482, 509, 565, 611, 661, 715, 751, 805, 868, 908, 982, 1030, 1112, 1168, 1228, 1283, 1351, 1423, 1499, 1579, 1663],
  H: [7, 14, 24, 34, 44, 58, 64, 84, 98, 119, 137, 155, 177, 194, 220, 250, 280, 310, 338, 382, 403, 439, 461, 511, 535, 593, 625, 658, 698, 742, 790, 842, 898, 958, 983, 1051, 1093, 1139, 1219, 1273],
};

/**
 * The mask penalty, written here from the four rules and apart from the script: runs of five or more (3 points, plus 1
 * per extra module), 2x2 blocks (3), the 1:1:3:1:1 finder-like pattern with 4 light modules on one side (40, at any
 * module width; the light quiet zone counts) and the dark balance: 10 points for each whole 5% step the dark share is
 * away from 50%, counted as ceil(|share - 50%| / 5%) - 1. So 45% to 55% costs nothing, 40% to 45% (or 55% to 60%)
 * costs 10, and a share that lands exactly on a step, like 60% on a 25x25 symbol, takes the lower rating (10, not 20).
 */
function penaltyOf(modules) {
  const n = modules.length;
  const lines = [...modules, ...modules.map((_, x) => modules.map((row) => row[x]))];
  let runs = 0;
  let finders = 0;
  for (const line of lines) {
    const r = [];
    for (let i = 0; i < n;) {
      let j = i;
      while (j < n && line[j] === line[i]) j++;
      r.push({ dark: line[i], len: j - i });
      i = j;
    }
    for (const { len } of r) if (len >= 5) runs += 3 + (len - 5);
    const lens = r.map(({ dark, len }, k) => (!dark && (k === 0 || k === r.length - 1) ? len + n : len));
    for (let k = 0; k + 4 < r.length; k++) {
      const u = lens[k];
      if (!r[k].dark || lens[k + 1] !== u || lens[k + 2] !== 3 * u || lens[k + 3] !== u || lens[k + 4] !== u) continue;
      const before = k > 0 ? lens[k - 1] : n;
      const after = k + 5 < r.length ? lens[k + 5] : n;
      if (before >= 4 * u && after >= u) finders++;
      if (after >= 4 * u && before >= u) finders++;
    }
  }
  let blocks = 0;
  let dark = 0;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const v = modules[y][x];
      if (v) dark++;
      if (x < n - 1 && y < n - 1 && modules[y][x + 1] === v && modules[y + 1][x] === v && modules[y + 1][x + 1] === v) blocks++;
    }
  }
  const away = Math.ceil(Math.abs(dark * 20 - n * n * 10) / (n * n)) - 1;
  return runs + blocks * 3 + finders * 40 + away * 10;
}

describe('@tupik/ui/js/qr: loading', () => {
  it.each([['readable', readable], ['minified', minified]])('the %s script adds only TupikUI.qr, frozen, and needs no DOM', (_name, source) => {
    const page = load(source);
    expect(page.globals()).toEqual(['TupikUI']);
    expect(Object.keys(page.context.TupikUI)).toEqual(['qr']);
    expect(Object.keys(page.qr).sort()).toEqual(['encode', 'matrix', 'svg', 'svgMarkup']);
    expect(Object.isFrozen(page.qr)).toBe(true);
    expect(page.qr.svgMarkup('HELLO WORLD')).toMatch(/^<svg /);
  });

  it('keeps the licence comment, has no dependency and never writes HTML from strings', () => {
    expect(minified).toContain('/*! Tupik UI | MIT */');
    expect(readable).toContain('// @ts-check');
    const code = readable.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\/\/ .*$/gm, '');
    expect(code).not.toMatch(/\bimport\b|\brequire\(|node:/);
    expect(code).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/);
    expect(code).toContain('textContent');
  });

  it('joins the TupikUI of ui.js in either load order', async () => {
    const ui = await minifyScript(await buildScript());
    for (const script of [`${ui}\n${minified}`, `${minified}\n${ui}`]) {
      const { window, globals } = runPage(script, () => []);
      expect(globals()).toEqual(['TupikUI']);
      expect(Object.keys(window.TupikUI).sort()).toEqual(['clearErrors', 'qr', 'setErrors']);
    }
  });

  it('is published as its own entry and stays out of ui.js', async () => {
    const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
    expect(pkg.exports['./js/qr']).toBe('./dist/qr.min.js');
    expect(pkg.exports['./js/qr/readable']).toBe('./dist/qr.js');
    expect(pkg.sideEffects).toEqual(expect.arrayContaining(['./dist/qr.js', './dist/qr.min.js']));
    expect(await buildScript()).not.toContain('svgMarkup');
  });
});

describe('@tupik/ui/js/qr: encoding', () => {
  it.each(GOLDEN.map(([text, ecc, version, mask, hash]) => [text.length > 32 ? `${text.slice(0, 12)}… (${text.length})` : text, ecc, version, mask, hash, text]))(
    '%s at %s is version %i, mask %i, with the golden matrix',
    (_label, ecc, version, mask, hash, text) => {
      for (const api of [qr, load(minified).qr]) {
        const code = api.encode(text, { ecc });
        expect([code.version, code.ecc, code.mask, code.size]).toEqual([version, ecc, mask, version * 4 + 17]);
        expect(code.modules).toHaveLength(code.size);
        for (const row of code.modules) expect(row).toHaveLength(code.size);
        expect(sha(code.modules)).toBe(hash);
      }
    },
  );

  it('starts HELLO WORLD at M with the rows of the golden symbol', () => {
    expect(rows(qr.matrix('HELLO WORLD')).slice(0, 3)).toEqual(['111111101100101111111', '100000100001001000001', '101110100101001011101']);
    expect(qr.matrix('HELLO WORLD')).toEqual(qr.encode('HELLO WORLD', { ecc: 'M' }).modules);
  });

  it.each(GOLDEN.map(([text, ecc]) => [ecc, text]))('draws finders, separators, timing and the dark module (%s)', (ecc, text) => {
    const code = qr.encode(text, { ecc });
    const n = code.size;
    expectFinder(code, 3, 3);
    expectFinder(code, n - 4, 3);
    expectFinder(code, 3, n - 4);
    for (let i = 8; i < n - 8; i++) {
      expect(at(code, i, 6), `timing row ${i}`).toBe(i % 2 === 0);
      expect(at(code, 6, i), `timing column ${i}`).toBe(i % 2 === 0);
    }
    expect(at(code, 8, n - 8)).toBe(true);
  });

  it('places the alignment patterns of the standard table', () => {
    const centres = { 1: [], 2: [6, 18], 7: [6, 22, 38], 11: [6, 30, 54], 40: [6, 30, 58, 86, 114, 142, 170] };
    for (const [version, list] of Object.entries(centres)) {
      const text = GOLDEN.find(([, , v]) => v === Number(version))?.[0] ?? 'a'.repeat(5);
      const code = qr.encode(text, { ecc: GOLDEN.find(([, , v]) => v === Number(version))?.[1] ?? 'L' });
      expect(code.version).toBe(Number(version));
      for (const cx of list) {
        for (const cy of list) {
          const overFinder = (cx === 6 && cy === 6) || (cx === 6 && cy === list.at(-1)) || (cx === list.at(-1) && cy === 6);
          if (overFinder) continue;
          for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) expect(at(code, cx + dx, cy + dy), `v${version} ${cx},${cy}`).toBe(Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
          }
        }
      }
    }
  });

  it.each(['L', 'M', 'Q', 'H'])('writes both copies of the format bits for every mask at %s', (ecc) => {
    for (let mask = 0; mask < 8; mask++) {
      const code = qr.encode('https://tupik.org/ui/', { ecc, mask });
      expect(code.mask).toBe(mask);
      expect(readFormat(code)).toEqual([formatWord(ecc, mask), formatWord(ecc, mask)]);
    }
    // Known words of the standard: M with mask 0 and L with mask 0.
    expect(formatWord('M', 0)).toBe(0b101010000010010);
    expect(formatWord('L', 0)).toBe(0b111011111000100);
  });

  it('writes the version information from version 7 on, and nothing there before', () => {
    const v7 = qr.encode('Tupik '.repeat(18), { ecc: 'M' });
    expect(readVersion(v7)).toEqual([0x07c94, 0x07c94]);
    const v11 = qr.encode('a'.repeat(300), { ecc: 'L' });
    expect(readVersion(v11)).toEqual([0x0bbf6, 0x0bbf6]);
    const v40 = qr.encode('a'.repeat(2953), { ecc: 'L' });
    expect(readVersion(v40)).toEqual([0x28c69, 0x28c69]);
  });

  it('changes only the data area between masks, and picks one of them', () => {
    const forced = Array.from({ length: 8 }, (_, mask) => qr.encode(ACCENTED, { ecc: 'Q', mask }));
    const auto = qr.encode(ACCENTED, { ecc: 'Q' });
    expect(auto.modules).toEqual(forced[auto.mask].modules);
    expect(new Set(forced.map((code) => sha(code.modules))).size).toBe(8);
    // The finders and the timing do not move with the mask.
    for (const code of forced) {
      expectFinder(code, 3, 3);
      expect(rows(code.modules)[6].slice(8, -8)).toBe(rows(forced[0].modules)[6].slice(8, -8));
    }
  });

  it('picks the smallest version that fits, counting UTF-8 bytes', () => {
    const version = (text, ecc) => qr.encode(text, { ecc }).version;
    // Byte capacity of version 1: L 17, M 14, Q 11, H 7.
    for (const [ecc, cap] of [['L', 17], ['M', 14], ['Q', 11], ['H', 7]]) {
      expect(version('a'.repeat(cap), ecc), ecc).toBe(1);
      expect(version('a'.repeat(cap + 1), ecc), ecc).toBe(2);
    }
    expect(version('é'.repeat(8), 'L')).toBe(1); // 16 bytes
    expect(version('é'.repeat(9), 'L')).toBe(2); // 18 bytes
    expect(version('😀'.repeat(4), 'L')).toBe(1); // 16 bytes
    expect(version('a'.repeat(1273), 'H')).toBe(40);
  });

  it.each(['L', 'M', 'Q', 'H'])('fills every version at %s up to the byte capacity of the standard, and not one byte more', (ecc) => {
    CAPACITY[ecc].forEach((cap, index) => {
      const version = index + 1;
      expect(qr.encode('a'.repeat(cap), { ecc, mask: 0 }).version, `${cap} bytes`).toBe(version);
      if (version < 40) expect(qr.encode('a'.repeat(cap + 1), { ecc, mask: 0 }).version, `${cap + 1} bytes`).toBe(version + 1);
      else expect(() => qr.encode('a'.repeat(cap + 1), { ecc, mask: 0 }), `${cap + 1} bytes`).toThrow(RangeError);
    });
  }, 20_000);

  it('picks the mask with the lowest penalty, the first one on a tie', () => {
    // Each sample's choice moves if one rule changes: the run weight (1, 9), the dark balance (116, 397) or the tie (16, 35).
    const samples = [['1', 'L', 6], ['9', 'M', 6], ['116', 'L', 4], ['397', 'M', 5], ['16', 'M', 2], ['35', 'Q', 0]];
    for (const [path, ecc, mask] of samples) {
      const text = `https://tupik.org/${path}`;
      const scores = Array.from({ length: 8 }, (_, m) => penaltyOf(qr.encode(text, { ecc, mask: m }).modules));
      const best = Math.min(...scores);
      expect(scores.indexOf(best), `${text} ${ecc}: ${scores}`).toBe(mask);
      for (const api of [qr, load(minified).qr]) expect(api.encode(text, { ecc }).mask, `${text} ${ecc}`).toBe(mask);
    }
    // The tie samples really tie: two masks share the lowest score and the first one wins.
    for (const [path, ecc, mask, other] of [['16', 'M', 2, 6], ['35', 'Q', 0, 6]]) {
      const scores = Array.from({ length: 8 }, (_, m) => penaltyOf(qr.encode(`https://tupik.org/${path}`, { ecc, mask: m }).modules));
      expect(scores[other], path).toBe(scores[mask]);
      expect(Math.min(...scores), path).toBe(scores[mask]);
    }
    // And the rule holds over a wider set: the chosen mask is always the first with the lowest score.
    for (let i = 0; i < 24; i++) {
      for (const ecc of ['L', 'M', 'Q', 'H']) {
        const text = `Tupik ${i} ${'x'.repeat(i)}`;
        const scores = Array.from({ length: 8 }, (_, m) => penaltyOf(qr.encode(text, { ecc, mask: m }).modules));
        expect(qr.encode(text, { ecc }).mask, `${text} ${ecc}`).toBe(scores.indexOf(Math.min(...scores)));
      }
    }
  });

  it('rates a dark share of exactly 60% at 10 for the balance rule, and one module more at 20', () => {
    // The script's own penalty, taken out of the readable source and run alone, so the boundary is pinned on the code
    // that picks the mask and not only on penaltyOf above.
    const start = readable.indexOf('const penalty = (m) => {');
    const end = readable.indexOf('\n  };\n', start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const penalty = vm.runInNewContext(`(() => { ${readable.slice(start, end + 5)} return penalty; })()`);
    // 25x25, every row and column `11010` shifted by one per row: 15 of 25 modules dark on each line, 375 of 625 in
    // all (60%), with no run of five, no 2x2 block and no finder-like pattern, so the balance rule is the whole score.
    // 60% is exactly two 5% steps from half: ceil(2) - 1 = 1 step, 10 points, not 20.
    const sixty = Array.from({ length: 25 }, (_, y) => Array.from({ length: 25 }, (_, x) => [1, 1, 0, 1, 0][(x + y) % 5] === 1));
    expect(sixty.flat().filter(Boolean)).toHaveLength(375);
    expect(penalty(sixty)).toBe(10);
    expect(penaltyOf(sixty)).toBe(10);
    // One light module turned dark (376 of 625, past 60%) adds no run, block or finder, and the rating goes to 20.
    const past = sixty.map((row) => [...row]);
    expect(past[0][2]).toBe(false);
    past[0][2] = true;
    expect(penalty(past)).toBe(20);
    expect(penaltyOf(past)).toBe(20);
  });
});

describe('@tupik/ui/js/qr: errors', () => {
  it('refuses text it cannot encode', () => {
    expect(() => qr.encode(42)).toThrow(TypeError);
    expect(() => qr.encode(undefined)).toThrow(TypeError);
    expect(() => qr.encode('')).toThrow(RangeError);
    expect(() => qr.encode('a\uD800b')).toThrow(TypeError);
    expect(() => qr.encode('\uDC00')).toThrow(TypeError);
    expect(() => qr.encode('a'.repeat(2954), { ecc: 'L' })).toThrow(RangeError);
    expect(() => qr.encode('a'.repeat(1274), { ecc: 'H' })).toThrow(RangeError);
    expect(() => qr.encode('é'.repeat(1477), { ecc: 'L' })).toThrow(/2954 bytes/);
  });

  it('refuses options it does not know or cannot use', () => {
    const bad = [
      [null, TypeError], [[], TypeError], ['M', TypeError], [{ level: 'M' }, TypeError], [{ ecc: 'm' }, TypeError], [{ ecc: 'X' }, TypeError],
      [{ mask: 8 }, RangeError], [{ mask: -1 }, RangeError], [{ mask: 1.5 }, TypeError], [{ scale: 2 }, TypeError],
      [{ ecc: null }, TypeError], [{ mask: null }, TypeError], [{ ecc: '' }, TypeError], [{ ecc: 0 }, TypeError],
    ];
    for (const [options, error] of bad) expect(() => qr.encode('HELLO', options), JSON.stringify(options)).toThrow(error);
    const badSvg = [
      [{ scale: 0 }, RangeError], [{ scale: 65 }, RangeError], [{ scale: 1.5 }, TypeError], [{ scale: '4' }, TypeError],
      [{ margin: -1 }, RangeError], [{ margin: 33 }, RangeError], [{ color: '"/><script>' }, TypeError], [{ color: 'url(#x)' }, TypeError],
      [{ background: '' }, TypeError], [{ color: 3 }, TypeError], [{ label: '' }, TypeError], [{ label: '   ' }, TypeError], [{ label: 1 }, TypeError],
      [{ width: 100 }, TypeError],
      [{ scale: null }, TypeError], [{ margin: null }, TypeError], [{ color: null }, TypeError], [{ background: null }, TypeError], [{ label: null }, TypeError],
      [{ label: 'a\u0001b' }, TypeError], [{ label: 'a\u001bb' }, TypeError], [{ label: 'a\0' }, TypeError], [{ label: '\uFFFF' }, TypeError], [{ label: 'a\uD800' }, TypeError],
    ];
    for (const [options, error] of badSvg) expect(() => qr.svgMarkup('HELLO', options), JSON.stringify(options)).toThrow(error);
  });

  it('asks for svgMarkup() when there is no document', () => {
    expect(() => qr.svg('HELLO')).toThrow(/svgMarkup/);
  });
});

describe('@tupik/ui/js/qr: SVG', () => {
  it('writes an accessible SVG with the default size, quiet zone and colours', () => {
    const markup = qr.svgMarkup('HELLO WORLD');
    expect(markup).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 29 29" width="116" height="116" role="img" aria-label="HELLO WORLD" shape-rendering="crispEdges"><title>HELLO WORLD<\/title><rect width="29" height="29" fill="#fff"\/><path fill="#000" d="[^"]+"\/><\/svg>$/);
    const d = /d="([^"]+)"/.exec(markup)[1];
    expect(fromPath(d, 21, 4)).toEqual(qr.matrix('HELLO WORLD'));
  });

  it('follows scale, margin, colours and label', () => {
    const markup = qr.svgMarkup('HELLO WORLD', { ecc: 'H', scale: 10, margin: 0, color: 'var(--tk-fg)', background: 'transparent', label: 'Tupik site' });
    expect(markup).toContain('viewBox="0 0 25 25" width="250" height="250"');
    expect(markup).toContain('aria-label="Tupik site"');
    expect(markup).toContain('<title>Tupik site</title>');
    expect(markup).toContain('fill="var(--tk-fg)"');
    expect(markup).not.toContain('<rect');
    const d = /d="([^"]+)"/.exec(markup)[1];
    expect(fromPath(d, 25, 0)).toEqual(qr.matrix('HELLO WORLD', { ecc: 'H' }));
  });

  it('escapes the text in the markup', () => {
    const text = '<script>alert("x")</script> & \'q\'';
    const markup = qr.svgMarkup(text);
    expect(markup).not.toContain('<script>');
    expect(markup).toContain('aria-label="&#60;script&#62;alert(&#34;x&#34;)&#60;/script&#62; &#38; &#39;q&#39;"');
    expect(markup.match(/</g)).toHaveLength(6); // svg, title, /title, rect, path, /svg
  });

  it('keeps the markup well-formed XML when the text has control characters', () => {
    // A GS1 text uses the group separator (U+001D); a vCard uses line breaks. XML 1.0 refuses the first and keeps the second.
    const text = 'a\u001db\u0001c\nd\te';
    const markup = qr.svgMarkup(text);
    expect(markup).toContain('aria-label="a b c\nd\te"');
    expect(markup).toContain('<title>a b c\nd\te</title>');
    expect(markup).not.toMatch(/[\0-\x08\v\f\x0e-\x1f]/);
    expect(fromPath(/d="([^"]+)"/.exec(markup)[1], 21, 4)).toEqual(qr.matrix(text));
    expect(qr.svgMarkup('\u0001\u0002')).toContain('aria-label="QR code"');
    expect(qr.svgMarkup('ok', { label: 'line\nbreak' })).toContain('<title>line\nbreak</title>');
    const { qr: domQr } = load(minified, { document: fakeDocument() });
    const svg = domQr.svg(text);
    expect(svg.getAttribute('aria-label')).toBe('a b c\nd\te');
    expect(svg.children[0].textContent).toBe('a b c\nd\te');
    expect(() => domQr.svg('ok', { label: 'a\u001db' })).toThrow(/XML/);
  });

  it('falls back to the label "QR code" when the text has nothing left to read once cleaned', () => {
    // The default label is the text with each character XML refuses turned into a space; blank after that, it is "QR code".
    const { qr: domQr } = load(minified, { document: fakeDocument() });
    for (const text of ['   ', '\u001d \u0001', '\t\n', '\u0001\u0002']) {
      const markup = qr.svgMarkup(text);
      expect(markup, JSON.stringify(text)).toContain('aria-label="QR code"');
      expect(markup, JSON.stringify(text)).toContain('<title>QR code</title>');
      expect(fromPath(/d="([^"]+)"/.exec(markup)[1], 21, 4)).toEqual(qr.matrix(text));
      const svg = domQr.svg(text);
      expect(svg.getAttribute('aria-label')).toBe('QR code');
      expect(svg.children[0].textContent).toBe('QR code');
    }
    // A text with something readable keeps it as the label, spaces and all.
    expect(qr.svgMarkup(' a ')).toContain('aria-label=" a "');
  });

  it('writes the tab and line break of an explicit label as they are', () => {
    // XML 1.0 allows both, so the label is accepted and written unchanged in the attribute and in <title>. An XML parser
    // reading the markup normalizes each of them to a space in the attribute value, and keeps them in <title>.
    const label = 'Tupik\tsite\nhome';
    const markup = qr.svgMarkup('HELLO WORLD', { label });
    expect(markup).toContain('aria-label="Tupik\tsite\nhome"');
    expect(markup).toContain('<title>Tupik\tsite\nhome</title>');
    expect(markup).not.toMatch(/[\0-\x08\v\f\x0e-\x1f]/);
    const { qr: domQr } = load(minified, { document: fakeDocument() });
    const svg = domQr.svg('HELLO WORLD', { label });
    expect(svg.getAttribute('aria-label')).toBe(label);
    expect(svg.children[0].textContent).toBe(label);
  });

  it('builds the same SVG as an element, with textContent and never innerHTML', () => {
    const text = '<b>x</b> & "y"';
    const document = fakeDocument();
    const { qr: domQr } = load(minified, { document });
    const svg = domQr.svg(text, { scale: 2 });
    expect(svg.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(svg.tagName).toBe('svg');
    expect(Object.fromEntries(svg.attributes)).toEqual({ viewBox: '0 0 29 29', width: '58', height: '58', role: 'img', 'aria-label': text, 'shape-rendering': 'crispEdges' });
    expect(svg.children.map((child) => child.tagName)).toEqual(['title', 'rect', 'path']);
    expect(svg.children[0].textContent).toBe(text);
    expect(svg.children[1].getAttribute('fill')).toBe('#fff');
    expect(svg.children[2].getAttribute('fill')).toBe('#000');
    expect(fromPath(svg.children[2].getAttribute('d'), 21, 4)).toEqual(qr.matrix(text));
    expect(document.created.every((el) => el.namespaceURI === 'http://www.w3.org/2000/svg')).toBe(true);
    // Same drawing as the markup.
    expect(svg.children[2].getAttribute('d')).toBe(/d="([^"]+)"/.exec(qr.svgMarkup(text, { scale: 2 }))[1]);
  });
});
