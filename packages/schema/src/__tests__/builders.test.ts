import { classify, compileResponseShaper, schemaDataClasses } from '@tupik/core';
import type { InferSchemaOutput, StandardSchemaV1 } from '@tupik/core';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { z } from 'zod';
import * as s from '../builders.js';

type Result = StandardSchemaV1.Result<unknown>;

const run = (schema: s.Schema<unknown, unknown>, value: unknown): Result => schema['~standard'].validate(value);
const valueOf = (schema: s.Schema<unknown, unknown>, value: unknown): unknown => {
  const result = run(schema, value);
  if (result.issues !== undefined) throw new Error('expected a valid value: ' + JSON.stringify(result.issues));
  return result.value;
};
/** `path: message` of every issue. */
const issuesOf = (schema: s.Schema<unknown, unknown>, value: unknown): string[] =>
  (run(schema, value).issues ?? []).map((issue) => `${(issue.path ?? []).join('.')}: ${issue.message}`);

describe('@tupik/schema/builders: Standard Schema contract', () => {
  it('exposes version 1, vendor tupik and a synchronous validate', () => {
    const schema = s.string();
    expect(schema['~standard'].version).toBe(1);
    expect(schema['~standard'].vendor).toBe('tupik');
    expect(schema['~standard'].validate('a')).toEqual({ value: 'a' });
    expect(schema['~standard'].validate(1)).not.toBeInstanceOf(Promise);
  });

  it('reports a failure as issues with a path and no value', () => {
    const result = run(s.object({ user: s.object({ age: s.number() }) }), { user: { age: 'x' } });
    expect(result).toEqual({ issues: [{ message: 'must be a number', path: ['user', 'age'] }] });
  });

  it('names its kind', () => {
    expect(s.string().kind).toBe('string');
    expect(s.object({}).kind).toBe('object');
    expect(s.string().optional().kind).toBe('optional');
  });
});

describe('@tupik/schema/builders: string', () => {
  it('accepts text only', () => {
    expect(valueOf(s.string(), '')).toBe('');
    expect(issuesOf(s.string(), 1)).toEqual([': must be a string']);
    expect(issuesOf(s.string(), undefined)).toEqual([': must be a string']);
    expect(issuesOf(s.string(), null)).toEqual([': must be a string']);
  });

  it('checks min and max length', () => {
    const schema = s.string({ min: 2, max: 3 });
    expect(valueOf(schema, 'ab')).toBe('ab');
    expect(issuesOf(schema, 'a')).toEqual([': must have at least 2 characters']);
    expect(issuesOf(schema, 'abcd')).toEqual([': must have at most 3 characters']);
    expect(issuesOf(s.string({ min: 1 }), '')).toEqual([': must have at least 1 character']);
    expect(issuesOf(s.string({ max: 1 }), 'ab')).toEqual([': must have at most 1 character']);
  });

  it('checks a pattern, from the first character even with a g flag', () => {
    const schema = s.string({ pattern: /^[a-z]+$/g });
    expect(valueOf(schema, 'abc')).toBe('abc');
    expect(valueOf(schema, 'abc')).toBe('abc');
    expect(issuesOf(schema, 'a1')).toEqual([': does not match the expected format']);
  });

  it.each([
    ['email', ['a@b.co', 'first.last+tag@sub.example.org'], ['', 'a', 'a@b', '@b.co', 'a@@b.co', 'a b@c.co', 'a@b.', 'a@.co', 'x'.repeat(250) + '@b.co']],
    ['url', ['https://tupik.org/docs?x=1', 'HTTP://example.com'], ['', 'tupik.org', 'javascript:alert(1)', 'mailto:a@b.co', 'https://', 'ftp://example.com']],
    ['date', ['2025-02-28', '2024-02-29'], ['', '2025-02-30', '2025-13-01', '2025-2-3', '2025-02-28T00:00:00Z', '20250228']],
    [
      'date-time',
      ['2025-02-28T10:30:00Z', '2025-02-28T10:30Z', '2025-02-28T10:30:00.123+02:00'],
      ['', '2025-02-28', '2025-02-28T10:30:00', '2025-02-30T10:30:00Z', '2025-02-28T25:00:00Z', '2025-02-28 10:30:00Z'],
    ],
  ] as const)('checks the %s format', (format, valid, invalid) => {
    const schema = s.string({ format });
    for (const text of valid) expect(valueOf(schema, text)).toBe(text);
    for (const text of invalid) expect(issuesOf(schema, text), text).toHaveLength(1);
  });

  it('runs the check option last, with the value', () => {
    const seen: string[] = [];
    const schema = s.string({ min: 2, check: (value) => (seen.push(value), value === 'no' ? 'is refused' : undefined) });
    expect(valueOf(schema, 'ok')).toBe('ok');
    expect(issuesOf(schema, 'no')).toEqual([': is refused']);
    expect(issuesOf(schema, 'x')).toEqual([': must have at least 2 characters']);
    expect(seen).toEqual(['ok', 'no']);
  });
});

