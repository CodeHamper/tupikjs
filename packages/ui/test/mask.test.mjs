// Field masks (input[data-mask]) on the minified script that people load: presets, literal patterns, caret,
// composition, reset, dynamic fields and the separate script contract.
import { describe, expect, it } from 'vitest';
import { buildMaskScript, buildScript, minifyScript } from '../scripts/build.mjs';
import { runPage } from './mini-dom.mjs';

const mask = await minifyScript(await buildMaskScript());
const ui = await minifyScript(await buildScript());

/** @param {(h: Function) => unknown} build @param {Record<string, unknown>} [options] */
const run = (build, { script = mask, ...options } = {}) => {
  const page = runPage(/** @type {string} */ (script), build, { lang: 'en', ...options });
  return { ...page, el: (/** @type {string} */ id) => page.document.getElementById(id) };
};

const field = (h, id, attrs = {}) => h('input', { id, class: 'input', type: 'text', ...attrs });

/** A browser edit: sets the value and the caret, then fires input with its inputType. */
const edit = (page, input, value, caret = value.length, inputType = 'insertText') => {
  input.value = value;
  input.selectionStart = caret;
  input.selectionEnd = caret;
  page.fire(input, 'input', { bubbles: true, inputType });
};

const pages = (attrsList) => {
  const page = run((h) => attrsList.map((attrs, i) => field(h, `f${i}`, attrs)));
  const at = (i) => page.el(`f${i}`);
  return { page, at };
};

