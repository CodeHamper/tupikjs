// Efeitos da segunda leva: ponteiro (holofote, borda, foco, magnético), odômetro, indicador deslizante,
// texto com desfoque, colunas no scroll e ícones animados.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { build } from '../scripts/build.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const built = await build();
const css = built.css;
const js = built.js;

/** Regras com o contexto de @media/@supports, como no motion.test.mjs. */
function rulesOf(source, ctx = [], out = []) {
  const text = source.replace(/\/\*[\s\S]*?\*\//g, '');
  let i = 0;
  while (i < text.length) {
    let j = i;
    while (j < text.length && !'{};'.includes(text[j])) j += 1;
    const prelude = text.slice(i, j).trim();
    if (text[j] !== '{') {
      i = j + 1;
      continue;
    }
    let depth = 1;
    let k = j + 1;
    while (k < text.length && depth > 0) {
      depth += text[k] === '{' ? 1 : text[k] === '}' ? -1 : 0;
      k += 1;
    }
    const body = text.slice(j + 1, k - 1).trim();
    if (prelude.startsWith('@')) rulesOf(body, [...ctx, prelude], out);
    else out.push({ ctx, selector: prelude.replace(/\s+/g, ' '), body });
    i = k;
  }
  return out;
}

/** Separa uma lista de seletores nas vírgulas de fora dos parênteses. */
const selectorsOf = (list) => {
  const out = [''];
  let depth = 0;
  for (const ch of list) {
    depth += ch === '(' ? 1 : ch === ')' ? -1 : 0;
    if (ch === ',' && depth === 0) out.push('');
    else out[out.length - 1] += ch;
  }
  return out.map((s) => s.trim());
};

const rules = rulesOf(css);
const reduced = rules.filter((r) => r.ctx.some((c) => c.includes('prefers-reduced-motion')));

/** Cada efeito: o que precisa existir no build e a regra que o desliga no movimento reduzido. */
const EFFECTS = [
  { name: 'holofote', api: ['.motion-spotlight', '--motion-spotlight-color'], reduced: '.motion-spotlight::before' },
  { name: 'borda que brilha', api: ['.motion-glow', '--motion-glow-color'], reduced: '.motion-glow::after' },
  { name: 'cartões em foco', api: ['.motion-focus', '--motion-focus-opacity'], reduced: '.motion-focus > *' },
  { name: 'magnético', api: ['.motion-magnetic', 'data-magnetic-strength'], reduced: '.motion-magnetic' },
  { name: 'odômetro', api: ['data-odometer', '.motion-odometer-reel'], reduced: '.motion-odometer-reel' },
  { name: 'indicador', api: ['.motion-indicator', 'data-indicator'], reduced: '.motion-indicator[data-indicator="live"]::before' },
  { name: 'texto com desfoque', api: ['data-motion-text="blur"', '--motion-word-filter'], reduced: '[data-motion-text] .motion-word' },
  { name: 'colunas no scroll', api: ['.motion-columns', '--motion-columns-range'], reduced: '.motion-columns > *' },
  {
    name: 'ícones',
    api: ['.motion-icon-ring', '.motion-icon-spin', '.motion-icon-bounce', '.motion-icon-nudge', '.motion-icon-draw', '.motion-icon-host'],
    reduced: ':is(.motion-icon-ring, .motion-icon-spin, .motion-icon-bounce, .motion-icon-nudge, .motion-icon-draw)',
  },
];

describe('efeitos novos no build', () => {
  it.each(EFFECTS)('$name: classes e atributos no CSS ou no JS', ({ api }) => {
    for (const item of api) expect(`${css}\n${js}`.includes(item), item).toBe(true);
  });

  it.each(EFFECTS)('$name: tem regra no bloco de movimento reduzido', ({ reduced: selector }) => {
    expect(reduced.flatMap((r) => selectorsOf(r.selector))).toContain(selector);
  });

  it('o reduzido desliga de fato: sem transição, sem animação ou sem o desenho', () => {
    const body = (sel) => reduced.find((r) => r.selector === sel)?.body ?? '';
    expect(body('.motion-spotlight::before, .motion-glow::after')).toContain('display: none');
    expect(body('.motion-focus > *')).toContain('transition: none');
    expect(body('.motion-odometer-reel')).toContain('transition: none');
    expect(body('.motion-columns > *')).toContain('animation: none');
    expect(body('[data-motion-text] .motion-word')).toContain('--motion-word-filter: none');
    expect(body(EFFECTS.at(-1).reduced)).toContain('--motion-icon-animation: none');
  });

  it('o hover dos cartões em foco só vale com ponteiro fino', () => {
    const hover = rules.find((r) => r.selector === '.motion-focus:has(> :hover) > :not(:hover)' && !reduced.includes(r));
    expect(hover.ctx).toContain('@media (hover: hover) and (pointer: fine)');
  });

  it('colunas no scroll só animam com animation-timeline (sem suporte, paradas)', () => {
    const anim = rules.find((r) => r.selector === '.motion-columns > *' && /animation:/.test(r.body) && !reduced.includes(r));
    expect(anim.ctx).toContain('@supports (animation-timeline: view())');
  });

  it('sem cor fixa: nem hex, nem rgb/hsl', () => {
    expect(css.match(/#[0-9a-f]{3,8}\b/gi) ?? []).toEqual([]);
    expect(css).not.toMatch(/\b(rgba?|hsla?)\(/);
  });

  it('dist/motion.js junta o núcleo e as extensões, nessa ordem', async () => {
    const dist = await readFile(path.join(root, 'dist', 'motion.js'), 'utf8');
    expect(dist).toBe(js);
    const core = js.indexOf('const plugins = []');
    expect(core).toBeGreaterThan(-1);
    expect(js.indexOf('Tupik UI Motion: holofote')).toBeGreaterThan(core);
    expect(js.indexOf('Tupik UI Motion: odômetro')).toBeGreaterThan(core);
  });

  it('o README documenta cada efeito novo, sem travessão', async () => {
    const readme = await readFile(path.join(root, 'README.md'), 'utf8');
    for (const { api } of EFFECTS) expect(readme.includes(api[0]), api[0]).toBe(true);
    expect(readme).not.toMatch(/[–—]/);
  });
});

describe('funções puras novas', () => {
  const sandbox = {};
  vm.runInNewContext(js, sandbox);
  const api = sandbox.TupikMotion;

  it('magnetOffset puxa para o ponteiro e respeita o limite', () => {
    const rect = { left: 0, top: 0, width: 100, height: 40 };
    expect(api.magnetOffset(rect, 50, 20, 0.3, 16)).toEqual({ x: 0, y: 0 });
    expect(api.magnetOffset(rect, 80, 30, 0.3, 16)).toEqual({ x: 9, y: 3 });
    expect(api.magnetOffset(rect, 1000, -1000, 0.3, 16)).toEqual({ x: 16, y: -16 });
  });

  it('odometerCells separa dígitos dos caracteres fixos', () => {
    expect(JSON.parse(JSON.stringify(api.odometerCells('R$ 1.2')))).toEqual([
      { char: 'R' }, { char: '$' }, { char: ' ' }, { digit: 1 }, { char: '.' }, { digit: 2 },
    ]);
  });
});

// Página falsa: só o que o script toca. Elementos com classe, atributos, closest() e style.
class El {
  constructor(className = '', parent = null) {
    this.className = className;
    this.parentElement = parent;
    this.attrs = new Map();
    this.props = new Map();
    this.style = { setProperty: (k, v) => this.props.set(k, v), removeProperty: (k) => this.props.delete(k) };
  }
  matches(selector) {
    return selector.split(',').some((s) => this.className.split(' ').includes(s.trim().slice(1)));
  }
  closest(selector) {
    for (let n = this; n; n = n.parentElement) if (n.matches(selector)) return n;
    return null;
  }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  removeAttribute(k) { this.attrs.delete(k); }
  hasAttribute(k) { return this.attrs.has(k); }
  getAttribute(k) { return this.attrs.get(k) ?? null; }
  getBoundingClientRect() { return { left: 10, top: 10, width: 100, height: 40 }; }
}

function page({ elements = [], fine = true, reducedMotion = false } = {}) {
  const listeners = [];
  const frames = new Map();
  let nextId = 1;
  const sandbox = {
    Element: El,
    HTMLElement: El,
    document: {
      readyState: 'complete',
      documentElement: { classList: { add() {} } },
      addEventListener: (type, fn) => listeners.push({ type, fn }),
      removeEventListener: (type, fn) => listeners.splice(listeners.findIndex((l) => l.type === type && l.fn === fn), 1),
      querySelectorAll: (sel) => (sel.startsWith('.motion-spotlight') ? elements : []),
      querySelector: (sel) => (sel.includes('.motion-spotlight') ? (elements[0] ?? null) : null),
    },
    matchMedia: (q) => ({ matches: q.includes('reduce') ? reducedMotion : fine }),
    requestAnimationFrame: (cb) => (frames.set(nextId, cb), nextId++),
    cancelAnimationFrame: (id) => frames.delete(id),
    performance: { now: () => 0 },
  };
  vm.createContext(sandbox);
  vm.runInContext(js, sandbox);
  return {
    api: sandbox.TupikMotion,
    listeners,
    count: (type) => listeners.filter((l) => l.type === type).length,
    fire: (type, event) => listeners.filter((l) => l.type === type).forEach((l) => l.fn(event)),
    flush: () => [...frames].forEach(([id, cb]) => (frames.delete(id), cb(0))),
  };
}

describe('script numa página', () => {
  it('roda numa página vazia sem lançar e sem ligar ouvintes de ponteiro', async () => {
    const p = page();
    await Promise.resolve();
    expect(p.count('pointermove')).toBe(0);
    expect(() => p.api.init().destroy()).not.toThrow();
  });

  it('um só ouvinte delegado, mesmo com dois init(); sai quando o último destroy() roda', async () => {
    const card = new El('card motion-spotlight');
    const p = page({ elements: [card] });
    await Promise.resolve();
    const second = p.api.init();
    expect(p.count('pointermove')).toBe(1);
    second.destroy();
    expect(p.count('pointermove')).toBe(1);
  });

  it('o holofote só grava variáveis, no máximo uma vez por quadro', async () => {
    const card = new El('card motion-spotlight');
    const inner = new El('card-body', card);
    const p = page({ elements: [card] });
    await Promise.resolve();
    p.fire('pointermove', { pointerType: 'mouse', target: inner, clientX: 40, clientY: 30 });
    p.fire('pointermove', { pointerType: 'mouse', target: inner, clientX: 60, clientY: 35 });
    p.flush();
    expect(card.props.get('--motion-x')).toBe('50.0px');
    expect(card.props.get('--motion-y')).toBe('25.0px');
    expect(card.hasAttribute('data-pointer')).toBe(true);
    p.fire('pointerout', { relatedTarget: null });
    expect(card.hasAttribute('data-pointer')).toBe(false);
  });

  it('toque, ponteiro grosso ou movimento reduzido não ligam nada', async () => {
    const card = new El('motion-spotlight');
    for (const opts of [{ fine: false }, { reducedMotion: true }]) {
      const p = page({ elements: [card], ...opts });
      await Promise.resolve();
      expect(p.count('pointermove'), JSON.stringify(opts)).toBe(0);
    }
    const p = page({ elements: [card] });
    await Promise.resolve();
    p.fire('pointermove', { pointerType: 'touch', target: card, clientX: 1, clientY: 1 });
    p.flush();
    expect(card.hasAttribute('data-pointer')).toBe(false);
  });
});
