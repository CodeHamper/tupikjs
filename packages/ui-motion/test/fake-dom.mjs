// DOM falso para rodar o dist/motion.js inteiro num vm: nós de texto, árvore, seletores simples
// e observadores manuais. Só o que o script usa; o resto lança, para o teste não passar por engano.
import vm from 'node:vm';

class FakeNode {
  parent = null;
  childNodes = [];
  get parentElement() {
    return this.parent instanceof FakeElement ? this.parent : null;
  }
  /** @param {...(FakeNode | string)} nodes */
  append(...nodes) {
    for (const node of nodes.flatMap(toNodes)) {
      node.parent?.childNodes.splice(node.parent.childNodes.indexOf(node), 1);
      node.parent = this;
      this.childNodes.push(node);
    }
  }
  replaceWith(...nodes) {
    const parent = this.parent;
    const list = nodes.flatMap(toNodes);
    for (const node of list) node.parent = parent;
    parent.childNodes.splice(parent.childNodes.indexOf(this), 1, ...list);
    this.parent = null;
  }
  remove() {
    this.parent?.childNodes.splice(this.parent.childNodes.indexOf(this), 1);
    this.parent = null;
  }
}

class FakeText extends FakeNode {
  constructor(data) {
    super();
    this.data = data;
  }
  get textContent() {
    return this.data;
  }
}

class FakeFragment extends FakeNode {}

/** Fragmento entra pelos filhos; texto vira nó de texto. */
const toNodes = (node) => (typeof node === 'string' ? [new FakeText(node)] : node instanceof FakeFragment ? [...node.childNodes] : [node]);

