// The scoped base (dist/css/base.scoped.css, @tupik/ui/css/base/scoped): the reset, typography and layout of the base
// entry, generated from the same src/base.css and src/layout.css, matching only inside .tk-scope. The checks here read
// the CSS with their own small parser and selector matcher, not with scripts/scope.mjs, so a bug there cannot hide.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { buildUi } from '../scripts/build.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const budgets = JSON.parse(await readFile(path.join(root, 'test/budgets.json'), 'utf8'));
const baseSource = await readFile(path.join(root, 'src/base.css'), 'utf8');
const layoutSource = await readFile(path.join(root, 'src/layout.css'), 'utf8');
const ui = await buildUi();
const LAYERS = 'tk.tokens, tk.base, tk.layout, tk.components, tk.motion, tk.utilities';

// ------------------------------------------------------------------ CSS reading

/** Splits at `sep` outside parentheses and quotes. */
function split(text, sep) {
  const out = [];
  let depth = 0;
  let quote = '';
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if (ch === sep && depth === 0) {
      out.push(text.slice(from, i));
      from = i + 1;
    }
  }
  out.push(text.slice(from));
  return out.map((part) => part.trim()).filter(Boolean);
}

/** Flat list of rules: { at: enclosing at-rules, selector list, declarations }. Keyframes come whole. */
function rules(css, at = []) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  let i = 0;
  while (i < text.length) {
    const open = text.indexOf('{', i);
    if (open === -1) break;
    let depth = 1;
    let j = open + 1;
    for (; depth > 0; j++) {
      if (text[j] === '{') depth++;
      else if (text[j] === '}') depth--;
    }
    const prelude = text.slice(i, open).trim().replace(/\s+/g, ' ');
    const body = text.slice(open + 1, j - 1);
    if (prelude.startsWith('@keyframes')) out.push({ at, keyframes: prelude, body: body.replace(/\s+/g, '') });
    else if (prelude.startsWith('@')) out.push(...rules(body, [...at, prelude]));
    else out.push({ at, selectors: split(prelude, ','), decls: split(body, ';').map((d) => d.replace(/\s+/g, ' ').replace(/ ?: ?/, ': ')) });
    i = j;
  }
  return out;
}

/** The body of one `@layer name { … }` block of a built entry. */
function layer(css, name) {
  const start = css.indexOf(`@layer ${name} {`);
  expect(start, name).toBeGreaterThanOrEqual(0);
  let depth = 0;
  for (let i = css.indexOf('{', start); i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) return css.slice(css.indexOf('{', start) + 1, i);
  }
  throw new Error(`no end for ${name}`);
}

const scopedBase = rules(layer(ui.scoped.css, 'tk.base'));
const scopedLayout = rules(layer(ui.scoped.css, 'tk.layout'));
const originalBase = rules(baseSource);
const originalLayout = rules(layoutSource);

// ------------------------------------------------------------------ selectors

