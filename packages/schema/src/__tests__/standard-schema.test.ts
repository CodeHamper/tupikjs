import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { StandardSchemaV1 } from '@tupik/core';
import { isStandardSchema, validateSchema } from '../standard-schema.js';

type Validate<T> = StandardSchemaV1<unknown, T>['~standard']['validate'];

function fakeSchema<T>(validate: Validate<T>): StandardSchemaV1<unknown, T> {
  return {
    '~standard': {
      version: 1,
      vendor: 'test',
      validate,
    },
  };
}

describe('isStandardSchema', () => {
  it('accepts a minimal Standard Schema v1 object', () => {
    expect(isStandardSchema(fakeSchema(() => ({ value: 1 })))).toBe(true);
  });

  it('rejects null, primitives and plain objects', () => {
    expect(isStandardSchema(null)).toBe(false);
    expect(isStandardSchema(undefined)).toBe(false);
    expect(isStandardSchema('schema')).toBe(false);
    expect(isStandardSchema({})).toBe(false);
  });

  it('rejects a different standard version', () => {
    const candidate = {
      '~standard': { version: 2, vendor: 'test', validate: () => ({ value: 1 }) },
    };
    expect(isStandardSchema(candidate)).toBe(false);
  });

  it('rejects a missing validate function', () => {
    const candidate = { '~standard': { version: 1, vendor: 'test' } };
    expect(isStandardSchema(candidate)).toBe(false);
  });
});

describe('validateSchema', () => {
  it('returns the parsed value from a synchronous validator', async () => {
    const schema = fakeSchema<number>(() => ({ value: 42 }));
    await expect(validateSchema(schema, 'ignored')).resolves.toEqual({ success: true, value: 42 });
  });

  it('awaits an asynchronous validator', async () => {
    const schema = fakeSchema<string>(async () => ({ value: 'ok' }));
    await expect(validateSchema(schema, null)).resolves.toEqual({ success: true, value: 'ok' });
  });

  it('maps issue paths to JSON Pointers', async () => {
    const schema = fakeSchema(() => ({ issues: [{ message: 'Required', path: ['email'] }] }));
    const result = await validateSchema(schema, {});
    expect(result).toEqual({
      success: false,
      issues: [{ pointer: '/email', message: 'Required' }],
    });
  });

  it('unwraps key objects in issue paths', async () => {
    const schema = fakeSchema(() => ({
      issues: [{ message: 'Required', path: [{ key: 'user' }, 'email'] }],
    }));
    const result = await validateSchema(schema, {});
    expect(result.success).toBe(false);
    if (!result.success) expect(result.issues[0]?.pointer).toBe('/user/email');
  });

  it('escapes JSON Pointer tokens', async () => {
    const schema = fakeSchema(() => ({
      issues: [{ message: 'Bad', path: ['a/b', 'c~d'] }],
    }));
    const result = await validateSchema(schema, {});
    if (!result.success) expect(result.issues[0]?.pointer).toBe('/a~1b/c~0d');
  });

  it('renders numeric path segments', async () => {
    const schema = fakeSchema(() => ({
      issues: [{ message: 'Bad', path: ['items', 0, 'name'] }],
    }));
    const result = await validateSchema(schema, {});
    if (!result.success) expect(result.issues[0]?.pointer).toBe('/items/0/name');
  });

  it('uses an empty pointer for a root issue', async () => {
    const schema = fakeSchema(() => ({ issues: [{ message: 'Bad' }] }));
    const result = await validateSchema(schema, null);
    if (!result.success) expect(result.issues[0]?.pointer).toBe('');
  });

  it('prefixes issue pointers with the given base', async () => {
    const schema = fakeSchema(() => ({ issues: [{ message: 'Bad', path: ['email'] }] }));
    const result = await validateSchema(schema, {}, { pointer: '/body' });
    if (!result.success) expect(result.issues[0]?.pointer).toBe('/body/email');
  });

  it('returns the base pointer when the issue has no path', async () => {
    const schema = fakeSchema(() => ({ issues: [{ message: 'Bad' }] }));
    const result = await validateSchema(schema, {}, { pointer: '/body' });
    if (!result.success) expect(result.issues[0]?.pointer).toBe('/body');
  });

  it('normalizes a trailing slash in the base pointer', async () => {
    const schema = fakeSchema(() => ({ issues: [{ message: 'Bad', path: ['email'] }] }));
    const result = await validateSchema(schema, {}, { pointer: '/body/' });
    if (!result.success) expect(result.issues[0]?.pointer).toBe('/body/email');
  });

  it('preserves the order of multiple issues', async () => {
    const schema = fakeSchema(() => ({
      issues: [
        { message: 'First', path: ['a'] },
        { message: 'Second', path: ['b'] },
      ],
    }));
    const result = await validateSchema(schema, {});
    if (!result.success) expect(result.issues.map((issue) => issue.message)).toEqual(['First', 'Second']);
  });

  it('propagates errors thrown by the validator', async () => {
    const schema = fakeSchema(() => {
      throw new Error('boom');
    });
    await expect(validateSchema(schema, null)).rejects.toThrow('boom');
  });

  it('accepts a real Zod schema', async () => {
    const schema = z.object({ email: z.string().email() });
    await expect(validateSchema(schema, { email: 'ada@example.com' })).resolves.toEqual({
      success: true,
      value: { email: 'ada@example.com' },
    });
  });

  it('reports Zod failures with a pointer', async () => {
    const schema = z.object({ email: z.string().email() });
    const result = await validateSchema(schema, { email: 'not-an-email' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.issues[0]?.pointer).toBe('/email');
      expect(result.issues[0]?.message).toBeTruthy();
    }
  });

  it('returns the transformed output of a Zod schema', async () => {
    const schema = z.object({ age: z.coerce.number() });
    const result = await validateSchema(schema, { age: '42' });
    expect(result).toEqual({ success: true, value: { age: 42 } });
  });
});
