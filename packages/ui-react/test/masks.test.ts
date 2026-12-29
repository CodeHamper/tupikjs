import { describe, expect, it } from 'vitest';
import { currencyMask, masks, patternMask, type Mask } from '../src/index.js';
import { caretAfter } from '../src/masks.js';

const write = (mask: Mask, text: string) => mask.format(mask.clean(text));

describe('masks', () => {
  it.each([
    ['phone', '11987654321', '(11) 98765-4321'],
    ['phone', '1133334444', '(11) 3333-4444'],
    ['cpf', '12345678909', '123.456.789-09'],
    ['cnpj', '12345678000195', '12.345.678/0001-95'],
    ['cnpj', '12abc34501de35', '12.ABC.345/01DE-35'],
    ['cep', '01310100', '01310-100'],
    ['currency', '123456789', '1.234.567,89'],
    ['currency', '5', '0,05'],
    ['currency', '0', '0,00'],
  ] as const)('%s writes %s as %s, and reads it back', (name, value, formatted) => {
    const mask = masks[name];
    expect(mask.format(mask.clean(value))).toBe(formatted);
    expect(mask.clean(formatted)).toBe(value.toUpperCase());
    expect(write(mask, formatted)).toBe(formatted);
  });

  it.each(Object.keys(masks) as (keyof typeof masks)[])('%s: an empty value is an empty text, and other characters go away', (name) => {
    expect(write(masks[name], '')).toBe('');
    expect(write(masks[name], ' -/.() ')).toBe('');
  });

  it('writes only the punctuation a partial value has reached', () => {
    expect(['1', '11', '119', '1198765', '11987654'].map((value) => write(masks.phone, value))).toEqual(['(1', '(11', '(11) 9', '(11) 98765', '(11) 98765-4']);
    expect(write(masks.cpf, '123')).toBe('123');
  });

  it('cuts what does not fit', () => {
    expect(write(masks.cpf, '123456789091234')).toBe('123.456.789-09');
    expect(masks.currency.clean('1'.repeat(20))).toBe('1'.repeat(15));
  });

  it('takes the country code out of a phone from outside, and leaves area code 55 alone', () => {
    for (const text of ['+55 11 98765-4321', '5511987654321', '+5511987654321']) expect(masks.phone.clean(text), text).toBe('11987654321');
    expect(masks.phone.clean('551133334444')).toBe('1133334444');
    expect(masks.phone.clean('55987654321')).toBe('55987654321');
    // One digit too many in a complete number of area code 55.
    expect(masks.phone.clean('(55) 98765-43210')).toBe('55987654321');
  });

  it('keeps letters out of the verification digits of a CNPJ', () => {
    expect(masks.cnpj.clean('12ABC34501DEXY35')).toBe('12ABC34501DE35');
  });

  it('writes other currencies', () => {
    expect(write(currencyMask({ decimal: '.', group: ',' }), '123456')).toBe('1,234.56');
    expect(write(currencyMask({ decimals: 0 }), '1234')).toBe('1.234');
    expect(write(currencyMask({ decimals: 0 }), '0')).toBe('0');
  });

  it('makes a mask from a pattern, and says what is wrong with one', () => {
    expect(write(patternMask('AAA-0*00'), 'abc1d23')).toBe('ABC-1D23');
    expect(patternMask('AAA-0*00').input).toMatchObject({ inputMode: 'text', autoCapitalize: 'characters' });
    expect(patternMask('00-00').input).toEqual({ inputMode: 'numeric' });
    expect(() => patternMask('+99 000')).toThrow(/"\+99 000".*not "9"/);
    expect(() => patternMask('--')).toThrow('there is none of them');
  });
});

describe('caretAfter', () => {
  it.each([
    // text the browser left, with | for the caret, then the edit, then the result
    ['(11|) 98765-4321', 'back', '(11|) 98765-4321'],
    ['(11|98765-4321', 'forward', '(11) |98765-4321'],
    ['(119|) 8765-4321', 'insert', '(11) 9|8765-4321'],
    ['|', 'back', '|'],
  ] as const)('phone: %s after %s is %s', (before, how, after) => {
    const text = before.split('|').join('');
    const formatted = write(masks.phone, text);
    const at = caretAfter(masks.phone, text, before.indexOf('|'), formatted, how);
    expect(`${formatted.slice(0, at)}|${formatted.slice(at)}`).toBe(after);
  });

  it.each([
    ['1|234,56', 'back', '1|.234,56'],
    ['1.2934|,56', 'insert', '12.934|,56'],
    ['1.2|4,56', 'back', '12|4,56'],
  ] as const)('currency: %s after %s is %s', (before, how, after) => {
    const text = before.split('|').join('');
    const formatted = write(masks.currency, text);
    const at = caretAfter(masks.currency, text, before.indexOf('|'), formatted, how);
    expect(`${formatted.slice(0, at)}|${formatted.slice(at)}`).toBe(after);
  });
});
