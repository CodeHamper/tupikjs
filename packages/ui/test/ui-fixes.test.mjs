// U1, U2, U12, U13 and U15: lists and menus an application controls, the bottom tab bar, the danger text action combo, disabled chips and 44px touch targets, period navigation,
// and the English/Portuguese catalog examples that document them.
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildScript, buildUi } from '../scripts/build.mjs';
import { disableAriaReflection, runPage } from './mini-dom.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalog = path.join(root, '..', '..', 'apps', 'docs', 'src', 'data', 'ui', 'catalog');
const ui = await buildUi();
const script = await buildScript();
// The runtime must work from the ARIA attributes alone; the page fake below has no ARIAMixin reflection.
disableAriaReflection();

/** CSS rules with their enclosing @media condition, in source order. */
function parseRules(source) {
  const text = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [];
  const blockEnd = (open) => {
    let depth = 0;
    for (let i = open; i < text.length; i++) {
      if (text[i] === '{') depth++;
      else if (text[i] === '}' && --depth === 0) return i;
    }
    return text.length;
  };
  const splitSelectors = (prelude) => {
    const out = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < prelude.length; i++) {
      const ch = prelude[i];
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth--;
      else if (ch === ',' && depth === 0) {
        out.push(prelude.slice(start, i).trim());
        start = i + 1;
      }
    }
    out.push(prelude.slice(start).trim());
    return out.filter(Boolean);
  };
  const walk = (from, to, media) => {
    let i = from;
    while (i < to) {
      const open = text.indexOf('{', i);
      const semi = text.indexOf(';', i);
      if (open === -1 || open >= to) return;
      if (semi !== -1 && semi < open) {
        i = semi + 1;
        continue;
      }
      const prelude = text.slice(i, open).trim();
      const close = blockEnd(open);
      if (prelude.startsWith('@')) {
        const condition = /^@media\s+(.+)$/.exec(prelude)?.[1] ?? null;
        if (/^@(media|supports|container|layer|starting-style|scope)\b/.test(prelude)) walk(open + 1, close, condition ?? media);
      } else if (prelude !== '') {
        rules.push({ media, selectors: splitSelectors(prelude), body: text.slice(open + 1, close), order: rules.length });
      }
      i = close + 1;
    }
  };
  walk(0, text.length, null);
  return rules;
}