describe('@tupik/schema/builders: number', () => {
  it('accepts finite numbers only', () => {
    expect(valueOf(s.number(), 1.5)).toBe(1.5);
    for (const bad of ['1', Number.NaN, Number.POSITIVE_INFINITY, null, undefined, {}]) {
      expect(issuesOf(s.number(), bad)).toEqual([': must be a number']);
    }
  });

  it('checks int, min and max', () => {
    const schema = s.number({ int: true, min: 0, max: 10 });
    expect(valueOf(schema, 10)).toBe(10);
    expect(issuesOf(schema, 1.5)).toEqual([': must be an integer']);
    expect(issuesOf(schema, -1)).toEqual([': must be at least 0']);
    expect(issuesOf(schema, 11)).toEqual([': must be at most 10']);
  });

  it('coerces numeric strings only when asked', () => {
    const schema = s.number({ coerce: true, int: true });
    expect(valueOf(schema, '42')).toBe(42);
    expect(valueOf(schema, ' 7 ')).toBe(7);
    expect(valueOf(schema, 3)).toBe(3);
    for (const bad of ['', '  ', 'abc', '1.5.2', true, undefined]) expect(issuesOf(schema, bad), String(bad)).toHaveLength(1);
    expect(issuesOf(schema, '1.5')).toEqual([': must be an integer']);
  });

  it('runs the check option', () => {
    expect(issuesOf(s.number({ check: (value) => (value % 2 === 0 ? undefined : 'must be even') }), 3)).toEqual([': must be even']);
  });
});

describe('@tupik/schema/builders: boolean', () => {
  it('accepts booleans only', () => {
    expect(valueOf(s.boolean(), false)).toBe(false);
    for (const bad of ['true', 'on', 1, undefined, null]) expect(issuesOf(s.boolean(), bad)).toEqual([': must be true or false']);
  });

  it('coerces form values, a missing field being false', () => {
    const schema = s.boolean({ coerce: true });
    for (const yes of [true, 'on', 'ON', 'true', '1', ' yes ']) expect(valueOf(schema, yes), String(yes)).toBe(true);
    for (const no of [false, 'off', 'false', '0', 'no', '', undefined]) expect(valueOf(schema, no), String(no)).toBe(false);
    for (const bad of ['maybe', 1, null, {}, 'constructor', '__proto__']) expect(issuesOf(schema, bad), String(bad)).toHaveLength(1);
    expect(valueOf(s.object({ remember: schema }), {})).toEqual({ remember: false });
  });

  it('runs the check option', () => {
    expect(issuesOf(s.boolean({ check: (value) => (value ? undefined : 'must be accepted') }), false)).toEqual([': must be accepted']);
  });
});

describe('@tupik/schema/builders: enum and literal', () => {
  it('accepts one of the listed values', () => {
    const schema = s.enum(['draft', 'published', 3]);
    expect(valueOf(schema, 'draft')).toBe('draft');
    expect(valueOf(schema, 3)).toBe(3);
    expect(schema.values).toEqual(['draft', 'published', 3]);
    expect(issuesOf(schema, 'other')).toEqual([': must be one of: draft, published, 3']);
    expect(issuesOf(schema, '3')).toHaveLength(1);
    expect(issuesOf(schema, undefined)).toHaveLength(1);
  });

  it('accepts exactly the literal', () => {
    expect(valueOf(s.literal('a'), 'a')).toBe('a');
    expect(valueOf(s.literal(null), null)).toBe(null);
    expect(issuesOf(s.literal('a'), 'b')).toEqual([': must be "a"']);
    expect(issuesOf(s.literal(1), '1')).toEqual([': must be 1']);
  });
});

