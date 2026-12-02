import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { HttpError } from '../errors.js';
import { createModule } from '../module.js';
import type { StandardSchemaV1 } from '../types.js';

function schema<T>(
  validate: (value: unknown) => StandardSchemaV1.Result<T> | Promise<StandardSchemaV1.Result<T>>,
): StandardSchemaV1<unknown, T> {
  return {
    '~standard': {
      version: 1,
      vendor: 'test',
      validate,
    },
  };
}

function request(path: string, init?: RequestInit): Request {
  return new Request('http://localhost' + path, init);
}

function postJson(path: string, body: unknown): Request {
  return request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('createApp — dispatch', () => {
  it('returns a JSON 404 for an unknown route', async () => {
    const app = createApp();
    const response = await app.fetch(request('/missing'));

    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toContain('application/json');
    await expect(response.json()).resolves.toEqual({
      code: 'NOT_FOUND',
      message: 'Route not found',
    });
  });

  it('dispatches a registered route', async () => {
    const app = createApp();
    app.register(createModule().access('public').get('/', { handler: (ctx) => ctx.text('ok') }));

    const response = await app.fetch(request('/'));

    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toBe('ok');
  });

  it('exposes compiled routes', () => {
    const app = createApp();
    app.register(
      createModule('/users').access('public')
        .get('/', { handler: () => 'list' })
        .post('/:id', { handler: () => 'created' }),
    );

    expect(app.routes.map((route) => route.method + ' ' + route.path)).toEqual([
      'GET /users',
      'POST /users/:id',
    ]);
  });

  it('passes route params to the handler', async () => {
    const app = createApp();
    app.register(
      createModule().access('public').get('/users/:id', {
        handler: (ctx) => ctx.json({ id: ctx.params['id'] }),
      }),
    );

    const response = await app.fetch(request('/users/42'));

    await expect(response.json()).resolves.toEqual({ id: '42' });
  });

  it('passes query and headers to the handler', async () => {
    const app = createApp();
    app.register(
      createModule().access('public').get('/search', {
        handler: (ctx) => ctx.json({ q: ctx.query['q'], header: ctx.headers['x-test'] }),
      }),
    );

    const response = await app.fetch(
      request('/search?q=tupik', { headers: { 'x-test': 'yes' } }),
    );

    await expect(response.json()).resolves.toEqual({ q: 'tupik', header: 'yes' });
  });

  it('passes services to the handler', async () => {
    const app = createApp({ services: { greeting: 'hello' } });
    app.register(
      createModule<{ greeting: string }>().access('public').get('/', {
        handler: (ctx) => ctx.text(ctx.deps.greeting),
      }),
    );

    const response = await app.fetch(request('/'));

    await expect(response.text()).resolves.toBe('hello');
  });

  it('normalizes an object result to JSON', async () => {
    const app = createApp();
    app.register(createModule().access('public').get('/', { handler: () => ({ ok: true }) }));

    const response = await app.fetch(request('/'));

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/json');
    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it('normalizes a string result to text', async () => {
    const app = createApp();
    app.register(createModule().access('public').get('/', { handler: () => 'plain' }));

    const response = await app.fetch(request('/'));

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/plain');
    await expect(response.text()).resolves.toBe('plain');
  });

  it('normalizes an empty result to 204', async () => {
    const app = createApp();
    app.register(createModule().access('public').get('/', { handler: () => {} }));

    const response = await app.fetch(request('/'));

    expect(response.status).toBe(204);
    await expect(response.text()).resolves.toBe('');
  });

  it('serves routes from multiple modules', async () => {
    const app = createApp();
    app.register(createModule('/a').access('public').get('/', { handler: () => 'a' }));
    app.register(createModule('/b').access('public').get('/', { handler: () => 'b' }));

    await expect(app.fetch(request('/a')).then((r) => r.text())).resolves.toBe('a');
    await expect(app.fetch(request('/b')).then((r) => r.text())).resolves.toBe('b');
  });

  it('rejects a duplicate route', () => {
    const app = createApp();
    app.register(createModule().access('public').get('/dup', { handler: () => 'a' }));

    expect(() => app.register(createModule().access('public').get('/dup', { handler: () => 'b' }))).toThrow(
      /Duplicate route/,
    );
  });
});

describe('createApp — request body', () => {
  function echoModule() {
    return createModule().access('public').post('/echo', {
      handler: (ctx) => ctx.json({ hasBody: ctx.body !== undefined, body: ctx.body ?? null }),
    });
  }

  it('parses a JSON body', async () => {
    const app = createApp();
    app.register(echoModule());

    const response = await app.fetch(postJson('/echo', { a: 1 }));

    await expect(response.json()).resolves.toEqual({ hasBody: true, body: { a: 1 } });
  });

  it('leaves an empty JSON body undefined', async () => {
    const app = createApp();
    app.register(echoModule());

    const response = await app.fetch(
      request('/echo', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '',
      }),
    );

    await expect(response.json()).resolves.toEqual({ hasBody: false, body: null });
  });

  it('ignores a non-JSON body', async () => {
    const app = createApp();
    app.register(echoModule());

    const response = await app.fetch(
      request('/echo', {
        method: 'POST',
        headers: { 'content-type': 'text/plain' },
        body: 'hello',
      }),
    );

    await expect(response.json()).resolves.toEqual({ hasBody: false, body: null });
  });

  it('returns 400 for invalid JSON', async () => {
    const app = createApp();
    app.register(echoModule());

    const response = await app.fetch(
      request('/echo', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{',
      }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      code: 'INVALID_BODY',
      message: 'Invalid JSON body',
    });
  });
});

describe('createApp — lifecycle', () => {
  it('runs hooks in request order', async () => {
    const log: string[] = [];
    const app = createApp();
    app.register(
      createModule().access('public')
        .onRequest(() => {
          log.push('onRequest');
        })
        .preHandler(() => {
          log.push('preHandler');
        })
        .onSend((_ctx, response) => {
          log.push('onSend');
          return response;
        })
        .get('/', {
          handler: () => {
            log.push('handler');
            return 'ok';
          },
        }),
    );

    await app.fetch(request('/'));

    expect(log).toEqual(['onRequest', 'preHandler', 'handler', 'onSend']);
  });

  // M10: module hooks are scoped to that module's routes (previously module A
  // hooks leaked into module B routes). Use app-level hooks for global behavior.
  it('scopes hooks to the routes of the module that declared them', async () => {
    const log: string[] = [];
    const first = createModule().access('public')
      .onRequest(() => {
        log.push('a:request');
      })
      .onSend((_ctx, response) => {
        log.push('a:send');
        return response;
      });
    const second = createModule().access('public')
      .onRequest(() => {
        log.push('b:request');
      })
      .onSend((_ctx, response) => {
        log.push('b:send');
        return response;
      })
      .get('/', {
        handler: () => {
          log.push('b:handler');
          return 'ok';
        },
      });
    const app = createApp();
    app.register(first).register(second);

    await app.fetch(request('/'));

    expect(log).toEqual(['b:request', 'b:handler', 'b:send']);
  });

  it('lets onSend replace the response', async () => {
    const app = createApp();
    app.register(
      createModule().access('public')
        .onSend(() => new Response('replaced', { status: 201 }))
        .get('/', { handler: () => 'ok' }),
    );

    const response = await app.fetch(request('/'));

    expect(response.status).toBe(201);
    await expect(response.text()).resolves.toBe('replaced');
  });

  it('lets onError handle a thrown error', async () => {
    const app = createApp();
    app.register(
      createModule().access('public')
        .onError((error) =>
          new Response('handled:' + (error instanceof Error ? error.message : 'unknown'), {
            status: 418,
          }),
        )
        .get('/', {
          handler: () => {
            throw new Error('boom');
          },
        }),
    );

    const response = await app.fetch(request('/'));

    expect(response.status).toBe(418);
    await expect(response.text()).resolves.toBe('handled:boom');
  });

  it('falls back to a generic 500 when no onError hook exists', async () => {
    const app = createApp();
    app.register(
      createModule().access('public').get('/', {
        handler: () => {
          throw new Error('secret');
        },
      }),
    );

    const response = await app.fetch(request('/'));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      code: 'INTERNAL_ERROR',
      message: 'Internal Server Error',
    });
  });

  it('exposes the error message when exposeErrors is enabled', async () => {
    const app = createApp({ exposeErrors: true });
    app.register(
      createModule().access('public').get('/', {
        handler: () => {
          throw new Error('boom');
        },
      }),
    );

    const response = await app.fetch(request('/'));

    await expect(response.json()).resolves.toEqual({
      code: 'INTERNAL_ERROR',
      message: 'boom',
    });
  });

  it('turns an HttpError into its response without invoking onError', async () => {
    const onError = vi.fn(() => new Response('handled', { status: 500 }));
    const app = createApp();
    app.register(
      createModule().access('public')
        .onError(onError)
        .get('/', {
          handler: () => {
            throw new HttpError('Forbidden', { status: 403, code: 'FORBIDDEN' });
          },
        }),
    );

    const response = await app.fetch(request('/'));

    expect(response.status).toBe(403);
    expect(onError).not.toHaveBeenCalled();
    await expect(response.json()).resolves.toEqual({
      code: 'FORBIDDEN',
      message: 'Forbidden',
    });
  });

  it('serializes HttpError details and headers', async () => {
    const app = createApp();
    app.register(
      createModule().access('public').get('/', {
        handler: () => {
          throw new HttpError('Teapot', {
            status: 418,
            code: 'TEAPOT',
            details: { hint: 'brew' },
            headers: { 'x-extra': '1' },
          });
        },
      }),
    );

    const response = await app.fetch(request('/'));

    expect(response.status).toBe(418);
    expect(response.headers.get('x-extra')).toBe('1');
    await expect(response.json()).resolves.toEqual({
      code: 'TEAPOT',
      message: 'Teapot',
      details: { hint: 'brew' },
    });
  });

  it('falls back to 500 when the onError hook throws', async () => {
    const app = createApp();
    app.register(
      createModule().access('public')
        .onError(() => {
          throw new Error('hook failed');
        })
        .get('/', {
          handler: () => {
            throw new Error('boom');
          },
        }),
    );

    const response = await app.fetch(request('/'));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      code: 'INTERNAL_ERROR',
      message: 'Internal Server Error',
    });
  });

  it('applies onSend to error responses', async () => {
    const app = createApp();
    app.register(
      createModule().access('public')
        .onSend((_ctx, response) => {
          const headers = new Headers(response.headers);
          headers.set('x-sent', '1');
          return new Response(response.body, { status: response.status, headers });
        })
        .get('/', {
          handler: () => {
            throw new Error('boom');
          },
        }),
    );

    const response = await app.fetch(request('/'));

    expect(response.status).toBe(500);
    expect(response.headers.get('x-sent')).toBe('1');
  });
});