function declarationsOf(body) {
  const declarations = [];
  let start = 0;
  let depth = 0;
  const parts = [];
  for (let i = 0; i < body.length; i++) {
    if (body[i] === '(') depth++;
    else if (body[i] === ')') depth--;
    else if (body[i] === ';' && depth === 0) {
      parts.push(body.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(body.slice(start));
  for (const part of parts) {
    const colon = part.indexOf(':');
    if (colon === -1) continue;
    const property = part.slice(0, colon).trim();
    const value = part.slice(colon + 1).trim();
    if (property !== '') declarations.push([property, value]);
  }
  return declarations;
}

/** One compound selector (tag, classes, attributes, pseudo-classes), or null for anything more complex. */
function parseSelector(raw) {
  const selector = raw.trim();
  if (/\s|[>+~]/.test(selector)) return null;
  const match = /^([a-z][\w-]*)?((?:\.[a-zA-Z_][\w-]*|\[[a-zA-Z-]+(?:="[^"]*")?\]|:[a-z-]+)*)$/.exec(selector);
  if (match === null) return null;
  const parsed = { tag: match[1] ?? null, classes: [], attrs: [], pseudos: [] };
  let rest = match[2];
  const token = /^\.([a-zA-Z_][\w-]*)|^\[([a-zA-Z-]+)(?:="([^"]*)")?\]|^:([a-z-]+)/;
  while (rest.length > 0) {
    const part = token.exec(rest);
    if (part === null) return null;
    if (part[1] !== undefined) parsed.classes.push(part[1]);
    else if (part[2] !== undefined) parsed.attrs.push({ name: part[2], value: part[3] });
    else parsed.pseudos.push(part[4]);
    rest = rest.slice(part[0].length);
  }
  return parsed;
}

const specificity = (selector) =>
  (selector.classes.length + selector.attrs.length + selector.pseudos.length) * 1000 + (selector.tag === null ? 0 : 1);

function matchesSelector(selector, state) {
  if (selector.tag !== null && selector.tag !== state.tag) return false;
  if (!selector.classes.every((name) => state.classes.includes(name))) return false;
  for (const attribute of selector.attrs) {
    const value = state.attrs[attribute.name];
    if (value === undefined) return false;
    if (attribute.value !== undefined && value !== attribute.value) return false;
  }
  for (const pseudo of selector.pseudos) {
    if (pseudo === 'hover') {
      if (!state.pseudos.includes('hover')) return false;
    } else if (pseudo === 'disabled') {
      if (state.attrs.disabled === undefined) return false;
    } else if (pseudo === 'focus-visible') {
      if (!state.pseudos.includes('focus-visible')) return false;
    } else return false;
  }
  return true;
}

/** Final declarations of an element state after the cascade (specificity, then source order). */
function cascade(rules, state, keep = () => true) {
  const applied = [];
  for (const rule of rules) {
    if (!keep(rule)) continue;
    let weight = null;
    for (const raw of rule.selectors) {
      const selector = parseSelector(raw);
      if (selector === null || !matchesSelector(selector, state)) continue;
      const value = specificity(selector);
      if (weight === null || value > weight) weight = value;
    }
    if (weight === null) continue;
    for (const [property, value] of declarationsOf(rule.body)) applied.push({ weight, order: rule.order, property, value });
  }
  applied.sort((a, b) => a.weight - b.weight || a.order - b.order);
  const final = new Map();
  for (const { property, value } of applied) final.set(property, value);
  return final;
}

const state = (tag, classes, { attrs = {}, pseudos = [] } = {}) => ({ tag, classes, attrs, pseudos });
const rem = (value) => {
  const match = /^([\d.]+)rem$/.exec(value ?? '');
  return match === null ? 0 : Number(match[1]);
};

describe('U12: danger action in link style', () => {
  const rules = parseRules(ui.css);
  const comboState = state(null, ['btn', 'btn-link', 'btn-danger']);
  const final = cascade(rules, comboState, (rule) => rule.media === null);

  it('the combo selector is specific (0,2,0) and comes after .btn-link', () => {
    const combo = rules.find((rule) => rule.media === null && rule.selectors.includes('.btn-link.btn-danger'));
    const link = rules.find((rule) => rule.media === null && rule.selectors.includes('.btn-link'));
    expect(combo, '.btn-link.btn-danger rule').toBeDefined();
    expect(link, '.btn-link rule').toBeDefined();
    expect(combo.order).toBeGreaterThan(link.order);
  });

  it('wins the cascade: transparent background, danger text and no danger fill or shadow', () => {
    expect(final.get('--btn-fg')).toBe('var(--tk-danger)');
    expect(final.get('--btn-bg')).toBe('transparent');
    expect(final.get('--btn-bg-hover')).toBe('transparent');
    expect(final.get('--btn-border')).toBe('transparent');
    expect(final.get('--btn-shadow')).toBe('none');
  });
});

describe('U13: disabled chip and touch target', () => {
  const rules = parseRules(ui.css);

  it.each([
    ['disabled attribute', { disabled: '' }],
    ['aria-disabled', { 'aria-disabled': 'true', 'aria-pressed': 'true' }],
  ])('dims the text and suppresses hover for a %s chip', (_name, attrs) => {
    const hovered = cascade(rules, state('button', ['chip'], { attrs, pseudos: ['hover'] }), (rule) => rule.media === null);
    expect(hovered.get('color')).toBe('var(--tk-fg-subtle)');
    expect(hovered.get('cursor')).toBe('not-allowed');
    expect(hovered.get('background')).toBe('var(--tk-surface-2)');
    expect(hovered.get('border-color')).toBe('var(--tk-border)');
  });

  it('dims and inerts the remove button inside a disabled chip', () => {
    const guard = rules.filter(
      (rule) =>
        rule.media === null &&
        rule.selectors.some((selector) => selector.includes('.chip[aria-disabled="true"]') && selector.includes('.chip-remove')),
    );
    const declarations = new Map(guard.flatMap((rule) => declarationsOf(rule.body)));
    expect(declarations.get('color')).toBe('var(--tk-fg-subtle)');
    expect(declarations.get('background')).toBe('transparent');
    expect(declarations.get('cursor')).toBe('not-allowed');
    expect(guard.some((rule) => rule.selectors.some((selector) => /\.chip\[aria-disabled="true"\]\s+\.chip-remove:hover$/.test(selector)))).toBe(true);
    expect(rules.some((rule) => rule.media === null && rule.selectors.includes('.chip-remove:disabled:hover'))).toBe(true);
  });

  it('gives the clickable and removable chips at least 44px under pointer: coarse', () => {
    const coarse = rules.filter((rule) => rule.media?.includes('pointer: coarse') === true);
    const chip = cascade(coarse, state('button', ['chip']));
    expect(rem(chip.get('min-height') ?? chip.get('height'))).toBeGreaterThanOrEqual(2.75);

    const removable = coarse.filter((rule) => rule.selectors.some((selector) => selector.includes('.chip:has(.chip-remove)')));
    const declarations = removable.flatMap((rule) => declarationsOf(rule.body));
    const minHeights = declarations.filter(([property, value]) => property === 'min-height' && rem(value) >= 2.75);
    expect(minHeights.length).toBeGreaterThan(0);
    const minWidths = declarations.filter(([property, value]) => property === 'min-width' && rem(value) >= 2.75);
    expect(minWidths.length).toBeGreaterThan(0);
  });

  it('positions the remove button hit area inside the chip with a real 44px box', () => {
    const coarse = rules.filter((rule) => rule.media?.includes('pointer: coarse') === true);
    const removeBox = cascade(coarse, state('button', ['chip-remove']));
    expect(removeBox.get('position')).toBe('relative');

    const afterRules = coarse.filter((rule) => rule.selectors.some((selector) => /\.chip-remove::after$/.test(selector.trim())));
    const after = new Map(afterRules.flatMap((rule) => declarationsOf(rule.body)));
    expect(after.get('content')).toBeDefined();
    expect(['none', 'normal', '']).not.toContain(after.get('content'));
    expect(after.get('position')).toBe('absolute');
    expect(Math.max(rem(after.get('width')), rem(after.get('min-width')))).toBeGreaterThanOrEqual(2.75);
    expect(Math.max(rem(after.get('height')), rem(after.get('min-height')))).toBeGreaterThanOrEqual(2.75);
    expect(after.get('top')).toBe('50%');
    const translate = (after.get('translate') ?? '').split(/\s+/).filter(Boolean);
    expect(translate[1] ?? after.get('translate-y')).toBe('-50%');
    // Ancorado na borda direita do chip (padding + borda - margem negativa): o alvo não invade o chip vizinho;
    // o min-width de 2.75rem no chip removível garante que os 44px cabem sem ultrapassar a borda esquerda.
    expect(after.get('right')).toBe('-0.3875rem');
  });

  const tagPage = (chipAttrs = {}, removeAttrs = {}) => (h) => {
    const chip = h(
      'span',
      { class: 'chip', 'data-dismissible': '', ...chipAttrs },
      'Remote',
      h('button', { type: 'button', class: 'chip-remove', 'data-dismiss': '', 'aria-label': 'Remove Remote', ...removeAttrs }),
      h('input', { type: 'hidden', name: 'tags', value: 'Remote' }),
    );
    return h('div', { class: 'tag-input', 'data-tag-input': '', 'data-name': 'tags' }, chip, h('input', { 'aria-label': 'Tags, separated by comma' }));
  };
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

  it('removes a normal chip from the tag input and announces the new values', async () => {
    const page = runPage(script, tagPage());
    const emitted = [];
    page.document.addEventListener('tk:tags', (event) => emitted.push(event.detail));
    page.$('.chip-remove').click();
    expect(page.$$('.chip')).toHaveLength(0);
    await tick();
    expect(emitted).toEqual([{ values: [] }]);
    expect(page.document.activeElement).toBe(page.$('.tag-input > input:not([type="hidden"])'));
  });

  it('ignores the remove button of an aria-disabled chip', async () => {
    const page = runPage(script, tagPage({ 'aria-disabled': 'true' }));
    const field = page.$('.tag-input > input:not([type="hidden"])');
    const emitted = [];
    page.document.addEventListener('tk:tags', (event) => emitted.push(event.detail));
    page.$('.chip-remove').click();
    await tick();
    expect(page.$$('.chip')).toHaveLength(1);
    expect(emitted).toEqual([]);
    expect(page.document.activeElement).not.toBe(field);
  });

  it.each([
    ['disabled', { disabled: '' }],
    ['aria-disabled', { 'aria-disabled': 'true' }],
  ])('ignores a %s remove button', async (_name, removeAttrs) => {
    const page = runPage(script, tagPage({}, removeAttrs));
    const field = page.$('.tag-input > input:not([type="hidden"])');
    const emitted = [];
    page.document.addEventListener('tk:tags', (event) => emitted.push(event.detail));
    page.$('.chip-remove').click();
    await tick();
    expect(page.$$('.chip')).toHaveLength(1);
    expect(emitted).toEqual([]);
    expect(page.document.activeElement).not.toBe(field);
  });

  it('ignores Backspace when the last chip is disabled', () => {
    const page = runPage(script, tagPage({ 'aria-disabled': 'true' }));
    const field = page.$('.tag-input > input:not([type="hidden"])');
    page.key('Backspace', {}, field);
    expect(page.$$('.chip')).toHaveLength(1);
  });

  it('removes a generic data-dismiss container only when it is not disabled', () => {
    const alertPage = (containerAttrs = {}, buttonAttrs = {}) => (h) =>
      h(
        'div',
        { class: 'alert', ...containerAttrs },
        h('button', { type: 'button', class: 'close', 'data-dismiss': '', 'aria-label': 'Close', ...buttonAttrs }, '×'),
      );
    const normal = runPage(script, alertPage());
    normal.$('[data-dismiss]').click();
    expect(normal.$$('.alert')).toHaveLength(0);

    for (const [containerAttrs, buttonAttrs] of [
      [{ 'aria-disabled': 'true' }, {}],
      [{}, { 'aria-disabled': 'true' }],
      [{}, { disabled: '' }],
    ]) {
      const page = runPage(script, alertPage(containerAttrs, buttonAttrs));
      page.$('[data-dismiss]').click();
      expect(page.$$('.alert')).toHaveLength(1);
    }
  });
});

describe('runtime ARIA fallback', () => {
  it('reads and writes ARIA through attributes, not ARIAMixin properties, outside data.js', async () => {
    const dir = path.join(root, 'src');
    const files = (await readdir(dir)).filter((file) => file.endsWith('.js') && file !== 'data.js');
    expect(files.length).toBeGreaterThan(5);
    for (const file of files) {
      expect(await readFile(path.join(dir, file), 'utf8'), file).not.toMatch(/\.aria[A-Z]/);
    }
  });

  it('sorts ascending and descending and collapses the tree without any ARIAMixin property', () => {
    const table = runPage(script, (h) =>
      h(
        'table',
        {},
        h('thead', {}, h('tr', {}, h('th', { scope: 'col', 'data-sortable': '' }, h('button', { type: 'button', class: 'th-sort', 'data-sort': 'name' }, 'Name')))),
        h('tbody', {}, ...['Beta', 'Alpha'].map((text, i) => h('tr', { 'data-key': String(i) }, h('td', {}, text)))),
      ),
    );
    const button = table.$('[data-sort]');
    const cells = () => table.$$('td').map((cell) => cell.textContent);
    button.click();
    expect(table.$('th').getAttribute('aria-sort')).toBe('ascending');
    expect(cells()).toEqual(['Alpha', 'Beta']);
    button.click();
    expect(table.$('th').getAttribute('aria-sort')).toBe('descending');
    expect(cells()).toEqual(['Beta', 'Alpha']);

    const tree = runPage(script, (h) =>
      h(
        'ul',
        { class: 'tree', 'data-tree': '', 'aria-label': 'Files' },
        h('li', { 'data-value': 'src', 'data-expanded': 'true' }, h('span', { class: 'tree-item' }, 'src'), h('ul', {}, h('li', { 'data-value': 'a' }, h('span', { class: 'tree-item' }, 'a')))),
      ),
    );
    const item = tree.$('li');
    item.querySelector('.tree-item').click();
    expect(item.getAttribute('aria-expanded')).toBe('false');
    item.querySelector('.tree-item').click();
    expect(item.getAttribute('aria-expanded')).toBe('true');
  });
});

describe('U15: period navigation', () => {
  const rules = parseRules(ui.css);

  it('lays out the container inline and centers a strong label', () => {
    const nav = cascade(rules, state('nav', ['period-nav']), (rule) => rule.media === null);
    expect(nav.get('display')).toBe('inline-flex');
    expect(nav.get('align-items')).toBe('center');

    const label = cascade(rules, state('span', ['period-nav-label']), (rule) => rule.media === null);
    expect(label.get('text-align')).toBe('center');
    expect(Number(label.get('font-weight'))).toBeGreaterThanOrEqual(600);
    expect(rem(label.get('min-width'))).toBeGreaterThanOrEqual(7.5);
  });

  it('ships both classes in classes.txt', () => {
    for (const name of ['period-nav', 'period-nav-label']) expect(ui.classesTxt).toContain(`\n${name}\n`);
    for (const name of ['period-nav', 'period-nav-label']) expect(ui.componentClasses).toContain(name);
  });
});

describe('U2: bottom tab bar', () => {
  const rules = parseRules(ui.css);
  const all = (rule) => rule.media === null;

  it('sticks to the bottom in the flow and leaves room for the safe area', () => {
    const bar = cascade(rules, state('nav', ['tab-bar']), all);
    expect(bar.get('position')).toBe('sticky');
    expect(bar.get('bottom')).toBe('0');
    expect(bar.get('display')).toBe('flex');
    expect(bar.get('padding-bottom')).toBe('env(safe-area-inset-bottom)');
  });

  it('gives every item the same width and at least 44px, and cuts a long label', () => {
    const item = cascade(rules, state('a', ['tab-bar-item']), all);
    expect(item.get('flex')).toBe('1 1 0');
    expect(item.get('min-width')).toBe('0');
    expect(rem(item.get('min-height'))).toBeGreaterThanOrEqual(2.75);
    const label = cascade(rules, state('span', ['tab-bar-label']), all);
    expect(label.get('text-overflow')).toBe('ellipsis');
    expect(label.get('max-width')).toBe('100%');
  });

  it('marks the current screen with more than the color, also on hover', () => {
    const current = cascade(rules, state('a', ['tab-bar-item'], { attrs: { 'aria-current': 'page' }, pseudos: ['hover'] }), all);
    expect(current.get('color')).toBe('var(--tk-primary)');
    expect(Number(current.get('font-weight'))).toBeGreaterThanOrEqual(600);
    expect(current.get('box-shadow')).toContain('inset');
  });

  it('gives way to the sidebar inside the app shell, at the width where the sidebar shows', () => {
    const shown = (selector) => rules.find((rule) => rule.media !== null && rule.selectors.includes(selector));
    const bar = shown('.app-shell .tab-bar');
    expect(bar).toBeDefined();
    expect(new Map(declarationsOf(bar.body)).get('display')).toBe('none');
    expect(bar.media).toBe(shown('.app-shell > .sidebar').media);
    expect(rules.filter((rule) => rule.selectors.includes('.tab-bar') && /display:\s*none/.test(rule.body))).toEqual([]);
  });
});

describe('U1: state kept by the application', () => {
  const rules = parseRules(ui.css);
  const bodyOf = (selector, media = null) => rules.filter((rule) => rule.media === media && rule.selectors.includes(selector)).map((rule) => rule.body).join(';');

  it('opens a dropdown that is not a <details> with data-state="open"', () => {
    expect(bodyOf('.dropdown:not([open], [data-state="open"]) > .dropdown-menu')).toContain('display: none');
    expect(rules.some((rule) => rule.selectors.includes('.dropdown:not([open]) > .dropdown-menu'))).toBe(false);
  });

  it('draws .combobox as [data-combobox], rule by rule', () => {
    const scripted = rules.filter((rule) => rule.selectors.some((selector) => selector.startsWith('[data-combobox]')));
    expect(scripted.length).toBeGreaterThan(5);
    for (const rule of scripted) {
      const twins = rule.selectors.filter((selector) => selector.startsWith('[data-combobox]')).map((selector) => selector.replace('[data-combobox]', '.combobox'));
      expect(rule.selectors).toEqual(expect.arrayContaining(twins));
    }
  });

  it('gives tabs, menu items and options 44px under pointer: coarse', () => {
    const coarse = '(pointer: coarse)';
    for (const selector of ['.tab', '.dropdown .menu-item', '[data-menu] [role="menuitem"]']) expect(bodyOf(selector, coarse), selector).toContain('min-height: 2.75rem');
    expect(bodyOf('.combobox [role="option"]', coarse)).toContain('padding-block: 0.75rem');
  });

  const tabs = (attrs) => (h) => [
    h('div', { role: 'tablist', ...attrs }, ...['a', 'b'].map((id) => h('button', { role: 'tab', id, 'aria-controls': `p-${id}`, 'aria-selected': String(id === 'a') }, id))),
    ...['a', 'b'].map((id) => h('div', { role: 'tabpanel', id: `p-${id}` })),
  ];

  it('leaves a tab list with data-controlled alone: loading, click and arrows', () => {
    const page = runPage(script, (h) => h('div', {}, ...tabs({ 'data-controlled': '' })(h)));
    const [a, b] = page.$$('[role="tab"]');
    const untouched = () => {
      expect([a, b].map((tab) => tab.getAttribute('aria-selected'))).toEqual(['true', 'false']);
      expect(page.$$('[role="tabpanel"]').map((panel) => panel.hidden)).toEqual([false, false]);
    };
    untouched();
    b.click();
    untouched();
    a.focus();
    // Alt+ArrowLeft and the like stay with the browser too.
    expect(page.key('ArrowRight').defaultPrevented).toBe(false);
    untouched();
  });

  it('goes on driving a tab list without it', () => {
    const page = runPage(script, (h) => h('div', {}, ...tabs({})(h)));
    page.$$('[role="tab"]')[1].click();
    expect(page.$$('[role="tabpanel"]').map((panel) => panel.hidden)).toEqual([true, false]);
  });
});

describe('catalog examples in English and Portuguese', () => {
  const read = (file) => readFile(path.join(catalog, file), 'utf8');

  it('documents the danger text action', async () => {
    const source = await read('actions.ts');
    expect(source).toContain('class="btn btn-link btn-danger"');
    expect(source).toContain("'Delete draft', 'Excluir rascunho'");
  });

  it('documents disabled and removable chips', async () => {
    const source = await read('forms-fields.ts');
    for (const piece of [
      'class="chip" aria-pressed="false" disabled',
      'aria-disabled="true"',
      'class="chip-remove"',
      'data-dismissible aria-disabled="true"',
      "'Archived', 'Arquivado'",
      "'Budget', 'Orçamento'",
      "'Remove Remote', 'Remover Remoto'",
      "'On site', 'Presencial'",
    ]) expect(source, piece).toContain(piece);
  });

  it('documents the period navigation with its live label and named buttons', async () => {
    const source = await read('navigation.ts');
    for (const piece of [
      'class="period-nav"',
      'class="period-nav-label" aria-live="polite"',
      "'Previous period', 'Período anterior'",
      "'Next period', 'Próximo período'",
      "'March 2026', 'Março de 2026'",
    ]) expect(source, piece).toContain(piece);
  });
});