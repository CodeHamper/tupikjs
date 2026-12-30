// @ts-check
/*! Tupik UI | MIT */
// Código QR: TupikUI.qr.matrix(), .encode(), .svg() e .svgMarkup(). Script à parte (@tupik/ui/js/qr): funciona com ou
// sem o ui.js e nada daqui entra nele. Sem dependências e sem DOM ao carregar: matrix(), encode() e svgMarkup() rodam
// também no servidor; só svg() precisa de document. Modo byte com o texto em UTF-8, versões 1 a 40, correção
// Reed-Solomon L/M/Q/H e a máscara de menor penalidade.
(() => {
  /** @typedef {'L' | 'M' | 'Q' | 'H'} Ecc */
  /** @typedef {{ ecc?: Ecc, mask?: number }} EncodeOptions */
  /** @typedef {EncodeOptions & { scale?: number, margin?: number, color?: string, background?: string, label?: string }} SvgOptions */
  /** @typedef {{ version: number, ecc: Ecc, mask: number, size: number, modules: boolean[][] }} QrCode */

  // Por nível: bits de formato, códigos de correção por bloco e número de blocos (índice = versão; 0 não existe).
  /** @type {Readonly<Record<Ecc, { bits: number, ecc: readonly number[], blocks: readonly number[] }>>} */
  const LEVELS = {
    L: {
      bits: 1,
      ecc: [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
      blocks: [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    },
    M: {
      bits: 0,
      ecc: [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
      blocks: [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
    },
    Q: {
      bits: 3,
      ecc: [0, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
      blocks: [0, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
    },
    H: {
      bits: 2,
      ecc: [0, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
      blocks: [0, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
    },
  };
  const ECC_NAMES = /** @type {readonly Ecc[]} */ (['L', 'M', 'Q', 'H']);
  const ENCODE_KEYS = ['ecc', 'mask'];
  const SVG_KEYS = [...ENCODE_KEYS, 'scale', 'margin', 'color', 'background', 'label'];
  const MAX_SCALE = 64;
  const MAX_MARGIN = 32;
  // Uma cor CSS ou var(--x): nada de aspas, sinais de marcação nem url().
  const COLOR = /^(?!.*url\s*\()[#\w\s(),.%/+-]{1,64}$/i;
  // O que o XML 1.0 não aceita num documento: controles C0 (menos tab, LF e CR), U+FFFE e U+FFFF. Metade de par
  // substituto fica com hasLoneSurrogate.
  const NOT_XML = /[\0-\x08\v\f\x0e-\x1f\ufffe\uffff]/g;

  /** Metade de um par substituto sem a outra: o UTF-8 trocaria por U+FFFD em silêncio. @param {string} text */
  const hasLoneSurrogate = (text) => {
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      if (c >= 0xdc00 && c <= 0xdfff) return true;
      if (c >= 0xd800 && c <= 0xdbff) {
        const next = text.charCodeAt(i + 1);
        if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
        i++;
      }
    }
    return false;
  };

  // ---- campo de Galois GF(256), polinômio 0x11D

  /** @param {number} x @param {number} y @returns {number} */
  const gfMul = (x, y) => {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11d);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  };

  /** Gerador de grau n, sem o coeficiente líder: raízes α^0 … α^(n-1). @param {number} degree @returns {number[]} */
  const rsDivisor = (degree) => {
    const result = new Array(degree).fill(0);
    result[degree - 1] = 1;
    let root = 1;
    for (let i = 0; i < degree; i++) {
      for (let j = 0; j < degree; j++) {
        result[j] = gfMul(result[j], root);
        if (j + 1 < degree) result[j] ^= result[j + 1];
      }
      root = gfMul(root, 0x02);
    }
    return result;
  };

  /** Resto da divisão dos dados pelo gerador: os códigos de correção. @param {readonly number[]} data @param {readonly number[]} divisor */
  const rsRemainder = (data, divisor) => {
    const result = divisor.map(() => 0);
    for (const b of data) {
      const factor = b ^ /** @type {number} */ (result.shift());
      result.push(0);
      divisor.forEach((coef, i) => (result[i] = /** @type {number} */ (result[i]) ^ gfMul(coef, factor)));
    }
    return result;
  };

  // ---- capacidade

  /** Módulos de dados de uma versão, sem os padrões fixos. @param {number} ver */
  const rawModules = (ver) => {
    let result = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      const align = Math.floor(ver / 7) + 2;
      result -= (25 * align - 10) * align - 55;
      if (ver >= 7) result -= 36;
    }
    return result;
  };

  /** @param {number} ver @param {Ecc} ecc */
  const dataCodewords = (ver, ecc) => Math.floor(rawModules(ver) / 8) - /** @type {number} */ (LEVELS[ecc].ecc[ver]) * /** @type {number} */ (LEVELS[ecc].blocks[ver]);

  /** Bits ocupados por n bytes no modo byte: modo, contagem e os bytes. @param {number} ver @param {number} n */
  const byteBits = (ver, n) => 4 + (ver < 10 ? 8 : 16) + n * 8;

  /** Posições dos padrões de alinhamento numa linha. @param {number} ver @returns {number[]} */
  const alignPositions = (ver) => {
    if (ver === 1) return [];
    const count = Math.floor(ver / 7) + 2;
    const step = Math.floor((ver * 8 + count * 3 + 5) / (count * 4 - 4)) * 2;
    const result = [6];
    for (let pos = ver * 4 + 10; result.length < count; pos -= step) result.splice(1, 0, pos);
    return result;
  };

  // ---- máscaras e penalidade

  /** @type {ReadonlyArray<(x: number, y: number) => boolean>} */
  const MASKS = [
    (x, y) => (x + y) % 2 === 0,
    (_x, y) => y % 2 === 0,
    (x) => x % 3 === 0,
    (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
    (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
  ];

  /** Regras 1 a 4 da norma: sequências, blocos 2×2, padrão parecido com o localizador e equilíbrio. @param {boolean[][]} m */
  const penalty = (m) => {
    const size = m.length;
    let result = 0;
    /** @param {number[]} h */
    const finderLike = (h) => {
      const n = /** @type {number} */ (h[1]);
      const core = n > 0 && h[2] === n && h[3] === n * 3 && h[4] === n && h[5] === n;
      return (core && /** @type {number} */ (h[0]) >= n * 4 && /** @type {number} */ (h[6]) >= n ? 1 : 0) + (core && /** @type {number} */ (h[6]) >= n * 4 && /** @type {number} */ (h[0]) >= n ? 1 : 0);
    };
    /** @param {number} run @param {number[]} h */
    const push = (run, h) => {
      h.pop();
      h.unshift(h[0] === 0 ? run + size : run);
    };
    /** @param {(i: number) => boolean} at */
    const line = (at) => {
      let color = false;
      let run = 0;
      const h = [0, 0, 0, 0, 0, 0, 0];
      for (let i = 0; i < size; i++) {
        if (at(i) === color) {
          run++;
          if (run === 5) result += 3;
          else if (run > 5) result++;
        } else {
          push(run, h);
          if (!color) result += finderLike(h) * 40;
          color = at(i);
          run = 1;
        }
      }
      if (color) {
        push(run, h);
        run = 0;
      }
      push(run + size, h);
      result += finderLike(h) * 40;
    };
    const cell = (/** @type {number} */ x, /** @type {number} */ y) => /** @type {boolean} */ (/** @type {boolean[]} */ (m[y])[x]);
    for (let y = 0; y < size; y++) line((x) => cell(x, y));
    for (let x = 0; x < size; x++) line((y) => cell(x, y));
    let dark = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const c = cell(x, y);
        if (c) dark++;
        if (x < size - 1 && y < size - 1 && c === cell(x + 1, y) && c === cell(x, y + 1) && c === cell(x + 1, y + 1)) result += 3;
      }
    }
    const total = size * size;
    return result + (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
  };

  // ---- opções

  /** @param {unknown} options @param {readonly string[]} keys @returns {Record<string, unknown>} */
  const optionsOf = (options, keys) => {
    if (options === undefined) return {};
    if (options === null || typeof options !== 'object' || Array.isArray(options)) throw new TypeError('TupikUI.qr: options must be an object');
    const record = /** @type {Record<string, unknown>} */ (options);
    for (const key of Object.keys(record)) if (!keys.includes(key)) throw new TypeError(`TupikUI.qr: unknown option "${key}"`);
    return record;
  };

  /** @param {Record<string, unknown>} o @param {string} key @param {number} min @param {number} max @param {number} fallback */
  const intOption = (o, key, min, max, fallback) => {
    const value = o[key];
    if (value === undefined) return fallback;
    if (typeof value !== 'number' || !Number.isInteger(value)) throw new TypeError(`TupikUI.qr: ${key} must be an integer`);
    if (value < min || value > max) throw new RangeError(`TupikUI.qr: ${key} must be from ${min} to ${max}`);
    return value;
  };

  /** @param {Record<string, unknown>} o @param {string} key @param {string} fallback */
  const colorOption = (o, key, fallback) => {
    const value = o[key];
    if (value === undefined) return fallback;
    if (typeof value !== 'string' || !COLOR.test(value.trim())) throw new TypeError(`TupikUI.qr: ${key} must be a CSS color`);
    return value.trim();
  };

  // ---- codificação

  /**
   * O símbolo de um texto, sem a zona de silêncio: a menor versão em que ele cabe no nível pedido.
   * @param {string} text
   * @param {EncodeOptions} [options]
   * @returns {QrCode}
   */
  const encode = (text, options) => encodeWith(text, optionsOf(options, ENCODE_KEYS));

  /** @param {unknown} text @param {Record<string, unknown>} o @returns {QrCode} */
  const encodeWith = (text, o) => {
    if (typeof text !== 'string') throw new TypeError('TupikUI.qr: text must be a string');
    if (text === '') throw new RangeError('TupikUI.qr: text is empty');
    if (hasLoneSurrogate(text)) throw new TypeError('TupikUI.qr: text has an unpaired surrogate');
    // Só undefined vale o padrão: null e os outros valores caem no erro, como nas outras opções.
    const ecc = o.ecc === undefined ? 'M' : o.ecc;
    if (typeof ecc !== 'string' || !ECC_NAMES.includes(/** @type {Ecc} */ (ecc))) throw new TypeError('TupikUI.qr: ecc must be "L", "M", "Q" or "H"');
    const level = /** @type {Ecc} */ (ecc);
    const forcedMask = o.mask === undefined ? -1 : intOption(o, 'mask', 0, 7, 0);

    const bytes = new TextEncoder().encode(text);
    let ver = 1;
    while (byteBits(ver, bytes.length) > dataCodewords(ver, level) * 8) {
      if (++ver > 40) throw new RangeError(`TupikUI.qr: text is too long (${bytes.length} bytes in UTF-8; ecc ${level} holds at most ${dataCodewords(40, level) - 3})`);
    }

    // Fluxo de bits: modo 0100, contagem, bytes, terminador, alinhamento ao byte e bytes de enchimento.
    const capacity = dataCodewords(ver, level) * 8;
    /** @type {number[]} */
    const bits = [];
    /** @param {number} value @param {number} length */
    const put = (value, length) => {
      for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
    };
    put(0b0100, 4);
    put(bytes.length, ver < 10 ? 8 : 16);
    for (const b of bytes) put(b, 8);
    put(0, Math.min(4, capacity - bits.length));
    put(0, (8 - (bits.length % 8)) % 8);
    for (let pad = 0xec; bits.length < capacity; pad ^= 0xec ^ 0x11) put(pad, 8);
    /** @type {number[]} */
    const data = [];
    for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((acc, bit) => (acc << 1) | bit, 0));

    // Blocos com correção, intercalados.
    const blockCount = /** @type {number} */ (LEVELS[level].blocks[ver]);
    const eccLength = /** @type {number} */ (LEVELS[level].ecc[ver]);
    const raw = Math.floor(rawModules(ver) / 8);
    const shortBlocks = blockCount - (raw % blockCount);
    const shortLength = Math.floor(raw / blockCount);
    const divisor = rsDivisor(eccLength);
    /** @type {number[][]} */
    const blocks = [];
    for (let i = 0, k = 0; i < blockCount; i++) {
      const dat = data.slice(k, k + shortLength - eccLength + (i < shortBlocks ? 0 : 1));
      k += dat.length;
      const block = [...dat, ...rsRemainder(dat, divisor)];
      if (i < shortBlocks) block.splice(dat.length, 0, -1);
      blocks.push(block);
    }
    /** @type {number[]} */
    const codewords = [];
    for (let i = 0; i <= shortLength; i++) {
      for (const block of blocks) {
        const cw = /** @type {number} */ (block[i]);
        if (cw !== -1 && i < block.length) codewords.push(cw);
      }
    }

    // Padrões fixos.
    const size = ver * 4 + 17;
    const modules = Array.from({ length: size }, () => new Array(size).fill(false));
    const fixed = Array.from({ length: size }, () => new Array(size).fill(false));
    /** @param {number} x @param {number} y @param {boolean} dark */
    const set = (x, y, dark) => {
      /** @type {boolean[]} */ (modules[y])[x] = dark;
      /** @type {boolean[]} */ (fixed[y])[x] = true;
    };
    for (let i = 0; i < size; i++) {
      set(6, i, i % 2 === 0);
      set(i, 6, i % 2 === 0);
    }
    for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const x = /** @type {number} */ (cx) + dx;
          const y = /** @type {number} */ (cy) + dy;
          const d = Math.max(Math.abs(dx), Math.abs(dy));
          if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4);
        }
      }
    }
    const align = alignPositions(ver);
    align.forEach((ax, i) => {
      align.forEach((ay, j) => {
        const corner = (i === 0 && j === 0) || (i === 0 && j === align.length - 1) || (i === align.length - 1 && j === 0);
        if (corner) return;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      });
    });
    /** @param {number} mask */
    const drawFormat = (mask) => {
      const value = (LEVELS[level].bits << 3) | mask;
      let rem = value;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const word = ((value << 10) | rem) ^ 0x5412;
      const bit = (/** @type {number} */ i) => ((word >>> i) & 1) === 1;
      for (let i = 0; i <= 5; i++) set(8, i, bit(i));
      set(8, 7, bit(6));
      set(8, 8, bit(7));
      set(7, 8, bit(8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
      set(8, size - 8, true);
    };
    drawFormat(0); // reserva a área; a máscara escolhida reescreve
    if (ver >= 7) {
      let rem = ver;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      const word = (ver << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const dark = ((word >>> i) & 1) === 1;
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        set(a, b, dark);
        set(b, a, dark);
      }
    }

    // Dados em zigue-zague, de baixo para cima, em colunas duplas da direita para a esquerda.
    let n = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
          if (!(/** @type {boolean[]} */ (fixed[y])[x]) && n < codewords.length * 8) {
            /** @type {boolean[]} */ (modules[y])[x] = ((/** @type {number} */ (codewords[n >>> 3]) >>> (7 - (n & 7))) & 1) === 1;
            n++;
          }
        }
      }
    }

    /** @param {number} mask */
    const applyMask = (mask) => {
      const fn = /** @type {(x: number, y: number) => boolean} */ (MASKS[mask]);
      for (let y = 0; y < size; y++) {
        const row = /** @type {boolean[]} */ (modules[y]);
        const fix = /** @type {boolean[]} */ (fixed[y]);
        for (let x = 0; x < size; x++) if (!fix[x] && fn(x, y)) row[x] = !row[x];
      }
    };
    let mask = forcedMask;
    if (mask < 0) {
      let best = Infinity;
      for (let candidate = 0; candidate < 8; candidate++) {
        applyMask(candidate);
        drawFormat(candidate);
        const score = penalty(modules);
        if (score < best) {
          best = score;
          mask = candidate;
        }
        applyMask(candidate); // XOR de novo desfaz
      }
    }
    applyMask(mask);
    drawFormat(mask);
    return { version: ver, ecc: level, mask, size, modules };
  };

  /**
   * Só a matriz: linhas de cima para baixo, `true` é módulo escuro. Sem a zona de silêncio.
   * @param {string} text
   * @param {EncodeOptions} [options]
   * @returns {boolean[][]}
   */
  const matrix = (text, options) => encode(text, options).modules;

  // ---- SVG

  /** @param {string} text @param {unknown} options */
  const prepare = (text, options) => {
    const o = optionsOf(options, SVG_KEYS);
    const code = encodeWith(text, o);
    const scale = intOption(o, 'scale', 1, MAX_SCALE, 4);
    const margin = intOption(o, 'margin', 0, MAX_MARGIN, 4);
    const color = colorOption(o, 'color', '#000');
    const background = colorOption(o, 'background', '#fff');
    // O rótulo vai para <title> e aria-label: um caractere que o XML 1.0 não aceita deixaria o SVG malformado.
    // O rótulo explícito com um deles é recusado; o padrão (o próprio texto) troca cada um por espaço, e um texto só de
    // controles fica com o rótulo "QR code".
    const fromText = text.replace(NOT_XML, ' ');
    const label = o.label === undefined ? (fromText.trim() === '' ? 'QR code' : fromText) : o.label;
    if (typeof label !== 'string' || label.trim() === '') throw new TypeError('TupikUI.qr: label must be a non-empty string');
    if (label.search(NOT_XML) !== -1 || hasLoneSurrogate(label)) throw new TypeError('TupikUI.qr: label has a character XML does not allow');
    // Um retângulo por sequência horizontal de módulos escuros.
    let d = '';
    code.modules.forEach((row, y) => {
      for (let x = 0; x < code.size; x++) {
        if (!row[x]) continue;
        let end = x;
        while (end + 1 < code.size && row[end + 1]) end++;
        d += `M${x + margin} ${y + margin}h${end - x + 1}v1h-${end - x + 1}z`;
        x = end;
      }
    });
    const box = code.size + margin * 2;
    const transparent = /^(transparent|none)$/i.test(background);
    return { box, px: box * scale, d, color, background, transparent, label };
  };

  /** @param {string} value */
  const escapeXml = (value) => value.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

  /**
   * O SVG como texto, para o servidor ou para gravar em arquivo. Todo texto do usuário sai escapado.
   * @param {string} text
   * @param {SvgOptions} [options]
   * @returns {string}
   */
  const svgMarkup = (text, options) => {
    const s = prepare(text, options);
    const label = escapeXml(s.label);
    const bg = s.transparent ? '' : `<rect width="${s.box}" height="${s.box}" fill="${escapeXml(s.background)}"/>`;
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s.box} ${s.box}" width="${s.px}" height="${s.px}" role="img" aria-label="${label}" shape-rendering="crispEdges">` +
      `<title>${label}</title>${bg}<path fill="${escapeXml(s.color)}" d="${s.d}"/></svg>`
    );
  };

  /**
   * O SVG como elemento, montado com createElementNS e textContent (nunca innerHTML).
   * @param {string} text
   * @param {SvgOptions} [options]
   * @returns {SVGSVGElement}
   */
  const svg = (text, options) => {
    const s = prepare(text, options);
    const doc = globalThis.document;
    if (doc === undefined) throw new TypeError('TupikUI.qr: svg() needs a document; use svgMarkup() on the server');
    const NS = 'http://www.w3.org/2000/svg';
    /** @param {string} tag @param {Record<string, string | number>} attrs */
    const el = (tag, attrs) => {
      const node = doc.createElementNS(NS, tag);
      for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
      return node;
    };
    const root = /** @type {SVGSVGElement} */ (
      el('svg', { viewBox: `0 0 ${s.box} ${s.box}`, width: s.px, height: s.px, role: 'img', 'aria-label': s.label, 'shape-rendering': 'crispEdges' })
    );
    const title = el('title', {});
    title.textContent = s.label;
    root.appendChild(title);
    if (!s.transparent) root.appendChild(el('rect', { width: s.box, height: s.box, fill: s.background }));
    root.appendChild(el('path', { fill: s.color, d: s.d }));
    return root;
  };

  // Junta ao TupikUI que já existir (o ui.js faz o mesmo), em qualquer ordem de carga.
  const host = /** @type {typeof globalThis & { TupikUI?: Record<string, unknown> }} */ (globalThis);
  host.TupikUI = Object.assign(host.TupikUI ?? {}, { qr: Object.freeze({ encode, matrix, svg, svgMarkup }) });
})();