describe('createApp — startup and shutdown', () => {
  it('runs startup hooks in registration order and shutdown in reverse', async () => {
    const log: string[] = [];
    const app = createApp();
    app.register(
      createModule().access('public')
        .onStartup(() => {
          log.push('a:start');
        })
        .onShutdown(() => {
          log.push('a:stop');
        }),
    );
    app.register(
      createModule().access('public')
        .onStartup(() => {
          log.push('b:start');
        })
        .onShutdown(() => {
          log.push('b:stop');
        }),
    );

    await app.start();
    await app.stop();

    expect(log).toEqual(['a:start', 'b:start', 'b:stop', 'a:stop']);
  });

  it('is idempotent for start and stop', async () => {
    const log: string[] = [];
    const app = createApp();
    app.register(
      createModule().access('public')
        .onStartup(() => {
          log.push('start');
        })
        .onShutdown(() => {
          log.push('stop');
        }),
    );

    await app.start();
    await app.start();
    await app.stop();
    await app.stop();

    expect(log).toEqual(['start', 'stop']);
  });

  it('passes services to startup hooks', async () => {
    let seen = 0;
    const app = createApp({ services: { value: 42 } });
    app.register(
      createModule<{ value: number }>().access('public').onStartup((deps) => {
        seen = deps.value;
      }),
    );

    await app.start();

    expect(seen).toBe(42);
  });
});

