// The published CSS and JS entries: the group entries declare the same layers as the full file, together they hold
// the same rules, every class of the manifest is in one of them, and each one stays under its gzip budget.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { COMPONENTS, CSS_GROUPS, buildDataScript, buildManifestFile, buildMaskScript, buildQrScript, buildScript, buildUi, minifyScript } from '../scripts/build.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const budgets = JSON.parse(await readFile(path.join(root, 'test/budgets.json'), 'utf8'));
const ui = await buildUi();
const manifest = await buildManifestFile(ui.tokens);
const LAYERS = 'tk.tokens, tk.base, tk.layout, tk.components, tk.motion, tk.utilities';

/** Splits CSS into [layer, rule] pairs. Only the top-level blocks of each layer are read; comments and spacing are dropped. */
export function rulesOf(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  const layerRe = /@layer ([\w.]+) \{/g;
  let m;
  while ((m = layerRe.exec(text)) !== null) {
    const layer = m[1];
    let depth = 1;
    let start = layerRe.lastIndex;
    let i = start;
    for (; i < text.length && depth > 0; i++) {
      if (text[i] === '{') depth++;
      else if (text[i] === '}') depth--;
    }
    const body = text.slice(start, i - 1);
    // Top-level items of the body: a rule or an at-rule with its whole block.
    let d = 0;
    let from = 0;
    for (let k = 0; k < body.length; k++) {
      if (body[k] === '{') d++;
      else if (body[k] === '}') {
        d--;
        if (d === 0) {
          out.push([layer, body.slice(from, k + 1).replace(/\s+/g, ' ').trim()]);
          from = k + 1;
        }
      } else if (body[k] === ';' && d === 0) {
        out.push([layer, body.slice(from, k + 1).replace(/\s+/g, ' ').trim()]);
        from = k + 1;
      }
    }
    layerRe.lastIndex = i;
  }
  return out.filter(([, rule]) => rule !== '');
}

const gz = (text) => gzipSync(text).length;
const escapeClass = (name) => name.replace(/([\\.:/%])/g, '\\$1');

describe('@tupik/ui CSS groups', () => {
  it('puts every component in exactly one group', () => {
    const listed = Object.values(CSS_GROUPS).flatMap((group) => group.components ?? []);
    expect(new Set(listed).size).toBe(listed.length);
    expect([...listed].sort()).toEqual([...COMPONENTS].sort());
  });

  it('declares the layer order at the top of every entry, so the import order does not change it', () => {
    for (const [name, group] of Object.entries(ui.groups)) {
      expect(group.css, name).toContain(`@layer ${LAYERS};`);
      // The minified file drops the spaces after the commas.
      expect(group.min, name).toContain(`@layer ${LAYERS.replace(/, /g, ',')};`);
      const declared = group.css.indexOf(`@layer ${LAYERS};`);
      const firstBlock = group.css.search(/@layer tk\.\w+ \{/);
      expect(declared, name).toBeGreaterThanOrEqual(0);
      expect(declared, name).toBeLessThan(firstBlock);
    }
  });

  it('only the base entry carries the tokens; the others read them from it', () => {
    expect(ui.groups.base?.css).toContain(':root {');
    for (const [name, group] of Object.entries(ui.groups)) {
      if (name !== 'base') expect(group.css, name).not.toContain('@layer tk.tokens {');
    }
  });

  it('holds, together, the same rules as the full entry, and nothing else', () => {
    const full = new Set(rulesOf(ui.css).map(([layer, rule]) => `${layer} ${rule}`));
    const union = new Set();
    for (const group of Object.values(ui.groups)) for (const [layer, rule] of rulesOf(group.css)) union.add(`${layer} ${rule}`);
    expect([...union].filter((rule) => !full.has(rule))).toEqual([]);
    expect([...full].filter((rule) => !union.has(rule))).toEqual([]);
  });

  it('has every class of classes.txt and of the manifest in at least one group entry', () => {
    // The scope class lives only in the scoped base, which replaces the base group: it is looked up there alone.
    for (const cls of ui.scopeClasses) expect(ui.scoped.css, cls).toContain(`.${cls}`);
    const all = Object.values(ui.groups).map((group) => group.css).join('\n').concat(ui.scopeClasses.map((cls) => `\n.${cls}`).join(''));
    // Variants (hover:, md:, group-hover:, focus:) are selectors of their own, so each class is looked up as written.
    const listed = ui.classesTxt.split('\n').filter((line) => line && !line.startsWith('#'));
    const fromManifest = manifest.components.flatMap((component) => component.classes.map((cls) => cls.name));
    const missing = [...new Set([...listed, ...fromManifest])].filter((cls) => !all.includes(`.${escapeClass(cls)}`));
    expect(missing).toEqual([]);
  });

  it('exports every group in package.json, as the readable and the minified file', () => {
    const css = (/** @type {string} */ file) => ({ types: './dist/css.d.ts', default: file });
    for (const name of Object.keys(CSS_GROUPS)) {
      expect(pkg.exports[`./css/${name}`], name).toEqual(css(`./dist/css/${name}.css`));
      expect(pkg.exports[`./css/${name}/min`], name).toEqual(css(`./dist/css/${name}.min.css`));
    }
    expect(pkg.exports['./css']).toEqual(css('./dist/ui.css'));
    expect(pkg.exports['./min']).toEqual(css('./dist/ui.min.css'));
    expect(pkg.exports['./tokens']).toEqual(css('./dist/tokens.css'));
    expect(pkg.exports['./js']).toBe('./dist/ui.min.js');
    expect(pkg.exports['./js/readable']).toBe('./dist/ui.js');
    expect(pkg.exports['./js/data']).toBe('./dist/data.min.js');
    expect(pkg.exports['./js/data/readable']).toBe('./dist/data.js');
    expect(pkg.exports['./js/mask']).toBe('./dist/mask.min.js');
    expect(pkg.exports['./js/mask/readable']).toBe('./dist/mask.js');
    expect(pkg.exports['./js/qr']).toBe('./dist/qr.min.js');
    expect(pkg.exports['./js/qr/readable']).toBe('./dist/qr.js');
    // The scoped base replaces css/base (it is not one more group): test/base-scoped.test.mjs checks it.
    expect(pkg.exports['./css/base/scoped']).toEqual(css('./dist/css/base.scoped.css'));
    expect(pkg.exports['./css/base/scoped/min']).toEqual(css('./dist/css/base.scoped.min.css'));
    expect(pkg.sideEffects).toEqual(expect.arrayContaining(['./dist/ui.min.js', './dist/data.min.js', './dist/mask.js', './dist/mask.min.js', './dist/qr.js', './dist/qr.min.js', './dist/css/**/*.css']));
  });

  // TypeScript 6 and later check side-effect imports: without the types, `import '@tupik/ui/css'` is an error (TS2882).
  it.each(['ui', 'ui-blocks', 'ui-charts', 'ui-motion'])('gives every CSS entry of %s a type, before the file', async (name) => {
    const { exports } = JSON.parse(await readFile(path.join(root, '..', name, 'package.json'), 'utf8'));
    const entries = Object.entries(exports).filter(([, target]) => JSON.stringify(target).includes('.css"'));
    expect(entries.length).toBeGreaterThan(0);
    for (const [subpath, target] of entries) expect(Object.entries(target), subpath).toEqual([['types', './dist/css.d.ts'], ['default', expect.stringMatching(/\.css$/)]]);
  });
});

describe('@tupik/ui table on a phone', () => {
  it('changes only the tables with data-responsive', () => {
    // The blocks and the names from data-label: another .table may use data-label for something else.
    const phone = rulesOf(ui.groups.data.css).map(([, rule]) => rule).filter((rule) => rule.startsWith('@media') && rule.includes('td[data-label]'));
    expect(phone).toHaveLength(1);
    const selectors = [...phone[0].slice(phone[0].indexOf('{') + 1).matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim());
    expect(selectors).toContain('.table[data-responsive] td[data-label]::before');
    expect(selectors.filter((selector) => !selector.startsWith('.table[data-responsive] '))).toEqual([]);
    // And no rule outside the phone block writes the label of a cell.
    expect(rulesOf(ui.css).filter(([, rule]) => rule !== phone[0] && /td\[data-label\]/.test(rule))).toEqual([]);
  });

  it('hides only the column headers with nothing to use, never the header of a row', () => {
    // A <th scope="row"> holds data: hidden, the block of its row would have no name.
    const phone = rulesOf(ui.groups.data.css).map(([, rule]) => rule).filter((rule) => rule.startsWith('@media') && rule.includes('td[data-label]'));
    const rules = [...phone[0].slice(phone[0].indexOf('{') + 1).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1].trim(), m[2]]);
    const hidden = rules.filter(([, body]) => /display: none/.test(body)).map(([selector]) => selector);
    expect(hidden).toEqual(['.table[data-responsive] thead th:not(:has(button, input))']);
    const blocks = rules.filter(([, body]) => /display: block/.test(body)).map(([selector]) => selector);
    expect(blocks).toEqual(['.table[data-responsive] :is(thead, tbody, tr, td, tbody th)']);
  });
});

