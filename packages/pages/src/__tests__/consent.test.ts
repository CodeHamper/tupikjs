import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as client from '../client.js';
import { consentGate, consentScript, defaultDocument, readConsent, writeConsent } from '../index.js';
import type { ConsentScriptOptions } from '../index.js';

const KEY = 'tupik-consent';
let store: Map<string, string>;
const storage = {
  getItem: (key: string): string | null => store.get(key) ?? null,
  setItem: (key: string, value: string): void => void store.set(key, value),
};

beforeEach(() => {
  store = new Map();
  vi.stubGlobal('localStorage', storage);
});
afterEach(() => vi.unstubAllGlobals());

const decode = (value: string): string => value.replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)));

/** What the tag of the gate contains. */
const GATE_CODE = consentGate().slice('<script>'.length, -'</script>'.length);

/** The part of a `<script>` element the gate uses. `async` starts on, as for any script made by `createElement`. */
class FakeScript {
  readonly map = new Map<string, string>();
  forceAsync = true;
  constructor(readonly page: Page) {}
  get attributes(): { name: string; value: string }[] {
    return [...this.map].map(([name, value]) => ({ name, value }));
  }
  get async(): boolean {
    return this.forceAsync || this.map.has('async');
  }
  set async(on: boolean) {
    this.forceAsync = false;
    if (on) this.map.set('async', '');
    else this.map.delete('async');
  }
  getAttribute(name: string): string | null {
    return this.map.get(name) ?? null;
  }
  setAttribute(name: string, value: string): void {
    this.map.set(name, value);
    if (name === 'async') this.forceAsync = false;
  }
  replaceWith(next: FakeScript): void {
    const at = this.page.nodes.indexOf(this);
    if (at === -1) return;
    this.page.nodes[at] = next;
    if (!next.map.has('type')) this.page.ran.push(next);
  }
}

/** A document with the tags `consentScript` wrote; `ran` lists the scripts a browser would fetch, in insertion order. */
class Page {
  readonly nodes: FakeScript[] = [];
  readonly ran: FakeScript[] = [];
  readonly listeners: [string, (event: unknown) => void][] = [];
  readyState = 'complete';

  constructor(html = '') {
    this.parse(html);
  }
  parse(html: string): void {
    for (const [, attributes = ''] of html.matchAll(/<script\b([^>]*)>/gi)) {
      const node = new FakeScript(this);
      for (const [, name = '', value = ''] of attributes.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) node.map.set(name, decode(value));
      this.nodes.push(node);
    }
  }
  querySelectorAll(selector: string): FakeScript[] {
    expect(selector).toBe('script[type="text/plain"][data-consent][src]');
    return this.nodes.filter(({ map }) => map.get('type') === 'text/plain' && map.has('data-consent') && map.has('src'));
  }
  createElement(name: string): FakeScript {
    expect(name).toBe('script');
    return new FakeScript(this);
  }
  addEventListener(type: string, listener: (event: unknown) => void): void {
    this.listeners.push([type, listener]);
  }
  dispatch(type: string, detail?: unknown): void {
    for (const [name, listener] of this.listeners) if (name === type) listener({ detail });
  }
  consent(categories: unknown, granted: unknown = true): void {
    this.dispatch('tk:consent', { categories, granted });
  }
  /** Runs the gate, as the parser does when it reaches the tag. */
  gate(context: object = { localStorage: storage }): this {
    runInNewContext(GATE_CODE, { ...context, document: this });
    return this;
  }
  get loaded(): (string | null)[] {
    return this.ran.map((script) => script.getAttribute('src'));
  }
}

const tag = (src: string, category: string, rest: Partial<ConsentScriptOptions> = {}): string => consentScript({ src, category, ...rest });
const THREE = tag('/a.js', 'analytics') + tag('/b.js', 'ads') + tag('/c.js', 'analytics');