describe('@tupik/schema/builders: array', () => {
  it('validates every item and reports its index', () => {
    const schema = s.array(s.number());
    expect(valueOf(schema, [1, 2])).toEqual([1, 2]);
    expect(issuesOf(schema, [1, 'x', 3, null])).toEqual(['1: must be a number', '3: must be a number']);
    expect(issuesOf(schema, 'x')).toEqual([': must be a list']);
    expect(issuesOf(schema, { length: 1, 0: 1 })).toEqual([': must be a list']);
  });

  it('returns a new array and treats a hole as undefined', () => {
    const input = [1];
    expect(valueOf(s.array(s.number()), input)).not.toBe(input);
    // eslint-disable-next-line no-sparse-arrays
    expect(valueOf(s.array(s.number().optional()), [1, , 3])).toEqual([1, undefined, 3]);
  });

  it('checks min and max items and the check option', () => {
    const schema = s.array(s.string(), { min: 1, max: 2, check: (items) => (new Set(items).size === items.length ? undefined : 'must not repeat') });
    expect(issuesOf(schema, [])).toEqual([': must have at least 1 item']);
    expect(issuesOf(schema, ['a', 'b', 'c'])).toEqual([': must have at most 2 items']);
    expect(issuesOf(schema, ['a', 'a'])).toEqual([': must not repeat']);
    expect(issuesOf(s.array(s.string(), { min: 2, max: 1 }), ['a'])).toEqual([': must have at least 2 items']);
    expect(issuesOf(s.array(s.string(), { max: 1 }), ['a', 'b'])).toEqual([': must have at most 1 item']);
  });
});

describe('@tupik/schema/builders: record', () => {
  it('validates every value and reports its key', () => {
    const schema = s.record(s.number());
    expect(valueOf(schema, { a: 1, b: 2 })).toEqual({ a: 1, b: 2 });
    expect(issuesOf(schema, { a: 1, b: 'x' })).toEqual(['b: must be a number']);
    for (const bad of [[], null, 'x', 1]) expect(issuesOf(schema, bad)).toEqual([': must be an object']);
  });

  it('keeps a __proto__ key as a key instead of replacing the prototype', () => {
    const input: unknown = JSON.parse('{"__proto__": {"admin": 1}, "a": {"x": 1}}');
    const output = valueOf(s.record(s.record(s.number())), input) as Record<string, unknown>;
    expect(Object.getPrototypeOf(output)).toBe(Object.prototype);
    expect(Object.keys(output)).toEqual(['__proto__', 'a']);
    expect((output as { admin?: number }).admin).toBeUndefined();
    expect(({} as { admin?: number }).admin).toBeUndefined();
  });

  it('reads own keys only and leaves an undefined value out', () => {
    expect(valueOf(s.record(s.number().optional()), { a: undefined, b: 1 })).toEqual({ b: 1 });
  });
});

describe('@tupik/schema/builders: union', () => {
  it('takes the first option that accepts the value', () => {
    const schema = s.union([s.number(), s.string({ min: 2 }), s.object({ id: s.number() })]);
    expect(valueOf(schema, 1)).toBe(1);
    expect(valueOf(schema, 'ab')).toBe('ab');
    expect(valueOf(schema, { id: 1, extra: true })).toEqual({ id: 1 });
    expect(issuesOf(schema, 'a')).toEqual([': matches none of the allowed types']);
    expect(issuesOf(s.object({ id: schema }), { id: true })).toEqual(['id: matches none of the allowed types']);
    expect(schema.options).toHaveLength(3);
  });

  it('makes an object key optional when one option is', () => {
    const schema = s.object({ id: s.union([s.number(), s.string().optional()]) });
    expect(valueOf(schema, {})).toEqual({});
    expect(schema['~standard'].jsonSchema.output()['required']).toEqual([]);
  });
});

