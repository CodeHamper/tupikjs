import * as s from '@tupik/schema/builders';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import type { StandardSchemaV1 } from '@tupik/core';
import { enhanceForms, fieldProps } from '../form.js';
import * as pages from '../index.js';

const Profile = s.object({
  name: s.string({ min: 2, max: 40, pattern: /^[a-z]+$/ }),
  email: s.string({ format: 'email' }),
  site: s.string({ format: 'url' }).optional(),
  born: s.string({ format: 'date' }),
  seen: s.string({ format: 'date-time' }),
  agree: s.boolean({ coerce: true }),
  age: s.number({ int: true, coerce: true, min: 18, max: 120 }),
  score: s.number({ coerce: true }),
  role: s.enum(['admin', 'editor']),
  nick: s.string({ max: 10 }).nullable(),
  bio: s.string().optional(),
  tags: s.array(s.string()),
  kind: s.literal('person'),
  level: s.enum([1, 2]),
});

describe('fieldProps', () => {
  it('is exported from the package index', () => {
    expect(pages.fieldProps).toBe(fieldProps);
    expect(pages.enhanceForms).toBe(enhanceForms);
  });

  it('reads the length limits and the pattern of a string', () => {
    expect(fieldProps(Profile, 'name')).toEqual({ name: 'name', type: 'text', required: true, minLength: 2, maxLength: 40, pattern: '^[a-z]+$' });
  });

  it('maps the string formats to input types', () => {
    expect(fieldProps(Profile, 'email')).toEqual({ name: 'email', type: 'email', required: true });
    expect(fieldProps(Profile, 'site')).toEqual({ name: 'site', type: 'url' });
    expect(fieldProps(Profile, 'born').type).toBe('date');
    expect(fieldProps(Profile, 'seen').type).toBe('datetime-local');
  });

  it('maps a boolean to a checkbox, never required', () => {
    expect(fieldProps(Profile, 'agree')).toEqual({ name: 'agree', type: 'checkbox' });
    // An unchecked box posts nothing, and HTML `required` there would mean "must be checked".
    expect(fieldProps(s.object({ agree: s.boolean() }), 'agree')).toEqual({ name: 'agree', type: 'checkbox' });
  });

  it('maps an integer to a number input with step 1, and a number to step any', () => {
    expect(fieldProps(Profile, 'age')).toEqual({ name: 'age', type: 'number', required: true, min: 18, max: 120, step: '1' });
    expect(fieldProps(Profile, 'score')).toEqual({ name: 'score', type: 'number', required: true, step: 'any' });
  });

  it('uses multipleOf as the step', () => {
    const schema = z.object({ price: z.number().multipleOf(0.5), pack: z.number().int().multipleOf(6) });
    expect(fieldProps(schema, 'price').step).toBe('0.5');
    expect(fieldProps(schema, 'pack').step).toBe('6');
  });

  it('leaves the key of an absent attribute out', () => {
    const bio = fieldProps(Profile, 'bio');
    expect(bio).toEqual({ name: 'bio', type: 'text' });
    expect(Object.keys(bio)).toEqual(['name', 'type']);
  });

  it('maps an enum of strings to a select with its options', () => {
    expect(fieldProps(Profile, 'role')).toEqual({ name: 'role', type: 'select', required: true, options: ['admin', 'editor'] });
    expect(fieldProps(z.object({ role: z.enum(['a', 'b']).optional() }), 'role')).toEqual({ name: 'role', type: 'select', options: ['a', 'b'] });
  });

  it('unwraps a nullable field one level', () => {
    expect(fieldProps(Profile, 'nick')).toEqual({ name: 'nick', type: 'text', required: true, maxLength: 10 });
    expect(fieldProps(z.object({ email: z.string().email().nullable() }), 'email').type).toBe('email');
  });

  it('wraps a pattern that is not anchored, since the HTML attribute matches the whole value', () => {
    const anchored = fieldProps(s.object({ code: s.string({ pattern: /^\d{3}$/ }) }), 'code').pattern;
    expect(anchored).toBe('^\\d{3}$');
    for (const source of [/\d{3}/, /^a|b$/, /end\$/]) {
      const pattern = fieldProps(s.object({ code: s.string({ pattern: source }) }), 'code').pattern ?? '';
      expect(pattern).toBe(`[\\s\\S]*(?:${source.source})[\\s\\S]*`);
      // Same verdict as the schema, once the browser anchors it.
      const html = new RegExp(`^(?:${pattern})$`);
      for (const value of ['123', 'x123x', 'a', 'ax', 'xb', 'end$', 'no']) expect(html.test(value)).toBe(source.test(value));
    }
  });

  it('throws for a field the schema does not have, listing the ones it has', () => {
    expect(() => fieldProps(s.object({ name: s.string(), email: s.string() }), 'nmae')).toThrow(
      'pages: fieldProps("nmae"): the schema has no such field; it has: name, email',
    );
    // An inherited key is not a field.
    expect(() => fieldProps(Profile, 'constructor')).toThrow(/fieldProps\("constructor"\): the schema has no such field/);
  });

  it('throws for a type an input cannot hold', () => {
    expect(() => fieldProps(Profile, 'tags')).toThrow('pages: fieldProps("tags"): unsupported type "array"');
    expect(() => fieldProps(Profile, 'kind')).toThrow(/fieldProps\("kind"\): unsupported type/);
    expect(() => fieldProps(Profile, 'level')).toThrow(/fieldProps\("level"\): unsupported/);
  });

  it('throws for a shape it would have to guess', () => {
    const custom = (jsonSchema: unknown): StandardSchemaV1 =>
      ({ '~standard': { version: 1, vendor: 'test', validate: (value: unknown) => ({ value }), jsonSchema: { input: () => jsonSchema } } }) as StandardSchemaV1;
    const field = (node: unknown): StandardSchemaV1 => custom({ type: 'object', properties: { a: node } });
    for (const node of [
      { $ref: '#/$defs/A' },
      { allOf: [{ type: 'string' }] },
      { anyOf: [{ type: 'string' }, { type: 'number' }] },
      { oneOf: [{ type: 'string' }, { type: 'number' }, { type: 'null' }] },
      { anyOf: [{ anyOf: [{ type: 'string' }, { type: 'null' }] }, { type: 'null' }] },
    ]) {
      expect(() => fieldProps(field(node), 'a')).toThrow(/fieldProps\("a"\): unsupported shape/);
    }
    for (const root of [{ $ref: '#/$defs/A' }, { allOf: [] }, { anyOf: [] }, { oneOf: [] }, { type: 'string' }]) {
      expect(() => fieldProps(custom(root), 'a')).toThrow(/fieldProps\("a"\): unsupported shape/);
    }
    expect(fieldProps(field({ oneOf: [{ type: 'null' }, { type: 'integer' }] }), 'a').type).toBe('number');
    expect(fieldProps(field({ type: ['string', 'null'] }), 'a').type).toBe('text');
  });

  it('throws when the schema exposes no JSON Schema', () => {
    const bare = { '~standard': { version: 1, vendor: 'test', validate: (value: unknown) => ({ value }) } } as StandardSchemaV1;
    expect(() => fieldProps(bare, 'name')).toThrow('pages: fieldProps("name"): the schema does not expose `~standard.jsonSchema`');
  });

  it('falls back to the `jsonSchema` the schema carries', () => {
    const own = {
      '~standard': { version: 1, vendor: 'test', validate: (value: unknown) => ({ value }) },
      jsonSchema: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
    } as StandardSchemaV1;
    expect(fieldProps(own, 'name')).toEqual({ name: 'name', type: 'text', required: true });
  });
});

