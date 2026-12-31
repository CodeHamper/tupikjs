// Build do @tupik/ui, sem dependências.
// Gera tokens + utilitários a partir do ui.config.mjs, junta com a base,
// o layout e os componentes escritos à mão e grava o dist/.
//
//   node scripts/build.mjs           build único
//   node scripts/build.mjs --watch   refaz a cada mudança em src/ ou no config
//
// Também exporta buildUi() para os testes lerem o resultado sem depender do dist/.

import { readFile, writeFile, mkdir, watch } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { transform } from 'esbuild';
import { minify } from '../../../scripts/css-minify.mjs';
import { loadManifest, manifestJson } from './manifest.mjs';
import { SCOPE_CLASS, scopeBase, scopeTokens } from './scope.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));

// Ordem importa: o que vem depois ganha no empate dentro da mesma camada.
// Sem 'marketing' (Task 7): os padrões de herói/preços/rodapé vivem só no @tupik/ui-blocks (blocks.css).
export const COMPONENTS = [
  'button', 'forms', 'fields', 'date', 'picks', 'upload', 'card', 'badge', 'alert', 'avatar', 'navigation', 'tabs',
  'menu', 'tree', 'modal', 'command', 'table', 'data', 'feedback', 'loading', 'content', 'carousel', 'chat', 'app-shell', 'resizable', 'effects',
];

// Entradas por grupo (dist/css/<nome>.css e .min.css, exportadas como @tupik/ui/css/<nome>). Cada uma declara a ordem
// das camadas. Só a base traz os tokens: os outros grupos leem --tk-* e precisam dela importada antes (ou a entrada inteira).
// Cada componente de COMPONENTS entra em exatamente um grupo (o teste confere).
export const CSS_GROUPS = {
  base: { tokens: true, sources: ['base', 'layout'] },
  actions: { components: ['button', 'badge', 'alert', 'avatar', 'card'] },
  forms: { components: ['forms', 'fields', 'date', 'picks', 'upload'] },
  navigation: { components: ['navigation', 'tabs', 'menu', 'tree', 'app-shell', 'resizable'] },
  overlays: { components: ['modal', 'command', 'feedback', 'loading'] },
  data: { components: ['table', 'data', 'content', 'carousel'] },
  chat: { components: ['chat'] },
  effects: { components: ['effects'] },
  utilities: { utilities: true },
};

const LAYER_ORDER = 'tk.tokens, tk.base, tk.layout, tk.components, tk.motion, tk.utilities';

// dist/ui.js: o ui.js (marca .tk-js e cuida do básico) e, dentro de uma só função, os scripts dos campos
// especiais e dos componentes de aplicação (data, comandos, árvore, painéis), que dividem as constantes do field-helpers.js (import/export saem no bundle). A ordem importa: fields-init.js liga tudo no fim.
export const FIELD_SCRIPTS = ['field-helpers.js', 'fields.js', 'date.js', 'files.js', 'command.js', 'tree.js', 'panes.js', 'fields-init.js'];

// Caracteres de nome de classe que precisam de escape no seletor CSS. A barra invertida entra junto: sem ela, uma barra
// já presente no nome se juntaria ao escape seguinte. Uma passada, cada caractere escapado no máximo uma vez.
const CSS_ESCAPE = new Set(['\\', '.', ':', '/', '%']);

/** Nome de classe pronto para seletor: prefixa com barra invertida os caracteres de CSS_ESCAPE. */
export function esc(s) {
  let out = '';
  for (const ch of s) out += CSS_ESCAPE.has(ch) ? `\\${ch}` : ch;
  return out;
}

async function loadConfig() {
  const url = pathToFileURL(path.join(root, 'ui.config.mjs'));
  url.search = `?t=${Date.now()}`; // sem cache no --watch
  return (await import(url.href)).default;
}

// ---------------------------------------------------------------- tokens

