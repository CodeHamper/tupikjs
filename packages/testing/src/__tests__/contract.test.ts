import { createApp, createModule } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';
import { describe, expect, it } from 'vitest';
import { createTestApp, expectContract, expectProblem, expectType, expectValid } from '../index.js';
import type { ProblemDetails } from '../index.js';

interface User {
  id: string;
  name: string;
}

type Check = (value: unknown) => StandardSchemaV1.Issue[];

function schema<T>(check: Check, async = false): StandardSchemaV1<unknown, T> {
  const validate = (value: unknown): StandardSchemaV1.Result<T> => {
    const issues = check(value);
    // The checks below only pass values whose shape matches `T`.
    return issues.length === 0 ? { value: value as T } : { issues };
  };
  return {
    '~standard': {
      version: 1,
      vendor: 'test',
      validate: async ? (value) => Promise.resolve(validate(value)) : validate,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const userSchema = schema<User>((value) => {
  if (!isRecord(value)) return [{ message: 'Expected object' }];
  const issues: StandardSchemaV1.Issue[] = [];
  if (typeof value['id'] !== 'string') issues.push({ message: 'Expected string id', path: ['id'] });
  if (typeof value['name'] !== 'string') issues.push({ message: 'Expected string name', path: ['name'] });
  return issues;
});

const createUserSchema = schema<{ name: string }>((value) =>
  isRecord(value) && typeof value['name'] === 'string'
    ? []
    : [{ message: 'name is required', path: ['name'] }],
);

const problemSchema = schema<ProblemDetails>((value) =>
  isRecord(value) && typeof value['type'] === 'string' && typeof value['status'] === 'number'
    ? []
    : [{ message: 'Expected problem details' }],
);

const anything = schema<unknown>(() => []);

function buildApp() {
  const app = createApp();
  app.register(
    createModule('/users').access('public')
      .post('/', {
        schema: { body: createUserSchema, response: { 201: userSchema, 400: problemSchema } },
        handler: (ctx) => ctx.status(201).json({ id: 'u1', name: ctx.body.name }),
      })
      .get('/broken', {
        schema: { response: { 200: userSchema } },
        handler: (ctx) => ctx.json({ id: 42 }),
      })
      .get('/drift', {
        schema: { response: { 200: userSchema, 404: problemSchema } },
        handler: (ctx) => ctx.status(202).json({ queued: true }),
      })
      .delete('/:id', {
        schema: { response: { 204: anything } },
        handler: () => new Response(null, { status: 204 }),
      })
      .get('/:id', {
        schema: { response: { 200: userSchema } },
        handler: (ctx) => ctx.json({ id: ctx.params['id'], name: 'Ada' }),
      })
      .get('/plain/list', { handler: (ctx) => ctx.json([1, 2]) }),
  );
  return app;
}

function problemResponse(status: number, type: string, contentType = 'application/problem+json; charset=utf-8') {
  return new Response(JSON.stringify({ type, title: 'Problem', status }), {
    status,
    headers: { 'content-type': contentType },
  });
}

describe('expectValid', () => {
  it('propagates a validator that throws instead of hiding it', async () => {
    const throwing = {
      '~standard': {
        version: 1 as const,
        vendor: 'test',
        validate: () => {
          throw new Error('validator boom');
        },
      },
    } as unknown as StandardSchemaV1;
    await expect(expectValid(throwing, 1)).rejects.toThrow('validator boom');
  });

  it('resolves for a value accepted by a sync schema', async () => {
    await expect(expectValid(userSchema, { id: '1', name: 'Ada' })).resolves.toBeUndefined();
  });

  it('resolves for a value accepted by an async schema', async () => {
    const asyncSchema = schema<string>((value) => (typeof value === 'string' ? [] : [{ message: 'no' }]), true);
    await expect(expectValid(asyncSchema, 'ok')).resolves.toBeUndefined();
  });

  it('rejects with the label and every issue message', async () => {
    const error = await expectValid(userSchema, {}, 'payload').catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(Error);
    const message = (error as Error).message;
    expect(message).toContain('payload');
    expect(message).toContain('Expected string id');
    expect(message).toContain('Expected string name');
  });

  it('uses "value" as the default label', async () => {
    await expect(expectValid(userSchema, null)).rejects.toThrow(/value/);
  });

  it('includes a JSON pointer for issues with a path', async () => {
    const nested = schema<unknown>(() => [
      { message: 'bad item', path: ['items', 0, { key: 'a/b' }] },
      { message: 'root issue' },
    ]);
    const error = await expectValid(nested, {}).catch((caught: unknown) => caught);
    const message = (error as Error).message;
    expect(message).toContain('/items/0/a~1b');
    expect(message).toContain('bad item');
    expect(message).toContain('root issue');
  });
});

describe('expectProblem', () => {
  it('passes for a problem response and returns the parsed body', async () => {
    const problem = await expectProblem(problemResponse(404, 'https://x/not-found'), {
      status: 404,
      type: 'https://x/not-found',
    });
    expect(problem).toEqual({ type: 'https://x/not-found', title: 'Problem', status: 404 });
  });

  it('passes without expectations', async () => {
    const problem = await expectProblem(problemResponse(409, 'about:blank'));
    expect(problem.status).toBe(409);
  });

  it('throws with the actual status when the status differs', async () => {
    await expect(expectProblem(problemResponse(404, 't'), { status: 400 })).rejects.toThrow(/400.*404|404.*400/);
  });

  it('throws with the actual content-type when it is not problem+json', async () => {
    const response = new Response('{}', { status: 400, headers: { 'content-type': 'application/json' } });
    await expect(expectProblem(response)).rejects.toThrow(/application\/json/);
  });

  it('throws with the actual type when the type differs', async () => {
    await expect(expectProblem(problemResponse(400, 'https://x/a'), { type: 'https://x/b' })).rejects.toThrow(
      /https:\/\/x\/a/,
    );
  });

  it('accepts the InjectResponse of createTestApp', async () => {
    const app = createApp().register(createModule().get('/x', { access: 'public', handler: () => problemResponse(422, 'https://x/invalid') }));
    const response = await createTestApp(app).get('/x');
    expect(await expectProblem(response, { status: 422, type: 'https://x/invalid' })).toMatchObject({ status: 422 });
    await expect(expectProblem(response, { status: 400 })).rejects.toThrow('Expected problem status 400, got 422');
    const plain = await createTestApp(createApp().register(createModule().get('/y', { access: 'public', handler: () => ({}) }))).get('/y');
    await expect(expectProblem(plain)).rejects.toThrow(/application\/json/);
  });
});

describe('expectContract', () => {
  it('validates a 201 body against the declared response schema', async () => {
    const { response, body } = await expectContract(buildApp(), {
      method: 'POST',
      path: '/users',
      request: { body: { name: 'Ada' } },
      expect: { status: 201 },
    });
    expect(response.status).toBe(201);
    expect(body).toEqual({ id: 'u1', name: 'Ada' });
  });

  it('throws when the body violates the declared schema', async () => {
    await expect(expectContract(buildApp(), { method: 'GET', path: '/users/broken' })).rejects.toThrow(
      /response\.body[\s\S]*Expected string id/,
    );
  });

  it('throws naming the status and the declared statuses on drift', async () => {
    const error = await expectContract(buildApp(), { method: 'GET', path: '/users/drift' }).catch(
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(Error);
    const message = (error as Error).message;
    expect(message).toContain('202');
    expect(message).toContain('200');
    expect(message).toContain('404');
  });

  it('skips validation for a 204 empty body', async () => {
    const { response, body } = await expectContract(buildApp(), {
      method: 'DELETE',
      path: '/users/:id',
      expect: { status: 204 },
    });
    expect(response.status).toBe(204);
    expect(body).toBeUndefined();
  });

  it('matches a concrete path against a parametric route', async () => {
    const { body } = await expectContract(buildApp(), { method: 'GET', path: '/users/7' });
    expect(body).toEqual({ id: '7', name: 'Ada' });
    const withQuery = await expectContract(buildApp(), { method: 'GET', path: '/users/:id?verbose=1' });
    expect(withQuery.body).toEqual({ id: 'test-id', name: 'Ada' });
  });

  it('throws for an unknown route', async () => {
    await expect(expectContract(buildApp(), { method: 'PUT', path: '/nope' })).rejects.toThrow(/PUT \/nope/);
  });

  it('forwards the request body and interoperates with expectProblem on 400', async () => {
    const { response, body } = await expectContract(buildApp(), {
      method: 'POST',
      path: '/users',
      request: { body: { nope: true } },
      expect: { status: 400 },
    });
    expect(response.status).toBe(400);
    expect(body).toMatchObject({ status: 400 });
    const problem = await expectProblem(response, {
      status: 400,
      type: 'https://tupik.dev/problems/validation-error',
    });
    expect(problem.errors?.length).toBeGreaterThan(0);
  });

  it('throws when the actual status differs from expect.status', async () => {
    await expect(
      expectContract(buildApp(), { method: 'POST', path: '/users', request: { body: { name: 'A' } }, expect: { status: 400 } }),
    ).rejects.toThrow(/400[\s\S]*201/);
  });

  it('returns the decoded body for routes without response schemas', async () => {
    const { response, body } = await expectContract(buildApp(), { method: 'GET', path: '/users/plain/list' });
    expect(body).toEqual([1, 2]);
    expect(await response.json()).toEqual([1, 2]);
  });
});

describe('expectType', () => {
  it('compiles against the expected type and returns undefined', () => {
    const user: User = { id: '1', name: 'Ada' };
    expect(expectType<User>(user)).toBeUndefined();
    // @ts-expect-error — a number is not a User
    expectType<User>(1);
  });
});

describe('contract helpers — edge cases', () => {
  it('expectProblem reports a missing content-type as (none)', async () => {
    await expect(expectProblem(new Response(null, { status: 500 }))).rejects.toThrow(/\(none\)[\s\S]*500/);
  });

  it('expectProblem rejects a non-JSON body (truncated in the message)', async () => {
    const response = new Response('x'.repeat(300), { headers: { 'content-type': 'application/problem+json' } });
    await expect(expectProblem(response)).rejects.toThrow(/JSON problem body[\s\S]*…/);
  });

  it('expectProblem rejects a JSON body that is not an object', async () => {
    const response = new Response('[1]', { headers: { 'content-type': 'application/problem+json' } });
    await expect(expectProblem(response)).rejects.toThrow(/problem object/);
  });

  it('expectContract lists "none" when the app has no routes', async () => {
    await expect(expectContract(createApp(), { method: 'GET', path: '/' })).rejects.toThrow(/routes: none/);
  });

  it('expectContract forwards headers and query, and matches wildcard routes', async () => {
    const app = createApp();
    app.register(
      createModule('/files').access('public').get('/*', {
        schema: { response: { 200: anything } },
        handler: (ctx) =>
          ctx.json({ q: new URL(ctx.req.url).searchParams.get('q'), h: ctx.req.headers.get('x-h') }),
      }),
    );
    const { body } = await expectContract(app, {
      method: 'GET',
      path: '/files/a/b',
      request: { headers: { 'x-h': 'yes' }, query: { q: '1' } },
    });
    expect(body).toEqual({ q: '1', h: 'yes' });
  });

  it('expectContract rejects a non-JSON body when a schema is declared', async () => {
    const app = createApp();
    app.register(
      createModule('/bin').access('public').get('/', {
        schema: { response: { 200: anything } },
        handler: () => new Response(new Uint8Array([1]), { headers: { 'content-type': 'application/octet-stream' } }),
      }),
    );
    await expect(expectContract(app, { method: 'GET', path: '/bin' })).rejects.toThrow(/non-JSON/);
  });

  it('expectContract does not match a shorter or longer concrete path', async () => {
    await expect(expectContract(buildApp(), { method: 'GET', path: '/users' })).rejects.toThrow(/No route/);
    await expect(expectContract(buildApp(), { method: 'GET', path: '/users/1/2' })).rejects.toThrow(/No route/);
  });
});

describe('expectContract — route patterns', () => {
  const app = createApp();
  app.register(createModule('/echo').access('public').get('/:id/*rest', { handler: (ctx) => ({ id: ctx.params['id'], rest: ctx.params['rest'] }) }));

  it('sends placeholders for the captures of a pattern path, not the literal pattern', async () => {
    const { body } = await expectContract(app, { method: 'GET', path: '/echo/:id/*rest' });
    expect(body).toEqual({ id: 'test-id', rest: 'test-wildcard' });
  });
});