describe('field mask: presets and literal patterns', () => {
  it('formats CPF, CNPJ and CEP, including partial values and clamping', () => {
    const { page, at } = pages([
      { 'data-mask': 'cpf', value: '12345678909' },
      { 'data-mask': 'cpf', value: '1234' },
      { 'data-mask': 'cpf', value: '123456789099999' },
      { 'data-mask': 'cnpj', value: '12345678000199' },
      { 'data-mask': 'cep', value: '12345678' },
      { 'data-mask': 'cep', value: '1234' },
      { 'data-mask': 'cep', value: '12345' },
    ]);
    expect(at(0).value).toBe('123.456.789-09');
    expect(at(1).value).toBe('123.4');
    expect(at(2).value).toBe('123.456.789-09');
    expect(at(3).value).toBe('12.345.678/0001-99');
    expect(at(4).value).toBe('12345-678');
    expect(at(5).value).toBe('1234');
    expect(at(6).value).toBe('12345-');

    edit(page, at(1), '12a34b56789c09');
    expect(at(1).value).toBe('123.456.789-09');
  });

  it('keeps invalid characters out of digit presets instead of keeping them', () => {
    const { page, at } = pages([{ 'data-mask': 'cpf', value: '123.456' }]);
    edit(page, at(0), '123.456a');
    expect(at(0).value).toBe('123.456.');
    edit(page, at(0), '12345678909xyz');
    expect(at(0).value).toBe('123.456.789-09');
  });

  it('formats Brazilian phones: 10 digits landline, 11 digits mobile, deterministic partials', () => {
    const { page, at } = pages([
      { 'data-mask': 'phone', value: '1122223333' },
      { 'data-mask': 'phone', value: '11922223333' },
      { 'data-mask': 'phone', value: '11987654321' },
      { 'data-mask': 'phone', value: '119876543210' },
    ]);
    expect(at(0).value).toBe('(11) 2222-3333');
    expect(at(1).value).toBe('(11) 92222-3333');
    expect(at(2).value).toBe('(11) 98765-4321');
    expect(at(3).value).toBe('(11) 98765-4321');

    const partial = pages([{ 'data-mask': 'phone', value: '' }]);
    const { page: p, at: a } = partial;
    const input = a(0);
    const steps = [
      ['1', '(1'],
      ['11', '(11'],
      ['113', '(11) 3'],
      ['113333', '(11) 3333'],
      ['1133334', '(11) 3333-4'],
      ['1198765432', '(11) 9876-5432'],
      ['11987654321', '(11) 98765-4321'],
    ];
    for (const [raw, want] of steps) {
      edit(p, input, raw);
      expect(input.value, raw).toBe(want);
    }
  });

  it('pastes formatted phone values and normalizes them', () => {
    const { page, at } = pages([{ 'data-mask': 'phone' }, { 'data-mask': 'cpf' }]);
    edit(page, at(0), '11 98765-4321', 15, 'insertFromPaste');
    expect(at(0).value).toBe('(11) 98765-4321');
    edit(page, at(0), '(11) 3333-4444', 14, 'insertFromPaste');
    expect(at(0).value).toBe('(11) 3333-4444');
    edit(page, at(1), '123.456.789-09', 14, 'insertFromPaste');
    expect(at(1).value).toBe('123.456.789-09');
  });

  it('formats money from the right, with no currency symbol, and clamps to 15 digits', () => {
    const { page, at } = pages([
      { 'data-mask': 'money', value: '5' },
      { 'data-mask': 'money', value: '1234' },
      { 'data-mask': 'money', value: '123456' },
      { 'data-mask': 'money', value: '' },
    ]);
    expect(at(0).value).toBe('0,05');
    expect(at(1).value).toBe('12,34');
    expect(at(2).value).toBe('1.234,56');
    expect(at(3).value).toBe('');

    edit(page, at(0), '0005');
    expect(at(0).value).toBe('0,05');
    edit(page, at(1), '123456789');
    expect(at(1).value).toBe('1.234.567,89');
    expect(at(1).value).not.toContain('R$');
    edit(page, at(2), '1'.repeat(16));
    expect(at(2).value).toBe('1.111.111.111.111,11');

    edit(page, at(3), 'abc');
    expect(at(3).value).toBe('');
  });

  it('formats literal patterns with 0 for digits and A for letters, with separators', () => {
    const { page, at } = pages([
      { 'data-mask': '00000-000', value: '12345678' },
      { 'data-mask': 'AA-0000', value: 'ab1234' },
      { 'data-mask': 'AA-0000', value: 'AB-1234' },
      { 'data-mask': 'AA-0000', value: 'a1b23' },
      { 'data-mask': '00/00/0000', value: '10122026' },
    ]);
    expect(at(0).value).toBe('12345-678');
    expect(at(1).value).toBe('ab-1234');
    expect(at(2).value).toBe('AB-1234');
    expect(at(3).value).toBe('ab-23');
    expect(at(4).value).toBe('10/12/2026');

    edit(page, at(0), '12a34b567c8');
    expect(at(0).value).toBe('12345-678');
  });

  it('ignores unknown names and invalid patterns safely, and works on an input without the class', () => {
    const page = run((h) => [
      field(h, 'unknown', { 'data-mask': 'nope', value: '123' }),
      field(h, 'numeric', { 'data-mask': '999-999', value: '123' }),
      field(h, 'lower', { 'data-mask': 'aa-00', value: 'ab12' }),
      field(h, 'proto', { 'data-mask': 'toString', value: '123' }),
      field(h, 'empty', { 'data-mask': '', value: '123' }),
      h('input', { id: 'plain', 'data-mask': 'cpf', value: '12345678909' }),
    ]);
    for (const id of ['unknown', 'numeric', 'lower', 'proto', 'empty']) {
      expect(page.el(id).value, id).toBe(id === 'lower' ? 'ab12' : '123');
      edit(page, page.el(id), '98765432100');
      expect(page.el(id).value, id).toBe('98765432100');
    }
    expect(page.el('plain').value).toBe('123.456.789-09');
  });
});

describe('field mask: init and eligibility', () => {
  it('formats existing values on load, leaves disabled and readonly fields alone', () => {
    const { page, at } = pages([
      { 'data-mask': 'cpf', value: '12345678909' },
      { 'data-mask': 'money', value: '1234' },
      { 'data-mask': 'cpf', value: '12345678909', disabled: '' },
      { 'data-mask': 'cpf', value: '12345678909', readonly: '' },
      { 'data-mask': 'cpf', value: '12345678909', type: 'number' },
      { 'data-mask': 'cpf', value: '12345678909', type: 'email' },
    ]);
    expect(at(0).value).toBe('123.456.789-09');
    expect(at(1).value).toBe('12,34');
    expect(at(2).value).toBe('12345678909');
    expect(at(3).value).toBe('12345678909');
    expect(at(4).value).toBe('12345678909');
    expect(at(5).value).toBe('12345678909');

    edit(page, at(2), '123.456.789-09');
    expect(at(2).value).toBe('123.456.789-09');
    edit(page, at(3), '123.456.789-09');
    expect(at(3).value).toBe('123.456.789-09');
    edit(page, at(4), '123.456.789-09');
    expect(at(4).value).toBe('123.456.789-09');
  });

  it('accepts text, tel and search inputs and leaves other attributes untouched', () => {
    const { page, at } = pages([
      { 'data-mask': 'phone', type: 'tel', inputmode: 'numeric', autocomplete: 'tel', 'aria-invalid': 'true', 'aria-label': 'Phone', value: '11987654321' },
      { 'data-mask': 'cep', type: 'search', value: '12345678' },
    ]);
    const phone = at(0);
    expect(phone.value).toBe('(11) 98765-4321');
    for (const [name, value] of [
      ['type', 'tel'],
      ['inputmode', 'numeric'],
      ['autocomplete', 'tel'],
      ['aria-invalid', 'true'],
      ['aria-label', 'Phone'],
    ]) {
      expect(phone.getAttribute(name), name).toBe(value);
    }
    expect(at(1).value).toBe('12345-678');
  });
});

