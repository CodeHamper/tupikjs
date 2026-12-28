// A small DOM to run the whole ui.js bundle without a browser: a real tree, bubbling events, focus, <dialog> and
// popovers, and the selectors the scripts use. No layout: getBoundingClientRect returns what the test sets in `rect`.
import vm from 'node:vm';

const camel = (name) => name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const VOID = new Set(['input', 'br', 'img']);
// Quoted values may hold spaces, commas, `>` and CSS escapes: they are encoded before the selector is split.
const unescapeCss = (text) => text.replace(/\\(?:([0-9a-f]{1,6}) ?|(.))/gi, (_, hex, char) => (hex ? String.fromCodePoint(parseInt(hex, 16)) : char));
const pack = (selector) => selector.replace(/"((?:\\.|[^"\\])*)"/g, (_, value) => `"${encodeURIComponent(unescapeCss(value))}"`);

class Ev {
  constructor(type, init = {}) {
    Object.assign(this, init);
    this.type = type;
    this.bubbles = Boolean(init.bubbles);
    this.defaultPrevented = false;
    this.target = null;
  }
  preventDefault() {
    this.defaultPrevented = true;
  }
}

class Target {
  constructor() {
    this.listeners = new Map();
  }
  addEventListener(type, fn, options) {
    const list = this.listeners.get(type) ?? [];
    if (!list.some((entry) => entry.fn === fn)) list.push({ fn, once: options?.once === true, capture: options === true || options?.capture === true });
    this.listeners.set(type, list);
  }
  removeEventListener(type, fn) {
    this.listeners.set(type, (this.listeners.get(type) ?? []).filter((entry) => entry.fn !== fn));
  }
  dispatchEvent(event) {
    event.target = this;
    this.emitLocal(event);
    return !event.defaultPrevented;
  }
  emitLocal(event, captureOnly = false) {
    for (const entry of [...(this.listeners.get(event.type) ?? [])]) {
      if (captureOnly && !entry.capture) continue;
      if (entry.once) this.removeEventListener(event.type, entry.fn);
      entry.fn.call(this, event);
    }
  }
}