export class FakeElement extends FakeNode {
  constructor(tagName = 'div', attrs = {}, children = []) {
    super();
    this.tagName = tagName;
    this.attrs = new Map(Object.entries(attrs));
    this.props = new Map();
    this.dataset = {};
    this.listeners = [];
    this.rect = { left: 0, top: 0, width: 100, height: 40, bottom: 900 };
    Object.assign(this, { offsetLeft: 0, offsetTop: 0, offsetWidth: 0, offsetHeight: 0 });
    this.style = { setProperty: (k, v) => this.props.set(k, v), removeProperty: (k) => this.props.delete(k) };
    this.append(...children);
  }
  get children() {
    return this.childNodes.filter((n) => n instanceof FakeElement);
  }
  get className() {
    return this.attrs.get('class') ?? '';
  }
  set className(value) {
    this.attrs.set('class', value);
  }
  get classList() {
    const names = () => this.className.split(/\s+/).filter(Boolean);
    return {
      contains: (name) => names().includes(name),
      add: (name) => (this.className = [...new Set([...names(), name])].join(' ')),
    };
  }
  get textContent() {
    return this.childNodes.map((n) => n.textContent).join('');
  }
  set textContent(value) {
    this.replaceChildren(value);
  }
  replaceChildren(...nodes) {
    for (const node of [...this.childNodes]) node.remove();
    this.append(...nodes.filter((n) => n !== ''));
  }
  normalize() {
    const merged = [];
    for (const node of this.childNodes) {
      const prev = merged.at(-1);
      if (node instanceof FakeText && prev instanceof FakeText) prev.data += node.data;
      else merged.push(node);
    }
    this.childNodes = merged;
    for (const child of this.children) child.normalize();
  }
  getAttribute(k) { return this.attrs.get(k) ?? null; }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  removeAttribute(k) { this.attrs.delete(k); }
  hasAttribute(k) { return this.attrs.has(k); }
  toggleAttribute(k, on) { if (on) this.attrs.set(k, ''); else this.attrs.delete(k); }
  getBoundingClientRect() { return { ...this.rect }; }
  addEventListener(type, fn) { this.listeners.push({ type, fn }); }
  removeEventListener(type, fn) { this.listeners = this.listeners.filter((l) => l.type !== type || l.fn !== fn); }
  *descendants() {
    for (const child of this.children) {
      yield child;
      yield* child.descendants();
    }
  }
  matches(selector, scope = null) {
    return selector.split(',').some((part) => matchesPart(this, part.trim(), scope));
  }
  closest(selector) {
    for (let n = this; n; n = n.parentElement) if (n.matches(selector)) return n;
    return null;
  }
  querySelectorAll(selector) {
    return [...this.descendants()].filter((el) => el.matches(selector, this));
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
}

/** tag, .classe, [attr], [attr="v"], :not(...) e o prefixo ":scope >". :has() não casa nada. */
function matchesPart(el, part, scope) {
  if (part.startsWith(':scope >')) return el.parentElement === scope && matchesPart(el, part.slice(8).trim(), null);
  if (part.includes(':has(')) return false;
  const tag = part.match(/^[a-zA-Z]+/)?.[0];
  if (tag && el.tagName !== tag) return false;
  const tokens = part.slice(tag?.length ?? 0).match(/:not\([^)]*\)|\.[\w-]+|\[[\w-]+(?:="[^"]*")?\]/g) ?? [];
  return tokens.every((token) => {
    if (token.startsWith(':not(')) return !matchesPart(el, token.slice(5, -1), scope);
    if (token.startsWith('.')) return el.classList.contains(token.slice(1));
    const [, name, value] = token.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);
    return value === undefined ? el.hasAttribute(name) : el.getAttribute(name) === value;
  });
}

export const h = (tagName, attrs, ...children) => new FakeElement(tagName, attrs ?? {}, children);

/** Observador manual: guarda o que observa e entrega registros na mão com fire(). */
class FakeObserver {
  static all = [];
  constructor(callback) {
    this.callback = callback;
    this.observed = [];
    FakeObserver.all.push(this);
  }
  observe(target, options) { this.observed.push({ target, options }); }
  unobserve(target) { this.observed = this.observed.filter((o) => o.target !== target); }
  disconnect() { this.observed = []; }
  fire(records) { this.callback(records, this); }
}

/**
 * Roda o dist/motion.js numa página falsa.
 * @param {string} js
 * Sem `auto`, a página ainda está carregando e só o init() do teste roda.
 * @param {{ body?: FakeElement, auto?: boolean, fine?: boolean, reduced?: boolean, translateOf?: (el: FakeElement) => string, hit?: FakeElement | null }} [opts]
 */
export function fakePage(js, opts = {}) {
  const body = opts.body ?? h('body');
  const html = h('html', { lang: 'en' }, body);
  const frames = new Map();
  const listeners = [];
  let nextId = 1;
  const observers = { intersection: [], mutation: [], resize: [] };
  const kind = (list) => class extends FakeObserver { constructor(cb) { super(cb); list.push(this); } };
  const sandbox = {
    Element: FakeElement,
    HTMLElement: { [Symbol.hasInstance]: (v) => v instanceof FakeElement && v.tagName !== 'svg' && v.tagName !== 'path' },
    NodeFilter: { SHOW_TEXT: 4 },
    IntersectionObserver: kind(observers.intersection),
    MutationObserver: kind(observers.mutation),
    ResizeObserver: kind(observers.resize),
    document: {
      readyState: opts.auto ? 'complete' : 'loading',
      documentElement: html,
      createElement: (tag) => h(tag),
      createDocumentFragment: () => new FakeFragment(),
      createTreeWalker: (root) => {
        const texts = [];
        const walk = (n) => n.childNodes.forEach((c) => (c instanceof FakeText ? texts.push(c) : walk(c)));
        walk(root);
        return { currentNode: null, nextNode() { this.currentNode = texts.shift() ?? null; return this.currentNode; } };
      },
      elementFromPoint: () => opts.hit ?? null,
      addEventListener: (type, fn, o) => listeners.push({ type, fn, capture: Boolean(o?.capture) }),
      removeEventListener: (type, fn) => listeners.splice(listeners.findIndex((l) => l.type === type && l.fn === fn), 1),
      querySelectorAll: (sel) => html.querySelectorAll(sel),
      querySelector: (sel) => html.querySelector(sel),
    },
    getComputedStyle: (el) => ({ translate: opts.translateOf?.(el) ?? 'none' }),
    matchMedia: (q) => ({ matches: q.includes('reduce') ? Boolean(opts.reduced) : opts.fine ?? true }),
    requestAnimationFrame: (cb) => (frames.set(nextId, cb), nextId++),
    cancelAnimationFrame: (id) => frames.delete(id),
    performance: { now: () => 0 },
  };
  vm.createContext(sandbox);
  vm.runInContext(js, sandbox);
  return {
    api: sandbox.TupikMotion,
    body,
    observers,
    listeners,
    count: (type) => listeners.filter((l) => l.type === type).length,
    fire: (type, event) => listeners.filter((l) => l.type === type).forEach((l) => l.fn(event)),
    flush: () => {
      for (let i = 0; i < 10 && frames.size > 0; i += 1) [...frames].forEach(([id, cb]) => (frames.delete(id), cb(0)));
    },
  };
}
