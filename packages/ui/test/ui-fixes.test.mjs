// U12, U13 and U15: the danger text action combo, disabled chips and 44px touch targets, period navigation,
// and the English/Portuguese catalog examples that document them.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildUi } from '../scripts/build.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalog = path.join(root, '..', '..', 'apps', 'docs', 'src', 'data', 'ui', 'catalog');
const ui = await buildUi();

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

  it('gives the clickable chip and the remove button at least 44px under pointer: coarse', () => {
    const coarse = rules.filter((rule) => rule.media?.includes('pointer: coarse') === true);
    const chip = cascade(coarse, state('button', ['chip']));
    expect(rem(chip.get('min-height') ?? chip.get('height'))).toBeGreaterThanOrEqual(2.75);

    const remove = coarse.filter((rule) => rule.selectors.some((selector) => /(^|[^.\w-])\.chip-remove(?![\w-])/.test(selector)));
    const sizes = remove.flatMap((rule) => declarationsOf(rule.body).map(([property, value]) => [property, value]));
    const widths = sizes.filter(([property, value]) => (property === 'width' || property === 'min-width') && rem(value) >= 2.75);
    const heights = sizes.filter(([property, value]) => (property === 'height' || property === 'min-height') && rem(value) >= 2.75);
    expect(widths.length).toBeGreaterThan(0);
    expect(heights.length).toBeGreaterThan(0);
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
  });

  it('ships both classes in classes.txt', () => {
    for (const name of ['period-nav', 'period-nav-label']) expect(ui.classesTxt).toContain(`\n${name}\n`);
    for (const name of ['period-nav', 'period-nav-label']) expect(ui.componentClasses).toContain(name);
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
      "'Archived', 'Arquivado'",
      "'Budget', 'Orçamento'",
      "'Remove Remote', 'Remover Remoto'",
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