/** One complex selector as [{ combinator, compound }]: compound = list of simple selectors. */
function parse(selector) {
  const parts = [];
  let combinator = ' ';
  let i = 0;
  const s = selector.trim();
  while (i < s.length) {
    if (s[i] === ' ' || s[i] === '>') {
      let c = ' ';
      while (s[i] === ' ' || s[i] === '>') {
        if (s[i] === '>') c = '>';
        i++;
      }
      combinator = c;
      continue;
    }
    const compound = [];
    while (i < s.length && s[i] !== ' ' && s[i] !== '>') {
      const m = /^(::?[\w-]+)(\()?|^\.([\w-]+)|^#([\w-]+)|^\[([\w-]+)(?:="([^"]*)")?\]|^(\*)|^([a-z][\w-]*)/i.exec(s.slice(i));
      if (!m) throw new Error(`cannot read "${s.slice(i)}" in ${selector}`);
      i += m[0].length;
      if (m[1] && m[2]) {
        let depth = 1;
        const from = i;
        for (; depth > 0; i++) {
          if (s[i] === '(') depth++;
          else if (s[i] === ')') depth--;
        }
        compound.push({ kind: m[1].startsWith('::') ? 'pseudo-element' : 'fn', name: m[1], args: s.slice(from, i - 1) });
      } else if (m[1]) compound.push({ kind: m[1].startsWith('::') ? 'pseudo-element' : 'pseudo', name: m[1] });
      else if (m[3]) compound.push({ kind: 'class', name: m[3] });
      else if (m[4]) compound.push({ kind: 'id', name: m[4] });
      else if (m[5]) compound.push({ kind: 'attr', name: m[5], value: m[6] });
      else if (m[7]) compound.push({ kind: 'universal' });
      else compound.push({ kind: 'type', name: m[8].toLowerCase() });
    }
    parts.push({ combinator, compound });
    combinator = ' ';
  }
  return parts;
}

/** Specificity [ids, classes, types] as the standard defines it; :where() counts zero, :is() and :not() their largest argument. */
function specificity(selector) {
  const total = [0, 0, 0];
  const add = (v) => v.forEach((n, k) => (total[k] += n));
  const max = (list) => split(list, ',').map(specificity).reduce((a, b) => (a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) >= 0 ? a : b);
  for (const { compound } of parse(selector)) {
    for (const simple of compound) {
      if (simple.kind === 'id') add([1, 0, 0]);
      else if (simple.kind === 'class' || simple.kind === 'attr' || simple.kind === 'pseudo') add([0, 1, 0]);
      else if (simple.kind === 'type' || simple.kind === 'pseudo-element') add([0, 0, 1]);
      else if (simple.kind === 'fn' && simple.name !== ':where') add(max(simple.args));
    }
  }
  return total;
}

/**
 * Does the selector match the element? States (:hover, :focus-visible, :disabled...) count as true, so the answer
 * leans to "matches": "matches nothing" is then a strong result. Pseudo-elements match their element.
 */
function matches(el, selector) {
  const parts = parse(selector);
  const at = (node, index) => {
    if (!node || !compoundMatches(node, parts[index].compound)) return false;
    if (index === 0) return true;
    if (parts[index].combinator === '>') return at(node.parent, index - 1);
    for (let up = node.parent; up; up = up.parent) if (at(up, index - 1)) return true;
    return false;
  };
  return at(el, parts.length - 1);
}

function compoundMatches(el, compound) {
  return compound.every((simple) => {
    switch (simple.kind) {
      case 'universal': case 'pseudo-element': case 'pseudo': return true;
      case 'type': return el.tag === simple.name;
      case 'class': return el.classes.includes(simple.name);
      case 'id': return el.attrs.id === simple.name;
      case 'attr': return simple.value === undefined ? simple.name in el.attrs || (simple.name === 'class' && el.classes.length > 0) : el.attrs[simple.name] === simple.value;
      case 'fn':
        if (simple.name === ':not') return !split(simple.args, ',').some((s) => matches(el, s));
        if (simple.name === ':where' || simple.name === ':is') return split(simple.args, ',').some((s) => matches(el, s));
        return true;
      default: throw new Error(simple.kind);
    }
  });
}

/** A small page: tag(.class)*([attr])*, children. */
function el(spec, ...children) {
  const [, tag, rest = ''] = /^([a-z0-9]+)(.*)$/.exec(spec);
  const node = { tag, classes: [...rest.matchAll(/\.([\w-]+)/g)].map((m) => m[1]), attrs: Object.fromEntries([...rest.matchAll(/\[([\w-]+)(?:=([^\]]*))?\]/g)].map((m) => [m[1], m[2] ?? ''])), children, parent: null };
  for (const child of children) child.parent = node;
  return node;
}
const content = () => [
  el('h1'), el('h2'), el('h6'), el('p', el('a'), el('code'), el('small'), el('strong')), el('a.btn'), el('ul', el('li')), el('ol.steps', el('li')),
  el('img'), el('svg'), el('button'), el('button[role=button]'), el('input'), el('textarea'), el('select'), el('pre', el('code')), el('kbd'),
  el('table'), el('hr'), el('dialog'), el('div[hidden]'), el('div[popover]'), el('fieldset', el('legend')), el('blockquote'), el('figcaption'),
  el('section.container', el('div.stack', el('div.cluster')), el('div.frame', el('img'))), el('div.reel', el('div')), el('div.card-inverse'),
];
const all = (node) => [node, ...node.children.flatMap(all)];
const selectorsOf = (list) => list.filter((rule) => rule.selectors).flatMap((rule) => rule.selectors);

