import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { buildScript, buildUi } from '../scripts/build.mjs';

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

  it('bundles ui.js, fields.js and files.js into one script, in that order', () => {
    const ui = script.indexOf('comportamentos opcionais');
    const fields = script.indexOf('campos especiais');
    const files = script.indexOf('envio de arquivos');
    expect(ui).toBeGreaterThanOrEqual(0);
    expect(fields).toBeGreaterThan(ui);
    expect(files).toBeGreaterThan(fields);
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
