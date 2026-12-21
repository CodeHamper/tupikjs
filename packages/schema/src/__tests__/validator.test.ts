import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { RouteSchema, StandardSchemaV1 } from '@tupik/core';
import {
  ValidationError,
  isValidationError,
  parseRoute,
  problemResponse,
  toProblemDetails,
  validateRoute,
} from '../validator.js';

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

const issue = { pointer: '/body/email', message: 'Invalid email' };

describe('validateRoute', () => {
  it('validates every declared input in field order', async () => {
    const calls: string[] = [];
    const route: RouteSchema = {
      body: fakeSchema((value) => {
        calls.push('body');
        return { value };
      }),
      query: fakeSchema((value) => {
        calls.push('query');
        return { value };
      }),
      params: fakeSchema((value) => {
        calls.push('params');
        return { value };
      }),
      headers: fakeSchema((value) => {
        calls.push('headers');
        return { value };
      }),
    };
    const input = {
      body: { name: 'Ada' },
      query: { page: '1' },
      params: { id: '7' },
      headers: { authorization: 'Bearer token' },
    };

    const result = await validateRoute(route, input);

    expect(calls).toEqual(['body', 'query', 'params', 'headers']);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value.body).toEqual(input.body);
      expect(result.value.query).toEqual(input.query);
      expect(result.value.params).toEqual(input.params);
      expect(result.value.headers).toEqual(input.headers);
    }
  });

  it('prefixes body issues with /body', async () => {
    const route: RouteSchema = {
      body: fakeSchema(() => ({ issues: [{ message: 'Required', path: ['email'] }] })),
    };
    const result = await validateRoute(route, {});
    expect(result.success).toBe(false);
    if (!result.success) expect(result.issues[0]?.pointer).toBe('/body/email');
  });

  it('prefixes query issues with /query', async () => {
    const route: RouteSchema = {
      query: fakeSchema(() => ({ issues: [{ message: 'Too small', path: ['page'] }] })),
    };
    const result = await validateRoute(route, {});
    if (!result.success) expect(result.issues[0]?.pointer).toBe('/query/page');
  });

  it('prefixes params issues with /params', async () => {
    const route: RouteSchema = {
      params: fakeSchema(() => ({ issues: [{ message: 'Invalid', path: ['id'] }] })),
    };
    const result = await validateRoute(route, {});
    if (!result.success) expect(result.issues[0]?.pointer).toBe('/params/id');
  });

  it('prefixes headers issues with /headers', async () => {
    const route: RouteSchema = {
      headers: fakeSchema(() => ({ issues: [{ message: 'Missing', path: ['authorization'] }] })),
    };
    const result = await validateRoute(route, {});
    if (!result.success) expect(result.issues[0]?.pointer).toBe('/headers/authorization');
  });

  it('collects issues from multiple fields in field order', async () => {
    const route: RouteSchema = {
      body: fakeSchema(() => ({
        issues: [
          { message: 'Body A', path: ['a'] },
          { message: 'Body B', path: ['b'] },
        ],
      })),
      query: fakeSchema(() => ({ issues: [{ message: 'Query C', path: ['c'] }] })),
    };
    const result = await validateRoute(route, {});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.issues.map((entry) => entry.pointer)).toEqual(['/body/a', '/body/b', '/query/c']);
    }
  });

  it('passes through fields that have no schema', async () => {
    const route: RouteSchema = {
      body: fakeSchema(() => ({ value: { normalized: true } })),
    };
    const input = {
      body: { raw: true },
      query: { page: '2' },
      params: { id: '9' },
      headers: { accept: 'application/json' },
    };
    const result = await validateRoute(route, input);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value.body).toEqual({ normalized: true });
      expect(result.value.query).toEqual(input.query);
      expect(result.value.params).toEqual(input.params);
      expect(result.value.headers).toEqual(input.headers);
    }
  });

  it('returns the transformed output of a schema', async () => {
    const route: RouteSchema = {
      query: z.object({ page: z.coerce.number() }),
    };
    const result = await validateRoute(route, { query: { page: '3' } });
    expect(result.success).toBe(true);
    if (result.success) expect(result.value.query).toEqual({ page: 3 });
  });

  it('returns the input untouched when the schema is undefined', async () => {
    const input = { body: { a: 1 }, query: { b: '2' } };
    const result = await validateRoute(undefined, input);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value.body).toEqual(input.body);
      expect(result.value.query).toEqual(input.query);
    }
  });

  it('ignores the response schema', async () => {
    const route: RouteSchema = {
      response: { 200: fakeSchema(() => ({ issues: [{ message: 'Never runs' }] })) },
    };
    const result = await validateRoute(route, { body: { ok: true } });
    expect(result.success).toBe(true);
  });

  it('validates a missing field as undefined', async () => {
    const route: RouteSchema = {
      body: fakeSchema((value) =>
        value === undefined ? { issues: [{ message: 'Required' }] } : { value },
      ),
    };
    const result = await validateRoute(route, {});
    expect(result.success).toBe(false);
    if (!result.success) expect(result.issues[0]?.pointer).toBe('/body');
  });

  it('accepts valid Zod input across fields', async () => {
    const route: RouteSchema = {
      body: z.object({ email: z.string().email() }),
      query: z.object({ page: z.coerce.number() }),
    };
    const result = await validateRoute(route, {
      body: { email: 'ada@example.com' },
      query: { page: '4' },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value.body).toEqual({ email: 'ada@example.com' });
      expect(result.value.query).toEqual({ page: 4 });
    }
  });

  it('reports Zod failures across fields', async () => {
    const route: RouteSchema = {
      body: z.object({ email: z.string().email() }),
      query: z.object({ page: z.coerce.number().int().positive() }),
    };
    const result = await validateRoute(route, {
      body: { email: 'nope' },
      query: { page: 'zero' },
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.issues.map((entry) => entry.pointer)).toEqual(['/body/email', '/query/page']);
    }
  });
});