describe('createApp — HEAD', () => {
  it('suppresses the body but keeps status and headers', async () => {
    const app = createApp();
    app.register(
      createModule().access('public').get('/head', {
        handler: () => new Response('body', { status: 200, headers: { 'x-test': '1' } }),
      }),
    );

    const response = await app.fetch(request('/head', { method: 'HEAD' }));

    expect(response.status).toBe(200);
    expect(response.headers.get('x-test')).toBe('1');
    await expect(response.text()).resolves.toBe('');
  });
});

describe('createApp — contract validation', () => {
  it('validates and transforms the body before the handler', async () => {
    const body = schema((value) => {
      const input = value as { age: string };
      return { value: { age: Number(input.age) } };
    });
    const app = createApp();
    app.register(
      createModule().access('public').post('/validate', {
        schema: { body },
        handler: (ctx) => ctx.json({ age: ctx.body.age, type: typeof ctx.body.age }),
      }),
    );

    const response = await app.fetch(postJson('/validate', { age: '42' }));

    await expect(response.json()).resolves.toEqual({ age: 42, type: 'number' });
  });

  it('supports asynchronous validators', async () => {
    const body = schema(async (value) => ({ value }));
    const app = createApp();
    app.register(
      createModule().access('public').post('/async', {
        schema: { body },
        handler: (ctx) => ctx.json(ctx.body),
      }),
    );

    const response = await app.fetch(postJson('/async', { ok: true }));

    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it('returns problem details with JSON Pointers on failure', async () => {
    const body = schema(() => ({
      issues: [{ message: 'Required', path: ['email'] }],
    }));
    const app = createApp();
    app.register(
      createModule().access('public').post('/invalid', {
        schema: { body },
        handler: () => 'never',
      }),
    );

    const response = await app.fetch(postJson('/invalid', {}));

    expect(response.status).toBe(400);
    expect(response.headers.get('content-type')).toContain('application/problem+json');
    const problem = (await response.json()) as {
      type: string;
      title: string;
      status: number;
      errors: Array<{ pointer: string; message: string }>;
    };
    expect(problem.type).toBe('https://tupik.dev/problems/validation-error');
    expect(problem.title).toBe('Validation failed');
    expect(problem.status).toBe(400);
    expect(problem.errors).toEqual([{ pointer: '/body/email', message: 'Required' }]);
  });

  it('collects issues from multiple fields', async () => {
    const body = schema(() => ({ issues: [{ message: 'Bad body', path: ['name'] }] }));
    const query = schema(() => ({ issues: [{ message: 'Bad query', path: ['limit'] }] }));
    const app = createApp();
    app.register(
      createModule().access('public').post('/invalid', {
        schema: { body, query },
        handler: () => 'never',
      }),
    );

    const response = await app.fetch(postJson('/invalid?limit=x', {}));
    const problem = (await response.json()) as {
      errors: Array<{ pointer: string; message: string }>;
    };

    expect(problem.errors).toEqual([
      { pointer: '/body/name', message: 'Bad body' },
      { pointer: '/query/limit', message: 'Bad query' },
    ]);
  });

  it('validates and transforms params', async () => {
    const params = schema((value) => {
      const input = value as { id: string };
      return { value: { id: Number(input.id) } };
    });
    const app = createApp();
    app.register(
      createModule().access('public').get('/users/:id', {
        schema: { params },
        handler: (ctx) => ctx.json({ id: ctx.params.id, type: typeof ctx.params.id }),
      }),
    );

    const response = await app.fetch(request('/users/42'));

    await expect(response.json()).resolves.toEqual({ id: 42, type: 'number' });
  });

  it('validates query values', async () => {
    const query = schema((value) => {
      const input = value as Record<string, string>;
      return { value: { page: Number(input['page']) } };
    });
    const app = createApp();
    app.register(
      createModule().access('public').get('/list', {
        schema: { query },
        handler: (ctx) => ctx.json(ctx.query),
      }),
    );

    const response = await app.fetch(request('/list?page=2'));

    await expect(response.json()).resolves.toEqual({ page: 2 });
  });

  it('skips validation when the route has no schema', async () => {
    const app = createApp();
    app.register(
      createModule().access('public').post('/raw', {
        handler: (ctx) => ctx.json({ body: ctx.body ?? null }),
      }),
    );

    const response = await app.fetch(postJson('/raw', { raw: true }));

    await expect(response.json()).resolves.toEqual({ body: { raw: true } });
  });

  it('ignores the response schema', async () => {
    const failing = schema(() => ({ issues: [{ message: 'nope' }] }));
    const app = createApp();
    app.register(
      createModule().access('public').get('/ok', {
        schema: { response: { 200: failing } },
        handler: () => 'ok',
      }),
    );

    const response = await app.fetch(request('/ok'));

    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toBe('ok');
  });

  it('does not run the handler when validation fails', async () => {
    const handler = vi.fn(() => 'never');
    const body = schema(() => ({ issues: [{ message: 'Required' }] }));
    const app = createApp();
    app.register(createModule().access('public').post('/invalid', { schema: { body }, handler }));

    await app.fetch(postJson('/invalid', {}));

    expect(handler).not.toHaveBeenCalled();
  });
});
