// @ts-check
// A base com escopo (dist/css/base.scoped.css, @tupik/ui/css/base/scoped): o reset e a tipografia do src/base.css e o
// layout do src/layout.css reescritos para valer só dentro de .tk-scope. Gerada daqui no build, da mesma fonte: não há
// cópia do base.css para divergir. Seletor que este arquivo não sabe reescrever para o build com erro.
//
// Regras de reescrita (a especificidade de cada seletor fica igual à do original):
//   *                → :where(.tk-scope, .tk-scope *)
//   ::before         → :where(.tk-scope, .tk-scope *)::before   (pseudo-elemento solto; também ::after e ::selection)
//   :where(a, b)     → :where(.tk-scope a, .tk-scope b)
//   html, body       → :where(.tk-scope), só com as declarações que fazem sentido numa região (ROOT_DECLARATIONS)
//   .classe …        → :where(.tk-scope) .classe …               (layout)
// @keyframes passam como estão: nomes tk-* não casam com elementos.

export const SCOPE_CLASS = 'tk-scope';
const SCOPE = `.${SCOPE_CLASS}`;
const SELF_AND_INSIDE = `:where(${SCOPE}, ${SCOPE} *)`;

/**
 * O que html e body passam para .tk-scope. O resto é coisa da página inteira e fica de fora:
 * text-size-adjust e scroll-padding-top (só valem na raiz ou no elemento que rola), scroll-behavior (idem) e o
 * min-height: 100dvh do body (uma região embutida não ocupa a tela toda).
 * @type {Readonly<Record<'html' | 'body', (property: string) => boolean>>}
 */
export const ROOT_DECLARATIONS = {
  html: (property) => property === 'tab-size',
  body: (property) => property !== 'min-height',
};

/** Divide no nível de cima (fora de parênteses e aspas). @param {string} text @param {string} sep @returns {string[]} */
export function splitTop(text, sep) {
  const out = [];
  let depth = 0;
  let quote = '';
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if (ch === sep && depth === 0) {
      out.push(text.slice(from, i));
      from = i + 1;
    }
  }
  out.push(text.slice(from));
  return out.map((part) => part.trim()).filter((part) => part !== '');
}

/**
 * Itens do nível de cima de um trecho de CSS sem comentários: regras e at-rules com bloco.
 * @param {string} css
 * @returns {{ prelude: string, body: string }[]}
 */
export function parseBlocks(css) {
  const out = [];
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf('{', i);
    if (open === -1) {
      if (css.slice(i).trim() !== '') throw new Error(`scope: text outside a block: ${css.slice(i).trim().slice(0, 40)}`);
      break;
    }
    let depth = 1;
    let j = open + 1;
    for (; j < css.length && depth > 0; j++) {
      if (css[j] === '{') depth++;
      else if (css[j] === '}') depth--;
    }
    if (depth !== 0) throw new Error('scope: unbalanced braces');
    out.push({ prelude: css.slice(i, open).trim(), body: css.slice(open + 1, j - 1) });
    i = j;
  }
  return out;
}

/** Um seletor do base.css. @param {string} selector @returns {string} */
function scopeBaseSelector(selector) {
  if (selector === '*') return SELF_AND_INSIDE;
  if (/^::[\w-]+$/.test(selector)) return `${SELF_AND_INSIDE}${selector}`;
  const where = /^:where\((.*)\)$/s.exec(selector);
  if (where && splitTop(selector, ',').length === 1 && balancedInside(/** @type {string} */ (where[1]))) {
    return `:where(${splitTop(/** @type {string} */ (where[1]), ',').map((part) => `${SCOPE} ${part}`).join(', ')})`;
  }
  throw new Error(`scope: base.css selector "${selector}" has no scoped form; teach scripts/scope.mjs`);
}

/** Um seletor do layout.css: só classes, que ganham o ancestral sem mudar a especificidade. @param {string} selector */
function scopeLayoutSelector(selector) {
  if (!selector.startsWith('.')) throw new Error(`scope: layout.css selector "${selector}" does not start with a class`);
  return `:where(${SCOPE}) ${selector}`;
}