describe('parseRoute', () => {
  it('returns the validated value', async () => {
    const route: RouteSchema = { query: z.object({ page: z.coerce.number() }) };
    await expect(parseRoute(route, { query: { page: '5' } })).resolves.toMatchObject({
      query: { page: 5 },
    });
  });

  it('throws a ValidationError with issues and a problem document', async () => {
    const route: RouteSchema = {
      body: z.object({ email: z.string().email() }),
    };
    const error = await parseRoute(route, { body: { email: 'bad' } }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ValidationError);
    if (error instanceof ValidationError) {
      expect(error.name).toBe('ValidationError');
      expect(error.message).toBe('Validation failed with 1 issue.');
      expect(error.issues[0]?.pointer).toBe('/body/email');
      expect(error.problem.status).toBe(400);
      expect(error.problem.errors).toEqual(error.issues);
    }
  });
});

describe('isValidationError', () => {
  it('recognizes a ValidationError', () => {
    expect(isValidationError(new ValidationError([issue]))).toBe(true);
  });

  it('rejects other errors and values', () => {
    expect(isValidationError(new Error('nope'))).toBe(false);
    expect(isValidationError(null)).toBe(false);
    expect(isValidationError({ name: 'ValidationError' })).toBe(false);
  });
});

describe('toProblemDetails', () => {
  it('builds the default validation problem', () => {
    const problem = toProblemDetails([issue]);
    expect(problem).toEqual({
      type: 'https://tupik.org/problems/validation-error',
      title: 'Validation failed',
      status: 400,
      code: 'VALIDATION_ERROR',
      detail: 'The request contains 1 validation issue.',
      errors: [issue],
    });
    expect('instance' in problem).toBe(false);
  });

  it('pluralizes the default detail', () => {
    const problem = toProblemDetails([issue, { pointer: '/query/page', message: 'Too small' }]);
    expect(problem.detail).toBe('The request contains 2 validation issues.');
  });

  it('omits errors and reports zero issues', () => {
    const problem = toProblemDetails([]);
    expect('errors' in problem).toBe(false);
    expect(problem.detail).toBe('The request contains 0 validation issues.');
  });

  it('accepts custom problem members', () => {
    const problem = toProblemDetails([issue], {
      type: 'https://example.com/problems/invalid',
      title: 'Dados invalidos',
      status: 422,
      detail: 'Corrija os campos destacados.',
      instance: '/users',
    });
    expect(problem).toEqual({
      type: 'https://example.com/problems/invalid',
      title: 'Dados invalidos',
      status: 422,
      code: 'VALIDATION_ERROR',
      detail: 'Corrija os campos destacados.',
      instance: '/users',
      errors: [issue],
    });
  });
});

describe('problemResponse', () => {
  it('returns a 400 application/problem+json response', async () => {
    const response = problemResponse([issue]);
    expect(response.status).toBe(400);
    expect(response.headers.get('content-type')).toBe('application/problem+json; charset=utf-8');
    await expect(response.json()).resolves.toEqual(toProblemDetails([issue]));
  });

  it('honors a custom status', () => {
    const response = problemResponse([issue], { status: 422 });
    expect(response.status).toBe(422);
  });

  it('omits errors for an empty issue list', async () => {
    const response = problemResponse([]);
    const body = await response.json();
    expect('errors' in body).toBe(false);
  });
});

describe('validateRoute — header names', () => {
  it('validates a Zod headers schema declared with mixed-case names against lowercase headers', async () => {
    const route: RouteSchema = { headers: z.object({ 'X-Api-Key': z.string() }) };
    const result = await validateRoute(route, { headers: { 'x-api-key': 'k1', accept: '*/*' } });
    expect(result).toEqual({ success: true, value: expect.objectContaining({ headers: { 'X-Api-Key': 'k1' } }) });
  });
});