describe('field mask: caret, paste, cut and composition', () => {
  it('keeps the caret after the same count of accepted digits on a middle insert', () => {
    const { page, at } = pages([{ 'data-mask': 'cpf', value: '1234567890' }]);
    const input = at(0);
    expect(input.value).toBe('123.456.789-0');
    const initial = input.value;
    const raw = initial.slice(0, 5) + '9' + initial.slice(5);
    edit(page, input, raw, 6);
    expect(input.value).toBe('123.495.678-90');
    expect(input.selectionStart).toBe(6);
    expect(input.selectionEnd).toBe(6);
  });

  it('ignores an invalid character inserted in the middle and restores the caret', () => {
    const { page, at } = pages([{ 'data-mask': 'cep', value: '12345678' }]);
    const input = at(0);
    expect(input.value).toBe('12345-678');
    edit(page, input, '12a345-678', 3);
    expect(input.value).toBe('12345-678');
    expect(input.selectionStart).toBe(2);
  });

  it('deletes a digit on Backspace over a separator, both middle and trailing', () => {
    const { page, at } = pages([
      { 'data-mask': 'cpf', value: '12345678909' },
      { 'data-mask': '00000-000', value: '12345' },
    ]);
    const cpf = at(0);
    const sep = cpf.value.slice(0, 3) + cpf.value.slice(4);
    edit(page, cpf, sep, 3, 'deleteContentBackward');
    expect(cpf.value).toBe('124.567.890-9');
    expect(cpf.selectionStart).toBe(2);

    const cep = at(1);
    expect(cep.value).toBe('12345-');
    edit(page, cep, cep.value.slice(0, -1), cep.value.length - 1, 'deleteContentBackward');
    expect(cep.value).toBe('1234');
    expect(cep.selectionStart).toBe(4);
  });

  it('deletes the digit after a separator on forward Delete', () => {
    const { page, at } = pages([{ 'data-mask': 'cpf', value: '12345678909' }]);
    const input = at(0);
    const raw = input.value.slice(0, 3) + input.value.slice(4);
    edit(page, input, raw, 3, 'deleteContentForward');
    expect(input.value).toBe('123.567.890-9');
    expect(input.selectionStart).toBe(3);
  });

  it('pastes a formatted value and then types another digit', () => {
    const { page, at } = pages([{ 'data-mask': 'phone' }]);
    const input = at(0);
    edit(page, input, '(11) 3333-4444', 14, 'insertFromPaste');
    expect(input.value).toBe('(11) 3333-4444');
    expect(input.selectionStart).toBe(14);
    edit(page, input, `${input.value}5`, 15);
    expect(input.value).toBe('(11) 33334-4445');
    expect(input.selectionStart).toBe(15);
  });

  it('handles cut in the middle and formats the remaining value', () => {
    const { page, at } = pages([{ 'data-mask': 'cpf', value: '12345678909' }]);
    const input = at(0);
    const raw = `${input.value.slice(0, 4)}${input.value.slice(7)}`;
    edit(page, input, raw, 4, 'deleteByCut');
    expect(input.value).toBe('123.789.09');
    expect(input.selectionStart).toBe(3);
  });

  it('keeps every digit when a separator is cut or dragged away', () => {
    for (const inputType of ['deleteByCut', 'deleteByDrag']) {
      const { page, at } = pages([{ 'data-mask': 'cpf', value: '12345678909' }]);
      const input = at(0);
      expect(input.value, inputType).toBe('123.456.789-09');
      // The browser removes the selected dot (index 3) and leaves the caret there.
      const raw = `${input.value.slice(0, 3)}${input.value.slice(4)}`;
      edit(page, input, raw, 3, inputType);
      expect(input.value, inputType).toBe('123.456.789-09');
      expect(input.selectionStart, inputType).toBe(3);
      expect(input.selectionEnd, inputType).toBe(3);
    }
  });

  it('does not format while an IME composition is open, then formats on compositionend', () => {
    const { page, at } = pages([{ 'data-mask': 'cpf', value: '' }]);
    const input = at(0);
    page.fire(input, 'compositionstart', { bubbles: true });
    edit(page, input, '12345678909');
    expect(input.value).toBe('12345678909');
    page.fire(input, 'compositionend', { bubbles: true });
    expect(input.value).toBe('123.456.789-09');
  });
});

