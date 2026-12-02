import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { classify } from '../data-classes.js';
import { withTags } from '../meta.js';
import { createModule } from '../module.js';
import type { StandardSchemaV1 } from '../types.js';

function withJsonSchema(jsonSchema: Record<string, unknown>): StandardSchemaV1 {
  return Object.assign(
    { '~standard': { version: 1 as const, vendor: 'test', validate: (value: unknown) => ({ value }) } },
    { jsonSchema },
  );
}

async function shaped(schema: StandardSchemaV1, value: unknown, options: Parameters<typeof createApp>[0] = {}): Promise<unknown> {
  const app = createApp(options).register(
    createModule().get('/', { access: 'public', schema: { response: { 200: schema } }, handler: () => value as object }),
  );
  return (await app.fetch(new Request('http://localhost/'))).json();
}

type Declare = { get: (path: string, options: object) => unknown };

describe('JSON Schema field trees', () => {
  it('follows $ref, anyOf (nullable) and keeps open objects whole', async () => {
    const schema = withJsonSchema({
      $defs: { Address: { type: 'object', properties: { city: { type: 'string' } } } },
      type: 'object',
      properties: {
        address: { anyOf: [{ $ref: '#/$defs/Address' }, { type: 'null' }] },
        meta: { type: 'object', properties: { a: {} }, additionalProperties: true },
        when: { type: 'string' },
      },
    });
    await expect(
      shaped(schema, { address: { city: 'C', zip: '1' }, meta: { a: 1, b: 2 }, when: new Date(0), extra: 1 }),
    ).resolves.toEqual({ address: { city: 'C' }, meta: { a: 1, b: 2 }, when: '1970-01-01T00:00:00.000Z' });
  });

  it('merges allOf branches and strips arrays of objects at the top level', async () => {
    const schema = withJsonSchema({
      type: 'array',
      items: { allOf: [{ properties: { a: {} } }, { properties: { b: {} } }] },
    });
    await expect(shaped(schema, [{ a: 1, b: 2, c: 3 }])).resolves.toEqual([{ a: 1, b: 2 }]);
  });

  it('keeps the value for a scalar-only union or an unresolvable $ref', async () => {
    await expect(shaped(withJsonSchema({ anyOf: [{ type: 'string' }, { type: 'null' }] }), { x: 1 })).resolves.toEqual({ x: 1 });
    await expect(shaped(withJsonSchema({ $ref: 'https://example.test/s' }), { x: 1 })).resolves.toEqual({ x: 1 });
  });

  it('reads Standard JSON Schema (~standard.jsonSchema.output)', async () => {
    const schema = {
      '~standard': {
        version: 1 as const,
        vendor: 'test',
        validate: (value: unknown) => ({ value }),
        jsonSchema: { output: () => ({ type: 'object', properties: { id: {} } }) },
      },
    };
    await expect(shaped(schema, { id: 1, secret: 2 })).resolves.toEqual({ id: 1 });
  });

  it('explains a failing schemaConverter at register time', () => {
    const plain: StandardSchemaV1 = { '~standard': { version: 1, vendor: 'zod', validate: (value) => ({ value }) } };
    const module = createModule().get('/', { access: 'public', schema: { response: { 200: plain } }, handler: () => ({}) });
    const app = createApp({ schemaConverter: () => { throw new Error('transforms are not representable'); } });
    expect(() => app.register(module)).toThrow(
      'GET /: could not convert the 200 response schema to JSON Schema (transforms are not representable)',
    );
    expect(app.routes).toHaveLength(0);
  });

  it("explains an asynchronous schema with response: 'validate'", async () => {
    const asyncSchema: StandardSchemaV1 = { '~standard': { version: 1, vendor: 'test', validate: async (value) => ({ value }) } };
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = createApp({ response: 'validate', exposeErrors: true }).register(
      createModule().get('/', { access: 'public', schema: { response: { 200: asyncSchema } }, handler: () => ({}) }),
    );
    const response = await app.fetch(new Request('http://localhost/'));
    expect(await response.text()).toContain('validates asynchronously');
    error.mockRestore();
  });

  it('nested explicit fields keep a whole parent when listed alone', async () => {
    const schema = classify(withJsonSchema({}) as StandardSchemaV1<unknown, { a: { b: number; c: number }; d: number }>, {}, {
      fields: ['a', 'a.b', 'd'],
    });
    await expect(shaped(schema, { a: { b: 1, c: 2 }, b: 5, d: 3, e: 4 })).resolves.toEqual({ a: { b: 1, c: 2 }, d: 3 });
  });
});

describe('access configuration errors', () => {
  it.each([
    [{ auth: 'maybe' }, "access.auth must be 'required' or 'optional'"],
    [{ ownerMismatch: 500, owner: () => 1 }, 'access.ownerMismatch must be 403 or 404'],
    [{ check: 'admin' }, 'access.check must be a function'],
  ])('rejects %j', (access, message) => {
    const module = createModule() as unknown as Declare;
    expect(() => module.get('/', { access, handler: () => 'x' })).toThrow(message);
  });

  it('validates the module default where it is set', () => {
    expect(() => createModule('/m', { access: 'nobody' as 'public' })).toThrow('module /m has an unknown access rule');
  });

  it('explains a missing principal id for owner rules', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = createApp({ authenticate: () => ({ name: 'no id' }), exposeErrors: true }).register(
      createModule().get('/', { access: { owner: () => 'x' }, handler: () => 'x' }),
    );
    const response = await app.fetch(new Request('http://localhost/'));
    expect(response.status).toBe(500);
    expect(await response.text()).toContain('access.owner needs the principal id');
    error.mockRestore();
  });

  it('uses a primitive principal as its own id', async () => {
    const app = createApp({ authenticate: () => 'ana' }).register(
      createModule().get('/', { access: { owner: () => 'ana' }, handler: () => 'mine' }),
    );
    expect(await (await app.fetch(new Request('http://localhost/'))).text()).toBe('mine');
  });
});

describe('withTags', () => {
  it('adds to tags a middleware already carries', () => {
    const middleware = withTags(withTags(async (_ctx, next) => next(), 'a'), 'b');
    expect(middleware.meta?.tags).toEqual(['a', 'b']);
  });
});