describe('consentScript', () => {
  it('writes an inert tag', () => {
    expect(tag('https://x.dev/a.js', 'analytics')).toBe('<script type="text/plain" data-consent="analytics" src="https://x.dev/a.js"></script>');
  });

  it('writes the optional attributes, and leaves out a false one', () => {
    expect(tag('/a.js', 'ads', { async: true, defer: true, integrity: 'sha384-x', crossOrigin: 'anonymous', referrerPolicy: 'no-referrer' })).toBe(
      '<script type="text/plain" data-consent="ads" src="/a.js" async defer integrity="sha384-x" crossorigin="anonymous" referrerpolicy="no-referrer"></script>',
    );
    expect(tag('/a.js', 'ads', { async: false, defer: false })).toBe(tag('/a.js', 'ads'));
  });

  it.each(['src', 'category', 'integrity', 'crossOrigin', 'referrerPolicy'] as const)('escapes %s, and the value survives the parser', (name) => {
    const value = `a"b'c<d></script>&e\u2028f\u2029g`;
    const html = consentScript({ src: '/a.js', category: 'x', [name]: value });
    expect(html).toContain('a&#34;b&#39;c&#60;d&#62;&#60;/script&#62;&#38;e&#8232;f&#8233;g');
    expect(html.match(/[<>]/g)).toHaveLength(4);
    expect(html).not.toMatch(/['\u2028\u2029]/);
    expect(new Page(html).nodes[0]?.getAttribute(name === 'category' ? 'data-consent' : name.toLowerCase())).toBe(value);
  });

  it('refuses a missing or empty src or category', () => {
    expect(() => tag('', 'ads')).toThrow(new TypeError('pages: consentScript needs a `src` that is not empty'));
    expect(() => tag('/a.js', ' ')).toThrow(new TypeError('pages: consentScript needs a `category` that is not empty'));
    expect(() => consentScript({ src: '/a.js' } as never)).toThrow(new TypeError('pages: consentScript needs a `category` that is not empty'));
    expect(() => consentScript({ category: 'ads' } as never)).toThrow(new TypeError('pages: consentScript needs a `src` that is not empty'));
  });

  it.each([
    ['src', 'string', [null, 1, true, new URL('https://x.dev/a.js')]],
    ['category', 'string', [null, 1, ['ads']]],
    ['async', 'boolean', [null, 'true', 1]],
    ['defer', 'boolean', [null, '', 0]],
    ['integrity', 'string', [null, false, ['sha384-x']]],
    ['crossOrigin', 'string', [null, true, {}]],
    ['referrerPolicy', 'string', [null, 0, true]],
  ] as const)('refuses a %s that is not a %s, and names it', (name, type, values) => {
    for (const value of values) {
      const options = { src: '/a.js', category: 'ads', [name]: value } as never;
      expect(() => consentScript(options), String(value)).toThrow(new TypeError(`pages: consentScript ${name} must be a ${type}`));
    }
  });

  it('takes an undefined option for an absent one', () => {
    const none = { async: undefined, defer: undefined, integrity: undefined, crossOrigin: undefined, referrerPolicy: undefined };
    expect(consentScript({ src: '/a.js', category: 'ads', ...none } as never)).toBe(tag('/a.js', 'ads'));
  });
});

describe('readConsent and writeConsent', () => {
  it.each([['all'], ['none'], [{ analytics: true, ads: false }], [{}]] as const)('stores and reads back %j', (choice) => {
    writeConsent(choice);
    expect(readConsent()).toEqual(choice);
  });

  it('stores the strings bare and trims and lowercases them', () => {
    writeConsent(' ALL ' as never);
    expect(store.get(KEY)).toBe('all');
    writeConsent('None' as never);
    expect(store.get(KEY)).toBe('none');
  });

  it.each([['yes'], [''], [null], [undefined], [true], [1], [['analytics']], [[]], [{ ads: 'true' }], [{ ads: 1 }], [{ ads: null }], [new Map([['ads', true]])]])(
    'refuses %j and keeps the stored choice',
    (choice) => {
      store.set(KEY, 'none');
      expect(() => writeConsent(choice as never)).toThrow(new TypeError("pages: writeConsent takes 'all', 'none' or an object with a boolean per category"));
      expect(store.get(KEY)).toBe('none');
    },
  );

  it('reads null without a usable storage, and does not hide a write that failed', () => {
    const blocked = (): never => {
      throw new Error('blocked');
    };
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });
    expect(readConsent()).toBeNull();
    expect(() => writeConsent('none')).toThrow('blocked');
    vi.stubGlobal('localStorage', undefined);
    expect(readConsent()).toBeNull();
  });

  it('is the same pair in the client entry', () => {
    expect(client.readConsent).toBe(readConsent);
    expect(client.writeConsent).toBe(writeConsent);
  });
});

