// @ts-check
/*! Tupik UI | MIT */
// Máscaras de campo: input[data-mask] (cpf, cnpj, cep, phone, money ou padrão com 0 e A). Script à parte
// (@tupik/ui/js/mask): funciona com ou sem o ui.js e nada daqui entra nele. Sem dependências.
(() => {
  // A marca fica no documento, não no HTML: carregado duas vezes, os ouvintes não dobram.
  const doc = /** @type {Document & { tkMask?: boolean }} */ (document);
  if (doc.tkMask) return;
  doc.tkMask = true;
  doc.documentElement.classList.add('tk-js');

  const MAX_MONEY = 15;
  const TYPES = ['text', 'tel', 'search'];
  const DIGIT = /^\d$/;
  const LETTER = /\p{L}/u;
  const LITERAL = /^(?=.*[0A])(?:[0A]|[^\p{L}\p{N}])+$/u;

  /** @typedef {{ kind: 'pattern', pattern: string, tokens: string }} PatternMask */
  /** @typedef {{ kind: 'phone', max: number }} PhoneMask */
  /** @typedef {{ kind: 'money', max: number }} MoneyMask */
  /** @typedef {PatternMask | PhoneMask | MoneyMask} Mask */

  /** @param {string} pattern @returns {PatternMask} */
  const patternMask = (pattern) => ({ kind: 'pattern', pattern, tokens: pattern.replace(/[^0A]/g, '') });

  /** @type {Readonly<Record<string, Mask>>} */
  const PRESETS = {
    cpf: patternMask('000.000.000-00'),
    cnpj: patternMask('00.000.000/0000-00'),
    cep: patternMask('00000-000'),
    phone: { kind: 'phone', max: 11 },
    money: { kind: 'money', max: MAX_MONEY },
  };

  /** @param {HTMLInputElement} input @returns {Mask | undefined} */
  const maskOf = (input) => {
    const raw = input.getAttribute('data-mask');
    if (raw === null || raw === '') return undefined;
    const preset = Object.hasOwn(PRESETS, raw) ? PRESETS[raw] : undefined;
    if (preset !== undefined) return preset;
    if (!LITERAL.test(raw)) return undefined;
    return patternMask(raw);
  };

  /** O input aceita máscara e pode ser editado? @param {EventTarget | null} target @returns {HTMLInputElement | null} */
  const usable = (target) => {
    if (!(target instanceof HTMLInputElement) || target.disabled || target.readOnly) return null;
    const type = (target.getAttribute('type') ?? 'text').toLowerCase();
    if (!TYPES.includes(type)) return null;
    return maskOf(target) === undefined ? null : target;
  };

  /** @param {string} raw @returns {string} */
  const digitsOf = (raw) => raw.replace(/\D/g, '');
  /** @param {string} ch @returns {boolean} */
  const isDigit = (ch) => DIGIT.test(ch);

  /** Caracteres que a máscara aceita, na ordem; separadores e caracteres errados caem fora. @param {string} raw @param {Mask} mask @returns {string} */
  const acceptedOf = (raw, mask) => {
    if (mask.kind === 'pattern') {
      let out = '';
      let i = 0;
      for (const ch of raw) {
        const want = mask.tokens[i];
        if (want === undefined) break;
        if ((want === '0' && isDigit(ch)) || (want === 'A' && LETTER.test(ch))) {
          out += ch;
          i++;
        }
      }
      return out;
    }
    return digitsOf(raw).slice(0, mask.max);
  };

  /** @param {Mask} mask @param {string} accepted @returns {string} */
  const format = (mask, accepted) => {
    if (accepted === '') return '';
    if (mask.kind === 'pattern') {
      const chars = [...accepted];
      let out = '';
      let i = 0;
      for (const ch of mask.pattern) {
        if (ch === '0' || ch === 'A') {
          const next = chars[i];
          if (next === undefined) break;
          out += next;
          i++;
        } else out += ch;
      }
      return out;
    }
    if (mask.kind === 'phone') {
      const ddd = accepted.slice(0, 2);
      if (accepted.length <= 2) return `(${accepted}`;
      const rest = accepted.slice(2);
      // 10 dígitos é fixo (4-4); 11 é celular (5-4). Parcial: 4-4 a partir do 5º dígito do assinante.
      if (accepted.length === 11) return `(${ddd}) ${rest.slice(0, 5)}-${rest.slice(5)}`;
      if (rest.length <= 4) return `(${ddd}) ${rest}`;
      return `(${ddd}) ${rest.slice(0, 4)}-${rest.slice(4)}`;
    }
    const digits = accepted.padStart(3, '0');
    const whole = digits.slice(0, -2).replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${whole},${digits.slice(-2)}`;
  };

  /** Posição em `formatted` de cada caractere aceito, na ordem. @param {Mask} mask @param {string} formatted @returns {number[]} */
  const tokenPositions = (mask, formatted) => {
    const positions = [];
    let i = 0;
    let index = 0;
    for (const ch of formatted) {
      if (mask.kind === 'pattern') {
        const want = mask.tokens[i];
        if (want === undefined) break;
        if ((want === '0' && isDigit(ch)) || (want === 'A' && LETTER.test(ch))) {
          positions.push(index);
          i++;
        }
      } else if (isDigit(ch)) positions.push(index);
      index++;
    }
    return positions;
  };

  /** Onde fica o caret depois de `count` caracteres aceitos. @param {Mask} mask @param {string} formatted @param {number} count @returns {number} */
  const caretAt = (mask, formatted, count) => {
    if (count <= 0) return 0;
    const positions = tokenPositions(mask, formatted);
    if (count >= positions.length) return formatted.length;
    const position = positions[count - 1];
    return position === undefined ? formatted.length : position + 1;
  };

  /** @type {WeakMap<HTMLInputElement, string>} */
  const previous = new WeakMap();
  /** @type {WeakSet<HTMLInputElement>} */
  const composing = new WeakSet();

  /** Índice do único caractere que saiu de `prev` para virar `raw`, ou -1. @param {string} prev @param {string} raw @returns {number} */
  const removedAt = (prev, raw) => {
    let i = 0;
    while (i < raw.length && prev[i] === raw[i]) i++;
    return prev.slice(0, i) + prev.slice(i + 1) === raw ? i : -1;
  };

  /** @param {Event} event @returns {string} */
  const inputTypeOf = (event) => {
    const typed = /** @type {Event & { inputType?: unknown }} */ (event);
    return typeof typed.inputType === 'string' ? typed.inputType : '';
  };

  /** @param {HTMLInputElement} input @returns {number} */
  const caretOf = (input) => {
    const start = input.selectionStart;
    const length = input.value.length;
    return typeof start === 'number' && start >= 0 ? Math.min(start, length) : length;
  };

  /** Formata `input.value`; com o caret, devolve-o depois da mesma contagem de caracteres aceitos. @param {HTMLInputElement} input @param {Mask} mask @param {boolean} restoreCaret @param {string} inputType @returns {string} */
  const formatNow = (input, mask, restoreCaret, inputType) => {
    const raw = input.value;
    const prev = previous.get(input);
    const rawCaret = caretOf(input);
    let accepted = acceptedOf(raw, mask);
    let count = acceptedOf(raw.slice(0, rawCaret), mask).length;

    // Backspace/Delete sobre um separador apaga o dígito vizinho, não só o separador. Corte e arrasto
    // selecionado só removem o separador e mantêm os dígitos.
    const deletingKey = inputType === 'deleteContentBackward' || inputType === 'deleteContentForward';
    if (prev !== undefined && prev !== raw && deletingKey && prev.length === raw.length + 1) {
      const prevAccepted = acceptedOf(prev, mask);
      if (prevAccepted === acceptedOf(raw, mask)) {
        const index = removedAt(prev, raw);
        if (index >= 0) {
          const before = acceptedOf(prev.slice(0, index), mask).length;
          if (inputType === 'deleteContentForward') {
            if (before < accepted.length) {
              accepted = accepted.slice(0, before) + accepted.slice(before + 1);
              count = before;
            }
          } else if (before > 0) {
            accepted = accepted.slice(0, before - 1) + accepted.slice(before);
            count = before - 1;
          }
        }
      }
    }

    const formatted = format(mask, accepted);
    if (input.value !== formatted) input.value = formatted;
    previous.set(input, formatted);
    if (restoreCaret && typeof input.setSelectionRange === 'function') {
      const at = caretAt(mask, formatted, Math.min(count, accepted.length));
      input.setSelectionRange(at, at);
    }
    return formatted;
  };

  /** Formata o valor que já está no campo, sem mexer no caret. @param {HTMLInputElement} input */
  const formatExisting = (input) => {
    if (usable(input) === null) return;
    const mask = maskOf(input);
    if (mask === undefined) return;
    const formatted = format(mask, acceptedOf(input.value, mask));
    if (input.value !== formatted) input.value = formatted;
    previous.set(input, formatted);
  };

  const scan = () => {
    for (const el of doc.querySelectorAll('input[data-mask]')) if (el instanceof HTMLInputElement) formatExisting(el);
  };

  doc.addEventListener(
    'input',
    (event) => {
      const input = usable(event.target);
      if (input === null || composing.has(input)) return;
      const mask = maskOf(input);
      if (mask !== undefined) formatNow(input, mask, true, inputTypeOf(event));
    },
    { capture: true, passive: true },
  );

  doc.addEventListener(
    'compositionstart',
    (event) => {
      const input = usable(event.target);
      if (input !== null) composing.add(input);
    },
    { capture: true, passive: true },
  );

  doc.addEventListener(
    'compositionend',
    (event) => {
      const input = event.target instanceof HTMLInputElement ? event.target : null;
      if (input === null || !composing.has(input)) return;
      composing.delete(input);
      const mask = maskOf(input);
      if (mask !== undefined && usable(input) !== null) formatNow(input, mask, true, '');
    },
    { capture: true },
  );

  doc.addEventListener(
    'reset',
    (event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      // O navegador repõe os valores depois dos ouvintes do evento reset: a máscara volta na microtarefa seguinte.
      Promise.resolve().then(() => {
        for (const el of form.querySelectorAll('input[data-mask]')) {
          if (el instanceof HTMLInputElement) formatExisting(el);
        }
      });
    },
    { capture: true },
  );

  scan();
  doc.addEventListener('tk:init', scan);
})();