describe('@tupik/ui gzip budgets', () => {
  it('has a budget for every CSS entry and for every script, and no others', async () => {
    expect(Object.keys(budgets.css).sort()).toEqual([...Object.keys(CSS_GROUPS), 'base.scoped', 'full'].sort());
    expect(Object.keys(budgets.js)).toEqual(['min', 'data', 'mask', 'qr']);
  });

  it.each(Object.keys(CSS_GROUPS))('the %s entry is under its budget', (name) => {
    const size = gz(ui.groups[name].min);
    expect(size, `${name}: ${size} bytes gzip, budget ${budgets.css[name]}`).toBeLessThanOrEqual(budgets.css[name]);
  });

  it('the full entry is under its budget', () => {
    const size = gz(ui.min);
    expect(size, `full: ${size} bytes gzip, budget ${budgets.css.full}`).toBeLessThanOrEqual(budgets.css.full);
  });

  it('the minified script is under its budget and keeps its licence comment', async () => {
    const source = await buildScript();
    const min = await minifyScript(source);
    const size = gz(min);
    expect(size, `script: ${size} bytes gzip, budget ${budgets.js.min}`).toBeLessThanOrEqual(budgets.js.min);
    expect(min).toContain('/*! Tupik UI:');
    expect(min.length).toBeLessThan(source.length);
  });

  it('the data table script is under its own budget and keeps its licence comment', async () => {
    const source = await buildDataScript();
    const min = await minifyScript(source);
    const size = gz(min);
    expect(size, `data script: ${size} bytes gzip, budget ${budgets.js.data}`).toBeLessThanOrEqual(budgets.js.data);
    expect(min).toContain('/*! Tupik UI');
    expect(min.length).toBeLessThan(source.length);
  });

  it('the data table script stays out of ui.js', async () => {
    const script = await buildScript();
    for (const mark of ['data-tk-table', 'data-tk-select', 'data-tk-for', 'th-sort', 'tupik:']) expect(script, mark).not.toContain(mark);
  });

  it('the field mask script is under its own budget and keeps its licence comment', async () => {
    const source = await buildMaskScript();
    const min = await minifyScript(source);
    const size = gz(min);
    expect(size, `mask script: ${size} bytes gzip, budget ${budgets.js.mask}`).toBeLessThanOrEqual(budgets.js.mask);
    expect(min).toContain('/*! Tupik UI');
    expect(min.length).toBeLessThan(source.length);
  });

  it('the field mask script stays out of ui.js', async () => {
    const script = await buildScript();
    for (const mark of ['data-mask', 'tkMask', 'compositionstart']) expect(script, mark).not.toContain(mark);
  });

  it('the QR code script is under its own budget and keeps its licence comment', async () => {
    const source = await buildQrScript();
    const min = await minifyScript(source);
    const size = gz(min);
    expect(size, `qr script: ${size} bytes gzip, budget ${budgets.js.qr}`).toBeLessThanOrEqual(budgets.js.qr);
    expect(min).toContain('/*! Tupik UI');
    expect(min.length).toBeLessThan(source.length);
  });

  it('the QR code script stays out of ui.js', async () => {
    const script = await buildScript();
    for (const mark of ['svgMarkup', 'rsDivisor', 'shape-rendering']) expect(script, mark).not.toContain(mark);
  });
});
