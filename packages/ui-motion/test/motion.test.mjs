import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { build, buildMotion, LAYER_ORDER } from '../scripts/build.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = (f) => path.join(root, 'dist', f);

/** Quebra CSS em regras com o contexto de @media/@supports/@layer/@keyframes. */
function parseCss(css, ctx = [], out = []) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let i = 0;
  while (i < text.length) {
    let j = i;
    while (j < text.length && !'{};'.includes(text[j])) j += 1;
    const prelude = text.slice(i, j).trim();
    if (text[j] === ';' || text[j] === '}' || j >= text.length) {
      i = j + 1;
      continue;
    }
    let depth = 1;
    let k = j + 1;
    while (k < text.length && depth > 0) {
      if (text[k] === '{') depth += 1;
      else if (text[k] === '}') depth -= 1;
      k += 1;
    }
    const body = text.slice(j + 1, k - 1).trim();
    if (prelude.startsWith('@')) parseCss(body, [...ctx, prelude], out);
    else out.push({ ctx, selector: prelude.replace(/\s+/g, ' '), body });
    i = k;
  }
  return out;
}

const REDUCED = 'prefers-reduced-motion';
/** Animações que continuam mesmo com movimento reduzido (indicador de posição, não decoração). */
const KEEP_UNDER_REDUCED = new Set(['tk-motion-progress']);

// Build antes de coletar os testes: o CSS e o JS são lidos já no carregamento do arquivo.
const built = await build();
const motionCss = built.css;
const viewCss = built.view;
const js = built.js;

/** Carrega o script como no navegador, mas sem DOM: expõe só as funções puras. */
function loadHelpers(source) {
  const sandbox = {};
  vm.runInNewContext(source, sandbox);
  return sandbox.TupikMotion;
}

