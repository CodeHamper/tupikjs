import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';

const source = await readFile(new URL('../src/ui.js', import.meta.url), 'utf8');

/** Página mínima para rodar o ui.js sem navegador: só o que o script toca. */
function fakePage(storage) {
  const added = [];
  const listeners = [];
  const root = { dataset: {}, classList: { add: (name) => added.push(name) } };
  const document = {
    documentElement: root,
    addEventListener: (type) => listeners.push(type),
    querySelectorAll: () => [],
  };
  const window = {};
  vm.createContext(Object.assign(window, { document, window, localStorage: storage, matchMedia: () => ({ matches: false }) }));
  return { window, root, added, listeners };
}

describe('ui.js', () => {
  it('keeps every behavior on when storage is blocked', () => {
    const blocked = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('SecurityError');
      },
    };
    const page = fakePage(blocked);
    expect(() => vm.runInContext(source, page.window)).not.toThrow();
    expect(page.listeners).toEqual(expect.arrayContaining(['click', 'keydown']));
    // Sem .reveal (Task 7): o ui.js não marca is-visible; entradas são do @tupik/ui-motion.
    expect(page.added).not.toContain('is-visible');
  });

  it('restores the saved theme when storage works', () => {
    const page = fakePage({ getItem: () => 'dark', setItem: () => {} });
    vm.runInContext(source, page.window);
    expect(page.root.dataset.theme).toBe('dark');
  });

  /** Página com `data-theme="auto"`, sistema escuro ou claro, um botão de tema e um storage que guarda de verdade. */
  const themePage = (saved, { systemDark = true, theme = 'auto' } = {}) => {
    const store = new Map(saved === null ? [] : [['tupik-theme', saved]]);
    const page = behaviorPage(
      (document) => {
        if (theme !== undefined) document.documentElement.dataset.theme = theme;
        const toggle = el(document, 'button', { 'data-theme-toggle': '', type: 'button' }, 'Tema');
        document.body.appendChild(toggle);
        return { toggle };
      },
      {
        localStorage: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) },
        matchMedia: () => ({ matches: systemDark }),
      },
    );
    return { ...page, store, theme: () => page.document.documentElement.dataset.theme, pressed: () => page.toggle.getAttribute('aria-pressed') };
  };

  it.each([
    ['light', 'false'],
    ['dark', 'true'],
    ['auto', 'true'],
  ])('applies the saved theme %s', (saved, pressed) => {
    const page = themePage(saved, { theme: 'light' });
    expect(page.theme()).toBe(saved);
    expect(page.pressed()).toBe(pressed);
  });

  it.each([null, '', 'purple', 'DARK', 'dark ', 'null', '{"theme":"dark"}'])('ignores the saved value %j and keeps the theme of the page', (saved) => {
    for (const systemDark of [true, false]) {
      const page = themePage(saved, { systemDark });
      expect(page.theme()).toBe('auto');
      expect(page.pressed()).toBe(String(systemDark));
    }
    expect(themePage(saved, { theme: 'dark' }).theme()).toBe('dark');
  });

  it('replaces an unknown saved value with a valid one on the first click', () => {
    const page = themePage('purple');
    for (const [next, pressed] of [['light', 'false'], ['dark', 'true']]) {
      page.fireClick(page.toggle);
      expect(page.store.get('tupik-theme')).toBe(next);
      expect(page.theme()).toBe(next);
      expect(page.pressed()).toBe(pressed);
    }
  });
});

describe('ui.js: motion é do @tupik/ui-motion (sem .reveal/spotlight)', () => {
  it('não observa .reveal nem brilho de ponteiro (.card-spotlight)', () => {
    expect(source).not.toContain('.reveal');
    expect(source).not.toContain('.card-spotlight');
    expect(source).not.toContain('IntersectionObserver');
    expect(source).not.toContain("addEventListener('pointermove'");
  });
});

/** Página com um clique capturado: o handler de click do ui.js fica em `click`. */
class Element {}
class HTMLElement extends Element {}
class HTMLDialogElement extends HTMLElement {}
class HTMLDetailsElement extends HTMLElement {}

function clickPage(dialog) {
  const click = { current: null };
  const opener = Object.assign(new HTMLElement(), {
    dataset: { open: 'dlg' },
    closest: (selector) => (selector === '[data-open]' ? opener : null),
  });
  const document = {
    documentElement: { dataset: {}, classList: { add: () => {} } },
    addEventListener: (type, fn) => {
      if (type === 'click') click.current = fn;
    },
    querySelectorAll: () => [],
    getElementById: (id) => (id === 'dlg' ? dialog : null),
  };
  const window = Object.assign({}, { Element, HTMLElement, HTMLDialogElement, HTMLDetailsElement });
  vm.createContext(Object.assign(window, { document, window, localStorage: { getItem: () => null, setItem: () => {} }, matchMedia: () => ({ matches: false }) }));
  vm.runInContext(source, window);
  return { fire: () => click.current({ target: opener, clientX: 0, clientY: 0 }) };
}