/*
 * The package has no DOM library among its dev dependencies, so these tests use fakes built by hand, like
 * `client.test.ts`. They hold only the DOM contract `enhanceForms` consumes: `querySelectorAll('form')` on the root;
 * `addEventListener`/`removeEventListener`, `querySelector` with `[name="…"]` and `[data-error-for="…"]`, `append`,
 * `ownerDocument`, `requestSubmit` and `submit` on a form; attributes, `after`, `remove`, `focus`, `id` and
 * `textContent` on an element. Limits: the selectors are matched by these two attribute forms only, there is no
 * tree (document order, bubbling) and `FormData` is replaced by a stand-in that reads the entries of the fake form,
 * since the one of Node refuses a form argument.
 */
class FakeElement {
  readonly attrs = new Map<string, string>();
  readonly siblings: FakeElement[] = [];
  textContent = '';
  id = '';
  removed = false;
  focused: unknown[] | undefined;
  constructor(readonly tag: string) {}
  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }
  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
  }
  removeAttribute(name: string): void {
    this.attrs.delete(name);
  }
  after(node: FakeElement): void {
    this.siblings.push(node);
  }
  remove(): void {
    this.removed = true;
  }
  focus(...args: unknown[]): void {
    this.focused = args;
  }
  set innerHTML(_: string) {
    throw new Error('innerHTML must not be used');
  }
}