describe('@tupik/schema/builders: object', () => {
  const User = s.object({ name: s.string(), age: s.number().optional() });

  it('validates every field and collects every issue', () => {
    expect(valueOf(User, { name: 'Ana', age: 3 })).toEqual({ name: 'Ana', age: 3 });
    expect(issuesOf(User, { age: 'x' })).toEqual(['name: must be a string', 'age: must be a number']);
    for (const bad of [null, [], 'x', undefined]) expect(issuesOf(User, bad)).toEqual([': must be an object']);
  });

  it('drops undeclared keys and leaves a missing optional key out', () => {
    const output = valueOf(User, { name: 'Ana', admin: true });
    expect(output).toEqual({ name: 'Ana' });
    expect(Object.keys(output as object)).toEqual(['name']);
  });

  it('reads own keys only', () => {
    const schema = s.object({ constructor: s.string().optional(), toString: s.string().optional() });
    expect(valueOf(schema, {})).toEqual({});
    expect(issuesOf(s.object({ constructor: s.string() }), {})).toEqual(['constructor: must be a string']);
  });

  it('keeps a field named __proto__ as a key', () => {
    const schema = s.object({ ['__proto__']: s.string() });
    const output = valueOf(schema, JSON.parse('{"__proto__": "x"}')) as object;
    expect(Object.getPrototypeOf(output)).toBe(Object.prototype);
    expect(Object.hasOwn(output, '__proto__')).toBe(true);
  });

  it('runs the check option with the whole output', () => {
    const schema = s.object(
      { password: s.string(), confirm: s.string() },
      { check: (value) => (value.password === value.confirm ? undefined : 'passwords do not match') },
    );
    expect(valueOf(schema, { password: 'a', confirm: 'a' })).toEqual({ password: 'a', confirm: 'a' });
    expect(issuesOf(schema, { password: 'a', confirm: 'b' })).toEqual([': passwords do not match']);
    expect(issuesOf(schema, { password: 'a' })).toEqual(['confirm: must be a string']);
  });

  it('extends by spreading entries', () => {
    const Full = s.object({ ...User.entries, html: s.string() });
    expect(valueOf(Full, { name: 'Ana', html: '<p>' })).toEqual({ name: 'Ana', html: '<p>' });
    expect(issuesOf(Full, { name: 'Ana' })).toEqual(['html: must be a string']);
    expectTypeOf<s.Infer<typeof Full>>().toEqualTypeOf<{ name: string; html: string; age?: number | undefined }>();
  });
});

describe('@tupik/schema/builders: modifiers', () => {
  it('optional accepts undefined, not null', () => {
    const schema = s.string().optional();
    expect(valueOf(schema, undefined)).toBeUndefined();
    expect(valueOf(schema, 'a')).toBe('a');
    expect(issuesOf(schema, null)).toEqual([': must be a string']);
    expect(schema.wrapped.kind).toBe('string');
  });

  it('a wrapper carries wrapped and none of the structure of the node it wraps', () => {
    const list = s.array(s.string());
    const wrapper = list.optional().nullable().default(null);
    expect(Object.keys(wrapper).sort()).toEqual(['json', 'kind', 'run', 'wrapped', '~standard']);
    expect(wrapper.wrapped.wrapped.wrapped).toBe(list);
    // A copy of the same kind (check, secret, pii) keeps it.
    expect(s.object({ a: s.string() }).secret().entries.a.kind).toBe('string');
    expect(schemaDataClasses(s.object({ tags: s.array(s.object({ label: s.string().pii() })).optional() }))).toEqual({ pii: ['tags.label'] });
  });

  it('nullable accepts null, not undefined', () => {
    const schema = s.string().nullable();
    expect(valueOf(schema, null)).toBeNull();
    expect(issuesOf(schema, undefined)).toEqual([': must be a string']);
    expect(valueOf(s.string().optional().nullable(), undefined)).toBeUndefined();
    expect(valueOf(s.object({ a: s.string().optional().nullable() }), {})).toEqual({});
  });

  it('default replaces undefined only, with a fresh copy of an object', () => {
    const tags = s.array(s.string()).default([]);
    const first = valueOf(tags, undefined) as string[];
    first.push('x');
    expect(valueOf(tags, undefined)).toEqual([]);
    expect(valueOf(tags, ['a'])).toEqual(['a']);
    expect(issuesOf(tags, null)).toEqual([': must be a list']);
    expect(valueOf(s.string().default('x'), '')).toBe('');
    expect(valueOf(s.string().nullable().default(null), undefined)).toBeNull();
    expect(valueOf(s.object({ draft: s.boolean().default(false) }), {})).toEqual({ draft: false });
  });

  it('check adds a test and leaves the original node alone', () => {
    const base = s.string();
    const slug = base.check((value) => (value.includes(' ') ? 'must not contain spaces' : undefined));
    expect(issuesOf(slug, 'a b')).toEqual([': must not contain spaces']);
    expect(valueOf(base, 'a b')).toBe('a b');
    expect(issuesOf(slug, 1)).toEqual([': must be a string']);
    expect(issuesOf(s.object({ slug }), { slug: 'a b' })).toEqual(['slug: must not contain spaces']);
  });

  it('secret and pii mark a copy, as classify does', () => {
    const base = s.string();
    const User = s.object({
      email: s.string({ format: 'email' }).pii(),
      passwordHash: base.secret(),
      note: s.string().optional().secret(),
      name: base,
    });
    expect(schemaDataClasses(User)).toEqual({ pii: ['email'], secret: ['passwordHash', 'note'] });
    expect(schemaDataClasses(base)).toEqual({});
    expect(valueOf(User, { email: 'a@b.co', passwordHash: 'h', name: 'Ana' })).toEqual({ email: 'a@b.co', passwordHash: 'h', name: 'Ana' });
  });
});