// ------------------------------------------------------------------ tests

describe('@tupik/ui/css/base/scoped', () => {
  it('is exported, readable and minified, next to the base entry', () => {
    const css = (file) => ({ types: './dist/css.d.ts', default: file });
    expect(pkg.exports['./css/base/scoped']).toEqual(css('./dist/css/base.scoped.css'));
    expect(pkg.exports['./css/base/scoped/min']).toEqual(css('./dist/css/base.scoped.min.css'));
    expect(ui.scoped.min.length).toBeLessThan(ui.scoped.css.length);
  });

  it('declares the same layer order first and carries the tokens of the base entry, with color-scheme kept inside the scope', () => {
    expect(ui.scoped.css).toContain(`@layer ${LAYERS};`);
    expect(ui.scoped.min).toContain(`@layer ${LAYERS.replace(/, /g, ',')};`);
    expect(ui.scoped.css.indexOf(`@layer ${LAYERS};`)).toBeLessThan(ui.scoped.css.indexOf('@layer tk.tokens {'));
    // Same rules, at-rules, selectors and custom properties, in the same order; only color-scheme becomes
    // --tk-color-scheme, and one rule at the end reads it inside .tk-scope.
    const base = rules(layer(ui.groups.base.css, 'tk.tokens'));
    const scoped = rules(layer(ui.scoped.css, 'tk.tokens'));
    expect(scoped.slice(0, -1)).toEqual(base.map((rule) => ({ ...rule, decls: rule.decls.map((d) => d.replace(/^color-scheme: /, '--tk-color-scheme: ')) })));
    expect(base.filter((rule) => rule.decls.some((d) => d.startsWith('color-scheme: '))).length).toBeGreaterThanOrEqual(3);
    expect(scoped.at(-1)).toEqual({ at: [], selectors: [':where(.tk-scope, .tk-scope [data-theme], .tk-scope [data-brand])'], decls: ['color-scheme: var(--tk-color-scheme)'] });
    for (const name of ['tk.components', 'tk.utilities', 'tk.motion']) expect(ui.scoped.css).not.toContain(`@layer ${name} {`);
  });

  it('never sets color-scheme outside .tk-scope, so the color-scheme meta of the page still applies', () => {
    // A color-scheme on :root makes the browser ignore <meta name="color-scheme">: a page dark only through the meta
    // would turn light just by loading this entry.
    for (const css of [ui.scoped.css, ui.scoped.min]) {
      const setters = rules(css).filter((rule) => rule.selectors && rule.decls.some((d) => /^color-scheme ?:/.test(d)));
      expect(setters.length, 'color-scheme rules').toBe(1);
      for (const selector of setters.flatMap((rule) => rule.selectors)) {
        expect(selector, selector).not.toMatch(/(^|[\s,(>])(html|body|:root)\b/);
        expect(selector, selector).toMatch(/^:where\(\.tk-scope[,)]/);
        expect(specificity(selector), selector).toEqual([0, 0, 0]);
        const inner = /^:where\((.*)\)$/.exec(selector)?.[1] ?? '';
        for (const part of split(inner, ',')) expect(part, selector).toMatch(/^\.tk-scope( |$)/);
      }
    }
    // Page elements outside the scope, themed or not, get no color-scheme; the scope and the themes inside it do.
    const setters = rules(layer(ui.scoped.css, 'tk.tokens')).filter((rule) => rule.decls.some((d) => d.startsWith('color-scheme')));
    const sets = (node) => setters.some((rule) => rule.selectors.some((selector) => matches(node, selector)));
    const inner = el('div[data-theme=dark]');
    const brand = el('div[data-brand=ocean]');
    const scope = el('div.tk-scope', inner, brand);
    const themed = el('section[data-theme=dark]', el('div[data-brand=ocean]'));
    const page = el('html', el('body[data-theme=light]', themed, scope));
    for (const node of [page, page.children[0], themed, themed.children[0]]) expect(sets(node), node.tag).toBe(false);
    for (const node of [scope, inner, brand]) expect(sets(node), node.tag).toBe(true);
    // The value follows the tokens: the same selectors that pick light or dark tokens pick --tk-color-scheme.
    const tokens = rules(layer(ui.scoped.css, 'tk.tokens'));
    const schemeOf = (selector) => tokens.filter((rule) => rule.selectors?.includes(selector)).flatMap((rule) => rule.decls).filter((d) => d.startsWith('--tk-color-scheme'));
    expect(schemeOf(':root')).toEqual(['--tk-color-scheme: light']);
    expect(schemeOf('[data-theme="dark"]')).toEqual(['--tk-color-scheme: dark']);
    expect(schemeOf('[data-theme="auto"]')).toEqual(['--tk-color-scheme: dark']);
  });

  it('leaves the base entry exactly as base.css and layout.css write it', () => {
    expect(ui.groups.base.css).toContain(`@layer tk.base {\n${baseSource}\n}`);
    expect(ui.groups.base.css).toContain(`@layer tk.layout {\n${layoutSource}\n}`);
    expect(ui.groups.base.css).not.toContain('tk-scope');
    expect(ui.css).not.toContain('tk-scope');
  });

  it('puts every reset selector under .tk-scope, and never html, body, :root, a bare * or a bare element', () => {
    const allowed = [
      /^:where\(\.tk-scope\)$/, // html and body, mapped onto the scope
      /^:where\(\.tk-scope, \.tk-scope \*\)(::[\w-]+)?$/, // * and the bare pseudo-elements
    ];
    for (const selector of selectorsOf(scopedBase)) {
      if (allowed.some((re) => re.test(selector))) continue;
      const inner = /^:where\((.*)\)$/.exec(selector)?.[1];
      expect(inner, selector).toBeDefined();
      for (const part of split(inner, ',')) expect(part, selector).toMatch(/^\.tk-scope [^ ]/);
    }
    for (const selector of selectorsOf([...scopedBase, ...scopedLayout])) {
      expect(selector, selector).not.toMatch(/(^|[\s,(>])(html|body|:root)\b/);
      expect(selector, selector).toMatch(/^:where\(\.tk-scope/);
    }
  });

  it('puts every layout selector under .tk-scope with its own specificity', () => {
    expect(scopedLayout.length).toBe(originalLayout.length);
    scopedLayout.forEach((rule, index) => {
      const original = originalLayout[index];
      expect(rule.at).toEqual(original.at);
      expect(rule.decls).toEqual(original.decls);
      expect(rule.selectors).toEqual(original.selectors.map((selector) => `:where(.tk-scope) ${selector}`));
      rule.selectors.forEach((selector, k) => expect(specificity(selector), selector).toEqual(specificity(original.selectors[k])));
    });
  });

  it('keeps every base.css rule, with the specificity of the original selector', () => {
    // What the scope does not take from html and body: page-level settings (see the README).
    const dropped = {
      html: ['-webkit-text-size-adjust: 100%', 'text-size-adjust: 100%', 'scroll-padding-top: 5rem', 'scroll-behavior: smooth'],
      body: ['min-height: 100dvh'],
    };
    const expected = [];
    for (const rule of originalBase) {
      if (rule.keyframes) {
        expected.push(rule);
        continue;
      }
      const page = rule.selectors.length === 1 && (rule.selectors[0] === 'html' || rule.selectors[0] === 'body') ? rule.selectors[0] : null;
      const decls = page ? rule.decls.filter((d) => !dropped[page].includes(d)) : rule.decls;
      if (decls.length === 0) continue; // html { scroll-behavior } under prefers-reduced-motion: no-preference
      expected.push({ ...rule, decls, page });
    }
    expect(scopedBase.length).toBe(expected.length);
    scopedBase.forEach((rule, index) => {
      const original = expected[index];
      if (original.keyframes) {
        expect(rule).toEqual(original);
        return;
      }
      expect(rule.at, original.selectors.join()).toEqual(original.at);
      expect(rule.decls, original.selectors.join()).toEqual(original.decls);
      if (original.page) {
        expect(rule.selectors).toEqual([':where(.tk-scope)']);
        return;
      }
      expect(rule.selectors.length).toBe(original.selectors.length);
      rule.selectors.forEach((selector, k) => expect(specificity(selector), selector).toEqual(specificity(original.selectors[k])));
    });
    // Zero specificity everywhere, except the pseudo-element that the original also counts.
    for (const selector of selectorsOf(scopedBase)) expect(specificity(selector), selector).toEqual(/::[\w-]+$/.test(selector) ? [0, 0, 1] : [0, 0, 0]);
  });

  it('keeps the reduced-motion safety net and the keyframes, and drops the smooth scroll of the page', () => {
    const reduced = scopedBase.filter((rule) => rule.at.includes('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toHaveLength(1);
    expect(reduced[0].selectors).toEqual([':where(.tk-scope, .tk-scope *)', ':where(.tk-scope, .tk-scope *)::before', ':where(.tk-scope, .tk-scope *)::after']);
    expect(reduced[0].decls).toContain('transition-duration: 0.01ms !important');
    expect(ui.scoped.css).not.toContain('scroll-behavior: smooth');
    expect(ui.scoped.css).not.toContain('prefers-reduced-motion: no-preference');
    expect(scopedBase.filter((rule) => rule.keyframes).map((rule) => rule.keyframes)).toEqual(['@keyframes tk-spin', '@keyframes tk-shimmer', '@keyframes tk-fade-up']);
  });

  it('matches nothing in a page without .tk-scope', () => {
    const page = el('html', el('body', ...content()));
    const nodes = all(page);
    const hits = selectorsOf([...scopedBase, ...scopedLayout]).filter((selector) => nodes.some((node) => matches(node, selector)));
    expect(hits).toEqual([]);
    // The matcher is not blind: the unscoped base.css and layout.css match this same page.
    const unscoped = selectorsOf([...originalBase, ...originalLayout]).filter((selector) => nodes.some((node) => matches(node, selector)));
    expect(unscoped.length).toBeGreaterThan(30);
    expect(unscoped).toEqual(expect.arrayContaining(['*', 'html', 'body', ':where(h1)', '.container', '.stack']));
  });

  it('styles the scope and what is inside it, and stops at its edge', () => {
    const outside = el('h1');
    const scope = el('div.tk-scope', ...content());
    const page = el('html', el('body', outside, scope));
    const rulesFor = (node) => [...scopedBase, ...scopedLayout].filter((rule) => rule.selectors?.some((selector) => matches(node, selector)));
    const h1 = scope.children[0];
    expect(rulesFor(h1).flatMap((rule) => rule.decls)).toEqual(expect.arrayContaining(['font-size: var(--tk-fs-4xl)', 'box-sizing: border-box']));
    expect(rulesFor(scope).flatMap((rule) => rule.decls)).toEqual(expect.arrayContaining(['box-sizing: border-box', 'tab-size: 4', 'color: var(--tk-fg)', 'background-color: var(--tk-canvas)']));
    expect(rulesFor(scope).flatMap((rule) => rule.decls)).not.toContain('min-height: 100dvh');
    const stack = all(scope).find((node) => node.classes.includes('stack'));
    expect(rulesFor(stack).flatMap((rule) => rule.decls)).toContain('flex-direction: column');
    expect(rulesFor(outside)).toEqual([]);
    expect(rulesFor(page)).toEqual([]);
  });

  it('is under its gzip budget', () => {
    const size = gzipSync(ui.scoped.min).length;
    expect(size, `base.scoped: ${size} bytes gzip, budget ${budgets.css['base.scoped']}`).toBeLessThanOrEqual(budgets.css['base.scoped']);
  });
});
