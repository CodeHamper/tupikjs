// Manifesto do @tupik/ui: um JSON com os tokens, os componentes e os links da documentação, para ferramentas e agentes.
// O que dá para ler do código é lido do código (classes, estados, atributos nos seletores, tokens e propriedades usadas);
// o que é contrato escrito (descrição, papel de cada classe, acessibilidade, regras de uso) vem de specs/*.mjs e é
// conferido contra o CSS e o JS: classe que não existe, classe sem dono ou atributo que o código não conhece param o build.
//
// buildManifest() é puro (recebe os textos); loadManifest() lê o pacote do disco.

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Versão do formato do manifesto: sobe quando um campo muda de sentido ou some. */
export const MANIFEST_FORMAT = 1;

export const CLASS_ROLES = ['base', 'variant', 'size', 'modifier', 'part', 'state'];

// Pseudo-classes que são estado de interação ou de valor (as estruturais, como :first-child, não entram).
const STATE_PSEUDOS = new Set([
  'hover', 'active', 'focus', 'focus-visible', 'focus-within', 'disabled', 'checked', 'indeterminate',
  'user-invalid', 'popover-open', 'empty',
]);

const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** Fecha o bloco aberto em `open` (índice do `{`) e devolve o índice do `}` correspondente. */
function blockEnd(css, open) {
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    const ch = css[i];
    if (ch === '"' || ch === "'") {
      const close = css.indexOf(ch, i + 1);
      i = close === -1 ? css.length : close;
    } else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return i;
  }
  return css.length;
}

/** Separa por vírgula só no nível de cima (fora de parênteses, colchetes e aspas). */
export function splitTopLevel(text, separator = ',') {
  const out = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"' || ch === "'") {
      const close = text.indexOf(ch, i + 1);
      i = close === -1 ? text.length : close;
    } else if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (ch === separator && depth === 0) {
      out.push(text.slice(start, i));
      start = i + 1;
    }
  }
  out.push(text.slice(start));
  return out.map((part) => part.trim()).filter(Boolean);
}

/**
 * As regras de estilo de um CSS, na ordem: `{ selectors, body }`. Regras dentro de @media, @supports, @container e
 * @layer entram; @keyframes, @font-face e @property não têm seletor de componente e ficam de fora.
 */
export function parseRules(source) {
  const css = stripComments(source);
  const rules = [];
  const walk = (from, to) => {
    let i = from;
    while (i < to) {
      const open = css.indexOf('{', i);
      const semi = css.indexOf(';', i);
      if (open === -1 || open >= to) return;
      if (semi !== -1 && semi < open) {
        i = semi + 1; // declaração solta ou at-rule sem bloco (@import, @layer a, b;)
        continue;
      }
      const prelude = css.slice(i, open).trim();
      const close = blockEnd(css, open);
      if (prelude.startsWith('@')) {
        if (/^@(media|supports|container|layer|starting-style|scope)\b/.test(prelude)) walk(open + 1, close);
      } else if (prelude !== '') {
        rules.push({ selectors: splitTopLevel(prelude), body: css.slice(open + 1, close) });
      }
      i = close + 1;
    }
  };
  walk(0, css.length);
  return rules;
}

/** Parte um seletor nos seus compostos (o que fica entre os combinadores espaço, >, + e ~). */
function compounds(selector) {
  const out = [];
  let depth = 0;
  let current = '';
  for (let i = 0; i < selector.length; i++) {
    const ch = selector[i];
    if (ch === '"' || ch === "'") {
      const close = selector.indexOf(ch, i + 1);
      const end = close === -1 ? selector.length : close;
      current += selector.slice(i, end + 1);
      i = end;
      continue;
    }
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    if (depth === 0 && (ch === ' ' || ch === '>' || ch === '+' || ch === '~')) {
      if (current !== '') out.push(current);
      current = '';
    } else current += ch;
  }
  if (current !== '') out.push(current);
  return out;
}