describe('@tupik/schema/builders: JSON Schema', () => {
  it('describes every constructor', () => {
    const json = (schema: s.Schema<unknown, unknown>): s.JsonSchema => schema['~standard'].jsonSchema.output();
    expect(json(s.string())).toEqual({ type: 'string' });
    expect(json(s.string({ min: 1, max: 9, pattern: /^a/, format: 'email' }))).toEqual({
      type: 'string',
      minLength: 1,
      maxLength: 9,
      pattern: '^a',
      format: 'email',
    });
    expect(json(s.string({ format: 'url' }))).toEqual({ type: 'string', format: 'uri' });
    expect(json(s.number({ min: 0, max: 5 }))).toEqual({ type: 'number', minimum: 0, maximum: 5 });
    expect(json(s.number({ int: true }))).toEqual({ type: 'integer' });
    expect(json(s.boolean())).toEqual({ type: 'boolean' });
    expect(json(s.enum(['a', 'b']))).toEqual({ enum: ['a', 'b'] });
    expect(json(s.literal('a'))).toEqual({ const: 'a' });
    expect(json(s.array(s.string(), { min: 1, max: 2 }))).toEqual({ type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 2 });
    expect(json(s.record(s.number()))).toEqual({ type: 'object', additionalProperties: { type: 'number' } });
    expect(json(s.union([s.string(), s.number()]))).toEqual({ anyOf: [{ type: 'string' }, { type: 'number' }] });
    expect(json(s.string().nullable())).toEqual({ anyOf: [{ type: 'string' }, { type: 'null' }] });
    expect(json(s.string().optional())).toEqual({ type: 'string' });
    expect(json(s.string().default('x'))).toEqual({ type: 'string', default: 'x' });
  });

  it('describes a closed object, a default being required on output only', () => {
    const schema = s.object({
      title: s.string(),
      order: s.number().optional(),
      draft: s.boolean().default(false),
      remember: s.boolean({ coerce: true }),
    });
    expect(schema['~standard'].jsonSchema.output()).toEqual({
      type: 'object',
      properties: {
        title: { type: 'string' },
        order: { type: 'number' },
        draft: { type: 'boolean', default: false },
        remember: { type: 'boolean' },
      },
      required: ['title', 'draft', 'remember'],
      additionalProperties: false,
    });
    expect(schema['~standard'].jsonSchema.input()['required']).toEqual(['title']);
  });
});