class Element extends Target {
  constructor(document, tag) {
    super();
    this.ownerDocument = document;
    this.tagName = tag.toUpperCase();
    this.attrs = new Map();
    this.childNodes = [];
    this.parentElement = null;
    this.rect = { left: 0, top: 0, width: 0, height: 0 };
    const vars = new Map();
    this.style = { setProperty: (k, v) => vars.set(k, v), getPropertyValue: (k) => vars.get(k) ?? '' };
    this.classList = {
      add: (...names) => this.setAttribute('class', [...new Set([...this.classes, ...names])].join(' ')),
      remove: (...names) => this.setAttribute('class', this.classes.filter((c) => !names.includes(c)).join(' ')),
      contains: (name) => this.classes.includes(name),
      toggle: (name, on) => (on ? this.classList.add(name) : this.classList.remove(name)),
    };
    this.dataset = new Proxy({}, {
      get: (_, key) => [...this.attrs].find(([name]) => name.startsWith('data-') && camel(name) === key)?.[1],
      set: (_, key, value) => (this.setAttribute(`data-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, value), true),
    });
  }
  get classes() {
    return (this.attrs.get('class') ?? '').split(/\s+/).filter(Boolean);
  }
  get children() {
    return this.childNodes.filter((node) => node instanceof Element);
  }
  get id() {
    return this.attrs.get('id') ?? '';
  }
  get className() {
    return this.attrs.get('class') ?? '';
  }
  set className(v) {
    this.setAttribute('class', v);
  }
  get lang() {
    return this.attrs.get('lang') ?? '';
  }
  get href() {
    return this.attrs.get('href') ?? '';
  }
  get cellIndex() {
    return this.parentElement?.children.indexOf(this) ?? -1;
  }
  get tBodies() {
    return this.querySelectorAll(':scope > tbody');
  }
  get rows() {
    return this.querySelectorAll(':scope > tr');
  }
  set id(v) {
    this.setAttribute('id', v);
  }
  get tabIndex() {
    return this.attrs.has('tabindex') ? Number(this.attrs.get('tabindex')) : -1;
  }
  set tabIndex(v) {
    this.setAttribute('tabindex', String(v));
  }
  get textContent() {
    return this.childNodes.map((node) => (typeof node === 'string' ? node : node.textContent)).join('');
  }
  set textContent(v) {
    this.replaceChildren(String(v));
  }
  getAttribute(name) {
    return this.attrs.get(name) ?? null;
  }
  setAttribute(name, value) {
    this.attrs.set(name, String(value));
  }
  removeAttribute(name) {
    this.attrs.delete(name);
  }
  hasAttribute(name) {
    return this.attrs.has(name);
  }
  append(...nodes) {
    this.ownerDocument.mutated?.();
    for (const node of nodes) {
      if (node instanceof Element) {
        node.remove();
        node.parentElement = this;
      }
      this.childNodes.push(node);
    }
  }
  appendChild(node) {
    this.append(node);
    return node;
  }
  replaceChildren(...nodes) {
    this.ownerDocument.mutated?.();
    for (const node of this.children) node.parentElement = null;
    this.childNodes = [];
    this.append(...nodes);
  }
  after(node) {
    node.remove();
    node.parentElement = this.parentElement;
    this.parentElement.childNodes.splice(this.parentElement.childNodes.indexOf(this) + 1, 0, node);
  }
  remove() {
    if (!this.parentElement) return;
    this.ownerDocument.mutated?.();
    this.parentElement.childNodes = this.parentElement.childNodes.filter((node) => node !== this);
    this.parentElement = null;
  }
  contains(node) {
    for (let up = node; up; up = up.parentElement) if (up === this) return true;
    return false;
  }
  matches(selector) {
    return pack(selector).split(',').some((part) => matchesComplex(this, part.trim(), null));
  }
  closest(selector) {
    for (let up = this; up; up = up.parentElement) if (up.matches(selector)) return up;
    return null;
  }
  querySelectorAll(selector) {
    const out = [];
    const parts = pack(selector).split(',');
    const walk = (el) => {
      for (const child of el.children) {
        if (parts.some((part) => matchesComplex(child, part.trim(), this))) out.push(child);
        walk(child);
      }
    };
    walk(this);
    return out;
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  getBoundingClientRect() {
    const { left, top, width, height } = this.rect;
    return { left, top, width, height, right: left + width, bottom: top + height };
  }
  getClientRects() {
    return this.closest('[hidden]') ? [] : [this.rect];
  }
  dispatchEvent(event) {
    event.target = this;
    // An event that does not bubble still reaches the document in the capture phase.
    if (!event.bubbles) this.ownerDocument.emitLocal(event, true);
    for (let up = this; up; up = event.bubbles ? up.parentElement : null) up.emitLocal(event);
    if (event.bubbles) this.ownerDocument.emitLocal(event);
    return !event.defaultPrevented;
  }
}

// ARIA attributes as properties, like the browser: null removes the attribute.
const ARIA_PROPERTIES = { role: 'role', ariaSort: 'aria-sort', ariaSelected: 'aria-selected', ariaCurrent: 'aria-current', ariaDisabled: 'aria-disabled' };
for (const [property, attribute] of Object.entries(ARIA_PROPERTIES)) {
  Object.defineProperty(Element.prototype, property, {
    configurable: true,
    get() {
      return this.getAttribute(attribute);
    },
    set(value) {
      if (value === null) this.removeAttribute(attribute);
      else this.setAttribute(attribute, value);
    },
  });
}
/** For a page that must prove the runtime reads ARIA attributes without depending on ARIAMixin reflection. */
export function disableAriaReflection() {
  for (const property of Object.keys(ARIA_PROPERTIES)) delete Element.prototype[property];
}

/** One compound selector: tag, classes, attributes, :scope, :not() of one compound, and the states of a control. */
function matchesCompound(el, text, scope) {
  let rest = text;
  const tag = /^[a-z][\w-]*|^\*/i.exec(rest)?.[0];
  if (tag) {
    if (tag !== '*' && el.tagName !== tag.toUpperCase()) return false;
    rest = rest.slice(tag.length);
  }
  while (rest) {
    const m = /^(?:\.([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]|:(scope|modal|popover-open|disabled|hover|checked)|:not\(([^()]+)\))/.exec(rest);
    if (!m) throw new Error(`mini-dom: selector not supported: ${text}`);
    if (m[1] && !el.classes.includes(m[1])) return false;
    if (m[2] && (!el.hasAttribute(m[2]) || (m[3] !== undefined && encodeURIComponent(el.getAttribute(m[2])) !== m[3]))) return false;
    if (m[4] === 'scope' && el !== scope) return false;
    if (m[4] === 'modal' && el.isModal !== true) return false;
    if (m[4] === 'popover-open' && el.popoverOpen !== true) return false;
    if (m[4] === 'disabled' && !el.hasAttribute('disabled')) return false;
    if (m[4] === 'hover') return false;
    if (m[4] === 'checked' && el.checked !== true) return false;
    if (m[5] && matchesCompound(el, m[5], scope)) return false;
    rest = rest.slice(m[0].length);
  }
  return true;
}
function matchesComplex(el, selector, scope) {
  const parts = selector.split(/\s*(>)\s*|\s+/).filter(Boolean);
  const from = (node, i) => {
    if (!node || !matchesCompound(node, parts[i], scope)) return false;
    if (i === 0) return true;
    if (parts[i - 1] === '>') return from(node.parentElement, i - 2);
    for (let up = node.parentElement; up; up = up.parentElement) if (from(up, i - 1)) return true;
    return false;
  };
  return from(el, parts.length - 1);
}

class HTMLElement extends Element {
  get hidden() {
    return this.hasAttribute('hidden');
  }
  set hidden(v) {
    if (v) this.setAttribute('hidden', '');
    else this.removeAttribute('hidden');
  }
  focus() {
    // Like the browser: an element that is disabled, hidden, in a closed dialog or off the page does not take focus.
    if (!this.ownerDocument.documentElement.contains(this) || this.hasAttribute('disabled') || this.closest('[hidden]') || this.closest('dialog')?.open === false) return;
    // The body is where the focus is when nothing has it: the event says null.
    const { activeElement, body } = this.ownerDocument;
    const relatedTarget = activeElement === body ? null : activeElement;
    this.ownerDocument.activeElement = this;
    this.dispatchEvent(new Ev('focusin', { bubbles: true, relatedTarget }));
  }
  click() {
    const event = new Ev('click', { bubbles: true, clientX: 0, clientY: 0 });
    this.dispatchEvent(event);
    return event;
  }
  scrollIntoView() {
    this.ownerDocument.scrolledTo = this;
  }
  scrollTo({ left }) {
    this.scrollLeft = left;
  }
  setPointerCapture() {}
  showPopover() {
    this.popoverOpen = true;
    this.dispatchEvent(new Ev('toggle', { newState: 'open' }));
  }
  hidePopover() {
    this.popoverOpen = false;
    this.dispatchEvent(new Ev('toggle', { newState: 'closed' }));
  }
}
class HTMLInputElement extends HTMLElement {
  constructor(document, tag) {
    super(document, tag);
    this.value = '';
    this.validity = '';
    this.checked = false;
    this.selectionStart = 0;
    this.selectionEnd = 0;
  }
  setSelectionRange(start, end) {
    this.selectionStart = start;
    this.selectionEnd = end;
  }
  get name() {
    return this.getAttribute('name') ?? '';
  }
  get disabled() {
    return this.hasAttribute('disabled');
  }
  get readOnly() {
    return this.hasAttribute('readonly');
  }
  get min() {
    return this.getAttribute('min') ?? '';
  }
  get max() {
    return this.getAttribute('max') ?? '';
  }
  get labels() {
    return this.ownerDocument.querySelectorAll(`label[for="${this.id}"]`);
  }
  setCustomValidity(text) {
    this.validity = text;
  }
}
class HTMLDialogElement extends HTMLElement {
  get open() {
    return this.hasAttribute('open');
  }
  showModal() {
    if (this.open) throw new Error('InvalidStateError');
    this.setAttribute('open', '');
    this.isModal = true;
    // The browser focuses the first control, or the dialog itself.
    (this.querySelectorAll('a, button, input').find((el) => !el.hasAttribute('disabled') && !el.closest('[hidden]')) ?? this).focus();
  }
  close() {
    if (!this.open) return;
    this.removeAttribute('open');
    this.isModal = false;
    // Focus does not stay in what is no longer on screen. The browser's own way back is left out: it only knows the
    // element that had focus, and not every browser focuses a clicked button.
    if (this.contains(this.ownerDocument.activeElement)) this.ownerDocument.activeElement = this.ownerDocument.body;
    this.dispatchEvent(new Ev('close'));
  }
}
class HTMLButtonElement extends HTMLElement {
  get disabled() {
    return this.hasAttribute('disabled');
  }
  set disabled(v) {
    if (v) this.setAttribute('disabled', '');
    else this.removeAttribute('disabled');
  }
}
class HTMLFormElement extends HTMLElement {
  /** The controls of the form in the order of the page, with the ones outside that point to it by `form="id"`. */
  get elements() {
    return this.ownerDocument.querySelectorAll('input, button, select, textarea').filter((el) =>
      el.hasAttribute('form') ? el.getAttribute('form') === this.id : el.closest('form') === this);
  }
}
class HTMLDetailsElement extends HTMLElement {}
const TAGS = { input: HTMLInputElement, dialog: HTMLDialogElement, button: HTMLButtonElement, form: HTMLFormElement, details: HTMLDetailsElement };

/**
 * Builds a page and runs `script` in it. `build(h)` returns the children of the body; `h(tag, attrs, ...children)`
 * creates an element. `before(document)` runs with the page ready and the script not loaded yet.
 */
export function runPage(script, build, { lang = 'pt-BR', platform = 'Linux x86_64', direction = 'ltr', before: setup = () => {} } = {}) {
  const document = new Target();
  document.createElement = (tag) => new (TAGS[tag] ?? HTMLElement)(document, tag);
  const h = (tag, attrs = {}, ...children) => {
    const el = document.createElement(tag);
    for (const [name, value] of Object.entries(attrs)) {
      if (name === 'value' && VOID.has(tag)) el.value = value;
      else el.setAttribute(name, value);
    }
    el.append(...children);
    return el;
  };
  document.body = h('body');
  document.documentElement = h('html', { lang }, document.body);
  document.activeElement = document.body;
  document.querySelectorAll = (selector) => document.documentElement.querySelectorAll(selector);
  document.querySelector = (selector) => document.documentElement.querySelector(selector);
  document.getElementById = (id) => (id ? document.querySelector(`[id="${id}"]`) : null);
  document.body.append(...[build(h)].flat());

  // Every change of children anywhere wakes the observers once, in a microtask. Past `limit` it stops: a script that
  // answers its own changes would never end. `observed.runs` is how many times it woke.
  const observed = { runs: 0, limit: 100 };
  const observers = [];
  let queued = false;
  document.mutated = () => {
    if (queued || observers.length === 0) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      if (++observed.runs <= observed.limit) for (const run of observers) run();
    });
  };
  class MutationObserver {
    constructor(run) {
      this.run = run;
    }
    observe() {
      observers.push(this.run);
    }
  }

  const window = new Target();
  Object.assign(window, {
    MutationObserver,
    document, Element, HTMLElement, HTMLInputElement, HTMLDialogElement, HTMLButtonElement, HTMLDetailsElement, HTMLFormElement,
    Event: Ev, CustomEvent: Ev, KeyboardEvent: Ev, Intl, setTimeout, clearTimeout,
    navigator: { platform },
    innerWidth: 1000,
    innerHeight: 800,
    localStorage: { getItem: () => null, setItem: () => {} },
    matchMedia: () => ({ matches: false }),
    getComputedStyle: () => ({ direction }),
    requestAnimationFrame: (fn) => fn(),
    window,
  });
  setup(document);
  vm.createContext(window);
  const before = new Set(Object.keys(window));
  vm.runInContext(script, window);

  /** Sends a key to an element (the focused one by default) and returns the event. */
  const key = (name, init = {}, target = document.activeElement) => {
    const event = new Ev('keydown', { bubbles: true, key: name, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...init });
    target.dispatchEvent(event);
    // Escape that nobody prevented closes the modal on top (the last one open here).
    if (name === 'Escape' && !event.defaultPrevented) document.querySelectorAll('dialog:modal').at(-1)?.close();
    return event;
  };
  const type = (input, value) => {
    input.value = value;
    input.dispatchEvent(new Ev('input', { bubbles: true }));
  };
  const events = [];
  for (const name of ['tk:command', 'tk:tree-select', 'tk:tree-toggle', 'tk:resize', 'change']) document.addEventListener(name, (e) => events.push([name, e.detail]));
  return {
    document, window, h, key, type, events, observed,
    $: (selector) => document.querySelector(selector),
    $$: (selector) => document.querySelectorAll(selector),
    fire: (el, name, init = {}) => el.dispatchEvent(new Ev(name, init)),
    globals: () => Object.keys(window).filter((name) => !before.has(name)),
  };
}