type Listener = (event: Event) => void;

class FakeForm {
  readonly listeners = new Set<Listener>();
  readonly inputs = new Map<string, FakeElement>();
  readonly errors = new Map<string, FakeElement>();
  readonly appended: FakeElement[] = [];
  readonly created: FakeElement[] = [];
  readonly ids = new Map<string, unknown>();
  entries: [string, string][] = [];
  requested: unknown[] = [];
  submitted = 0;
  readonly ownerDocument = {
    createElement: (tag: string): FakeElement => {
      const element = new FakeElement(tag);
      this.created.push(element);
      return element;
    },
    getElementById: (id: string): unknown => this.ids.get(id) ?? this.created.find((element) => element.id === id && !element.removed) ?? null,
  };
  constructor(names: readonly string[]) {
    for (const name of names) this.inputs.set(name, new FakeElement('input'));
  }
  addEventListener(type: string, listener: Listener): void {
    if (type === 'submit') this.listeners.add(listener);
  }
  removeEventListener(type: string, listener: Listener): void {
    if (type === 'submit') this.listeners.delete(listener);
  }
  querySelector(selector: string): FakeElement | null {
    const match = /^\[(name|data-error-for)="(.*)"\]$/s.exec(selector);
    if (match === null) throw new Error(`fake form: unsupported selector ${selector}`);
    const value = (match[2] ?? '').replace(/\\([0-9a-f]+) |\\(.)/g, (_, hex: string | undefined, char: string) =>
      hex === undefined ? char : String.fromCodePoint(Number.parseInt(hex, 16)),
    );
    return (match[1] === 'name' ? this.inputs : this.errors).get(value) ?? null;
  }
  append(node: FakeElement): void {
    this.appended.push(node);
  }
  requestSubmit(...args: unknown[]): void {
    this.requested.push(args);
    this.submit$();
  }
  submit(): void {
    this.submitted += 1;
  }
  /** Dispatches a submit event; resolves with it once every listener and the microtasks they queued have run. */
  async submit$(submitter: unknown = null): Promise<{ prevented: boolean; preventedInDispatch: boolean }> {
    const state = { prevented: false, preventedInDispatch: false };
    const event = { submitter, target: this, preventDefault: () => void (state.prevented = true) } as unknown as Event;
    for (const listener of [...this.listeners]) listener(event);
    state.preventedInDispatch = state.prevented;
    await new Promise((resolve) => setTimeout(resolve, 0));
    return state;
  }
}

function rootOf(...forms: FakeForm[]): ParentNode {
  return {
    querySelectorAll: (selector: string) => {
      if (selector !== 'form') throw new Error(`fake root: unsupported selector ${selector}`);
      return forms;
    },
  } as unknown as ParentNode;
}

const SignUp = s.object({ email: s.string({ format: 'email' }), password: s.string({ min: 8 }), tags: s.array(s.string()).optional() });