describe('@tupik/schema/builders: fields of another library', () => {
  const Post = s.object({
    title: s.string(),
    slug: z.string().transform((value) => value.toLowerCase()),
    meta: z.object({ views: z.number() }).optional(),
  });

  it('runs a zod field with a transform and prefixes its issue paths', () => {
    expect(valueOf(Post, { title: 'A', slug: 'HELLO' })).toEqual({ title: 'A', slug: 'hello' });
    expect(issuesOf(Post, { title: 'A', slug: 'x', meta: { views: 'many' } })).toEqual([expect.stringMatching(/^meta\.views: /)]);
    expect(issuesOf(Post, { title: 1, slug: 2 })).toEqual(['title: must be a string', expect.stringMatching(/^slug: /)]);
  });

  it('infers the output of the foreign field', () => {
    expectTypeOf<s.Infer<typeof Post>>().toEqualTypeOf<{ title: string; slug: string; meta?: { views: number } | undefined }>();
  });

  it('takes its JSON Schema, and never lists it as required', () => {
    const json = Post['~standard'].jsonSchema.output();
    expect(json['required']).toEqual(['title']);
    const properties = json['properties'] as Record<string, unknown>;
    expect(properties['meta']).toMatchObject({ type: 'object', properties: { views: { type: 'number' } } });
    // A transform has no JSON Schema (zod throws): the field is described as any value.
    expect(properties['slug']).toEqual({});
  });

  it('describes a schema with no JSON Schema as any value, or by the jsonSchema it carries', () => {
    const bare: StandardSchemaV1<unknown, number> = { '~standard': { version: 1, vendor: 'x', validate: (value) => ({ value: Number(value) }) } };
    const carrying = { ...bare, jsonSchema: { type: 'integer' } };
    const schema = s.object({ a: bare, b: carrying, c: s.array(bare), d: s.union([bare]) });
    expect(schema['~standard'].jsonSchema.output()['properties']).toEqual({
      a: {},
      b: { type: 'integer' },
      c: { type: 'array', items: {} },
      d: { anyOf: [{}] },
    });
    expect(valueOf(schema, { a: '1', b: '2', c: ['3'], d: '4' })).toEqual({ a: 1, b: 2, c: [3], d: 4 });
  });

  it('throws on a field that validates asynchronously, in a list too', () => {
    const slow: StandardSchemaV1 = { '~standard': { version: 1, vendor: 'x', validate: async (value) => ({ value }) } };
    const failing: StandardSchemaV1 = { '~standard': { version: 1, vendor: 'x', validate: () => Promise.reject(new Error('boom')) } };
    expect(() => run(s.object({ a: s.object({ b: slow }) }), { a: { b: 1 } })).toThrow(
      '@tupik/schema/builders: the schema at "a.b" is asynchronous: builders only run synchronous schemas',
    );
    expect(() => run(s.array(failing), [1])).toThrow('is asynchronous');
  });
});

describe('@tupik/schema/builders: core data classes and stripping', () => {
  const Address = s.object({ city: s.string(), zip: s.string() });
  const User = s.object({
    id: s.number(),
    email: s.string({ format: 'email' }),
    passwordHash: s.string().secret(),
    addresses: s.array(Address).default([]),
    settings: s.record(s.object({ token: s.string() })),
    nickname: s.string().optional(),
  });

  it('lets classify reach fields through entries, item, value and wrapped', () => {
    classify(User, { email: 'pii', 'addresses.zip': 'pii', 'settings.*.token': 'secret', nickname: 'pii' });
    expect(schemaDataClasses(User)).toEqual({
      pii: ['email', 'addresses.zip', 'nickname'],
      secret: ['passwordHash', 'settings.*.token'],
    });
  });

  it('gives the response shaper its field list and secrets with no converter', () => {
    const shape = compileResponseShaper({ 200: User }, { mode: 'strip', converter: undefined, dev: false, label: 'GET /user' });
    expect(shape).toBeDefined();
    const warn = console.warn;
    const warnings: unknown[] = [];
    console.warn = (message: unknown) => void warnings.push(message);
    try {
      const sent = shape?.(
        {
          id: 1,
          email: 'a@b.co',
          passwordHash: 'h',
          isAdmin: true,
          addresses: [{ city: 'X', zip: '1', lat: 2 }],
          settings: { web: { token: 't', theme: 'dark' } },
        },
        200,
      );
      expect(sent).toEqual({ id: 1, email: 'a@b.co', addresses: [{ city: 'X', zip: '1' }], settings: { web: { theme: 'dark' } } });
    } finally {
      console.warn = warn;
    }
    expect(warnings).toHaveLength(2);
  });
});