function buildTokens(cfg) {
  const { steps, chromaticL, chromaticC, neutralL, neutralC, palettes } = cfg.colors;
  const rootVars = Object.entries(cfg.root).map(([k, v]) => `  --tk-${k}: ${v};`);

  for (const [name, size] of Object.entries(cfg.fontSizes)) {
    rootVars.push(`  --tk-fs-${name}: ${size[0]};`, `  --tk-lh-${name}: ${size[1]};`);
  }

  // Paletas que dependem de token (marca, destaque, neutro) são redeclaradas
  // em [data-brand] para que um preset funcione em qualquer elemento.
  const dynamic = [];
  const fixed = [];
  for (const [name, p] of Object.entries(palettes)) {
    const L = p.kind === 'neutral' ? neutralL : chromaticL;
    const C = p.kind === 'neutral' ? neutralC : chromaticC;
    steps.forEach((step, i) => {
      const c = typeof p.c === 'number' ? +(p.c * C[i]).toFixed(4) : `calc(${p.c} * ${C[i]})`;
      const line = `  --tk-${name}-${step}: oklch(${L[i]} ${c} ${p.h});`;
      (typeof p.h === 'number' && typeof p.c === 'number' ? fixed : dynamic).push(line);
    });
  }

  const theme = (name) => Object.entries(cfg.themes[name]).map(([k, v]) => `  --tk-${k}: ${v};`).join('\n');
  const presets = Object.entries(cfg.brandPresets)
    .map(([name, p]) => `[data-brand="${name}"] { --tk-brand-h: ${p.h}; --tk-brand-c: ${p.c}; }`)
    .join('\n');

  return `@layer tk.tokens {
:root {
${rootVars.join('\n')}
${fixed.join('\n')}
}

${presets}

:root, [data-brand] {
${dynamic.join('\n')}
}

:root, [data-theme="light"], [data-brand] {
  color-scheme: light;
${theme('light')}
}

[data-theme="dark"], [data-theme="dark"] [data-brand] {
  color-scheme: dark;
${theme('dark')}
}

@media (prefers-color-scheme: dark) {
  [data-theme="auto"], [data-theme="auto"] [data-brand] {
    color-scheme: dark;
${theme('dark')}
  }
}
}
`;
}

// ------------------------------------------------------------ utilitários

