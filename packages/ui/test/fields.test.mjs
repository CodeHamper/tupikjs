import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { buildScript, buildUi } from '../scripts/build.mjs';

// Os helpers puros vêm do módulo; o topo dele só lê document e <html lang>.
globalThis.document ??= /** @type {any} */ ({ documentElement: { getAttribute: () => 'pt-BR' } });
const { cleanCode, steppedValue, acceptsFile, splitTags } = await import('../src/field-helpers.js');

const out = await buildUi();
const script = await buildScript();

/** Página vazia: o script inteiro roda sem achar nenhum componente e só registra os ouvintes delegados. */
function emptyPage(lang = 'pt-BR') {
  const listeners = [];
  const root = { dataset: {}, classList: { add: () => {} }, getAttribute: (name) => (name === 'lang' ? lang : null) };
  const document = {
    documentElement: root,
    addEventListener: (type) => listeners.push(type),
    querySelectorAll: () => [],
    getElementById: () => null,
  };
  const window = {};
  vm.createContext(Object.assign(window, { document, window, localStorage: { getItem: () => null, setItem: () => {} }, matchMedia: () => ({ matches: false }) }));
  return { window, listeners };
}

describe('@tupik/ui: campos especiais', () => {
  it('ships the new field, choice and upload classes', () => {
    const classes = [
      'otp', 'otp-input', 'otp-slot', 'otp-separator', 'stepper', 'stepper-button', 'range-dual', 'password', 'password-toggle',
      'rating', 'rating-sm', 'rating-lg', 'rating-display', 'progress-ring', 'progress-ring-lg', 'chip', 'chip-remove', 'tag-input',
      'dropzone', 'dropzone-title', 'dropzone-action', 'file-list', 'file-item', 'file-item-name', 'file-item-meta',
    ];
    for (const cls of classes) expect(out.componentClasses).toContain(cls);
  });

  it('bundles ui.js and then the field scripts as one plain script, with fields-init.js last', () => {
    const ui = script.indexOf('comportamentos opcionais');
    const otp = script.indexOf("setups.push(['[data-otp]'");
    const drop = script.indexOf("setups.push(['[data-dropzone]'");
    const init = script.indexOf('const scan =');
    expect(ui).toBeGreaterThanOrEqual(0);
    expect(otp).toBeGreaterThan(ui);
    expect(drop).toBeGreaterThan(otp);
    expect(init).toBeGreaterThan(drop);
    expect(script).not.toMatch(/^(import|export) /m);
  });

  it('runs on a page without any component and delegates clicks and range input', () => {
    const page = emptyPage();
    expect(() => vm.runInContext(script, page.window)).not.toThrow();
    expect(page.listeners.filter((t) => t === 'click').length).toBeGreaterThanOrEqual(2);
    expect(page.listeners).toContain('input');
  });

  it('hides the JS-only buttons when the script does not run', () => {
    expect(out.css).toContain(':root:not(.tk-js) .stepper-button { display: none; }');
    expect(out.css).toContain(':root:not(.tk-js) .password-toggle { display: none; }');
  });
});

describe('@tupik/ui: regras puras dos campos', () => {
  it('cleanCode keeps digits (or drops spaces) and cuts at the length', () => {
    expect(cleanCode('12a 3-45678', true, 6)).toBe('123456');
    expect(cleanCode('ab c1', false, 4)).toBe('abc1');
  });

  it('steppedValue steps, clamps to min/max and avoids float noise', () => {
    const input = (value, step = '', min = '', max = '') => ({ value, step, min, max });
    expect(steppedValue(input('2'), 1)).toBe('3');
    expect(steppedValue(input('0.1', '0.2'), 1)).toBe('0.3');
    expect(steppedValue(input('5', 'any', '0', '5'), 1)).toBe('5');
    expect(steppedValue(input('', '', '1'), -1)).toBe('1');
  });

  it('acceptsFile reads extensions, exact types and type families', () => {
    const pdf = { name: 'Nota.PDF', type: 'application/pdf' };
    const png = { name: 'foto.png', type: 'image/png' };
    expect(acceptsFile('', pdf)).toBe(true);
    expect(acceptsFile('.pdf', pdf)).toBe(true);
    expect(acceptsFile('image/*', png)).toBe(true);
    expect(acceptsFile('image/*, .doc', pdf)).toBe(false);
    expect(acceptsFile('application/pdf', pdf)).toBe(true);
  });

  it('splitTags drops repeats, respects max (0 means none) and keeps the rest', () => {
    expect(splitTags('a, B, b, c', ['A'], 3)).toEqual({ added: ['B', 'c'], rest: '' });
    expect(splitTags('x, y, z', ['a'], 2)).toEqual({ added: ['x'], rest: 'y, z' });
    expect(splitTags('x', [], 0)).toEqual({ added: [], rest: 'x' });
  });
});
