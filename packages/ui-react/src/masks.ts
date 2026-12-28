import type { ComponentPropsWithoutRef } from 'react';

/** How a field writes what the person types. `value` is the text without the punctuation: `11987654321`, not `(11) 98765-4321`. */
export interface Mask {
  /** Takes the value out of a text: typed, pasted, or already formatted. */
  clean(text: string): string;
  /** Writes a value the way people read it. A value that is not complete yet gets only the punctuation it has reached. */
  format(value: string): string;
  /** The text grows from the right, as an amount of money does, so the caret keeps its distance from the end. */
  readonly fromEnd?: boolean | undefined;
  /** Attributes the field gets, for the keyboard of the phone and the autofill. The ones of the application win. */
  readonly input?: Readonly<Pick<ComponentPropsWithoutRef<'input'>, 'type' | 'inputMode' | 'autoComplete' | 'autoCapitalize' | 'spellCheck'>> | undefined;
}

const SLOTS: Readonly<Record<string, RegExp>> = { '0': /\d/, A: /[a-z]/i, '*': /[a-z\d]/i };

/**
 * A mask of fixed length: `0` is a digit, `A` a letter and `*` either of them; letters come out in capitals. Everything else is
 * punctuation, which cannot be a letter or a digit.
 */
export function patternMask(pattern: string, input: Mask['input'] = pattern.match(/[A*]/) ? { inputMode: 'text', autoCapitalize: 'characters', spellCheck: false } : { inputMode: 'numeric' }): Mask {
  const slots = [...pattern].flatMap((char) => SLOTS[char] ?? []);
  const wrong = [...pattern].find((char) => !SLOTS[char] && /[\p{L}\p{N}]/u.test(char));
  if (wrong !== undefined || slots.length === 0) {
    throw new TypeError(`patternMask(${JSON.stringify(pattern)}): use 0 for a digit, A for a letter and * for either${wrong === undefined ? '; there is none of them' : `, not ${JSON.stringify(wrong)}`}`);
  }
  return {
    clean(text) {
      let value = '';
      for (const char of text) if (slots[value.length]?.test(char)) value += char.toUpperCase();
      return value;
    },
    format(value) {
      let text = '';
      let at = 0;
      for (const char of pattern) {
        // The punctuation comes with the character after it, so Backspace at the end always takes out something that counts.
        if (at >= value.length) break;
        text += SLOTS[char] ? value[at++] : char;
      }
      return text;
    },
    input,
  };
}

const landline = patternMask('(00) 0000-0000');
const mobile = patternMask('(00) 00000-0000');

/** Brazilian phone with area code. A number that starts with 9 is a mobile one, with 9 digits. A pasted `+55` goes away. */
const phone: Mask = {
  clean(text) {
    const digits = text.replace(/\D/g, '');
    // 55 is also an area code. The field writes parentheses, so a text without them came from outside: the length then tells which is which.
    const country = digits.startsWith('55') && (text.trim().startsWith('+') || (!text.includes('(') && digits.length > 11));
    return (country ? digits.slice(2) : digits).slice(0, 11);
  },
  format: (value) => (value.length > 10 || value[2] === '9' ? mobile : landline).format(value),
  input: { type: 'tel', inputMode: 'tel', autoComplete: 'tel-national' },
};

export interface CurrencyMaskOptions {
  /** Digits of the minor unit. Default: `2`. */
  readonly decimals?: number | undefined;
  /** Default: `,`. */
  readonly decimal?: string | undefined;
  /** Default: `.`. */
  readonly group?: string | undefined;
}

/**
 * An amount of money, typed from the cents up. The value is the number of minor units, as a text without a decimal point: `123456`
 * is 1.234,56. No negative amounts. It stops at 15 digits, which a JavaScript number still holds exactly.
 */
export function currencyMask({ decimals = 2, decimal = ',', group = '.' }: CurrencyMaskOptions = {}): Mask {
  return {
    clean(text) {
      const digits = text.replace(/\D/g, '');
      return digits && (digits.replace(/^0+/, '').slice(0, 15) || '0');
    },
    format(value) {
      if (value === '') return '';
      const digits = value.padStart(decimals + 1, '0');
      const units = digits.slice(0, digits.length - decimals).replace(/\B(?=(\d{3})+$)/g, group);
      return decimals > 0 ? `${units}${decimal}${digits.slice(-decimals)}` : units;
    },
    fromEnd: true,
    input: { inputMode: 'numeric', autoComplete: 'off' },
  };
}

/** The Brazilian masks. `cnpj` takes letters in the first 12 positions, as the numbers issued since July 2026 do. None of them checks the verification digits. */
export const masks = {
  phone,
  cpf: patternMask('000.000.000-00'),
  cnpj: patternMask('**.***.***/****-00'),
  cep: patternMask('00000-000', { inputMode: 'numeric', autoComplete: 'postal-code' }),
  currency: currencyMask(),
} as const satisfies Readonly<Record<string, Mask>>;

export type MaskName = keyof typeof masks;

export const maskOf = (mask: MaskName | Mask): Mask => (typeof mask === 'string' ? masks[mask] : mask);

/** What an edit was, for the caret: which side of the punctuation it stops on. */
type Edit = 'back' | 'forward' | 'insert';

/**
 * Where the caret goes in `formatted`, given where it was in the text the browser left. It stays next to the same characters.
 * Punctuation counts for nothing, so a deletion that only took punctuation moves over it, and the next one deletes a character.
 */
export function caretAfter(mask: Mask, text: string, caret: number, formatted: string, edit: Edit): number {
  const count = (part: string): number => (mask.fromEnd ? part.replace(/\D/g, '') : mask.clean(part)).length;
  const kept = mask.fromEnd ? count(text.slice(caret)) : count(text.slice(0, caret));
  // Typing at the end stays at the end.
  if (edit === 'insert' && caret === text.length) return formatted.length;
  const places = Array.from({ length: formatted.length + 1 }, (_, at) => at).filter((at) => count(mask.fromEnd ? formatted.slice(at) : formatted.slice(0, at)) === kept);
  return (edit === 'forward' ? places.at(-1) : places[0]) ?? (mask.fromEnd ? 0 : formatted.length);
}