function buildUtilities(cfg) {
  const list = []; // { cls, decl, sel, r, h, g }
  const add = (cls, decl, opts = {}) => list.push({ cls, decl, sel: opts.sel ?? '', r: !!opts.r, h: !!opts.h, g: !!opts.g, f: !!opts.f });
  const R = { r: true };
  // hover: + group-hover: + focus: (cores semânticas, sombra, opacidade, movimento)
  const H = { h: true, g: true, f: true };
  // só hover: (cores de paleta, para não inflar o arquivo)
  const HO = { h: true };
  // Degraus de espaço que ganham versão responsiva (os outros ficam só na base).
  const RS = new Set(['0', '1', '2', '3', '4', '5', '6', '8', '10', '12', '16', '20', '24', '32']);

  const sp = (k) => (k === '0' ? '0' : k === 'px' ? '1px' : `calc(var(--tk-spacing) * ${k})`);
  const S = cfg.spacing;

  // display
  for (const d of ['block', 'inline-block', 'inline', 'flex', 'inline-flex', 'grid', 'inline-grid', 'contents', 'flow-root', 'table']) add(d, `display:${d}`, R);
  add('hidden', 'display:none', R);

  // posição
  for (const p of ['static', 'relative', 'absolute', 'fixed', 'sticky']) add(p, `position:${p}`, R);
  const insetKeys = ['0', '1', '2', '3', '4', '6', '8', '12', '16'];
  const insetVal = (k) => sp(k);
  add('inset-0', 'inset:0');
  add('inset-x-0', 'left:0;right:0');
  add('inset-y-0', 'top:0;bottom:0');
  for (const side of ['top', 'right', 'bottom', 'left']) {
    for (const k of insetKeys) add(`${side}-${k}`, `${side}:${insetVal(k)}`);
    add(`${side}-full`, `${side}:100%`);
    add(`${side}-1/2`, `${side}:50%`);
  }
  for (const z of ['0', '10', '20', '30', '40', '50']) add(`z-${z}`, `z-index:${z}`);
  add('z-auto', 'z-index:auto');
  add('isolate', 'isolation:isolate');

  // flex
  add('flex-row', 'flex-direction:row', R);
  add('flex-row-reverse', 'flex-direction:row-reverse', R);
  add('flex-col', 'flex-direction:column', R);
  add('flex-col-reverse', 'flex-direction:column-reverse', R);
  add('flex-wrap', 'flex-wrap:wrap', R);
  add('flex-nowrap', 'flex-wrap:nowrap', R);
  add('flex-1', 'flex:1 1 0%', R);
  add('flex-auto', 'flex:1 1 auto', R);
  add('flex-initial', 'flex:0 1 auto');
  add('flex-none', 'flex:none', R);
  add('grow', 'flex-grow:1');
  add('grow-0', 'flex-grow:0');
  add('shrink', 'flex-shrink:1');
  add('shrink-0', 'flex-shrink:0');
  add('order-first', 'order:-9999', R);
  add('order-last', 'order:9999', R);
  add('order-none', 'order:0', R);
  for (const [k, v] of [['start', 'flex-start'], ['center', 'center'], ['end', 'flex-end'], ['baseline', 'baseline'], ['stretch', 'stretch']]) add(`items-${k}`, `align-items:${v}`, R);
  for (const [k, v] of [['start', 'flex-start'], ['center', 'center'], ['end', 'flex-end'], ['between', 'space-between'], ['around', 'space-around'], ['evenly', 'space-evenly']]) add(`justify-${k}`, `justify-content:${v}`, R);
  for (const [k, v] of [['auto', 'auto'], ['start', 'flex-start'], ['center', 'center'], ['end', 'flex-end'], ['stretch', 'stretch']]) add(`self-${k}`, `align-self:${v}`, R);
  add('place-items-center', 'place-items:center');
  add('place-content-center', 'place-content:center');
  add('justify-items-center', 'justify-items:center');
  add('content-start', 'align-content:flex-start');
  add('content-center', 'align-content:center');

  // grid
  for (let i = 1; i <= 12; i++) {
    add(`grid-cols-${i}`, `grid-template-columns:repeat(${i},minmax(0,1fr))`, R);
    add(`col-span-${i}`, `grid-column:span ${i}/span ${i}`, R);
  }
  add('col-span-full', 'grid-column:1/-1', R);
  for (let i = 1; i <= 6; i++) {
    add(`grid-rows-${i}`, `grid-template-rows:repeat(${i},minmax(0,1fr))`);
    add(`row-span-${i}`, `grid-row:span ${i}/span ${i}`);
  }
  add('grid-flow-col', 'grid-auto-flow:column');
  add('grid-flow-dense', 'grid-auto-flow:dense');

  // gap e espaçamento entre filhos
  for (const k of S) {
    add(`gap-${k}`, `gap:${sp(k)}`, { r: RS.has(k) });
    add(`gap-x-${k}`, `column-gap:${sp(k)}`);
    add(`gap-y-${k}`, `row-gap:${sp(k)}`);
  }
  for (const k of S) {
    add(`space-y-${k}`, `margin-top:${sp(k)}`, { sel: ' > * + *' });
    add(`space-x-${k}`, `margin-left:${sp(k)}`, { sel: ' > * + *' });
  }

  // padding e margin
  const boxes = [
    ['p', ['padding'], true], ['px', ['padding-inline'], true], ['py', ['padding-block'], true],
    ['pt', ['padding-top'], true], ['pr', ['padding-right'], false], ['pb', ['padding-bottom'], true], ['pl', ['padding-left'], false],
    ['m', ['margin'], false], ['mx', ['margin-inline'], true], ['my', ['margin-block'], true],
    ['mt', ['margin-top'], true], ['mr', ['margin-right'], false], ['mb', ['margin-bottom'], true], ['ml', ['margin-left'], false],
  ];
  for (const [name, props, responsive] of boxes) {
    for (const k of S) add(`${name}-${k}`, props.map((p) => `${p}:${sp(k)}`).join(';'), { r: responsive && RS.has(k) });
    if (name.startsWith('m')) {
      add(`${name}-auto`, props.map((p) => `${p}:auto`).join(';'), R);
      for (const k of ['1', '2', '4', '8']) add(`-${name}-${k}`, props.map((p) => `${p}:calc(${sp(k)} * -1)`).join(';'));
    }
  }

  // tamanho
  for (const k of S) {
    add(`w-${k}`, `width:${sp(k)}`);
    add(`h-${k}`, `height:${sp(k)}`);
    add(`size-${k}`, `width:${sp(k)};height:${sp(k)}`);
  }
  const fr = { '1/2': '50%', '1/3': '33.333333%', '2/3': '66.666667%', '1/4': '25%', '3/4': '75%', '2/5': '40%', '3/5': '60%' };
  for (const [k, v] of Object.entries({ full: '100%', auto: 'auto', screen: '100vw', fit: 'fit-content', min: 'min-content', max: 'max-content', ...fr })) add(`w-${k}`, `width:${v}`, R);
  for (const [k, v] of Object.entries({ full: '100%', auto: 'auto', screen: '100dvh', fit: 'fit-content' })) add(`h-${k}`, `height:${v}`);
  add('size-full', 'width:100%;height:100%');
  add('min-w-0', 'min-width:0');
  add('min-w-full', 'min-width:100%');
  add('min-h-0', 'min-height:0');
  add('min-h-full', 'min-height:100%');
  add('min-h-screen', 'min-height:100dvh');
  for (const [k, v] of Object.entries(cfg.maxWidths)) add(`max-w-${k}`, `max-width:${v}`, R);
  add('max-h-full', 'max-height:100%');
  add('max-h-screen', 'max-height:100dvh');

  // overflow
  for (const v of ['auto', 'hidden', 'visible', 'scroll', 'clip']) add(`overflow-${v}`, `overflow:${v}`);
  add('overflow-x-auto', 'overflow-x:auto');
  add('overflow-y-auto', 'overflow-y:auto');
  add('overflow-x-hidden', 'overflow-x:hidden');

  // tipografia
  for (const f of ['sans', 'serif', 'mono', 'display']) add(`font-${f}`, `font-family:var(--tk-font-${f})`);
  for (const name of Object.keys(cfg.fontSizes)) add(`text-${name}`, `font-size:var(--tk-fs-${name});line-height:var(--tk-lh-${name})`, R);
  for (const [k, v] of [['light', 300], ['normal', 400], ['medium', 500], ['semibold', 600], ['bold', 700], ['extrabold', 800], ['black', 900]]) add(`font-${k}`, `font-weight:${v}`);
  add('italic', 'font-style:italic');
  add('not-italic', 'font-style:normal');
  for (const [k, v] of [['none', 1], ['tight', 1.15], ['snug', 1.3], ['normal', 1.5], ['relaxed', 1.65], ['loose', 2]]) add(`leading-${k}`, `line-height:${v}`);
  for (const [k, v] of [['tighter', '-0.04em'], ['tight', '-0.02em'], ['normal', '0'], ['wide', '0.02em'], ['wider', '0.05em'], ['widest', '0.12em']]) add(`tracking-${k}`, `letter-spacing:${v}`);
  for (const a of ['left', 'center', 'right', 'justify']) add(`text-${a}`, `text-align:${a}`, R);
  add('uppercase', 'text-transform:uppercase');
  add('lowercase', 'text-transform:lowercase');
  add('capitalize', 'text-transform:capitalize');
  add('normal-case', 'text-transform:none');
  add('underline', 'text-decoration-line:underline', H);
  add('line-through', 'text-decoration-line:line-through');
  add('no-underline', 'text-decoration-line:none', H);
  add('underline-offset-4', 'text-underline-offset:4px');
  add('truncate', 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap');
  add('whitespace-nowrap', 'white-space:nowrap');
  add('whitespace-normal', 'white-space:normal');
  add('whitespace-pre-line', 'white-space:pre-line');
  add('break-words', 'overflow-wrap:anywhere');
  add('text-balance', 'text-wrap:balance');
  add('text-pretty', 'text-wrap:pretty');
  add('tabular-nums', 'font-variant-numeric:tabular-nums');
  add('antialiased', '-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale');
  for (const n of [1, 2, 3, 4]) add(`line-clamp-${n}`, `overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:${n};line-clamp:${n}`);
  add('list-none', 'list-style:none');
  add('list-disc', 'list-style:disc;padding-left:1.25rem');
  add('list-decimal', 'list-style:decimal;padding-left:1.25rem');

  // cores: paletas
  const { steps, palettes } = cfg.colors;
  for (const name of Object.keys(palettes)) {
    for (const s of steps) {
      add(`text-${name}-${s}`, `color:var(--tk-${name}-${s})`, HO);
      add(`bg-${name}-${s}`, `background-color:var(--tk-${name}-${s})`, HO);
      add(`border-${name}-${s}`, `border-color:var(--tk-${name}-${s})`);
    }
  }
  // cores: fixas
  for (const [k, v] of [['white', 'oklch(1 0 0)'], ['black', 'oklch(0 0 0)'], ['transparent', 'transparent'], ['current', 'currentColor'], ['inherit', 'inherit']]) {
    add(`text-${k}`, `color:${v}`, H);
    add(`bg-${k}`, `background-color:${v}`, H);
    add(`border-${k}`, `border-color:${v}`, H);
  }
  // cores: semânticas (mudam com o tema; prefira estas)
  for (const k of ['canvas', 'surface', 'surface-2', 'surface-3', 'primary', 'primary-soft', 'inverse', 'success', 'success-soft', 'warning', 'warning-soft', 'danger', 'danger-soft', 'info', 'info-soft']) {
    add(`bg-${k}`, `background-color:var(--tk-${k})`, H);
  }
  for (const [k, v] of [['fg', 'fg'], ['muted', 'fg-muted'], ['subtle', 'fg-subtle'], ['primary', 'primary'], ['on-primary', 'on-primary'], ['on-inverse', 'on-inverse'], ['success', 'success-fg'], ['warning', 'warning-fg'], ['danger', 'danger'], ['info', 'info-fg']]) {
    add(`text-${k}`, `color:var(--tk-${v})`, H);
  }
  for (const [k, v] of [['subtle', 'border'], ['strong', 'border-strong'], ['primary', 'primary'], ['danger', 'danger']]) add(`border-${k}`, `border-color:var(--tk-${v})`, H);
  add('bg-gradient-brand', 'background-image:linear-gradient(135deg,var(--tk-brand-500),var(--tk-accent-400))');
  add('bg-grid', 'background-image:linear-gradient(var(--tk-border) 1px,transparent 1px),linear-gradient(90deg,var(--tk-border) 1px,transparent 1px);background-size:2.5rem 2.5rem');

  // bordas
  add('border', 'border-width:1px');
  add('border-0', 'border-width:0');
  add('border-2', 'border-width:2px');
  add('border-4', 'border-width:4px');
  for (const [k, v] of [['t', 'top'], ['r', 'right'], ['b', 'bottom'], ['l', 'left']]) {
    add(`border-${k}`, `border-${v}-width:1px`);
    add(`border-${k}-0`, `border-${v}-width:0`);
    add(`border-${k}-2`, `border-${v}-width:2px`);
  }
  add('border-x', 'border-inline-width:1px');
  add('border-y', 'border-block-width:1px');
  add('border-dashed', 'border-style:dashed');
  add('border-dotted', 'border-style:dotted');
  add('rounded', 'border-radius:var(--tk-radius-md)');
  for (const k of ['none', 'xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', 'full']) {
    const v = k === 'none' ? '0' : `var(--tk-radius-${k})`;
    add(`rounded-${k}`, `border-radius:${v}`);
    if (k !== 'none') {
      add(`rounded-t-${k}`, `border-top-left-radius:${v};border-top-right-radius:${v}`);
      add(`rounded-b-${k}`, `border-bottom-left-radius:${v};border-bottom-right-radius:${v}`);
    }
  }
  add('divide-y', 'border-top-width:1px', { sel: ' > * + *' });
  add('divide-x', 'border-left-width:1px', { sel: ' > * + *' });

  // efeitos
  add('shadow-none', 'box-shadow:none', H);
  for (const k of ['xs', 'sm', 'md', 'lg', 'xl']) add(`shadow-${k}`, `box-shadow:var(--tk-shadow-${k})`, H);
  add('ring', 'box-shadow:0 0 0 1px var(--tk-border)');
  add('ring-2', 'box-shadow:0 0 0 2px var(--tk-ring)');
  add('ring-primary', 'box-shadow:0 0 0 1px var(--tk-primary),0 0 0 4px color-mix(in oklch,var(--tk-primary) 18%,transparent)');
  for (const o of [0, 5, 10, 20, 25, 50, 60, 70, 75, 80, 90, 100]) add(`opacity-${o}`, `opacity:${o / 100}`, H);
  add('backdrop-blur-sm', 'backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)');
  add('backdrop-blur', 'backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)');
  add('blur-2xl', 'filter:blur(40px)');

  // transformações (propriedades individuais, combinam entre si)
  for (const k of ['0', '0.5', '1', '2']) {
    add(`translate-y-${k}`, `translate:0 ${sp(k)}`, H);
    if (k !== '0') add(`-translate-y-${k}`, `translate:0 calc(${sp(k)} * -1)`, H);
  }
  add('translate-x-1', `translate:${sp('1')} 0`, H);
  for (const s of [95, 100, 102, 105]) add(`scale-${s}`, `scale:${s / 100}`, H);
  add('rotate-180', 'rotate:180deg', H);

  // transição
  add('transition', 'transition-property:color,background-color,border-color,box-shadow,opacity,translate,scale,rotate,transform;transition-duration:var(--tk-duration);transition-timing-function:var(--tk-ease-out)');
  add('transition-colors', 'transition-property:color,background-color,border-color;transition-duration:var(--tk-duration);transition-timing-function:var(--tk-ease-out)');
  add('transition-none', 'transition:none');
  for (const d of [100, 150, 200, 300, 500, 700]) add(`duration-${d}`, `transition-duration:${d}ms`);
  add('ease-out', 'transition-timing-function:var(--tk-ease-out)');
  add('ease-in-out', 'transition-timing-function:var(--tk-ease-in-out)');

  // interação
  add('cursor-pointer', 'cursor:pointer');
  add('cursor-default', 'cursor:default');
  add('cursor-not-allowed', 'cursor:not-allowed');
  add('select-none', 'user-select:none');
  add('select-all', 'user-select:all');
  add('pointer-events-none', 'pointer-events:none');
  add('pointer-events-auto', 'pointer-events:auto');

  // mídia
  for (const f of ['cover', 'contain', 'center', 'top']) add(`object-${f}`, f === 'center' || f === 'top' ? `object-position:${f}` : `object-fit:${f}`);
  add('aspect-square', 'aspect-ratio:1/1');
  add('aspect-video', 'aspect-ratio:16/9');
  add('aspect-4/3', 'aspect-ratio:4/3');
  add('aspect-3/4', 'aspect-ratio:3/4');

  // visibilidade
  add('visible', 'visibility:visible');
  add('invisible', 'visibility:hidden');
  add('sr-only', 'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border-width:0');
  add('not-sr-only', 'position:static;width:auto;height:auto;margin:0;overflow:visible;clip:auto;white-space:normal', R);

  // ---------- montagem
  const rule = (selector, decl) => `${selector}{${decl}}`;
  const lines = [];
  for (const u of list) lines.push(rule(`.${esc(u.cls)}${u.sel}`, u.decl));
  for (const u of list.filter((x) => x.h)) lines.push(rule(`.${esc(`hover:${u.cls}`)}:hover${u.sel}`, u.decl));
  for (const u of list.filter((x) => x.g)) lines.push(rule(`.group:hover .${esc(`group-hover:${u.cls}`)}${u.sel}`, u.decl));
  // focus-visible para as mesmas utilidades de hover (cores, sombra, anel)
  for (const u of list.filter((x) => x.f)) lines.push(rule(`.${esc(`focus:${u.cls}`)}:focus-visible${u.sel}`, u.decl));

  for (const [bp, min] of Object.entries(cfg.breakpoints)) {
    const inner = list.filter((x) => x.r).map((u) => `  ${rule(`.${esc(`${bp}:${u.cls}`)}${u.sel}`, u.decl)}`);
    lines.push(`@media (min-width:${min}){\n${inner.join('\n')}\n}`);
  }

  const classes = [
    'group', // marcador do pai para os group-hover:*
    ...list.map((u) => u.cls),
    ...list.filter((x) => x.h).map((u) => `hover:${u.cls}`),
    ...list.filter((x) => x.f).map((u) => `focus:${u.cls}`),
    ...list.filter((x) => x.g).map((u) => `group-hover:${u.cls}`),
    ...Object.keys(cfg.breakpoints).flatMap((bp) => list.filter((x) => x.r).map((u) => `${bp}:${u.cls}`)),
  ];

  return { css: `@layer tk.utilities {\n${lines.join('\n')}\n}\n`, classes, count: list.length };
}

// ------------------------------------------------------------- montagem

function componentClasses(css) {
  const found = new Set();
  for (const m of css.matchAll(/\.([a-z][a-z0-9-]*)/g)) found.add(m[1]);
  return [...found].sort();
}

const banner = (detail = '') =>
  `/*! Tupik UI v${pkg.version} | MIT | camadas: tk.tokens < tk.base < tk.layout < tk.components < tk.motion < tk.utilities${detail} */\n`;

/** Monta o CSS completo e o de cada grupo; não grava nada. */
export async function buildUi() {
  const cfg = await loadConfig();
  const read = (p) => readFile(path.join(root, 'src', p), 'utf8');

  const base = await read('base.css');
  const layout = await read('layout.css');
  const sources = Object.fromEntries(await Promise.all(COMPONENTS.map(async (c) => [c, await read(`components/${c}.css`)])));
  const components = COMPONENTS.map((c) => sources[c]).join('\n');
  const utilities = buildUtilities(cfg);

  // Só a camada de tokens, para quem consome os --tk-* sem o framework inteiro (ex.: o site principal).
  const tokens = buildTokens(cfg);
  const css = [
    banner(),
    // tk.motion fica reservada para o @tupik/ui-motion: declarada aqui para os utilitários sempre ganharem dela.
    `@layer ${LAYER_ORDER};\n`,
    tokens,
    `@layer tk.base {\n${base}\n}\n`,
    `@layer tk.layout {\n${layout}\n}\n`,
    `@layer tk.components {\n${components}\n}\n`,
    utilities.css,
  ].join('\n');

  const groups = {};
  for (const [name, group] of Object.entries(CSS_GROUPS)) {
    const parts = [banner(` | grupo ${name}`), `@layer ${LAYER_ORDER};\n`];
    if (group.tokens) parts.push(tokens);
    if (group.sources) {
      parts.push(`@layer tk.base {\n${base}\n}\n`, `@layer tk.layout {\n${layout}\n}\n`);
    }
    if (group.components) {
      const own = COMPONENTS.filter((c) => group.components.includes(c)).map((c) => sources[c]).join('\n');
      parts.push(`@layer tk.components {\n${own}\n}\n`);
    }
    if (group.utilities) parts.push(utilities.css);
    const text = parts.join('\n');
    groups[name] = { css: text, min: minify(text) };
  }

  // A base com escopo (dist/css/base.scoped.css): os mesmos tokens, com o reset, o layout e o color-scheme valendo
  // só dentro de .tk-scope. Fica fora de `groups`: ela substitui a base, não soma a ela.
  const scopedSheets = scopeBase(base, layout);
  const scopedCss = [
    banner(` | base com escopo: reset e layout só dentro de .${SCOPE_CLASS}`),
    `@layer ${LAYER_ORDER};\n`,
    scopeTokens(tokens),
    `@layer tk.base {\n${scopedSheets.base}\n}\n`,
    `@layer tk.layout {\n${scopedSheets.layout}\n}\n`,
  ].join('\n');
  const scoped = { css: scopedCss, min: minify(scopedCss) };

  const min = minify(css);
  const compClasses = componentClasses(`${layout}\n${components}`);
  const scopeClasses = [SCOPE_CLASS];
  const classesTxt = `# @tupik/ui v${pkg.version}: todas as classes válidas (gerado pelo build).\n# Componentes e layout\n${compClasses.join('\n')}\n# Utilitários\n${utilities.classes.join('\n')}\n# Escopo da base (só em css/base/scoped)\n${scopeClasses.join('\n')}\n`;
  return { css, min, tokens, groups, scoped, classesTxt, componentClasses: compClasses, utilityClasses: utilities.classes, scopeClasses, utilityCount: utilities.count };
}

/** O manifesto (dist/manifest.json): tokens, componentes e links, conferidos contra o CSS e o JS do pacote. */
export async function buildManifestFile(tokens) {
  return loadManifest({ tokensCss: tokens ?? (await buildUi()).tokens, components: COMPONENTS, scripts: ['ui.js', ...FIELD_SCRIPTS, 'data.js'] });
}

/** Um só script para quem usa: os comportamentos dos campos vão junto do ui.js. */
export async function buildScript() {
  const read = (/** @type {string} */ f) => readFile(path.join(root, 'src', f), 'utf8');
  // Na fonte são módulos (o tsc confere os nomes entre arquivos); no bundle viram um script só.
  const asScript = (src) => src.replace(/^import \{[^}]*\} from '\.\/field-helpers\.js';\n/m, '').replace(/^export /gm, '');
  const fields = (await Promise.all(FIELD_SCRIPTS.map(read))).map(asScript);
  return `${await read('ui.js')}\n(() => {\n${fields.join('\n')}\n})();\n`;
}