describe('enhanceForms', () => {
  vi.stubGlobal(
    'FormData',
    class {
      readonly entries: [string, string][];
      constructor(form: FakeForm) {
        this.entries = form.entries;
      }
      [Symbol.iterator](): Iterator<[string, string]> {
        return this.entries[Symbol.iterator]();
      }
    },
  );
  afterEach(() => vi.restoreAllMocks());

  it('stops an invalid post and marks each field with its first message', async () => {
    const form = new FakeForm(['email', 'password']);
    form.entries = [['email', 'nope'], ['password', 'short']];
    const onErrors = vi.fn();
    enhanceForms(rootOf(form), SignUp, { onErrors });
    const event = await form.submit$();

    expect(event.preventedInDispatch).toBe(true);
    const email = form.inputs.get('email');
    const password = form.inputs.get('password');
    expect(email?.getAttribute('aria-invalid')).toBe('true');
    expect(email?.getAttribute('aria-describedby')).toBe('error-email');
    expect(password?.getAttribute('aria-invalid')).toBe('true');
    // The span goes right after its input.
    const [span] = email?.siblings ?? [];
    expect(span?.tag).toBe('span');
    expect(span?.id).toBe('error-email');
    expect(span?.attrs.has('data-field-error')).toBe(true);
    expect(span?.textContent).toBe('must be an email address');
    expect(password?.siblings[0]?.textContent).toBe('must have at least 8 characters');
    expect(form.appended).toEqual([]);
    // Focus goes to the first invalid field only.
    expect(email?.focused).toEqual([{ preventScroll: true }]);
    expect(password?.focused).toBeUndefined();
    expect(onErrors).toHaveBeenCalledTimes(1);
    expect(onErrors.mock.calls[0]?.[0]).toHaveLength(2);
    expect(onErrors.mock.calls[0]?.[1]).toBe(form);
  });

  it('reuses the error element the form already has', async () => {
    const form = new FakeForm(['email', 'password']);
    const slot = new FakeElement('p');
    form.errors.set('email', slot);
    const named = new FakeElement('p');
    named.id = 'password-help';
    form.errors.set('password', named);
    form.inputs.get('email')?.setAttribute('aria-describedby', 'email-hint');
    form.entries = [['email', 'nope'], ['password', 'short']];
    enhanceForms(rootOf(form), SignUp);
    await form.submit$();

    expect(slot.textContent).toBe('must be an email address');
    expect(slot.id).toBe('error-email');
    expect(form.created).toEqual([]);
    // What already described the field stays; an element with an id keeps it.
    expect(form.inputs.get('email')?.getAttribute('aria-describedby')).toBe('email-hint error-email');
    expect(form.inputs.get('password')?.getAttribute('aria-describedby')).toBe('password-help');

    form.entries = [['email', 'a@b.co'], ['password', 'long enough']];
    expect((await form.submit$()).prevented).toBe(false);
    expect(slot.textContent).toBe('');
    expect(slot.removed).toBe(false);
    expect(form.inputs.get('email')?.getAttribute('aria-describedby')).toBe('email-hint');
    expect(form.inputs.get('password')?.getAttribute('aria-describedby')).toBeNull();
  });

  it('lets a valid post through and clears the earlier marks', async () => {
    const form = new FakeForm(['email', 'password']);
    form.entries = [['email', 'nope'], ['password', 'long enough']];
    const onSubmit = vi.fn();
    enhanceForms(rootOf(form), SignUp, { onSubmit });
    await form.submit$();
    const email = form.inputs.get('email');
    const span = email?.siblings[0];
    expect(span?.removed).toBe(false);
    expect(onSubmit).not.toHaveBeenCalled();

    form.entries = [['email', 'a@b.co'], ['password', 'long enough'], ['tags', 'x'], ['tags', 'y'], ['tags', 'z']];
    const event = await form.submit$();
    expect(event.prevented).toBe(false);
    expect(email?.getAttribute('aria-invalid')).toBeNull();
    expect(email?.getAttribute('aria-describedby')).toBeNull();
    expect(span?.removed).toBe(true);
    // Repeated fields reach the schema and the callback as an array, as on the server.
    expect(onSubmit).toHaveBeenCalledWith(form, { email: 'a@b.co', password: 'long enough', tags: ['x', 'y', 'z'] });
    // No programmatic submit: the native post goes on.
    expect(form.requested).toEqual([]);
    expect(form.submitted).toBe(0);
  });

  it('stops a valid post when onSubmit returns false', async () => {
    const form = new FakeForm(['email', 'password']);
    form.entries = [['email', 'a@b.co'], ['password', 'long enough']];
    enhanceForms(rootOf(form), SignUp, { onSubmit: () => false });
    expect((await form.submit$()).preventedInDispatch).toBe(true);
  });

  it('stops intercepting after detach', async () => {
    const one = new FakeForm(['email', 'password']);
    const two = new FakeForm(['email', 'password']);
    const detach = enhanceForms(rootOf(one, two), SignUp);
    expect((await one.submit$()).prevented).toBe(true);
    expect((await two.submit$()).prevented).toBe(true);
    detach();
    expect(one.listeners.size).toBe(0);
    expect(two.listeners.size).toBe(0);
    expect((await one.submit$()).prevented).toBe(false);
  });

  it('hands an issue with no field to onErrors only', async () => {
    const whole: StandardSchemaV1 = {
      '~standard': { version: 1, vendor: 'test', validate: () => ({ issues: [{ message: 'passwords differ' }, { message: 'odd', path: [0] }] }) },
    };
    const form = new FakeForm(['email']);
    const onErrors = vi.fn();
    enhanceForms(rootOf(form), whole, { onErrors });
    const event = await form.submit$();
    expect(event.prevented).toBe(true);
    expect(form.created).toEqual([]);
    expect(form.inputs.get('email')?.attrs.size).toBe(0);
    expect(onErrors).toHaveBeenCalledWith([{ message: 'passwords differ' }, { message: 'odd', path: [0] }], form);
  });

  it('reads a path segment given as { key }, and appends the span to the form when the input has no after()', async () => {
    const keyed: StandardSchemaV1 = {
      '~standard': {
        version: 1,
        vendor: 'test',
        validate: () => ({ issues: [{ message: 'first', path: [{ key: 'a"b' }] }, { message: 'second', path: [{ key: 'a"b' }] }, { message: 'gone', path: ['missing'] }] }),
      },
    };
    const form = new FakeForm([]);
    const input = new FakeElement('input');
    // An input of an older engine: no after(), and a focus() that throws on its options.
    Object.assign(input, { after: undefined, focus: vi.fn((options?: unknown) => { if (options !== undefined) throw new TypeError('no options'); }) });
    form.inputs.set('a"b', input);
    enhanceForms(rootOf(form), keyed);
    await form.submit$();
    expect(form.appended).toHaveLength(1);
    expect(form.appended[0]?.textContent).toBe('first');
    expect(input.focus).toHaveBeenCalledTimes(2);
    expect(input.focus).toHaveBeenLastCalledWith();
    // A field with no input and no error element gets no mark.
    expect(form.created).toHaveLength(1);
  });

  it('gives the error element an id no other element of the document has', async () => {
    const form = new FakeForm(['email', 'password']);
    form.ids.set('error-email', {});
    form.entries = [['email', 'nope'], ['password', 'long enough']];
    enhanceForms(rootOf(form), SignUp);
    await form.submit$();
    expect(form.inputs.get('email')?.getAttribute('aria-describedby')).toBe('error-email-2');
  });

  it('holds the post while an asynchronous schema validates, then submits again', async () => {
    const validate = vi.fn(async (value: unknown) => SignUp['~standard'].validate(value));
    const slow = { '~standard': { version: 1, vendor: 'test', validate } } as StandardSchemaV1;
    const form = new FakeForm(['email', 'password']);
    const submitter = new FakeElement('button');
    enhanceForms(rootOf(form), slow);

    form.entries = [['email', 'nope'], ['password', 'long enough']];
    const invalid = await form.submit$(submitter);
    // The event is over before the answer comes: the post has to be stopped while it is dispatched.
    expect(invalid.preventedInDispatch).toBe(true);
    expect(form.inputs.get('email')?.getAttribute('aria-invalid')).toBe('true');
    expect(form.requested).toEqual([]);

    form.entries = [['email', 'a@b.co'], ['password', 'long enough']];
    const valid = await form.submit$(submitter);
    expect(valid.preventedInDispatch).toBe(true);
    // The second submit carries the same button and is not validated again.
    expect(form.requested).toEqual([[submitter]]);
    expect(validate).toHaveBeenCalledTimes(2);
    expect(form.inputs.get('email')?.getAttribute('aria-invalid')).toBeNull();
  });

  it('does not submit again when onSubmit returns false after an asynchronous validation', async () => {
    const slow = { '~standard': { version: 1, vendor: 'test', validate: async (value: unknown) => ({ value }) } } as StandardSchemaV1;
    const form = new FakeForm([]);
    enhanceForms(rootOf(form), slow, { onSubmit: () => false });
    expect((await form.submit$()).prevented).toBe(true);
    expect(form.requested).toEqual([]);
  });

  it('falls back to submit() when the form has no requestSubmit', async () => {
    const slow = { '~standard': { version: 1, vendor: 'test', validate: async (value: unknown) => ({ value }) } } as StandardSchemaV1;
    const form = new FakeForm([]);
    Object.assign(form, { requestSubmit: undefined });
    enhanceForms(rootOf(form), slow);
    await form.submit$();
    expect(form.submitted).toBe(1);
  });

  it('reports a validation that rejects and lets the server decide', async () => {
    const error = new Error('offline');
    const broken = { '~standard': { version: 1, vendor: 'test', validate: () => Promise.reject(error) } } as StandardSchemaV1;
    const form = new FakeForm([]);
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    enhanceForms(rootOf(form), broken);
    expect((await form.submit$()).preventedInDispatch).toBe(true);
    expect(form.requested).toEqual([[null]]);
    expect(log).toHaveBeenCalledWith('tupik-pages: form validation failed', error);
  });
});