describe('consentGate', () => {
  it('is one inline script, the same on every call', () => {
    expect(consentGate()).toBe(consentGate());
    expect(consentGate()).toBe(`<script>${GATE_CODE}</script>`);
    expect(GATE_CODE).not.toContain('<');
    expect(consentGate()).not.toMatch(/eval|innerHTML|Function\(/);
  });

  it('goes in the head of a custom document as it is', () => {
    const html = defaultDocument({ lang: 'en', title: 'x', head: THREE + consentGate(), body: '', htmlAttrs: '', bodyAttrs: '' });
    expect(html).toContain(`${THREE}${consentGate()}</head>`);
  });

  // [stored text, what `readConsent` gives, what loads]
  it.each([
    ['all', 'all', ['/a.js', '/b.js', '/c.js']],
    ['none', 'none', []],
    ['{"analytics":true}', { analytics: true }, ['/a.js', '/c.js']],
    ['{"analytics":false,"ads":true}', { analytics: false, ads: true }, ['/b.js']],
    ['{"video":true}', { video: true }, []],
    ['{}', {}, []],
    [undefined, null, []],
    ['', null, []],
    ['ALL', null, []],
    ['"all"', null, []],
    ['true', null, []],
    ['null', null, []],
    ['1', null, []],
    ['{"analytics":true', null, []],
    ['["analytics"]', null, []],
    ['[]', null, []],
    ['{"analytics":"true"}', null, []],
    ['{"analytics":true,"ads":1}', null, []],
  ])('with %j stored, reads what readConsent reads and loads only what it grants', (text, choice, loaded) => {
    if (text !== undefined) store.set(KEY, text);
    expect(readConsent()).toEqual(choice);
    const page = new Page(THREE).gate();
    expect(page.loaded).toEqual(loaded);
    expect(page.nodes.filter((node) => node.getAttribute('type') === 'text/plain')).toHaveLength(3 - loaded.length);
  });

  it('does not take a JSON array of booleans for a choice', () => {
    store.set(KEY, '[true]');
    expect(readConsent()).toBeNull();
    // `[true]['0']` is true: a gate that let arrays through would load this category.
    expect(new Page(tag('/a.js', '0') + THREE).gate().loaded).toEqual([]);
  });

  it('does not take an inherited name for a granted category', () => {
    store.set(KEY, '{"ads":false}');
    expect(new Page(tag('/a.js', 'constructor') + tag('/b.js', '__proto__')).gate().loaded).toEqual([]);
  });

  it('loads nothing when the storage throws or is missing', () => {
    const throwing = {
      get localStorage(): never {
        throw new Error('blocked');
      },
    };
    const page = new Page(THREE);
    const context = Object.defineProperty({}, 'localStorage', Object.getOwnPropertyDescriptor(throwing, 'localStorage') ?? {});
    runInNewContext(GATE_CODE, Object.defineProperty(context, 'document', { value: page }));
    expect(page.loaded).toEqual([]);
    expect(new Page(THREE).gate({}).loaded).toEqual([]);
  });

  it('copies the attributes but the type, and marks the script', () => {
    writeConsent('all');
    const page = new Page(tag('/a.js?x=1&y="', 'ads', { defer: true, integrity: 'sha384-x', crossOrigin: 'anonymous', referrerPolicy: 'origin' })).gate();
    expect(Object.fromEntries(page.ran[0]?.map ?? [])).toEqual({
      'data-consent': 'ads',
      src: '/a.js?x=1&y="',
      defer: '',
      integrity: 'sha384-x',
      crossorigin: 'anonymous',
      referrerpolicy: 'origin',
      'data-consent-loaded': '',
    });
    expect(page.nodes).toEqual(page.ran);
  });

  it('keeps the execution order: async only when the tag asked for it', () => {
    writeConsent('all');
    const page = new Page(tag('/a.js', 'ads') + tag('/b.js', 'ads', { async: true }) + tag('/c.js', 'ads')).gate();
    expect(page.ran.map((script) => script.async)).toEqual([false, true, false]);
  });

  it('loads the pending scripts of a granted event, in document order and once', () => {
    const page = new Page(THREE).gate();
    page.consent(['analytics']);
    expect(page.loaded).toEqual(['/a.js', '/c.js']);
    page.consent(['analytics']);
    page.consent(['analytics', 'unknown']);
    expect(page.loaded).toEqual(['/a.js', '/c.js']);
    page.consent('all');
    page.consent('all');
    expect(page.loaded).toEqual(['/a.js', '/c.js', '/b.js']);
  });

  it('does not repeat what the stored choice loaded, nor with the gate twice in the page', () => {
    writeConsent({ analytics: true });
    const page = new Page(THREE).gate().gate();
    page.consent('all');
    expect(page.loaded).toEqual(['/a.js', '/c.js', '/b.js']);
  });

  it('does not unload on a revocation, and does not fail', () => {
    writeConsent({ analytics: true });
    const page = new Page(THREE).gate();
    const before = [...page.nodes];
    page.consent(['analytics'], false);
    page.consent('all', false);
    expect(page.nodes).toEqual(before);
    expect(page.loaded).toEqual(['/a.js', '/c.js']);
  });

  it.each([[undefined], [null], ['all'], [{}], [{ categories: 'all' }], [{ categories: 'all', granted: 'false' }], [{ categories: 'ads', granted: true }], [{ granted: true }]])(
    'ignores an event with the detail %j',
    (detail) => {
      const page = new Page(THREE).gate();
      page.dispatch('tk:consent', detail);
      expect(page.loaded).toEqual([]);
    },
  );

  it('finds the tags after the gate when the document is parsed, by the choice stored then', () => {
    writeConsent({ analytics: true });
    const page = new Page(tag('/a.js', 'analytics'));
    page.readyState = 'loading';
    page.gate();
    page.parse(tag('/b.js', 'analytics') + tag('/c.js', 'ads'));
    expect(page.loaded).toEqual(['/a.js']);
    page.dispatch('DOMContentLoaded');
    expect(page.loaded).toEqual(['/a.js', '/b.js']);

    const revoked = new Page();
    revoked.readyState = 'loading';
    revoked.gate();
    revoked.parse(THREE);
    writeConsent('none');
    revoked.dispatch('DOMContentLoaded');
    expect(revoked.loaded).toEqual([]);
  });

  it('reads the choice again at DOMContentLoaded when it ran in the head of a loading document', () => {
    const page = new Page(THREE);
    page.readyState = 'loading';
    page.gate();
    writeConsent('all');
    expect(page.loaded).toEqual([]);
    page.dispatch('DOMContentLoaded');
    expect(page.loaded).toEqual(['/a.js', '/b.js', '/c.js']);
  });

  it.each(['interactive', 'complete'])('reads the choice once when the document is already %s', (state) => {
    const page = new Page(THREE);
    page.readyState = state;
    page.gate();
    writeConsent('all');
    page.dispatch('DOMContentLoaded');
    expect(page.loaded).toEqual([]);
  });

  it('loads a tag added later only on a new granted event', () => {
    writeConsent('all');
    const page = new Page().gate();
    page.parse(tag('/late.js', 'video'));
    expect(page.loaded).toEqual([]);
    page.consent(['video']);
    expect(page.loaded).toEqual(['/late.js']);
  });

  it('without a choice and without an event, never makes a tag executable', () => {
    const page = new Page(THREE);
    page.readyState = 'loading';
    page.gate().dispatch('DOMContentLoaded');
    expect(page.ran).toEqual([]);
    expect(page.nodes.map((node) => node.getAttribute('type'))).toEqual(['text/plain', 'text/plain', 'text/plain']);
  });
});