/** O script da tabela de dados (dist/data.js, @tupik/ui/js/data): um arquivo à parte, que nunca entra no ui.js. */
export async function buildDataScript() {
  return readFile(path.join(root, 'src', 'data.js'), 'utf8');
}

/** O script das máscaras de campo (dist/mask.js, @tupik/ui/js/mask): um arquivo à parte, que nunca entra no ui.js. */
export async function buildMaskScript() {
  return readFile(path.join(root, 'src', 'mask.js'), 'utf8');
}

/** O gerador de código QR (dist/qr.js, @tupik/ui/js/qr): um arquivo à parte, que nunca entra no ui.js. */
export async function buildQrScript() {
  return readFile(path.join(root, 'src', 'qr.js'), 'utf8');
}

/**
 * The script minified, for dist/ui.min.js. Local names are shortened: the bundle is two functions that call themselves,
 * so TupikUI is the only name it declares on the page and no other one is reachable from outside (test/components.test.mjs checks that).
 * The licence comment is kept.
 */
export async function minifyScript(source) {
  // Each function on its own: the most used names of each one get the shortest letters, which compresses better.
  const parts = source.split(/^(?=\(\(\) => \{$)/m);
  const minified = await Promise.all(parts.map((part) => transform(part, { minify: true, legalComments: 'inline' })));
  return minified.map(({ code }) => code).join('');
}

async function build() {
  const t0 = performance.now();
  const { css, min, tokens, groups, scoped, classesTxt, componentClasses: compClasses, utilityClasses, utilityCount } = await buildUi();
  const dist = path.join(root, 'dist');
  await mkdir(dist, { recursive: true });
  // Tipo das entradas de CSS: o TypeScript 6+ recusa `import '@tupik/ui/css'` de um arquivo sem tipos (TS2882).
  await writeFile(path.join(dist, 'css.d.ts'), 'export {};\n');
  await writeFile(path.join(dist, 'tokens.css'), tokens);
  await writeFile(path.join(dist, 'ui.css'), css);
  await writeFile(path.join(dist, 'ui.min.css'), min);
  const script = await buildScript();
  await writeFile(path.join(dist, 'ui.js'), script);
  await writeFile(path.join(dist, 'ui.min.js'), await minifyScript(script));
  const dataScript = await buildDataScript();
  await writeFile(path.join(dist, 'data.js'), dataScript);
  await writeFile(path.join(dist, 'data.min.js'), await minifyScript(dataScript));
  const maskScript = await buildMaskScript();
  await writeFile(path.join(dist, 'mask.js'), maskScript);
  await writeFile(path.join(dist, 'mask.min.js'), await minifyScript(maskScript));
  const qrScript = await buildQrScript();
  await writeFile(path.join(dist, 'qr.js'), qrScript);
  await writeFile(path.join(dist, 'qr.min.js'), await minifyScript(qrScript));
  await mkdir(path.join(dist, 'css'), { recursive: true });
  await writeFile(path.join(dist, 'css', 'base.scoped.css'), scoped.css);
  await writeFile(path.join(dist, 'css', 'base.scoped.min.css'), scoped.min);
  for (const [name, group] of Object.entries(groups)) {
    await writeFile(path.join(dist, 'css', `${name}.css`), group.css);
    await writeFile(path.join(dist, 'css', `${name}.min.css`), group.min);
  }
  await writeFile(path.join(dist, 'classes.txt'), classesTxt);
  await writeFile(path.join(dist, 'manifest.json'), manifestJson(await buildManifestFile(tokens)));

  const kb = (n) => `${(n / 1024).toFixed(1)} kB`;
  const ms = (performance.now() - t0).toFixed(0);
  console.log(
    `@tupik/ui ${pkg.version}: ${utilityCount} utilitários base, ${utilityClasses.length + compClasses.length} classes | ` +
      `ui.css ${kb(css.length)}, min ${kb(min.length)}, gzip ${kb(gzipSync(min).length)} | ${ms} ms`,
  );
}

const isCli = process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) await build();

if (isCli && process.argv.includes('--watch')) {
  console.log('observando src/ e ui.config.mjs...');
  let timer;
  const rebuild = () => {
    clearTimeout(timer);
    timer = setTimeout(() => build().catch((e) => console.error(e.message)), 60);
  };
  (async () => { for await (const _ of watch(path.join(root, 'src'), { recursive: true })) rebuild(); })();
  for await (const _ of watch(path.join(root, 'ui.config.mjs'))) rebuild();
}
