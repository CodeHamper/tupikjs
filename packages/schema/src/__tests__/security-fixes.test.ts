import { describe, expect, it } from 'vitest';
import type { StandardSchemaV1 } from '@tupik/core';
import { compileSerializer } from '../compiler.js';
import { fromAjv } from '../precompiled.js';
import { validateSchema } from '../standard-schema.js';
import { problemResponse, toProblemDetails, validateRoute } from '../validator.js';

function emptyIssuesSchema(): StandardSchemaV1<unknown, unknown> {
  return { '~standard': { version: 1, vendor: 'test', validate: () => ({ issues: [] }) } };
}

describe('a failure with an empty issues array', () => {
  it('is reported as a failure by validateSchema', async () => {
    expect(await validateSchema(emptyIssuesSchema(), 1, { pointer: '/body' })).toEqual({
      success: false,
      issues: [{ pointer: '/body', message: 'is invalid' }],
    });
  });

  it('does not let validateRoute pass the raw value through', async () => {
    const result = await validateRoute({ body: emptyIssuesSchema() }, { body: { admin: true } });
    expect(result.success).toBe(false);
  });
});

describe('fromAjv with an async validator', () => {
  it('rejects a validator that returns a promise instead of accepting the value', () => {
    const asyncValidate = Object.assign(() => Promise.resolve(false), { errors: null });
    const schema = fromAjv(asyncValidate as unknown as Parameters<typeof fromAjv>[0]);
    expect(() => schema['~standard'].validate({ evil: 1 })).toThrow(/async Ajv/);
  });

  it('treats any result other than true as a failure', () => {
    const truthy = Object.assign(() => 1, { errors: null });
    const schema = fromAjv(truthy as unknown as Parameters<typeof fromAjv>[0]);
    expect(schema['~standard'].validate({})).toEqual({ issues: [{ message: 'is invalid' }] });
  });
});

describe('compiled serializer matches JSON.stringify', () => {
  class Money {
    constructor(readonly id: number) {}
    toJSON() {
      return { id: 99 };
    }
  }

  it('honors toJSON on object and array values', () => {
    const object = compileSerializer({ type: 'object', properties: { id: { type: 'number' } } });
    const array = compileSerializer({ type: 'array', items: { type: 'number' } });
    const listLike = { toJSON: () => [7] };
    expect(object(new Money(1))).toBe(JSON.stringify(new Money(1)));
    expect(array(listLike)).toBe(JSON.stringify(listLike));
  });

  it('reads only own enumerable properties', () => {
    const serialize = compileSerializer({
      type: 'object',
      properties: { id: { type: 'number' }, secret: { type: 'string' } },
    });
    const value = Object.assign(Object.create({ secret: 'pw' }) as object, { id: 2 });
    expect(serialize(value)).toBe(JSON.stringify(value));
  });

  it('falls back to the generic encoder on a type mismatch instead of emitting null', () => {
    const nullShape = compileSerializer({ type: 'object', properties: { n: { type: 'null' } } });
    const arrayShape = compileSerializer({ type: 'array', items: { type: 'string' } });
    const objectShape = compileSerializer({ type: 'object', properties: {} });
    expect(nullShape({ n: 5 })).toBe('{"n":5}');
    expect(arrayShape('nope')).toBe('"nope"');
    expect(objectShape([1, 2])).toBe('[1,2]');
  });
});

describe('problem status', () => {
  it('falls back to 400 for a status outside 400-599', () => {
    for (const status of [0, 200, 600, 404.5]) {
      expect(toProblemDetails([], { status }).status).toBe(400);
      expect(problemResponse([], { status }).status).toBe(400);
    }
    expect(problemResponse([], { status: 422 }).status).toBe(422);
  });
});