describe('@tupik/ui-motion build', () => {
  it('gera todos os arquivos publicados', () => {
    for (const f of ['motion.css', 'motion.min.css', 'motion.js', 'view-transitions.css', 'view-transitions.min.css']) {
      expect(existsSync(dist(f)), f).toBe(true);
    }
  });

  it('declara as camadas do @tupik/ui e põe tk.motion antes de tk.utilities', () => {
    expect(motionCss).toContain(LAYER_ORDER);
    expect(LAYER_ORDER.indexOf('tk.motion')).toBeLessThan(LAYER_ORDER.indexOf('tk.utilities'));
    expect(motionCss).toContain('@layer tk.motion {');
  });

  it('o CSS minificado tem o mesmo conteúdo sem comentários', async () => {
    const min = await readFile(dist('motion.min.css'), 'utf8');
    expect(min.length).toBeLessThan(motionCss.length);
    expect(min.replace(/\/\*![\s\S]*?\*\//, '')).not.toContain('/*');
    expect(min).toContain('.motion-marquee[data-ready] .motion-marquee-track');
  });

  it('o CSS de transições fica fora de camadas (a regra @view-transition é global)', () => {
    expect(viewCss).toContain('@view-transition {\n  navigation: auto;\n}');
    expect(viewCss).not.toContain('@layer');
  });

  it('não usa hex nem cor fixa: só tokens e currentColor', () => {
    expect(motionCss.match(/#[0-9a-f]{3,8}\b/gi) ?? []).toEqual([]);
  });

  it('não cita outras bibliotecas de animação', () => {
    expect(`${motionCss}${js}${viewCss}`.toLowerCase()).not.toMatch(/gsap|framer|animate\.css|aos\.js|lottie/);
  });
});

describe('classes e atributos documentados', () => {
  const documented = [
    ...['fade', 'fade-up', 'fade-down', 'scale', 'blur', 'slide-left', 'slide-right'].map((v) => `[data-motion="${v}"]`),
    '[data-motion-delay]', '[data-motion-duration]', '[data-stagger]', '[data-stagger-step]', '[data-motion-text]',
    '.motion-word', '.motion-marquee', '.motion-marquee-track', '[data-count-to]', '[data-count-decimals]',
    '[data-count-prefix]', '[data-count-suffix]', '[data-count-duration]', '.motion-typewriter', '.motion-float',
    '.motion-pulse', '.motion-lift', '.motion-tilt', '.motion-progress', '.motion-scroll-reveal', '.motion-scroll-scale',
    '.motion-parallax', '.motion-vt', '--motion-marquee-duration', '--motion-chars', '--motion-speed', '--motion-distance',
  ];
  const needles = {
    '[data-motion="fade"]': 'fade',
    '[data-count-to]': 'data-count-to',
    '[data-stagger]': 'data-stagger',
  };

  it('cada um aparece no CSS ou no JS', () => {
    const haystack = `${motionCss}\n${js}\n${viewCss}`;
    for (const item of documented) {
      const probe = needles[item] ?? item.replace(/^\[|\]$/g, '').replace(/="[^"]*"$/, '').replace(/^\./, '');
      expect(haystack.includes(probe), `falta ${item}`).toBe(true);
    }
  });

  it('o README lista as mesmas classes que o CSS define', async () => {
    const readme = await readFile(path.join(root, 'README.md'), 'utf8');
    const names = [...readme.matchAll(/`\.(motion-[a-z-]+)`/g)].map((m) => m[1]);
    expect(names.length).toBeGreaterThan(10);
    for (const name of new Set(names)) {
      expect(motionCss.includes(`.${name}`) || viewCss.includes(`.${name}`), `README cita .${name} que não existe`).toBe(true);
    }
  });
});

describe('movimento reduzido', () => {
  const rules = parseCss(motionCss);
  const reduced = rules.filter((r) => r.ctx.some((c) => c.includes(REDUCED)));
  const normal = rules.filter((r) => !r.ctx.some((c) => c.includes(REDUCED)) && !r.ctx.some((c) => c.startsWith('@keyframes')));

  it('toda animação usada fora do reduzido tem regra equivalente que a desliga ou troca por fade', () => {
    const animated = normal.filter((r) => /(^|[;\s])animation(-name)?\s*:/.test(r.body));
    expect(animated.length).toBeGreaterThan(5);
    const missing = [];
    for (const rule of animated) {
      const names = [...rule.body.matchAll(/animation(?:-name)?\s*:\s*([^;]+)/g)]
        .flatMap((m) => m[1].split(/[\s,]+/))
        .filter((n) => n.startsWith('tk-motion-') && !KEEP_UNDER_REDUCED.has(n));
      if (names.length === 0) continue;
      const sameSelectors = (a, b) => a.split(',').map((s) => s.trim()).some((s) => b.split(',').map((x) => x.trim()).includes(s));
      const override = reduced.find((r) => sameSelectors(r.selector, rule.selector) && /animation(-name)?\s*:/.test(r.body));
      if (!override) missing.push(`${rule.selector} usa ${names.join(', ')}`);
    }
    expect(missing).toEqual([]);
  });

  it('as animações de entrada também são neutralizadas no bloco reduzido', () => {
    const selectorsReduced = reduced.map((r) => r.selector);
    for (const sel of ['.motion-float', '.motion-pulse::after', '.motion-marquee[data-ready] .motion-marquee-track', '.motion-typewriter']) {
      expect(selectorsReduced, sel).toContain(sel);
    }
  });

  it('entradas viram só fade: sem deslocamento, escala ou desfoque', () => {
    const r = reduced.find((x) => x.selector === '[data-motion]');
    expect(r.body).toContain('--motion-from: 0 0');
    expect(r.body).toContain('--motion-from-filter: none');
  });

  it('o reduzido de transições entre páginas mantém só o fade', () => {
    expect(viewCss).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*::view-transition-group\(\*\) \{ ?animation: none/);
  });

  it('keyframes definidos têm uso (sem código morto)', () => {
    const defined = rules.filter((r) => r.ctx.some((c) => c.startsWith('@keyframes'))).map((r) => r.ctx.find((c) => c.startsWith('@keyframes')).replace('@keyframes ', ''));
    const unique = [...new Set(defined)];
    const used = `${motionCss}`;
    for (const name of unique) {
      const count = used.split(name).length - 1;
      expect(count, name).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('funções puras do script', () => {
  const api = loadHelpers(js);

  it('expõe a API pública no globalThis sem tocar o DOM', () => {
    expect(Object.keys(api).sort()).toEqual([
      'auto', 'countAt', 'formatCount', 'init', 'magnetOffset', 'odometerCells', 'prepareStagger', 'readMs', 'readNonNegative', 'splitWords', 'use',
    ]);
  });

  it('formatCount respeita o idioma e as casas decimais', () => {
    expect(api.formatCount(1234567, 'en')).toBe('1,234,567');
    expect(api.formatCount(1234567, 'pt-BR')).toBe('1.234.567');
    expect(api.formatCount(12.345, 'en', 2)).toBe('12.35');
    expect(api.formatCount(3.5, 'pt-BR', 1)).toBe('3,5');
  });

  it('formatCount não quebra com idioma inválido', () => {
    expect(api.formatCount(1000, 'not a locale!!')).toBe(new Intl.NumberFormat(undefined).format(1000));
  });

  it('countAt vai de 0 a alvo, sem passar dos limites e desacelerando', () => {
    expect(api.countAt(0, 100)).toBe(0);
    expect(api.countAt(1, 100)).toBe(100);
    expect(api.countAt(-1, 100)).toBe(0);
    expect(api.countAt(2, 100)).toBe(100);
    expect(api.countAt(0.5, 100)).toBeGreaterThan(50);
  });

  it('readMs aceita números e cai no padrão quando inválido', () => {
    expect(api.readMs('250', 0)).toBe(250);
    expect(api.readMs('0', 99)).toBe(0);
    expect(api.readMs('-5', 99)).toBe(99);
    expect(api.readMs('abc', 99)).toBe(99);
    expect(api.readMs(null, 99)).toBe(99);
  });

  it('splitWords preserva espaços e ignora vazios', () => {
    expect(api.splitWords('Um  dois\ntres')).toEqual(['Um', '  ', 'dois', '\n', 'tres']);
    expect(api.splitWords('')).toEqual([]);
  });

  describe('prepareStagger (índices do stagger)', () => {
    /** Filho falso: guarda o que o script grava nele. */
    const child = (classes = [], attrs = {}) => {
      const store = { ...attrs };
      const style = new Map();
      const el = {
        classList: { contains: (c) => classes.includes(c) },
        hasAttribute: (n) => n in store,
        setAttribute: (n, v) => { store[n] = v; },
        style: { setProperty: (n, v) => style.set(n, v) },
        store,
        style2: style,
      };
      return el;
    };
    const parent = (attr, step, children) => {
      const store = { 'data-stagger': attr };
      const style = new Map();
      return {
        children,
        getAttribute: (n) => (n in store ? store[n] : null),
        setAttribute: (n, v) => { store[n] = v; },
        hasAttribute: (n) => n in store,
        style: { setProperty: (n, v) => style.set(n, v) },
        step,
        style2: style,
      };
    };

    it('numera os filhos de 0 e dá o efeito padrão fade-up', () => {
      const kids = [child(), child(), child()];
      const p = parent('', null, kids);
      expect(api.prepareStagger(p)).toBe(3);
      expect(kids.map((k) => k.store['data-motion'])).toEqual(['fade-up', 'fade-up', 'fade-up']);
      expect(kids.map((k) => k.style2.get('--i'))).toEqual(['0', '1', '2']);
    });

    it('numera todos os filhos, sem guarda para classe alguma', () => {
      const kids = [child(), child(['reveal']), child()];
      const p = parent('blur', null, kids);
      expect(api.prepareStagger(p)).toBe(3);
      expect(kids.map((k) => k.store['data-motion'])).toEqual(['blur', 'blur', 'blur']);
      expect(kids.map((k) => k.style2.get('--i'))).toEqual(['0', '1', '2']);
    });

    it('não sobrescreve o data-motion que o autor já escreveu', () => {
      const kids = [child([], { 'data-motion': 'scale' })];
      prepareStaggerOn(kids, 'fade-up');
      expect(kids[0].store['data-motion']).toBe('scale');
    });

    /** @param {unknown[]} kids @param {string} attr */
    function prepareStaggerOn(kids, attr) {
      api.prepareStagger(parent(attr, null, kids));
    }
  });
});

describe('script em tipos de ambiente', () => {
  it('não lança quando carregado sem document (vm, workers)', () => {
    expect(() => loadHelpers(js)).not.toThrow();
  });

  it('o script é idempotente no código (marca data-motion-ready antes de preparar)', () => {
    expect(js).toContain("el.hasAttribute('data-motion-ready')");
    expect(js).toContain("parent.hasAttribute('data-motion-ready')");
  });

  it('sem guarda morta :not(.reveal): observa todo [data-motion]', () => {
    expect(js).not.toContain(':not(.reveal)');
    expect(motionCss).not.toContain(':not(.reveal)');
    expect(js).toContain("'[data-motion], [data-motion-text], [data-count-to]'");
    expect(motionCss).toContain('[data-motion] {');
  });
});

// Probe de destroy() sem navegador: um DOM mínimo com quadros manuais; o script inteiro roda em um vm.
/** `instanceof` do script: HTMLElement exclui o <svg>, como no navegador. */
const ElementStub = { [Symbol.hasInstance]: (value) => value instanceof FakeElement };
const HTMLElementStub = { [Symbol.hasInstance]: (value) => value instanceof FakeElement && value.tagName !== 'svg' };

class FakeElement {
  constructor(attrs = {}, children = [], tagName = 'div') {
    this.tagName = tagName;
    this.attrs = new Map(Object.entries(attrs));
    this.children = children;
    this.style = { setProperty() {}, removeProperty() {} };
    this.textContent = '';
    this.parent = null;
    for (const child of children) child.parent = this;
  }
  get classList() {
    const self = this;
    const names = () => (self.attrs.get('class') ?? '').split(/\s+/).filter(Boolean);
    return {
      contains: (name) => names().includes(name),
      add: (name) => self.attrs.set('class', [...new Set([...names(), name])].join(' ')),
    };
  }
  getAttribute(name) {
    return this.attrs.has(name) ? this.attrs.get(name) : null;
  }
  hasAttribute(name) {
    return this.attrs.has(name);
  }
  setAttribute(name, value) {
    this.attrs.set(name, String(value));
  }
  removeAttribute(name) {
    this.attrs.delete(name);
  }
  append(...nodes) {
    for (const node of nodes) {
      node.parent = this;
      this.children.push(node);
    }
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((child) => child !== this);
  }
  cloneNode() {
    return new FakeElement(Object.fromEntries(this.attrs), this.children.map((child) => child.cloneNode()), this.tagName);
  }
  closest() {
    return null;
  }
  getBoundingClientRect() {
    return this.rect ?? { bottom: 100 };
  }
  *descendants() {
    for (const child of this.children) {
      yield child;
      yield* child.descendants();
    }
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  querySelectorAll(selector) {
    const parts = selector.split(',').map((part) => part.trim());
    return [...this.descendants()].filter((el) => parts.some((part) => matchesSimple(el, part)));
  }
}

/** Seletores simples usados pelo script: .classe, [atributo] e :not(.classe) em sequência. */
function matchesSimple(el, part) {
  const tokens = part.match(/:not\(\.[\w-]+\)|\.[\w-]+|\[[\w-]+\]/g) ?? [];
  return tokens.every((token) => {
    if (token.startsWith(':not(')) return !el.classList.contains(token.slice(6, -1).slice(1));
    if (token.startsWith('.')) return el.classList.contains(token.slice(1));
    return el.hasAttribute(token.slice(1, -1));
  });
}

describe('destroy() do ui-motion (DOM mínimo, quadros manuais)', () => {
  function setup() {
    const frames = new Map();
    let nextId = 1;
    let now = 0;
    const counter = new FakeElement({ 'data-count-to': '100', 'data-count-duration': '1000' });
    const track = new FakeElement({ class: 'motion-marquee-track' }, [new FakeElement({ class: 'item' })]);
    const marquee = new FakeElement({ class: 'motion-marquee' }, [track]);
    const body = new FakeElement({}, [counter, marquee]);
    const sandbox = {
      document: {
        documentElement: { classList: { add() {} } },
        readyState: 'loading',
        addEventListener() {},
        querySelectorAll: (selector) => body.querySelectorAll(selector),
      },
      HTMLElement: HTMLElementStub,
      Element: ElementStub,
      performance: { now: () => now },
      matchMedia: () => ({ matches: false }),
      requestAnimationFrame: (cb) => {
        const id = nextId++;
        frames.set(id, cb);
        return id;
      },
      cancelAnimationFrame: (id) => frames.delete(id),
    };
    vm.createContext(sandbox);
    vm.runInContext(js, sandbox);
    return {
      api: sandbox.TupikMotion,
      body,
      counter,
      marquee,
      track,
      frames,
      advance(ms) {
        now = ms;
        for (const [id, cb] of [...frames]) {
          frames.delete(id);
          cb(now);
        }
      },
    };
  }

  it('cancela o contador no ar, mostra o valor final e não agenda mais quadros', () => {
    const page = setup();
    const handle = page.api.init(page.body);
    expect(page.frames.size).toBe(1);
    page.advance(100);
    expect(page.counter.textContent).not.toBe('100');
    expect(page.frames.size).toBe(1);
    handle.destroy();
    expect(page.frames.size).toBe(0);
    expect(page.counter.textContent).toBe('100');
  });

  it('desfaz os clones do marquee e libera o marcador para uma nova inicialização', () => {
    const page = setup();
    const handle = page.api.init(page.body);
    expect(page.track.children.length).toBe(2);
    const clone = page.track.children[1];
    expect(clone.hasAttribute('inert')).toBe(true);
    expect(clone.hasAttribute('aria-hidden')).toBe(true);
    handle.destroy();
    expect(page.track.children.length).toBe(1);
    expect(page.marquee.hasAttribute('data-ready')).toBe(false);
  });

  it('marca como inert o clone de um item <svg>, que não é HTMLElement', () => {
    const page = setup();
    page.track.children = [new FakeElement({ class: 'item' }, [], 'svg')];
    page.api.init(page.body);
    expect(page.track.children[1].hasAttribute('inert')).toBe(true);
  });
});

// Revelação em salto de scroll: IntersectionObserver falso (registra observados e entrega entradas
// na mão) mais um window falso que guarda os ouvintes. O script inteiro roda em um vm.
describe('revelação em salto de scroll (IntersectionObserver falso)', () => {
  function setup() {
    const frames = new Map();
    const listeners = new Map();
    const observers = [];
    let nextId = 1;
    let now = 0;

    class FakeIO {
      constructor(callback) {
        this.callback = callback;
        this.observed = new Set();
        observers.push(this);
      }
      observe(el) {
        this.observed.add(el);
      }
      unobserve(el) {
        this.observed.delete(el);
      }
      disconnect() {
        this.observed.clear();
      }
      /** @param {Array<Record<string, unknown>>} entries */
      fire(entries) {
        this.callback(entries, this);
      }
    }

    const el = new FakeElement({ 'data-motion': 'fade-up' });
    const body = new FakeElement({}, [el]);
    const sandbox = {
      document: {
        documentElement: { classList: { add() {} } },
        readyState: 'loading',
        addEventListener() {},
        querySelectorAll: (selector) => body.querySelectorAll(selector),
      },
      window: {
        addEventListener: (type, fn) => listeners.set(type, fn),
        removeEventListener: (type, fn) => {
          if (listeners.get(type) === fn) listeners.delete(type);
        },
      },
      IntersectionObserver: FakeIO,
      HTMLElement: HTMLElementStub,
      Element: ElementStub,
      performance: { now: () => now },
      matchMedia: () => ({ matches: false }),
      requestAnimationFrame: (cb) => {
        const id = nextId++;
        frames.set(id, cb);
        return id;
      },
      cancelAnimationFrame: (id) => frames.delete(id),
    };
    vm.createContext(sandbox);
    vm.runInContext(js, sandbox);
    const handle = sandbox.TupikMotion.init(body);
    return {
      handle,
      el,
      observers,
      listeners,
      run: () => {
        for (const [id, cb] of [...frames]) {
          frames.delete(id);
          cb(now);
        }
      },
      scroll: () => listeners.get('scroll')?.(),
    };
  }

  it('revela o elemento que o salto de scroll deixou acima do viewport', () => {
    const page = setup();
    expect(page.el.classList.contains('is-visible')).toBe(false);
    page.el.rect = { bottom: -40 };
    page.scroll();
    page.run();
    expect(page.el.classList.contains('is-visible')).toBe(true);
  });

  it('a varredura não revela o que ainda está abaixo da tela', () => {
    const page = setup();
    page.el.rect = { bottom: 900 };
    page.scroll();
    page.run();
    expect(page.el.classList.contains('is-visible')).toBe(false);
  });

  it('a varredura inicial já revela o elemento acima da tela na abertura da página', () => {
    const page = setup();
    page.el.rect = { bottom: -12 };
    page.run(); // único quadro agendado pelo init
    expect(page.el.classList.contains('is-visible')).toBe(true);
  });

  it('revela na primeira entrada quando a página abre com o elemento acima da tela (link com âncora)', () => {
    const page = setup();
    page.observers[0].fire([{ target: page.el, isIntersecting: false, boundingClientRect: { bottom: -30 } }]);
    expect(page.el.classList.contains('is-visible')).toBe(true);
    expect(page.observers[0].observed.has(page.el)).toBe(false);
  });

  it('mantém escondido o elemento que a primeira entrada mostra abaixo da tela', () => {
    const page = setup();
    page.observers[0].fire([{ target: page.el, isIntersecting: false, boundingClientRect: { bottom: 400 } }]);
    expect(page.el.classList.contains('is-visible')).toBe(false);
    expect(page.observers[0].observed.has(page.el)).toBe(true);
  });

  it('destroy() remove os ouvintes de scroll e resize', () => {
    const page = setup();
    expect(page.listeners.has('scroll')).toBe(true);
    expect(page.listeners.has('resize')).toBe(true);
    page.handle.destroy();
    expect(page.listeners.has('scroll')).toBe(false);
    expect(page.listeners.has('resize')).toBe(false);
  });
});