/** Tira do texto os argumentos de :has() e :not(), que não descrevem o próprio elemento. */
function withoutRelational(compound) {
  let out = '';
  for (let i = 0; i < compound.length; i++) {
    const match = /^:(has|not)\(/.exec(compound.slice(i));
    if (match) {
      let depth = 0;
      let j = i + match[0].length - 1;
      for (; j < compound.length; j++) {
        if (compound[j] === '(') depth++;
        else if (compound[j] === ')' && --depth === 0) break;
      }
      i = j;
    } else out += compound[i];
  }
  return out;
}

/** Os argumentos de cada :has() e :not() de um composto, com o nome da função. */
function relational(compound) {
  const out = [];
  const pattern = /:(has|not)\(/g;
  let match;
  while ((match = pattern.exec(compound)) !== null) {
    let depth = 0;
    let j = match.index + match[0].length - 1;
    for (; j < compound.length; j++) {
      if (compound[j] === '(') depth++;
      else if (compound[j] === ')' && --depth === 0) break;
    }
    out.push({ fn: match[1], arg: compound.slice(match.index + match[0].length, j) });
    pattern.lastIndex = j;
  }
  return out;
}

const classesOf = (text) => [...text.matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)].map((match) => match[1]);
const attributesOf = (text) => [...text.matchAll(/\[\s*([a-zA-Z][\w-]*)\s*(?:[~|^$*]?=\s*("[^"]*"|'[^']*'|[^\]\s]+))?\s*\]/g)].map((match) => ({
  name: match[1],
  text: match[2] === undefined ? `[${match[1]}]` : `[${match[1]}="${match[2].replace(/^["']|["']$/g, '')}"]`,
}));
const pseudosOf = (text) => [...text.matchAll(/(?<!:):([a-z-]+)/g)].map((match) => match[1]).filter((name) => STATE_PSEUDOS.has(name));

/** Estados escritos direto num texto de seletor: pseudo-classes de estado e seletores de atributo. */
function statesIn(text) {
  return [...pseudosOf(text).map((name) => `:${name}`), ...attributesOf(text).map((attribute) => attribute.text)];
}

/** Todos os estados de um composto: os do próprio elemento e os condicionais (`:has(...)`, `:not(...)`). */
function compoundStates(compound) {
  const own = statesIn(withoutRelational(compound));
  const conditional = relational(compound).flatMap(({ fn, arg }) => statesIn(arg).map((state) => `:${fn}(${state})`));
  return [...own, ...conditional];
}

/**
 * Lê as fontes CSS e indexa, por classe e por atributo-raiz (`[data-menu]`), onde aparecem: arquivos, estados,
 * tokens (--tk-*) e propriedades próprias (--btn-bg) lidas com var().
 */
export function analyzeCss(sources) {
  const classes = new Map(); // nome -> { files:Set }
  const entries = []; // { file, selector, parts:[{ compound, classes, attributes }], body }
  for (const [file, css] of Object.entries(sources)) {
    for (const rule of parseRules(css)) {
      for (const selector of rule.selectors) {
        const parts = compounds(selector).map((compound) => {
          const own = withoutRelational(compound);
          return { compound, classes: classesOf(own), attributes: attributesOf(own), all: classesOf(compound) };
        });
        for (const part of parts) {
          for (const name of part.all) {
            if (!classes.has(name)) classes.set(name, { files: new Set() });
            classes.get(name).files.add(file);
          }
        }
        entries.push({ file, selector, parts, body: rule.body });
      }
    }
  }
  return { classes, entries };
}

const uniqueSorted = (values) => [...new Set(values)].sort();

/** `.btn` -> classe; `[data-menu]`, `[role="tabpanel"]` e `th[data-sortable]` -> atributo-raiz (com o valor, quando escrito). */
function parseBase(selector, id) {
  const cls = /^\.(-?[a-zA-Z_][\w-]*)$/.exec(selector);
  if (cls) return { kind: 'class', name: cls[1], selector };
  const attribute = /^(?:[a-z]+)?\[([a-zA-Z][\w-]*)(?:="([^"]*)")?\]$/.exec(selector);
  if (attribute) {
    const text = attribute[2] === undefined ? `[${attribute[1]}]` : `[${attribute[1]}="${attribute[2]}"]`;
    return { kind: 'attribute', name: attribute[1], text, selector };
  }
  throw new Error(`ui manifest: ${id}: base "${selector}" must be a class (.btn) or an attribute selector ([data-menu])`);
}

const partHasBase = (part, base) =>
  base.kind === 'class' ? part.classes.includes(base.name) : part.attributes.some((attribute) => attribute.text === base.text);

const attributeKey = (name) => /^[a-zA-Z][\w-]*/.exec(name)?.[0] ?? name;

const localized = (value, where) => {
  if (value === null || typeof value !== 'object' || typeof value.en !== 'string' || typeof value.pt !== 'string' || value.en.trim() === '' || value.pt.trim() === '') {
    throw new Error(`ui manifest: ${where} must be text in both languages ({ en, pt })`);
  }
  return { en: value.en, pt: value.pt };
};

/** Os tokens da camada tk.tokens, na ordem em que o CSS os declara, com o valor claro e, quando muda, o escuro. */
export function tokensFrom(tokensCss, cfg) {
  const palettes = new Set(Object.keys(cfg?.colors?.palettes ?? {}));
  const tokens = new Map();
  for (const rule of parseRules(tokensCss)) {
    const dark = rule.selectors.some((selector) => selector.includes('dark'));
    const scoped = rule.selectors.every((selector) => /^\[data-brand="/.test(selector));
    if (scoped) continue; // presets de marca: só trocam --tk-brand-h/c, já listados em brandPresets
    for (const match of rule.body.matchAll(/(--tk-[\w-]+)\s*:\s*([^;]+);/g)) {
      const name = match[1];
      const value = match[2].trim();
      const token = tokens.get(name) ?? { name, kind: 'scale', value };
      if (dark) {
        if (value !== token.value) token.dark = value;
        token.kind = 'theme';
      } else if (!tokens.has(name)) token.value = value;
      tokens.set(name, token);
    }
  }
  for (const token of tokens.values()) {
    const palette = /^--tk-([a-z]+)-\d+$/.exec(token.name)?.[1];
    if (palette !== undefined && palettes.has(palette)) token.kind = 'palette';
  }
  return [...tokens.values()].map(({ name, kind, value, dark }) => (dark === undefined ? { name, kind, value } : { name, kind, value, dark }));
}

/**
 * Monta o manifesto. `sources` são os CSS de layout e componentes por caminho relativo a src/ (`components/button.css`),
 * `scripts` os JS por nome, `specs` a lista de specs/index.mjs. Lança erro com o nome do componente quando uma spec
 * não bate com o código.
 */
export function buildManifest({ pkg, cfg, tokensCss, sources, scripts, specs }) {
  const site = String(pkg.homepage ?? '').replace(/\/+$/, '');
  const { classes: cssClasses, entries } = analyzeCss(sources);
  const scriptText = Object.values(scripts).join('\n');
  const cssText = Object.values(sources).map(stripComments).join('\n');
  const tokens = tokensFrom(tokensCss, cfg);
  const tokenNames = new Set(tokens.map((token) => token.name));
  // Tokens que o próprio CSS dos componentes declara (ex.: --tk-step-label) também são válidos numa referência.
  const declaredInCss = new Set([...`${cssText}\n${tokensCss}`.matchAll(/(--tk-[\w-]+)\s*:/g)].map((match) => match[1]));

  const owner = new Map(); // classe -> id da spec
  const seenIds = new Set();
  const components = specs.map((spec) => {
    const id = spec.id;
    if (typeof id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(id)) throw new Error(`ui manifest: invalid component id ${JSON.stringify(id)}`);
    if (seenIds.has(id)) throw new Error(`ui manifest: two specs use the id "${id}"`);
    seenIds.add(id);
    if (typeof spec.doc !== 'string' || spec.doc === '') throw new Error(`ui manifest: ${id}: \`doc\` (the docs page slug) is required`);
    if (!Array.isArray(spec.base) || spec.base.length === 0) throw new Error(`ui manifest: ${id}: \`base\` needs at least one selector`);
    const bases = spec.base.map((selector) => parseBase(selector, id));

    const roleLists = [
      ['base', bases.filter((base) => base.kind === 'class').map((base) => base.name)],
      ['variant', spec.variants ?? []],
      ['size', spec.sizes ?? []],
      ['modifier', spec.modifiers ?? []],
      ['part', spec.parts ?? []],
      ['state', spec.states ?? []],
    ];
    const own = [];
    for (const [role, names] of roleLists) {
      for (const name of names) {
        if (!cssClasses.has(name)) throw new Error(`ui manifest: ${id}: class .${name} is not in the CSS`);
        if (owner.has(name)) throw new Error(`ui manifest: class .${name} is claimed by "${owner.get(name)}" and "${id}"`);
        owner.set(name, id);
        own.push({ name, role });
      }
    }
    for (const base of bases) {
      if (base.kind === 'attribute' && !cssText.includes(base.text)) throw new Error(`ui manifest: ${id}: base ${base.selector} is not in the CSS`);
    }
    const ownNames = new Set(own.map((entry) => entry.name));
    const isOwnPart = (part) => part.classes.some((name) => ownNames.has(name)) || bases.some((base) => partHasBase(part, base));
    const touches = (entry) => entry.parts.some((part) => part.all.some((name) => ownNames.has(name)) || bases.some((base) => partHasBase(part, base)));
    const mine = entries.filter(touches);

    // Estados por classe (e por atributo-raiz). Um composto sem classe (`summary`, `input:checked`) conta para
    // a primeira classe ou raiz do componente no mesmo seletor, com o nome do elemento na frente.
    const states = new Map();
    const addState = (key, state) => {
      if (!states.has(key)) states.set(key, new Set());
      states.get(key).add(state);
    };
    const attributeKeys = new Set();
    for (const entry of mine) {
      const anchorPart = entry.parts.find(isOwnPart);
      const anchor =
        anchorPart === undefined
          ? undefined
          : (anchorPart.classes.find((name) => ownNames.has(name)) ?? bases.find((base) => partHasBase(anchorPart, base))?.selector);
      for (const part of entry.parts) {
        const found = compoundStates(part.compound);
        const baseAttributes = bases.filter((base) => base.kind === 'attribute' && partHasBase(part, base));
        const ownClasses = part.classes.filter((name) => ownNames.has(name));
        const foreign = part.classes.length > 0 && ownClasses.length === 0 && baseAttributes.length === 0;
        if (foreign) continue; // o estado é de outro componente (.btn dentro de .empty)
        const relevant = found.filter((state) => !baseAttributes.some((base) => state === base.text));
        for (const attribute of attributesOf(part.compound)) attributeKeys.add(attribute.name);
        if (relevant.length === 0) continue;
        if (ownClasses.length > 0) for (const name of ownClasses) for (const state of relevant) addState(name, state);
        else if (baseAttributes.length > 0) for (const base of baseAttributes) for (const state of relevant) addState(base.selector, state);
        else if (anchor !== undefined) addState(anchor, part.compound.replace(/::[\w-]+(\([^)]*\))?/g, ''));
      }
    }

    const declared = (spec.attributes ?? []).map((attribute, index) => {
      if (typeof attribute.name !== 'string' || typeof attribute.on !== 'string') throw new Error(`ui manifest: ${id}: attribute #${index + 1} needs \`name\` and \`on\``);
      const key = attributeKey(attribute.name);
      // No CSS o atributo aparece num seletor ([data-state]), na pseudo-classe :disabled ou lido com attr(data-label).
      const styled = cssText.includes(`[${key}`) || cssText.includes(`attr(${key})`) || (key === 'disabled' && cssText.includes(':disabled'));
      if (!styled && !scriptText.includes(key)) throw new Error(`ui manifest: ${id}: attribute ${key} is in neither the CSS nor the scripts`);
      return { name: attribute.name, on: attribute.on, styled, description: localized(attribute.description, `${id}: attribute ${key} description`) };
    });
    const declaredKeys = new Set(declared.map((attribute) => attributeKey(attribute.name)));
    for (const base of bases) if (base.kind === 'attribute') declaredKeys.add(base.name);
    const missing = [...attributeKeys].filter((key) => !declaredKeys.has(key)).sort();
    if (missing.length > 0) throw new Error(`ui manifest: ${id}: the CSS styles [${missing.join('], [')}] but the spec does not declare ${missing.length === 1 ? 'it' : 'them'}`);

    const script = spec.script === true;
    if (!script && declared.some((attribute) => !attribute.styled)) {
      throw new Error(`ui manifest: ${id}: an attribute exists only in the scripts, so the spec must set \`script: true\``);
    }
    if (script) {
      const known = [...bases.map((base) => base.name), ...declared.map((attribute) => attributeKey(attribute.name))];
      if (!known.some((name) => scriptText.includes(name))) throw new Error(`ui manifest: ${id}: \`script: true\` but the scripts never mention its base or attributes`);
    }

    const bodies = mine.map((entry) => entry.body).join('\n');
    const used = uniqueSorted([...bodies.matchAll(/var\(\s*(--[\w-]+)/g)].map((match) => match[1]));
    const usedTokens = used.filter((name) => name.startsWith('--tk-'));
    const unknown = usedTokens.filter((name) => !tokenNames.has(name) && !declaredInCss.has(name));
    if (unknown.length > 0) throw new Error(`ui manifest: ${id}: unknown token ${unknown.join(', ')}`);

    const accessibility =
      spec.a11y !== null && typeof spec.a11y === 'object' && !Array.isArray(spec.a11y)
        ? { applicable: false, reason: localized(spec.a11y.notApplicable, `${id}: a11y.notApplicable`) }
        : { applicable: true, notes: (spec.a11y ?? []).map((note, index) => localized(note, `${id}: a11y #${index + 1}`)) };
    if (accessibility.applicable && accessibility.notes.length === 0) {
      throw new Error(`ui manifest: ${id}: write the accessibility notes or mark it not applicable with na(reason)`);
    }
    const usage = {
      do: (spec.do ?? []).map((item, index) => localized(item, `${id}: do #${index + 1}`)),
      dont: (spec.dont ?? []).map((item, index) => localized(item, `${id}: dont #${index + 1}`)),
    };
    if (usage.do.length === 0 || usage.dont.length === 0) throw new Error(`ui manifest: ${id}: \`do\` and \`dont\` need at least one rule each`);

    const first = bases[0];
    // O arquivo do componente é onde a base é declarada sozinha (`.btn { … }`), não onde outro componente a ajusta.
    const declaring = mine.filter((entry) => entry.selector === first.selector);
    const files = uniqueSorted((declaring.length > 0 ? declaring : mine.filter((entry) => entry.parts.some((part) => partHasBase(part, first)))).map((entry) => entry.file));
    const classList = own.map(({ name, role }) => ({ name, role, states: uniqueSorted(states.get(name) ?? []) }));
    const attributeBases = bases
      .filter((base) => base.kind === 'attribute')
      .map((base) => ({ selector: base.selector, states: uniqueSorted(states.get(base.selector) ?? []) }));

    return {
      id,
      name: localized(spec.name, `${id}: name`),
      description: localized(spec.description, `${id}: description`),
      selector: first.selector,
      ...(attributeBases.length > 0 ? { selectors: attributeBases } : {}),
      files,
      script,
      classes: classList,
      attributes: declared,
      customProperties: used.filter((name) => !name.startsWith('--tk-')),
      accessibility,
      usage,
      tokens: usedTokens,
      doc: {
        slug: spec.doc,
        url: `${site}/docs/${spec.doc}/#contract`,
        markdown: `${site}/docs/${spec.doc}.md`,
        markdownPt: `${site}/docs/${spec.doc}.pt-BR.md`,
      },
    };
  });

  // Toda classe do CSS tem dono: uma classe nova sem spec para o build aqui.
  const readyClass = 'tk-js';
  const orphans = [...cssClasses.keys()].filter((name) => !owner.has(name) && name !== readyClass).sort();
  if (orphans.length > 0) throw new Error(`ui manifest: no spec claims ${orphans.map((name) => `.${name}`).join(', ')}; add ${orphans.length === 1 ? 'it' : 'them'} to a file in packages/ui/specs`);
  if (!scriptText.includes(readyClass)) throw new Error(`ui manifest: the scripts no longer set .${readyClass}`);

  components.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  return {
    format: MANIFEST_FORMAT,
    package: { name: pkg.name, version: pkg.version, license: pkg.license },
    links: {
      site: `${site}/`,
      manifest: `${site}/manifest.json`,
      docs: `${site}/docs/getting-started/`,
      llms: `${site}/llms.txt`,
      llmsFull: `${site}/llms-full.txt`,
      agents: `${site}/AGENTS.md`,
      classes: `${site}/assets/classes.txt`,
      css: `${site}/assets/ui.css`,
      script: `${site}/assets/ui.js`,
      repository: `${String(pkg.repository?.url ?? '').replace(/\.git$/, '')}/tree/main/${pkg.repository?.directory ?? ''}`,
    },
    layers: ['tk.tokens', 'tk.base', 'tk.layout', 'tk.components', 'tk.motion', 'tk.utilities'],
    script: { file: 'ui.js', readyClass },
    breakpoints: { ...cfg.breakpoints },
    brandPresets: Object.keys(cfg.brandPresets),
    themes: Object.keys(cfg.themes),
    tokens,
    components,
  };
}

/** O JSON gravado: duas casas de indentação e uma linha em branco no fim. */
export const manifestJson = (manifest) => `${JSON.stringify(manifest, null, 2)}\n`;

/** Lê o pacote do disco (CSS de layout e componentes, scripts, config e specs) e monta o manifesto. */
export async function loadManifest({ tokensCss, components, scripts: scriptFiles }) {
  const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  const cfg = (await import(pathToFileURL(path.join(root, 'ui.config.mjs')).href)).default;
  const { specs } = await import(pathToFileURL(path.join(root, 'specs/index.mjs')).href);
  const files = ['layout.css', ...components.map((name) => `components/${name}.css`)];
  const sources = Object.fromEntries(await Promise.all(files.map(async (file) => [file, await readFile(path.join(root, 'src', file), 'utf8')])));
  const scripts = Object.fromEntries(await Promise.all(scriptFiles.map(async (file) => [file, await readFile(path.join(root, 'src', file), 'utf8')])));
  return buildManifest({ pkg, cfg, tokensCss, sources, scripts, specs });
}