describe('ui.js: data-open em <dialog>', () => {
  it('abre o dialog fechado como modal', () => {
    let modal = 0;
    const dialog = Object.assign(new HTMLDialogElement(), { open: false, showModal: () => (modal += 1) });
    clickPage(dialog).fire();
    expect(modal).toBe(1);
  });

  it('não chama showModal num dialog que já está aberto (lançaria InvalidStateError)', () => {
    let modal = 0;
    const dialog = Object.assign(new HTMLDialogElement(), {
      open: true,
      showModal: () => {
        modal += 1;
        throw new Error('InvalidStateError');
      },
    });
    expect(() => clickPage(dialog).fire()).not.toThrow();
    expect(modal).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Harness com DOM falso para os comportamentos novos (menu, combobox, toast,
// tabela): árvore real o bastante para closest/querySelector/foco, sem
// navegador. O relógio é falso para o toast não depender de tempo real.
// ---------------------------------------------------------------------------

class FakeClassList {
  constructor(el) {
    this.el = el;
  }
  add(...names) {
    for (const n of names) this.el._classes.add(n);
  }
  remove(...names) {
    for (const n of names) this.el._classes.delete(n);
  }
  contains(name) {
    return this.el._classes.has(name);
  }
}

const dataKey = (name) =>
  name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());

class FakeEl extends HTMLElement {
  constructor(tag = 'div') {
    super();
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.parentElement = null;
    this.ownerDocument = null;
    this._attrs = new Map();
    this._classes = new Set();
    this.classList = new FakeClassList(this);
    this.dataset = {};
    this._text = '';
    this.value = '';
    this.tabIndex = -1;
    this._hidden = false;
    this.style = { setProperty: () => {} };
  }
  get id() {
    return this.getAttribute('id') ?? '';
  }
  set id(v) {
    this.setAttribute('id', v);
  }
  // Como HTMLTableElement.rows / HTMLTableSectionElement.rows: só as linhas da própria tabela.
  get rows() {
    const isRow = (c) => c.tagName === 'TR';
    if (this.tagName !== 'TABLE') return this.children.filter(isRow);
    return this.children.flatMap((c) => (isRow(c) ? [c] : c.children.filter(isRow)));
  }
  get hidden() {
    return this._hidden;
  }
  set hidden(v) {
    this._hidden = Boolean(v);
    if (this._hidden) this._attrs.set('hidden', '');
    else this._attrs.delete('hidden');
  }
  get textContent() {
    return this._text + this.children.map((c) => c.textContent).join('');
  }
  set textContent(v) {
    this._text = String(v ?? '');
    this.children = [];
  }
  get cellIndex() {
    return this.parentElement ? this.parentElement.children.indexOf(this) : 0;
  }
  getAttribute(name) {
    if (name === 'class') return this._classes.size ? [...this._classes].join(' ') : null;
    return this._attrs.get(name) ?? null;
  }
  setAttribute(name, value) {
    const v = String(value);
    if (name === 'class') this._classes = new Set(v.split(/\s+/).filter(Boolean));
    else this._attrs.set(name, v);
    if (name === 'tabindex') this.tabIndex = Number(v);
    if (name === 'hidden') this._hidden = true;
    if (name.startsWith('data-')) this.dataset[dataKey(name)] = v;
  }
  hasAttribute(name) {
    return this.getAttribute(name) !== null;
  }
  removeAttribute(name) {
    if (name === 'class') this._classes.clear();
    else this._attrs.delete(name);
    if (name === 'hidden') this._hidden = false;
    if (name.startsWith('data-')) delete this.dataset[dataKey(name)];
  }
  matches(selector) {
    return selector.split(',').some((part) => this._matchesSimple(part.trim()));
  }
  _matchesSimple(sel) {
    let rest = sel;
    const tm = rest.match(/^([a-zA-Z][\w-]*|\*)/);
    if (tm) {
      if (tm[1] !== '*' && this.tagName.toLowerCase() !== tm[1].toLowerCase()) return false;
      rest = rest.slice(tm[1].length);
    }
    let consumed = '';
    const re = /\.([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]/g;
    let m;
    while ((m = re.exec(rest))) {
      consumed += m[0];
      if (m[1] && !this._classes.has(m[1])) return false;
      if (m[2]) {
        const v = this.getAttribute(m[2]);
        if (v === null) return false;
        if (m[3] !== undefined && v !== m[3]) return false;
      }
    }
    return consumed === rest;
  }
  closest(selector) {
    let el = this;
    while (el) {
      if (typeof el.matches === 'function' && el.matches(selector)) return el;
      el = el.parentElement;
    }
    return null;
  }
  querySelectorAll(selector) {
    const out = [];
    const walk = (el) => {
      for (const c of el.children) {
        if (c.matches(selector)) out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  contains(node) {
    let el = node;
    while (el) {
      if (el === this) return true;
      el = el.parentElement;
    }
    return false;
  }
  appendChild(child) {
    if (child.parentElement) child.remove();
    child.parentElement = this;
    if (this.ownerDocument) child._adopt(this.ownerDocument);
    this.children.push(child);
    return child;
  }
  _adopt(doc) {
    this.ownerDocument = doc;
    for (const c of this.children) c._adopt(doc);
  }
  remove() {
    if (this.parentElement) {
      const i = this.parentElement.children.indexOf(this);
      if (i >= 0) this.parentElement.children.splice(i, 1);
      this.parentElement = null;
    }
  }
  focus() {
    if (this.ownerDocument) this.ownerDocument.activeElement = this;
  }
  click() {
    // Como no navegador: click() sintético dispara o handler delegado de click.
    this.ownerDocument?.dispatch('click', {
      target: this,
      clientX: 0,
      clientY: 0,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
    });
  }
}

class FakeKeyboardEvent {
  constructor(key) {
    this.key = key;
  }
}

// ARIA attributes as properties, like the browser (mirrors the Mini DOM helper).
for (const property of [
  'ariaSort', 'ariaSelected', 'ariaCurrent', 'ariaDisabled', 'ariaExpanded', 'ariaLabel',
  'ariaOrientation', 'ariaLive', 'ariaHasPopup', 'ariaBusy',
]) {
  const attribute = property.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
  Object.defineProperty(FakeEl.prototype, property, {
    get() {
      return this.getAttribute(attribute);
    },
    set(value) {
      if (value === null) this.removeAttribute(attribute);
      else this.setAttribute(attribute, value);
    },
  });
}

function fakeClock() {
  let now = 0;
  let seq = 1;
  const timers = new Map();
  return {
    setTimeout(fn, ms) {
      const id = seq++;
      timers.set(id, { fn, at: now + Math.max(0, Number(ms) || 0) });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    tick(ms) {
      now += ms;
      for (;;) {
        const due = [...timers.entries()]
          .filter(([, t]) => t.at <= now)
          .sort((a, b) => a[1].at - b[1].at || a[0] - b[0]);
        if (!due.length) return;
        for (const [id, t] of due) {
          if (timers.delete(id)) t.fn();
        }
      }
    },
    pending() {
      return timers.size;
    },
  };
}

function fakeDocument() {
  const doc = {
    listeners: {},
    activeElement: null,
    addEventListener(type, fn) {
      (doc.listeners[type] ??= []).push(fn);
    },
    dispatch(type, event) {
      for (const fn of doc.listeners[type] ?? []) fn(event);
    },
    querySelectorAll(selector) {
      return doc.documentElement.querySelectorAll(selector);
    },
    querySelector(selector) {
      return doc.documentElement.querySelector(selector);
    },
    getElementById(id) {
      return doc.querySelectorAll('[id]').find((el) => el.getAttribute('id') === id) ?? null;
    },
    createElement(tag) {
      const el = new FakeEl(tag);
      el.ownerDocument = doc;
      return el;
    },
  };
  const rootEl = new FakeEl('html');
  rootEl.ownerDocument = doc;
  doc.documentElement = rootEl;
  const body = new FakeEl('body');
  body.ownerDocument = doc;
  rootEl.appendChild(body);
  doc.body = body;
  return doc;
}

function el(doc, tag, attrs = {}, text = '') {
  const node = new FakeEl(tag);
  node.ownerDocument = doc;
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text) node._text = text;
  return node;
}

function behaviorPage(build, globals = {}) {
  const document = fakeDocument();
  const clock = fakeClock();
  const refs = build(document) ?? {};
  const window = {
    document,
    Element,
    HTMLElement,
    HTMLDialogElement,
    HTMLDetailsElement,
    KeyboardEvent: FakeKeyboardEvent,
    Event: class FakeEvent {
      constructor(type, init = {}) {
        this.type = type;
        this.bubbles = Boolean(init.bubbles);
      }
    },
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    matchMedia: () => ({ matches: false }),
    localStorage: { getItem: () => null, setItem: () => {} },
    ...globals,
  };
  window.window = window;
  vm.createContext(window);
  vm.runInContext(source, window);
  const fireKey = (target, key, init = {}) => {
    const e = {
      ...init,
      key,
      target,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
    };
    document.dispatch('keydown', e);
    return e;
  };
  const fireClick = (target) => {
    const e = {
      target,
      clientX: 0,
      clientY: 0,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
    };
    document.dispatch('click', e);
    return e;
  };
  return { document, clock, fireKey, fireClick, ...refs };
}

describe('ui.js: menu [data-menu]', () => {
  function menuPage() {
    return behaviorPage((document) => {
      const wrap = el(document, 'div', { 'data-menu': '' });
      const btn = el(
        document,
        'button',
        { 'data-menu-button': '', 'aria-haspopup': 'menu', 'aria-expanded': 'false', class: 'btn', type: 'button' },
        'Ações',
      );
      const panel = el(document, 'div', { role: 'menu' });
      const items = ['Editar', 'Duplicar', 'Excluir'].map((label) =>
        el(document, 'button', { role: 'menuitem', class: 'menu-item', type: 'button' }, label),
      );
      for (const item of items) panel.appendChild(item);
      wrap.appendChild(btn);
      wrap.appendChild(panel);
      document.body.appendChild(wrap);
      return { btn, panel, items };
    });
  }

  it('começa fechado com roving tabindex no primeiro item', () => {
    const { btn, panel, items } = menuPage();
    expect(panel.hidden).toBe(true);
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(items.map((i) => i.tabIndex)).toEqual([0, -1, -1]);
  });

  it('abre com ArrowDown no botão, navega com setas/Home/End e Escape devolve o foco', () => {
    const { btn, panel, items, document, fireKey } = menuPage();
    const open = fireKey(btn, 'ArrowDown');
    expect(open.defaultPrevented).toBe(true);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(panel.hidden).toBe(false);
    expect(document.activeElement).toBe(items[0]);

    fireKey(items[0], 'ArrowDown');
    expect(document.activeElement).toBe(items[1]);
    expect(items.map((i) => i.tabIndex)).toEqual([-1, 0, -1]);

    fireKey(items[1], 'ArrowDown');
    expect(document.activeElement).toBe(items[2]);
    fireKey(items[2], 'ArrowDown');
    expect(document.activeElement).toBe(items[0]);

    fireKey(items[0], 'ArrowUp');
    expect(document.activeElement).toBe(items[2]);
    expect(items.map((i) => i.tabIndex)).toEqual([-1, -1, 0]);

    fireKey(items[2], 'Home');
    expect(document.activeElement).toBe(items[0]);
    fireKey(items[0], 'End');
    expect(document.activeElement).toBe(items[2]);

    fireKey(items[2], 'Escape');
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(btn);
  });

  it('ArrowUp no botão abre focando o último item; clique no botão alterna', () => {
    const { btn, panel, items, document, fireKey, fireClick } = menuPage();
    fireKey(btn, 'ArrowUp');
    expect(panel.hidden).toBe(false);
    expect(document.activeElement).toBe(items[2]);

    fireKey(items[2], 'Escape');
    expect(panel.hidden).toBe(true);

    fireClick(btn);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(panel.hidden).toBe(false);
    fireClick(btn);
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(panel.hidden).toBe(true);
  });

  it('item aria-disabled com tabindex autorado 0 cai para -1 e Escape/Tab fecham mesmo focado nele', () => {
    const page = behaviorPage((document) => {
      const wrap = el(document, 'div', { 'data-menu': '' });
      const btn = el(
        document,
        'button',
        { 'data-menu-button': '', 'aria-haspopup': 'menu', 'aria-expanded': 'false', class: 'btn', type: 'button' },
        'Ações',
      );
      const panel = el(document, 'div', { role: 'menu' });
      const enabled = el(document, 'button', { role: 'menuitem', class: 'menu-item', type: 'button' }, 'Editar');
      const disabled = el(
        document,
        'button',
        {
          role: 'menuitem',
          class: 'menu-item',
          type: 'button',
          'aria-disabled': 'true',
          tabindex: '0',
        },
        'Excluir',
      );
      const last = el(document, 'button', { role: 'menuitem', class: 'menu-item', type: 'button' }, 'Duplicar');
      panel.appendChild(enabled);
      panel.appendChild(disabled);
      panel.appendChild(last);
      wrap.appendChild(btn);
      wrap.appendChild(panel);
      document.body.appendChild(wrap);
      return { btn, panel, enabled, disabled, last };
    });
    const { btn, panel, enabled, disabled, last, document, fireKey, fireClick } = page;
    // O tabindex autorado é honesto no harness: 0 antes de qualquer correção seria o padrão real.
    expect([enabled.tabIndex, disabled.tabIndex, last.tabIndex]).toEqual([0, -1, -1]);

    fireKey(btn, 'ArrowDown');
    expect(panel.hidden).toBe(false);
    expect(document.activeElement).toBe(enabled);

    // Foco programático num item desabilitado não pode virar beco sem saída.
    disabled.focus();
    const esc = fireKey(disabled, 'Escape');
    expect(esc.defaultPrevented).toBe(true);
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(btn);

    fireClick(btn);
    expect(panel.hidden).toBe(false);
    disabled.focus();
    fireKey(disabled, 'Tab');
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(panel.hidden).toBe(true);
  });

  it('Space ativa menuitem que não é <button> (preventDefault + click); em <button> é nativo, sem duplicar', () => {
    const page = behaviorPage((document) => {
      const wrap = el(document, 'div', { 'data-menu': '' });
      const btn = el(
        document,
        'button',
        { 'data-menu-button': '', 'aria-haspopup': 'menu', 'aria-expanded': 'false', class: 'btn', type: 'button' },
        'Ações',
      );
      const panel = el(document, 'div', { role: 'menu' });
      const buttonItem = el(document, 'button', { role: 'menuitem', class: 'menu-item', type: 'button' }, 'Editar');
      const linkItem = el(document, 'div', { role: 'menuitem', class: 'menu-item', tabindex: '-1' }, 'Duplicar');
      panel.appendChild(buttonItem);
      panel.appendChild(linkItem);
      wrap.appendChild(btn);
      wrap.appendChild(panel);
      document.body.appendChild(wrap);
      return { btn, panel, buttonItem, linkItem };
    });
    const { btn, panel, buttonItem, linkItem, document, fireKey } = page;

    fireKey(btn, 'ArrowDown');
    expect(panel.hidden).toBe(false);

    // <button>: o navegador dispara click no keyup; o handler não pode repetir nem prevenir.
    let buttonClicks = 0;
    buttonItem.click = () => {
      buttonClicks += 1;
    };
    const onButton = fireKey(buttonItem, ' ');
    expect(onButton.defaultPrevented).toBe(false);
    expect(buttonClicks).toBe(0);
    expect(panel.hidden).toBe(false);

    // Não-<button>: Space não ativa por padrão (rolaria a página); ativa via click() uma vez.
    let linkClicks = 0;
    const nativeClick = linkItem.click.bind(linkItem);
    linkItem.click = () => {
      linkClicks += 1;
      nativeClick();
    };
    linkItem.focus();
    const onLink = fireKey(linkItem, ' ');
    expect(onLink.defaultPrevented).toBe(true);
    expect(linkClicks).toBe(1);
    // O click delegado fecha o menu e devolve o foco ao botão, como um clique real.
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(btn);
  });

  it('menu inserido após o carregamento é normalizado uma única vez na primeira interação', () => {
    const page = behaviorPage(() => ({}));
    const { document, fireClick } = page;
    const wrap = el(document, 'div', { 'data-menu': '' });
    const btn = el(
      document,
      'button',
      { 'data-menu-button': '', 'aria-expanded': 'false', class: 'btn', type: 'button' },
      'Ações',
    );
    const panel = el(document, 'div', { role: 'menu' });
    const items = ['Editar', 'Duplicar', 'Excluir'].map((label) =>
      el(document, 'button', { role: 'menuitem', class: 'menu-item', type: 'button' }, label),
    );
    items[1].setAttribute('tabindex', '0');
    for (const item of items) panel.appendChild(item);
    wrap.appendChild(btn);
    wrap.appendChild(panel);
    document.body.appendChild(wrap);

    fireClick(btn);
    expect(btn.getAttribute('aria-haspopup')).toBe('menu');
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(panel.hidden).toBe(false);
    expect(items.map((i) => i.tabIndex)).toEqual([0, -1, -1]);

    // Guarda de uma vez: mexer no tabindex e interagir de novo não renormaliza.
    items[1].tabIndex = 0;
    fireClick(btn);
    expect(panel.hidden).toBe(true);
    expect(items.map((i) => i.tabIndex)).toEqual([0, 0, -1]);
  });
});

describe('ui.js: combobox [data-combobox]', () => {
  function comboboxPage() {
    return behaviorPage((document) => {
      const wrap = el(document, 'div', { 'data-combobox': '' });
      const input = el(document, 'input', {
        role: 'combobox',
        'aria-expanded': 'false',
        'aria-controls': 'cidades',
        id: 'cidade',
        type: 'text',
        autocomplete: 'off',
        class: 'input',
      });
      const panel = el(document, 'ul', { role: 'listbox', id: 'cidades' });
      const options = [
        ['opt-sp', 'São Paulo'],
        ['opt-rj', 'Rio de Janeiro'],
        ['opt-bh', 'Belo Horizonte'],
      ].map(([id, label]) =>
        el(document, 'li', { role: 'option', id, 'aria-selected': 'false' }, label),
      );
      for (const option of options) panel.appendChild(option);
      wrap.appendChild(input);
      wrap.appendChild(panel);
      document.body.appendChild(wrap);
      input.focus();
      return { input, panel, options };
    });
  }

  it('começa fechado, sem opção selecionada', () => {
    const { input, panel, options } = comboboxPage();
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(panel.hidden).toBe(true);
    expect(options.map((o) => o.getAttribute('aria-selected'))).toEqual(['false', 'false', 'false']);
  });

  it('setas navegam mantendo o foco no input, Enter seleciona e fecha', () => {
    const { input, panel, options, document, fireKey } = comboboxPage();
    const open = fireKey(input, 'ArrowDown');
    expect(open.defaultPrevented).toBe(true);
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(panel.hidden).toBe(false);
    expect(document.activeElement).toBe(input);
    expect(input.getAttribute('aria-activedescendant')).toBe('opt-sp');
    expect(options.map((o) => o.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);

    fireKey(input, 'ArrowDown');
    expect(input.getAttribute('aria-activedescendant')).toBe('opt-rj');
    expect(options.map((o) => o.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false']);

    fireKey(input, 'ArrowDown');
    expect(input.getAttribute('aria-activedescendant')).toBe('opt-bh');
    fireKey(input, 'ArrowDown');
    expect(input.getAttribute('aria-activedescendant')).toBe('opt-sp');
    fireKey(input, 'ArrowUp');
    expect(input.getAttribute('aria-activedescendant')).toBe('opt-bh');

    const enter = fireKey(input, 'Enter');
    expect(enter.defaultPrevented).toBe(true);
    expect(input.value).toBe('Belo Horizonte');
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(input);
  });

  it('Escape fecha sem selecionar; clique na opção e clique fora também resolvem', () => {
    const first = comboboxPage();
    first.fireKey(first.input, 'ArrowDown');
    first.fireKey(first.input, 'ArrowDown');
    first.fireKey(first.input, 'Escape');
    expect(first.input.getAttribute('aria-expanded')).toBe('false');
    expect(first.panel.hidden).toBe(true);
    expect(first.input.value).toBe('');

    first.fireClick(first.input);
    expect(first.input.getAttribute('aria-expanded')).toBe('true');
    first.fireClick(first.options[1]);
    expect(first.input.value).toBe('Rio de Janeiro');
    expect(first.input.getAttribute('aria-expanded')).toBe('false');
    expect(first.panel.hidden).toBe(true);
    expect(first.document.activeElement).toBe(first.input);

    const second = comboboxPage();
    second.fireKey(second.input, 'ArrowDown');
    expect(second.panel.hidden).toBe(false);
    second.fireClick(second.document.body);
    expect(second.input.getAttribute('aria-expanded')).toBe('false');
    expect(second.panel.hidden).toBe(true);
  });

  it('abrir um combobox fecha o outro (teclado e clique)', () => {
    const page = behaviorPage((document) => {
      const make = (name) => {
        const wrap = el(document, 'div', { 'data-combobox': '' });
        const input = el(document, 'input', {
          role: 'combobox',
          'aria-expanded': 'false',
          'aria-controls': `${name}-list`,
          id: name,
          type: 'text',
          autocomplete: 'off',
          class: 'input',
        });
        const panel = el(document, 'ul', { role: 'listbox', id: `${name}-list` });
        panel.appendChild(
          el(document, 'li', { role: 'option', id: `${name}-opt`, 'aria-selected': 'false' }, name),
        );
        wrap.appendChild(input);
        wrap.appendChild(panel);
        document.body.appendChild(wrap);
        return { input, panel };
      };
      return { a: make('cidade-a'), b: make('cidade-b') };
    });
    const { a, b, fireKey, fireClick } = page;

    fireKey(a.input, 'ArrowDown');
    expect(a.input.getAttribute('aria-expanded')).toBe('true');
    expect(a.panel.hidden).toBe(false);

    fireKey(b.input, 'ArrowDown');
    expect(b.input.getAttribute('aria-expanded')).toBe('true');
    expect(b.panel.hidden).toBe(false);
    expect(a.input.getAttribute('aria-expanded')).toBe('false');
    expect(a.panel.hidden).toBe(true);

    fireClick(a.input);
    expect(a.input.getAttribute('aria-expanded')).toBe('true');
    expect(b.input.getAttribute('aria-expanded')).toBe('false');
    expect(b.panel.hidden).toBe(true);
  });

  it('Enter com popup aberto e sem opção ativa não submete o formulário', () => {
    const { input, panel, fireKey, fireClick } = comboboxPage();
    fireClick(input);
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(panel.hidden).toBe(false);
    expect(input.getAttribute('aria-activedescendant')).toBeNull();

    const enter = fireKey(input, 'Enter');
    expect(enter.defaultPrevented).toBe(true);
    expect(input.value).toBe('');
  });

  it('combobox inserido após o carregamento é normalizado na primeira interação', () => {
    const page = behaviorPage(() => ({}));
    const { document, fireKey } = page;
    const wrap = el(document, 'div', { 'data-combobox': '' });
    const input = el(document, 'input', {
      role: 'combobox',
      'aria-expanded': 'false',
      'aria-controls': 'dinamico-list',
      id: 'dinamico',
      type: 'text',
      autocomplete: 'off',
      class: 'input',
    });
    const panel = el(document, 'ul', { role: 'listbox', id: 'dinamico-list' });
    const options = [
      ['opt-a', 'Alfa'],
      ['opt-b', 'Beta'],
    ].map(([id, label]) => el(document, 'li', { role: 'option', id, 'aria-selected': 'true' }, label));
    for (const option of options) panel.appendChild(option);
    wrap.appendChild(input);
    wrap.appendChild(panel);
    document.body.appendChild(wrap);
    input.focus();

    // Clique no input: normaliza (só a primeira opção segue selecionada) e abre, sem ativar outra.
    page.fireClick(input);
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(panel.hidden).toBe(false);
    expect(options.map((o) => o.getAttribute('aria-selected'))).toEqual(['true', 'false']);
    expect(input.getAttribute('aria-activedescendant')).toBeNull();
  });
});

describe('ui.js: toast (evento tk:toast)', () => {
  const fireToast = (document, detail) => document.dispatch('tk:toast', { detail });

  it('cria a região aria-live ausente, aplica o tom e dispensa no timeout padrão', () => {
    const page = behaviorPage(() => ({}));
    fireToast(page.document, { message: 'Alterações salvas', tone: 'success' });
    // Região recém-criada: o toast entra depois, para o leitor de tela anunciar.
    expect(page.document.querySelector('[data-toast-region]').children).toHaveLength(0);
    page.clock.tick(100);

    const region = page.document.querySelector('[data-toast-region]');
    expect(region).not.toBeNull();
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(region.classList.contains('toast-region')).toBe(true);
    expect(region.parentElement).toBe(page.document.body);

    const toast = region.children[0];
    expect(toast.classList.contains('toast')).toBe(true);
    expect(toast.classList.contains('toast-success')).toBe(true);
    expect(toast.getAttribute('data-tone')).toBe('success');
    expect(toast.textContent).toContain('Alterações salvas');
    const close = toast.querySelector('[data-dismiss]');
    expect(close).not.toBeNull();
    expect(close.classList.contains('close')).toBe(true);
    expect(close.getAttribute('aria-label')).toBeTruthy();

    page.clock.tick(4999);
    expect(region.children).toHaveLength(1);
    page.clock.tick(1);
    expect(region.children).toHaveLength(0);
    expect(toast.parentElement).toBeNull();
  });

  it('usa a região existente, respeita timeoutMs e o botão [data-dismiss] remove antes', () => {
    const page = behaviorPage((document) => {
      const region = el(document, 'div', {
        'data-toast-region': '',
        'aria-live': 'polite',
        class: 'toast-region',
      });
      document.body.appendChild(region);
      return { region };
    });
    fireToast(page.document, { message: 'Falhou ao salvar', tone: 'danger', timeoutMs: 1000 });
    expect(page.document.querySelectorAll('[data-toast-region]')).toHaveLength(1);
    const toast = page.region.children[0];
    expect(toast.classList.contains('toast-danger')).toBe(true);
    expect(toast.textContent).toContain('Falhou ao salvar');

    page.fireClick(toast.querySelector('[data-dismiss]'));
    expect(page.region.children).toHaveLength(0);
    page.clock.tick(5000);
    expect(page.region.children).toHaveLength(0);
  });

  it('timeoutMs 0 é fixo, tom inválido vira neutral e mensagem ausente é ignorada', () => {
    const page = behaviorPage(() => ({}));
    const regionOf = () => page.document.querySelector('[data-toast-region]');

    fireToast(page.document, { message: 'Sem pressa', timeoutMs: 0 });
    page.clock.tick(100);
    expect(regionOf().children).toHaveLength(1);
    expect(regionOf().children[0].classList.contains('toast-neutral')).toBe(true);

    fireToast(page.document, { tone: 'success' });
    expect(regionOf().children).toHaveLength(1);

    fireToast(page.document, { message: 'Tom estranho', tone: 'banana', timeoutMs: 0 });
    expect(regionOf().children).toHaveLength(2);
    expect(regionOf().children[1].getAttribute('data-tone')).toBe('neutral');

    page.clock.tick(60000);
    expect(regionOf().children).toHaveLength(2);
  });

  it('região legada só com .toast-region ganha data-toast-region e aria-live e recebe o toast', () => {
    const page = behaviorPage((document) => {
      const region = el(document, 'div', { class: 'toast-region' });
      document.body.appendChild(region);
      return { region };
    });
    expect(page.region.getAttribute('data-toast-region')).toBeNull();
    expect(page.region.getAttribute('aria-live')).toBeNull();

    fireToast(page.document, { message: 'Aviso antigo', tone: 'info', timeoutMs: 0 });
    expect(page.region.getAttribute('data-toast-region')).toBe('');
    expect(page.region.getAttribute('aria-live')).toBe('polite');
    expect(page.region.children).toHaveLength(1);
    expect(page.region.children[0].textContent).toContain('Aviso antigo');
    expect(page.document.querySelectorAll('[data-toast-region]')).toHaveLength(1);
  });

  it('mensagem só com espaços não cria região nem toast', () => {
    const page = behaviorPage(() => ({}));
    fireToast(page.document, { message: '   ', tone: 'success' });
    expect(page.document.querySelector('[data-toast-region]')).toBeNull();
    expect(page.document.querySelector('.toast-region')).toBeNull();
    expect(page.document.body.children).toHaveLength(0);
  });
});

describe('ui.js: tabela ordenável (th[data-sortable])', () => {
  function tablePage() {
    return behaviorPage((document) => {
      const table = el(document, 'table', { class: 'table' });
      const headRow = el(document, 'tr');
      const nomeTh = el(document, 'th', { 'data-sortable': '' });
      const nomeBtn = el(document, 'button', { 'data-sort': '', type: 'button' }, 'Nome');
      nomeTh.appendChild(nomeBtn);
      const qtdTh = el(document, 'th', { 'data-sortable': '', 'data-sort-type': 'number' });
      const qtdBtn = el(document, 'button', { 'data-sort': '', type: 'button' }, 'Qtd');
      qtdTh.appendChild(qtdBtn);
      const plainTh = el(document, 'th', {}, 'Ação');
      headRow.appendChild(nomeTh);
      headRow.appendChild(qtdTh);
      headRow.appendChild(plainTh);
      const thead = el(document, 'thead');
      thead.appendChild(headRow);
      table.appendChild(thead);

      const tbody = el(document, 'tbody');
      for (const [nome, qtd] of [
        ['banana', '10'],
        ['casa', '2'],
        ['Árvore', '30'],
      ]) {
        const row = el(document, 'tr');
        row.appendChild(el(document, 'td', {}, nome));
        row.appendChild(el(document, 'td', {}, qtd));
        row.appendChild(el(document, 'td', {}, '—'));
        tbody.appendChild(row);
      }
      table.appendChild(tbody);
      document.body.appendChild(table);
      return { nomeTh, nomeBtn, qtdTh, qtdBtn, plainTh, tbody };
    });
  }

  const names = (tbody) => tbody.children.map((row) => row.children[0].textContent);
  const qtys = (tbody) => tbody.children.map((row) => row.children[1].textContent);

  it('clique ordena o texto (pt-BR) e alterna ascending/descending no th', () => {
    const { nomeTh, nomeBtn, qtdTh, tbody, fireClick } = tablePage();
    expect(nomeTh.getAttribute('aria-sort')).toBeNull();

    fireClick(nomeBtn);
    expect(nomeTh.getAttribute('aria-sort')).toBe('ascending');
    expect(qtdTh.getAttribute('aria-sort')).toBeNull();
    expect(names(tbody)).toEqual(['Árvore', 'banana', 'casa']);

    fireClick(nomeBtn);
    expect(nomeTh.getAttribute('aria-sort')).toBe('descending');
    expect(names(tbody)).toEqual(['casa', 'banana', 'Árvore']);
  });

  it('data-sort-type="number" ordena numericamente e limpa o aria-sort anterior', () => {
    const { nomeTh, nomeBtn, qtdTh, qtdBtn, tbody, fireClick } = tablePage();
    fireClick(nomeBtn);
    expect(nomeTh.getAttribute('aria-sort')).toBe('ascending');

    fireClick(qtdBtn);
    expect(qtdTh.getAttribute('aria-sort')).toBe('ascending');
    expect(nomeTh.getAttribute('aria-sort')).toBeNull();
    expect(qtys(tbody)).toEqual(['2', '10', '30']);
    expect(names(tbody)).toEqual(['casa', 'banana', 'Árvore']);

    fireClick(qtdBtn);
    expect(qtdTh.getAttribute('aria-sort')).toBe('descending');
    expect(qtys(tbody)).toEqual(['30', '10', '2']);
  });

  it('cabeçalho sem data-sort não é clicável nem ganha aria-sort', () => {
    const { plainTh, tbody, fireClick } = tablePage();
    fireClick(plainTh);
    expect(plainTh.getAttribute('aria-sort')).toBeNull();
    expect(names(tbody)).toEqual(['banana', 'casa', 'Árvore']);
  });
});

describe('ui.js: ajustes da revisão', () => {
  function comboPage() {
    return behaviorPage((document) => {
      const wrap = el(document, 'div', { 'data-combobox': '' });
      const input = el(document, 'input', { role: 'combobox', 'aria-expanded': 'false', type: 'text' });
      const panel = el(document, 'ul', { role: 'listbox' });
      const options = ['Recife', 'Natal'].map((label) =>
        el(document, 'li', { role: 'option', 'aria-selected': 'false' }, label),
      );
      for (const option of options) panel.appendChild(option);
      wrap.appendChild(input);
      wrap.appendChild(panel);
      document.body.appendChild(wrap);
      const events = [];
      input.dispatchEvent = (e) => events.push(`${e.type}:${e.bubbles}`);
      return { input, options, events };
    });
  }

  it('escolher no combobox dispara input e change, e repetir o valor não dispara de novo', () => {
    const { input, options, events, fireKey, fireClick } = comboPage();
    fireKey(input, 'ArrowDown');
    fireKey(input, 'Enter');
    expect(input.value).toBe('Recife');
    expect(events).toEqual(['input:true', 'change:true']);
    fireClick(input);
    fireClick(options[0]);
    expect(events).toHaveLength(2);
  });

  it('Escape depois das setas devolve a marca para o valor atual', () => {
    const { input, options, fireKey } = comboPage();
    fireKey(input, 'ArrowDown');
    fireKey(input, 'ArrowDown');
    fireKey(input, 'Escape');
    expect(options.map((o) => o.getAttribute('aria-selected'))).toEqual(['false', 'false']);
  });

  it('item de menu com aria-disabled não age nem fecha o menu', () => {
    const page = behaviorPage((document) => {
      const wrap = el(document, 'div', { 'data-menu': '' });
      const btn = el(document, 'button', { 'data-menu-button': '', 'aria-expanded': 'false', type: 'button' }, 'Ações');
      const list = el(document, 'div', { role: 'menu' });
      const item = el(document, 'a', { role: 'menuitem', href: '/apagar', 'aria-disabled': 'true' }, 'Apagar');
      list.appendChild(item);
      wrap.appendChild(btn);
      wrap.appendChild(list);
      document.body.appendChild(wrap);
      return { btn, item };
    });
    page.fireClick(page.btn);
    expect(page.btn.getAttribute('aria-expanded')).toBe('true');
    const click = page.fireClick(page.item);
    expect(click.defaultPrevented).toBe(true);
    expect(page.btn.getAttribute('aria-expanded')).toBe('true');
  });

  it('o botão de tema mostra o estado em aria-pressed', () => {
    const page = behaviorPage((document) => {
      const toggle = el(document, 'button', { 'data-theme-toggle': '', type: 'button' }, 'Tema');
      document.body.appendChild(toggle);
      return { toggle };
    });
    expect(page.toggle.getAttribute('aria-pressed')).toBe('false');
    page.fireClick(page.toggle);
    expect(page.toggle.getAttribute('aria-pressed')).toBe('true');
  });

  it('toast com timeoutMs gigante não some na hora', () => {
    const page = behaviorPage(() => ({}));
    page.document.dispatch('tk:toast', { detail: { message: 'Longo', timeoutMs: 1e12 } });
    page.clock.tick(100);
    const region = page.document.querySelector('[data-toast-region]');
    expect(region.children).toHaveLength(1);
    expect(region.children[0].getAttribute('role')).toBeNull();
    page.clock.tick(60000);
    expect(region.children).toHaveLength(1);
  });

  it('em inglês a ordenação lê 1,234.5 e células sem número ficam no fim', () => {
    const page = behaviorPage((document) => {
      document.documentElement.setAttribute('lang', 'en');
      const table = el(document, 'table');
      const head = el(document, 'tr');
      const th = el(document, 'th', { 'data-sortable': '', 'data-sort-type': 'number' });
      const btn = el(document, 'button', { 'data-sort': '', type: 'button' }, 'Total');
      th.appendChild(btn);
      head.appendChild(th);
      const thead = el(document, 'thead');
      thead.appendChild(head);
      table.appendChild(thead);
      const tbody = el(document, 'tbody');
      for (const value of ['1,234.5', 'n/a', '99']) {
        const row = el(document, 'tr');
        row.appendChild(el(document, 'td', {}, value));
        tbody.appendChild(row);
      }
      table.appendChild(tbody);
      document.body.appendChild(table);
      return { btn, tbody };
    });
    const values = () => page.tbody.children.map((row) => row.children[0].textContent);
    page.fireClick(page.btn);
    expect(values()).toEqual(['99', '1,234.5', 'n/a']);
    page.fireClick(page.btn);
    expect(values()).toEqual(['1,234.5', '99', 'n/a']);
  });
});

describe('ui.js: copiar ([data-copy])', () => {
  function copyPage(build, clipboard) {
    const written = [];
    const api = clipboard ?? {
      writeText: (text) => {
        written.push(text);
        return Promise.resolve();
      },
    };
    const page = behaviorPage(build, { navigator: { clipboard: api } });
    return { ...page, written };
  }
  const settle = () => new Promise((resolve) => setImmediate(resolve));

  it('copia o texto do elemento apontado, marca data-copied e volta ao normal em 2 s', async () => {
    const page = copyPage((document) => {
      const code = el(document, 'code', { 'data-snippet': '' }, 'npm install @tupik/ui');
      const btn = el(document, 'button', { type: 'button', 'data-copy': '[data-snippet]' }, 'Copiar');
      document.body.appendChild(code);
      document.body.appendChild(btn);
      return { btn };
    });
    page.fireClick(page.btn);
    await settle();
    expect(page.written).toEqual(['npm install @tupik/ui']);
    expect(page.btn.hasAttribute('data-copied')).toBe(true);
    expect(page.btn.textContent).toBe('Copiado');
    page.clock.tick(1999);
    expect(page.btn.hasAttribute('data-copied')).toBe(true);
    page.clock.tick(1);
    expect(page.btn.hasAttribute('data-copied')).toBe(false);
    expect(page.btn.textContent).toBe('Copiar');
  });

  it('anuncia a confirmação numa região role="status" escondida, criada uma vez', async () => {
    const page = copyPage((document) => {
      document.documentElement.setAttribute('lang', 'en');
      const btn = el(document, 'button', { type: 'button', 'data-copy-text': 'tk_live_123' }, 'Copy key');
      document.body.appendChild(btn);
      return { btn };
    });
    page.fireClick(page.btn);
    await settle();
    const regions = () => page.document.querySelectorAll('[data-status-region]');
    expect(regions()).toHaveLength(1);
    expect(regions()[0].getAttribute('role')).toBe('status');
    expect(regions()[0].classList.contains('sr-only')).toBe(true);
    expect(regions()[0].textContent).toBe('');
    page.clock.tick(100);
    expect(regions()[0].textContent).toBe('Copied');
    page.clock.tick(2000);
    page.fireClick(page.btn);
    await settle();
    expect(regions()).toHaveLength(1);
    expect(page.written).toEqual(['tk_live_123', 'tk_live_123']);
  });

  it('copia o value de um campo e usa data-copied-label; botão com ícone mantém o conteúdo', async () => {
    const page = copyPage((document) => {
      const input = el(document, 'input', { 'data-link': '' });
      input.value = 'https://exemplo.test/convite/42';
      const btn = el(document, 'button', { type: 'button', 'data-copy': '[data-link]', 'data-copied-label': 'Link copiado', 'aria-label': 'Copiar link' });
      const icon = el(document, 'svg');
      btn.appendChild(icon);
      document.body.appendChild(input);
      document.body.appendChild(btn);
      return { btn, icon };
    });
    page.fireClick(page.icon);
    await settle();
    expect(page.written).toEqual(['https://exemplo.test/convite/42']);
    expect(page.btn.children).toEqual([page.icon]);
    expect(page.btn.hasAttribute('data-copied')).toBe(true);
    page.clock.tick(100);
    expect(page.document.querySelector('[data-status-region]').textContent).toBe('Link copiado');
  });

  it('dois cliques seguidos não perdem o texto original do botão', async () => {
    const page = copyPage((document) => {
      const btn = el(document, 'button', { type: 'button', 'data-copy-text': 'abc' }, 'Copiar');
      document.body.appendChild(btn);
      return { btn };
    });
    page.fireClick(page.btn);
    await settle();
    page.clock.tick(1000);
    page.fireClick(page.btn);
    await settle();
    expect(page.btn.textContent).toBe('Copiado');
    page.clock.tick(1999);
    expect(page.btn.hasAttribute('data-copied')).toBe(true);
    page.clock.tick(1);
    expect(page.btn.textContent).toBe('Copiar');
  });

  it('sem área de transferência, sem alvo ou com a permissão negada o botão fica como estava', async () => {
    const semApi = behaviorPage((document) => {
      const btn = el(document, 'button', { type: 'button', 'data-copy-text': 'abc' }, 'Copiar');
      document.body.appendChild(btn);
      return { btn };
    });
    expect(() => semApi.fireClick(semApi.btn)).not.toThrow();
    expect(semApi.btn.hasAttribute('data-copied')).toBe(false);

    const semAlvo = copyPage((document) => {
      const btn = el(document, 'button', { type: 'button', 'data-copy': '[data-nada]' }, 'Copiar');
      document.body.appendChild(btn);
      return { btn };
    });
    semAlvo.fireClick(semAlvo.btn);
    await settle();
    expect(semAlvo.written).toEqual([]);

    const negada = copyPage(
      (document) => {
        const btn = el(document, 'button', { type: 'button', 'data-copy-text': 'abc' }, 'Copiar');
        document.body.appendChild(btn);
        return { btn };
      },
      { writeText: () => Promise.reject(new Error('NotAllowedError')) },
    );
    negada.fireClick(negada.btn);
    await settle();
    expect(negada.btn.hasAttribute('data-copied')).toBe(false);
    expect(negada.btn.textContent).toBe('Copiar');
  });
});

describe('ui.js: campo de escrita ([data-composer])', () => {
  function composerPage({ busy = false, coarse = false } = {}) {
    return behaviorPage(
      (document) => {
        const form = el(document, 'form', { class: 'composer', 'data-composer': '' });
        if (busy) form.setAttribute('aria-busy', 'true');
        const sent = [];
        form.requestSubmit = () => sent.push(input.value);
        const input = el(document, 'textarea', { class: 'composer-input' });
        form.appendChild(input);
        document.body.appendChild(form);
        return { form, input, sent };
      },
      { matchMedia: (query) => ({ matches: coarse && query.includes('pointer: coarse') }) },
    );
  }

  it('Enter envia o formulário e não quebra a linha', () => {
    const page = composerPage();
    page.input.value = 'Quanto faturamos em março?';
    const e = page.fireKey(page.input, 'Enter');
    expect(e.defaultPrevented).toBe(true);
    expect(page.sent).toEqual(['Quanto faturamos em março?']);
  });

  it('Shift+Enter, Ctrl+Enter e o Enter da composição de texto ficam com o navegador', () => {
    const page = composerPage();
    page.input.value = 'linha 1';
    for (const init of [{ shiftKey: true }, { ctrlKey: true }, { metaKey: true }, { altKey: true }, { isComposing: true }]) {
      expect(page.fireKey(page.input, 'Enter', init).defaultPrevented).toBe(false);
    }
    expect(page.sent).toEqual([]);
  });

  it('mensagem vazia não é enviada', () => {
    const page = composerPage();
    page.input.value = '   ';
    expect(page.fireKey(page.input, 'Enter').defaultPrevented).toBe(true);
    expect(page.sent).toEqual([]);
  });

  it('com aria-busy="true" o Enter não envia; ao sair o atributo, volta a enviar', () => {
    const page = composerPage({ busy: true });
    page.input.value = 'outra pergunta';
    expect(page.fireKey(page.input, 'Enter').defaultPrevented).toBe(true);
    expect(page.sent).toEqual([]);
    page.form.removeAttribute('aria-busy');
    page.fireKey(page.input, 'Enter');
    expect(page.sent).toEqual(['outra pergunta']);
  });

  it('em tela de toque o Enter segue quebrando a linha', () => {
    const page = composerPage({ coarse: true });
    page.input.value = 'oi';
    expect(page.fireKey(page.input, 'Enter').defaultPrevented).toBe(false);
    expect(page.sent).toEqual([]);
  });

  it('textarea fora de [data-composer] não muda de comportamento', () => {
    const page = behaviorPage((document) => {
      const form = el(document, 'form', { class: 'composer' });
      form.requestSubmit = () => {
        throw new Error('não devia enviar');
      };
      const input = el(document, 'textarea', { class: 'composer-input' });
      input.value = 'oi';
      form.appendChild(input);
      document.body.appendChild(form);
      return { input };
    });
    expect(page.fireKey(page.input, 'Enter').defaultPrevented).toBe(false);
  });

  it('sem field-sizing no navegador, o textarea cresce com o texto', () => {
    const page = composerPage();
    page.input.scrollHeight = 96;
    page.document.dispatch('input', { target: page.input });
    expect(page.input.style.height).toBe('96px');
  });

  it('com field-sizing no navegador, o script não mexe na altura', () => {
    const page = behaviorPage(
      (document) => {
        const form = el(document, 'form', { 'data-composer': '' });
        const input = el(document, 'textarea');
        input.scrollHeight = 96;
        form.appendChild(input);
        document.body.appendChild(form);
        return { input };
      },
      { CSS: { supports: (property, value) => property === 'field-sizing' && value === 'content' } },
    );
    page.document.dispatch('input', { target: page.input });
    expect(page.input.style.height).toBeUndefined();
  });
});

describe('ui.js: contador de caracteres ([data-count-for])', () => {
  function countPage({ max, maxlength, value = '' } = {}) {
    return behaviorPage((document) => {
      const input = el(document, 'textarea', { id: 'bio' });
      if (maxlength !== undefined) input.setAttribute('maxlength', String(maxlength));
      input.value = value;
      const out = el(document, 'span', { class: 'field-count', 'data-count-for': 'bio' });
      if (max !== undefined) out.setAttribute('data-max', String(max));
      document.body.appendChild(input);
      document.body.appendChild(out);
      return { input, out };
    });
  }
  const type = (page, value) => {
    page.input.value = value;
    page.document.dispatch('input', { target: page.input });
  };

  it('mostra a contagem ao carregar e a cada digitação, com o limite do maxlength', () => {
    const page = countPage({ maxlength: 20, value: 'oito le.' });
    expect(page.out.textContent).toBe('8/20');
    expect(page.out.hasAttribute('data-state')).toBe(false);
    type(page, 'x'.repeat(18));
    expect(page.out.textContent).toBe('18/20');
    expect(page.out.getAttribute('data-state')).toBe('near');
  });

  it('data-max avisa sem bloquear: acima do limite vira "over" e volta ao normal ao apagar', () => {
    const page = countPage({ max: 10 });
    expect(page.out.textContent).toBe('0/10');
    type(page, 'x'.repeat(12));
    expect(page.out.textContent).toBe('12/10');
    expect(page.out.getAttribute('data-state')).toBe('over');
    type(page, 'xxx');
    expect(page.out.textContent).toBe('3/10');
    expect(page.out.hasAttribute('data-state')).toBe(false);
  });

  it('sem limite mostra só o número, e não toca em contador de outro campo', () => {
    const page = behaviorPage((document) => {
      const input = el(document, 'input', { id: 'titulo' });
      const mine = el(document, 'span', { 'data-count-for': 'titulo' });
      const other = el(document, 'span', { 'data-count-for': 'resumo' }, 'intacto');
      document.body.appendChild(input);
      document.body.appendChild(mine);
      document.body.appendChild(other);
      return { input, mine, other };
    });
    page.input.value = 'cinco';
    page.document.dispatch('input', { target: page.input });
    expect(page.mine.textContent).toBe('5');
    expect(page.other.textContent).toBe('intacto');
  });
});

describe('ui.js: dica dispensada com Esc ([data-tooltip])', () => {
  function tipPage() {
    return behaviorPage((document) => {
      const btn = el(document, 'button', { type: 'button', 'data-tooltip': 'Copiar link' });
      const other = el(document, 'button', { type: 'button', 'data-tooltip': 'Arquivar' });
      document.body.appendChild(btn);
      document.body.appendChild(other);
      return { btn, other };
    });
  }

  it('Esc esconde a dica do elemento em foco e só dela', () => {
    const page = tipPage();
    page.btn.focus();
    page.fireKey(page.btn, 'Escape');
    expect(page.btn.hasAttribute('data-tooltip-hidden')).toBe(true);
    expect(page.other.hasAttribute('data-tooltip-hidden')).toBe(false);
  });

  it('a dica volta a valer quando o foco ou o ponteiro sai do elemento', () => {
    const page = tipPage();
    page.btn.focus();
    page.fireKey(page.btn, 'Escape');
    page.document.dispatch('focusout', { target: page.btn, relatedTarget: page.other });
    expect(page.btn.hasAttribute('data-tooltip-hidden')).toBe(false);

    page.fireKey(page.btn, 'Escape');
    expect(page.btn.hasAttribute('data-tooltip-hidden')).toBe(true);
    page.document.dispatch('pointerout', { target: page.btn, relatedTarget: null });
    expect(page.btn.hasAttribute('data-tooltip-hidden')).toBe(false);
  });

  it('outras teclas não escondem a dica', () => {
    const page = tipPage();
    page.btn.focus();
    page.fireKey(page.btn, 'Enter');
    expect(page.btn.hasAttribute('data-tooltip-hidden')).toBe(false);
  });
});

/** Elementos com estado aberto: <details> e <dialog> do harness. */
class FakeOpenable extends FakeEl {
  get open() {
    return this.hasAttribute('open');
  }
  set open(v) {
    if (v) this.setAttribute('open', '');
    else this.removeAttribute('open');
  }
}
class FakeDetails extends FakeOpenable {}
class FakeDialog extends FakeOpenable {
  constructor() {
    super('dialog');
  }
  showModal() {
    this.open = true;
  }
  close() {
    this.open = false;
  }
  getBoundingClientRect() {
    return { left: 100, right: 300, top: 100, bottom: 300 };
  }
}
const OPENABLE = { HTMLDetailsElement: FakeDetails, HTMLDialogElement: FakeDialog };
const adopt = (doc, node, attrs = {}) => {
  node.ownerDocument = doc;
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
};

describe('ui.js: combobox mostra a opção ativa', () => {
  it('rola a lista até a opção que as setas ativaram', () => {
    const { input, options, fireKey } = behaviorPage((document) => {
      const box = el(document, 'div', { 'data-combobox': '' });
      const field = el(document, 'input', { role: 'combobox' });
      const list = el(document, 'div', { role: 'listbox' });
      const all = ['Manaus', 'Recife'].map((name) => el(document, 'div', { role: 'option' }, name));
      for (const option of all) {
        option.scrolled = 0;
        option.scrollIntoView = (how) => {
          expect(how.block).toBe('nearest');
          option.scrolled += 1;
        };
        list.appendChild(option);
      }
      box.appendChild(field);
      box.appendChild(list);
      document.body.appendChild(box);
      return { input: field, options: all };
    });
    fireKey(input, 'ArrowDown');
    fireKey(input, 'ArrowDown');
    expect(options.map((option) => option.scrolled)).toEqual([1, 1]);
  });
});

describe('ui.js: abas', () => {
  const addTabs = (document, attrs = {}) => {
    const list = el(document, 'div', { role: 'tablist', ...attrs });
    const tabs = ['a', 'b', 'c'].map((id) => el(document, 'button', { role: 'tab', 'aria-controls': `p-${id}` }, id));
    for (const tab of tabs) list.appendChild(tab);
    document.body.appendChild(list);
    for (const id of ['a', 'b', 'c']) document.body.appendChild(el(document, 'div', { role: 'tabpanel', id: `p-${id}` }));
    return tabs;
  };

  it('responde às setas em abas inseridas depois do carregamento', () => {
    const page = behaviorPage(() => ({}));
    const [first, second, third] = addTabs(page.document);
    first.focus();
    fireAndExpect(page, first, 'ArrowRight', second);
    expect(second.getAttribute('aria-selected')).toBe('true');
    expect(page.document.getElementById('p-a').hidden).toBe(true);
    expect(page.document.getElementById('p-b').hidden).toBe(false);
    fireAndExpect(page, second, 'End', third);
    fireAndExpect(page, third, 'ArrowRight', first);
  });

  it('usa as setas verticais com aria-orientation="vertical" e deixa as laterais em paz', () => {
    const page = behaviorPage((document) => ({ tabs: addTabs(document, { 'aria-orientation': 'vertical' }) }));
    const [first, second] = page.tabs;
    first.focus();
    fireAndExpect(page, first, 'ArrowDown', second);
    expect(page.fireKey(second, 'ArrowRight').defaultPrevented).toBe(false);
    expect(page.document.activeElement).toBe(second);
  });

  function fireAndExpect(page, from, key, to) {
    expect(page.fireKey(from, key).defaultPrevented).toBe(true);
    expect(page.document.activeElement).toBe(to);
  }
});

describe('ui.js: modal e dropdown', () => {
  const press = (page, target, x, y) => page.document.dispatch('pointerdown', { target, clientX: x, clientY: y });
  const click = (page, target, x, y) => {
    const e = { target, clientX: x, clientY: y, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    page.document.dispatch('click', e);
    return e;
  };
  const modalPage = () =>
    behaviorPage((document) => {
      const dialog = adopt(document, new FakeDialog(), { class: 'modal', id: 'dlg' });
      const field = el(document, 'input');
      dialog.appendChild(field);
      const link = el(document, 'a', { href: '/buscar', 'data-open': 'dlg' });
      document.body.appendChild(dialog);
      document.body.appendChild(link);
      return { dialog, field, link };
    }, OPENABLE);

  it('fecha com um clique inteiro no fundo', () => {
    const page = modalPage();
    page.dialog.open = true;
    press(page, page.dialog, 10, 10);
    click(page, page.dialog, 10, 10);
    expect(page.dialog.open).toBe(false);
  });

  it('não fecha quando a seleção de texto começa num campo e termina no fundo', () => {
    const page = modalPage();
    page.dialog.open = true;
    press(page, page.field, 150, 150);
    // O navegador manda o clique para o ancestral comum: o próprio dialog, com as coordenadas de fora.
    click(page, page.dialog, 10, 10);
    expect(page.dialog.open).toBe(true);
  });

  it('data-open num link abre o modal sem seguir o href', () => {
    const page = modalPage();
    expect(click(page, page.link, 0, 0).defaultPrevented).toBe(true);
    expect(page.dialog.open).toBe(true);
  });

  const dropdownPage = () =>
    behaviorPage((document) => {
      const details = adopt(document, new FakeDetails('details'), { class: 'dropdown', open: '' });
      const summary = el(document, 'summary');
      const item = el(document, 'button', { class: 'menu-item' });
      details.appendChild(summary);
      details.appendChild(item);
      const field = el(document, 'input');
      document.body.appendChild(details);
      document.body.appendChild(field);
      return { details, summary, item, field };
    }, OPENABLE);

  it('Esc num dropdown aberto o fecha e não chega ao modal em volta', () => {
    const page = dropdownPage();
    page.item.focus();
    expect(page.fireKey(page.item, 'Escape').defaultPrevented).toBe(true);
    expect(page.details.open).toBe(false);
    expect(page.document.activeElement).toBe(page.summary);
    // Nada aberto: o Esc segue para o navegador.
    expect(page.fireKey(page.item, 'Escape').defaultPrevented).toBe(false);
  });

  it('Esc com o foco em outro campo fecha o dropdown sem tirar o foco de lá', () => {
    const page = dropdownPage();
    page.field.focus();
    page.fireKey(page.field, 'Escape');
    expect(page.details.open).toBe(false);
    expect(page.document.activeElement).toBe(page.field);
  });
});