describe('field mask: reset, tk:init and dynamic fields', () => {
  it('formats reset form values again on the next microtask', async () => {
    const page = run((h) => [
      h('form', { id: 'form' }, field(h, 'cpf', { 'data-mask': 'cpf', value: '12345678909' }), field(h, 'money', { 'data-mask': 'money' })),
    ]);
    const cpf = page.el('cpf');
    const money = page.el('money');
    expect(cpf.value).toBe('123.456.789-09');
    cpf.value = '12345678909';
    money.value = '1234';
    page.fire(page.el('form'), 'reset', { bubbles: true });
    expect(cpf.value).toBe('12345678909');
    await Promise.resolve();
    expect(cpf.value).toBe('123.456.789-09');
    expect(money.value).toBe('12,34');
  });

  it('formats a field inserted later with tk:init and delegates input on it before that', () => {
    const page = run(() => []);
    const late = page.h('input', { id: 'late', 'data-mask': 'cpf', value: '12345678909' });
    page.document.body.append(late);
    page.document.dispatchEvent(new page.window.Event('tk:init'));
    expect(late.value).toBe('123.456.789-09');

    const delegated = page.h('input', { id: 'delegated', 'data-mask': 'phone', value: '11987654321' });
    page.document.body.append(delegated);
    expect(delegated.value).toBe('11987654321');
    edit(page, delegated, '11987654321');
    expect(delegated.value).toBe('(11) 98765-4321');
  });

  it('runs without errors on a page with no masked fields', () => {
    const page = run((h) => [h('input', { id: 'plain', type: 'text' })]);
    expect(page.document.documentElement.classes).toContain('tk-js');
    expect(page.globals()).toEqual([]);
  });
});

describe('field mask: script contract', () => {
  it('loaded twice, runs once', () => {
    const page = run((h) => [field(h, 'cpf', { 'data-mask': 'cpf', value: '12345678909' })], { script: `${mask}\n${mask}` });
    expect(page.el('cpf').value).toBe('123.456.789-09');
    expect(page.document.listeners.get('input')).toHaveLength(1);
    expect(page.document.listeners.get('compositionstart')).toHaveLength(1);
  });

  it('alone marks the page with tk-js and declares nothing on it', () => {
    const page = run((h) => [field(h, 'cpf', { 'data-mask': 'cpf' })]);
    expect(page.document.documentElement.classes).toContain('tk-js');
    expect(page.globals()).toEqual([]);
  });

  it('works next to ui.js, in either order', () => {
    for (const script of [`${ui}\n${mask}`, `${mask}\n${ui}`]) {
      const page = run((h) => [field(h, 'cpf', { 'data-mask': 'cpf', value: '12345678909' })], { script });
      expect(page.el('cpf').value).toBe('123.456.789-09');
      expect(page.document.documentElement.classes).toContain('tk-js');
    }
  });

  it('submits the formatted value in the field', () => {
    const page = run((h) => [h('form', { id: 'form' }, field(h, 'cpf', { name: 'cpf', 'data-mask': 'cpf', value: '12345678909' }))]);
    const input = page.el('cpf');
    expect(input.value).toBe('123.456.789-09');
    expect(input.getAttribute('name')).toBe('cpf');
    expect(page.el('form').elements.find((el) => el.getAttribute('name') === 'cpf').value).toBe('123.456.789-09');
  });
});