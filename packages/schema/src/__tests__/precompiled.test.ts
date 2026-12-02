import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { fromAjv, fromTypeBox, fromTypia, validateSchema } from '../index.js';

interface Item {
  name: string;
  tags: string[];
}

const isItem = (value: unknown): value is Item =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { name?: unknown }).name === 'string' &&
  Array.isArray((value as { tags?: unknown }).tags);

/** Shape of an Ajv (standalone) `ValidateFunction`: boolean result, errors on the function. */
function ajvLike(): ((data: unknown) => data is Item) & { errors?: { instancePath: string; message?: string }[] | null } {
  const validate = Object.assign(
    (data: unknown): data is Item => {
      validate.errors = isItem(data) ? null : [{ instancePath: '/tags/0', message: 'must be string' }, { instancePath: '/a~1b~0c' }];
      return validate.errors === null;
    },
    { errors: null as { instancePath: string; message?: string }[] | null },
  );
  return validate;
}

/** Shape of TypeBox `TypeCompiler.Compile(schema)`. */
const typeBoxLike = {
  Check: (value: unknown): value is Item => isItem(value),
  *Errors(_value: unknown): Iterable<{ path: string; message: string }> {
    yield { path: '/name', message: 'Expected string' };
  },
};

/** Shape of `typia.createValidate<Item>()`. */
const typiaLike = (input: unknown) =>
  isItem(input)
    ? ({ success: true, data: input } as const)
    : ({
        success: false,
        errors: [
          { path: '$input.tags[1]', expected: 'string', value: 2 },
          { path: '$input["odd key"].x', expected: 'number', value: null },
        ],
      } as const);

describe('precompiled validators as Standard Schema', () => {
  it('answer synchronously (no promise)', () => {
    for (const schema of [fromAjv(ajvLike()), fromTypeBox(typeBoxLike), fromTypia(typiaLike)]) {
      const result = schema['~standard'].validate({ name: 'a', tags: [] });
      expect(result).not.toBeInstanceOf(Promise);
      expect(result).toEqual({ value: { name: 'a', tags: [] } });
    }
  });

  it('maps Ajv errors (instancePath JSON pointers) to issues', async () => {
    expect(await validateSchema(fromAjv(ajvLike()), {}, { pointer: '/body' })).toEqual({
      success: false,
      issues: [
        { pointer: '/body/tags/0', message: 'must be string' },
        { pointer: '/body/a~1b~0c', message: 'is invalid' },
      ],
    });
  });

  it('maps TypeBox errors to issues', async () => {
    expect(await validateSchema(fromTypeBox(typeBoxLike), {})).toEqual({
      success: false,
      issues: [{ pointer: '/name', message: 'Expected string' }],
    });
  });

  it('maps typia paths ($input.a[0]["k"]) to issues', async () => {
    expect(await validateSchema(fromTypia(typiaLike), {})).toEqual({
      success: false,
      issues: [
        { pointer: '/tags/1', message: 'expected string' },
        { pointer: '/odd key/x', message: 'expected number' },
      ],
    });
  });

  it('validates a route body with no await in the engine', async () => {
    const app = createApp().register(
      createModule()
        .access('public')
        .post('/items', { schema: { body: fromAjv(ajvLike()) }, handler: (ctx) => ctx.json({ name: ctx.body.name }) }),
    );
    const post = (body: unknown) =>
      app.fetch(new Request('http://localhost/items', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }));
    expect(await (await post({ name: 'x', tags: [] })).json()).toEqual({ name: 'x' });
    const bad = await post({ name: 1 });
    expect(bad.status).toBe(400);
    expect(await bad.json()).toMatchObject({ errors: [{ pointer: '/body/tags/0' }, { pointer: '/body/a~1b~0c' }] });
  });
});