describe('@tupik/schema/builders: types', () => {
  it('infers output and input', () => {
    const Post = s.object({
      title: s.string(),
      status: s.enum(['draft', 'published']),
      kind: s.literal('post'),
      tags: s.array(s.string()).default([]),
      order: s.number({ int: true }).optional(),
      cover: s.string().nullable(),
      scores: s.record(s.number()),
      id: s.union([s.string(), s.number()]),
      remember: s.boolean({ coerce: true }),
      count: s.number({ coerce: true }),
    });
    type Post = s.Infer<typeof Post>;
    expectTypeOf<Post>().toEqualTypeOf<{
      title: string;
      status: 'draft' | 'published';
      kind: 'post';
      tags: string[];
      cover: string | null;
      scores: Record<string, number>;
      id: string | number;
      remember: boolean;
      count: number;
      order?: number | undefined;
    }>();
    expectTypeOf<InferSchemaOutput<typeof Post>>().toEqualTypeOf<Post>();
    expectTypeOf<s.InferInput<typeof Post>>().toEqualTypeOf<{
      title: string;
      status: 'draft' | 'published';
      kind: 'post';
      cover: string | null;
      scores: Record<string, number>;
      id: string | number;
      count: string | number;
      tags?: string[] | undefined;
      order?: number | undefined;
      remember?: string | boolean | undefined;
    }>();
    expectTypeOf<s.InferInput<StandardSchemaV1>>().toEqualTypeOf<unknown>();
  });

  it('keeps the node type through secret, pii and check', () => {
    const schema = s.object({ a: s.string() }).secret().pii().check(() => undefined);
    expectTypeOf(schema.entries.a).toEqualTypeOf<s.Schema<string>>();
    expectTypeOf(s.array(s.number()).item).toEqualTypeOf<s.Schema<number>>();
    // @ts-expect-error a default must be of the output type
    s.number().default('x');
    // @ts-expect-error a field must be a schema
    expect(s.object({ a: 'string' as const }).kind).toBe('object');
  });

  it('is a StandardSchemaV1 for the engine', () => {
    const accept = <T extends StandardSchemaV1>(schema: T): T => schema;
    expect(accept(s.object({ a: s.string() })).kind).toBe('object');
  });
});

describe('@tupik/schema/builders: hostile input', () => {
  it('stops collecting at 100 issues', () => {
    const bad = Array.from({ length: 200_000 }, () => 'x');
    expect(run(s.array(s.number()), bad).issues).toHaveLength(100);
    expect(run(s.record(s.number()), Object.fromEntries(bad.map((value, index) => [`k${index}`, value]))).issues).toHaveLength(100);
    expect(run(s.array(s.object({ a: s.number(), b: s.number(), c: s.number() })), bad.map(() => ({}))).issues).toHaveLength(100);
    expect(run(s.array(z.object({ a: z.number(), b: z.number(), c: z.number() })), bad.slice(0, 500).map(() => ({}))).issues).toHaveLength(100);
  });

  it('validates a huge valid input in linear time', () => {
    const schema = s.array(s.object({ id: s.number(), tags: s.array(s.string()) }));
    const build = (size: number): unknown[] => Array.from({ length: size }, (_, id) => ({ id, tags: ['a', 'b'], ignored: 'x'.repeat(8) }));
    const time = (input: unknown[]): number => {
      const started = performance.now();
      expect(run(schema, input).issues).toBeUndefined();
      return performance.now() - started;
    };
    const small = build(20_000);
    const large = build(200_000);
    time(small);
    const base = Math.max(time(small), 1);
    // 10 times the input: quadratic work would be about 100 times slower.
    expect(time(large)).toBeLessThan(base * 40);
  });

  it('does not walk the undeclared keys of a giant object', () => {
    const giant: Record<string, unknown> = { name: 'Ana' };
    for (let index = 0; index < 200_000; index++) giant[`k${index}`] = index;
    expect(valueOf(s.object({ name: s.string() }), giant)).toEqual({ name: 'Ana' });
  });

  it('refuses a deeply nested value at the first level the schema does not declare', () => {
    let deep: unknown = 'leaf';
    for (let index = 0; index < 100_000; index++) deep = { next: deep };
    const schema = s.object({ next: s.object({ next: s.string() }) });
    expect(issuesOf(schema, deep)).toEqual(['next.next: must be a string']);
    let list: unknown = [];
    for (let index = 0; index < 100_000; index++) list = [list];
    expect(issuesOf(s.array(s.array(s.number())), list)).toEqual(['0.0: must be a number']);
  });

  it('reports long paths without sharing the path array between issues', () => {
    const schema = s.object({ a: s.array(s.object({ b: s.number() })) });
    const result = run(schema, { a: [{ b: 'x' }, { b: 'y' }] });
    expect(result.issues?.map((issue) => issue.path)).toEqual([
      ['a', 0, 'b'],
      ['a', 1, 'b'],
    ]);
  });
});