/** O conteúdo de :where( … ) fecha só no último parêntese? @param {string} inner */
function balancedInside(inner) {
  let depth = 0;
  for (const ch of inner) {
    if (ch === '(') depth++;
    else if (ch === ')' && --depth < 0) return false;
  }
  return depth === 0;
}

/**
 * @param {string} body
 * @param {(property: string) => boolean} keep
 */
function filterDeclarations(body, keep) {
  return splitTop(body, ';')
    .filter((decl) => keep(decl.slice(0, decl.indexOf(':')).trim()))
    .map((decl) => `  ${decl};`)
    .join('\n');
}

/**
 * @param {string} css
 * @param {'base' | 'layout'} kind
 * @param {string} indent
 * @returns {string}
 */
function scopeSheet(css, kind, indent = '') {
  const out = [];
  for (const { prelude, body } of parseBlocks(css.replace(/\/\*[\s\S]*?\*\//g, ''))) {
    if (prelude.startsWith('@keyframes')) {
      out.push(`${indent}${prelude} { ${body.trim().replace(/\s+/g, ' ')} }`);
      continue;
    }
    if (prelude.startsWith('@media') || prelude.startsWith('@supports') || prelude.startsWith('@container')) {
      const inner = scopeSheet(body, kind, `${indent}  `);
      if (inner.trim() !== '') out.push(`${indent}${prelude} {\n${inner}\n${indent}}`);
      continue;
    }
    if (prelude.startsWith('@')) throw new Error(`scope: at-rule "${prelude}" has no scoped form`);
    if (kind === 'base' && (prelude === 'html' || prelude === 'body')) {
      const decls = filterDeclarations(body, ROOT_DECLARATIONS[prelude]);
      if (decls !== '') out.push(`${indent}:where(${SCOPE}) {\n${decls.replace(/^/gm, indent)}\n${indent}}`);
      continue;
    }
    const scope = kind === 'base' ? scopeBaseSelector : scopeLayoutSelector;
    const selectors = splitTop(prelude, ',').map(scope);
    const decls = splitTop(body, ';').map((decl) => `${indent}  ${decl};`).join('\n');
    out.push(`${indent}${selectors.join(', ')} {\n${decls}\n${indent}}`);
  }
  return out.join('\n');
}

/**
 * O reset e o layout com escopo, cada um no corpo da sua camada (sem o `@layer` em volta).
 * @param {string} base o src/base.css
 * @param {string} layout o src/layout.css
 */
export function scopeBase(base, layout) {
  return { base: `${scopeSheet(base, 'base')}\n`, layout: `${scopeSheet(layout, 'layout')}\n` };
}

/** A propriedade que leva o esquema de cores dos tokens até .tk-scope na base com escopo. */
export const SCHEME_PROPERTY = '--tk-color-scheme';

/**
 * A camada de tokens da base com escopo. As propriedades --tk-* e os seletores de tema e marca são os mesmos da
 * entrada base, mas `color-scheme` não vai para :root, [data-theme] nem [data-brand]: um `color-scheme` em :root faz o
 * navegador ignorar o <meta name="color-scheme"> da página. Cada `color-scheme: x` vira `--tk-color-scheme: x` (uma
 * propriedade herdada, que não muda nada sozinha), e só .tk-scope e os temas e marcas dentro dele leem o valor.
 * Assim a região segue o tema dos tokens que ela usa, e o resto da página fica como estava.
 * @param {string} tokens a camada tk.tokens da entrada base, com o `@layer` em volta
 */
export function scopeTokens(tokens) {
  const found = tokens.match(/\bcolor-scheme: (?:light|dark);/g) ?? [];
  if (found.length === 0) throw new Error('scopeTokens: a camada de tokens não declara color-scheme');
  const renamed = tokens.replace(/(^|[;{\s])color-scheme: (light|dark);/g, `$1${SCHEME_PROPERTY}: $2;`);
  if (/(^|[;{\s])color-scheme\s*:/.test(renamed)) throw new Error('scopeTokens: color-scheme fora do formato esperado');
  const end = renamed.lastIndexOf('}');
  const read = `:where(${SCOPE}, ${SCOPE} [data-theme], ${SCOPE} [data-brand]) {\n  color-scheme: var(${SCHEME_PROPERTY});\n}\n`;
  return `${renamed.slice(0, end)}\n${read}${renamed.slice(end)}`;
}
