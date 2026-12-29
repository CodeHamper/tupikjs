import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { HttpError } from '../errors.js';
import { createModule } from '../module.js';
import type { MiddlewareHandler, StandardSchemaV1 } from '../types.js';

function request(path: string, init?: RequestInit): Request {
  return new Request('http://localhost' + path, init);
}

function schema<T>(validate: (value: unknown) => StandardSchemaV1.Result<T>): StandardSchemaV1<unknown, T> {
  return { '~standard': { version: 1, vendor: 'test', validate } };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('middleware without return (0.4)', () => {
  it('keeps the downstream response when a middleware awaits next() and returns nothing', async () => {
    const app = createApp();
    app.use(async (_ctx, next) => {
      await next();
    });
    app.register(createModule().access('public').get('/', { handler: (ctx) => ctx.json({ ok: true }) }));

    const response = await app.fetch(request('/'));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it('keeps the response for route middleware too and applies headers set after next()', async () => {
    const timing: MiddlewareHandler<Record<string, unknown>> = async (ctx, next) => {
      await next();
      ctx.header('x-after', '1');
    };
    const app = createApp();
    app.use(timing);
    app.register(createModule().access('public').use(timing).get('/', { handler: () => ({ ok: true }) }));

    const response = await app.fetch(request('/'));
    expect(response.status).toBe(200);
    expect(response.headers.get('x-after')).toBe('1');
    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it('respects ctx.status() when the handler returns nothing', async () => {
    const app = createApp();
    app.register(
      createModule().access('public').post('/jobs', {
        handler: (ctx) => {
          ctx.status(202);
        },
      }),
    );

    const response = await app.fetch(request('/jobs', { method: 'POST' }));
    expect(response.status).toBe(202);
    expect(await response.text()).toBe('');
  });
});

describe('error responses keep ctx.resHeaders (0.5)', () => {
  const cors: MiddlewareHandler<Record<string, unknown>> = async (ctx, next) => {
    ctx.header('access-control-allow-origin', '*');
    return next();
  };

  it('merges headers into an HttpError response', async () => {
    const app = createApp();
    app.use(cors);
    app.register(
      createModule().access('public').get('/', {
        handler: () => {
          throw new HttpError('nope', { status: 403, headers: { 'x-own': 'y' } });
        },
      }),
    );

    const response = await app.fetch(request('/'));
    expect(response.status).toBe(403);
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(response.headers.get('x-own')).toBe('y');
    expect(response.headers.get('content-type')).toContain('application/json');
  });

  it('merges headers into validation (400) and internal (500) responses', async () => {
    const app = createApp();
    app.onRequest((ctx) => {
      ctx.header('x-request-id', 'abc');
    });
    app.onError(() => undefined);
    app.register(
      createModule().access('public')
        .get('/v', { schema: { query: schema(() => ({ issues: [{ message: 'bad' }] })) }, handler: () => 'x' })
        .get('/boom', {
          handler: () => {
            throw new Error('boom');
          },
        }),
    );

    const invalid = await app.fetch(request('/v'));
    expect(invalid.status).toBe(400);
    expect(invalid.headers.get('x-request-id')).toBe('abc');
    expect(invalid.headers.get('content-type')).toContain('application/problem+json');

    const failed = await app.fetch(request('/boom'));
    expect(failed.status).toBe(500);
    expect(failed.headers.get('x-request-id')).toBe('abc');
  });
});

describe('unmatched requests (0.6)', () => {
  it('runs global onRequest, middleware and onSend for a 404', async () => {
    const seen: string[] = [];
    const app = createApp();
    app.onRequest(() => {
      seen.push('request');
    });
    app.use(async (ctx, next) => {
      seen.push('middleware');
      ctx.header('x-mw', '1');
      return next();
    });
    app.onSend((_ctx, response) => {
      seen.push('send:' + response.status);
    });

    const response = await app.fetch(request('/missing'));
    expect(response.status).toBe(404);
    expect(response.headers.get('x-mw')).toBe('1');
    await expect(response.json()).resolves.toEqual({ code: 'NOT_FOUND', message: 'Route not found' });
    expect(seen).toEqual(['request', 'middleware', 'send:404']);
  });

  it('sends errors from global hooks on a 404 to onError', async () => {
    const app = createApp();
    app.onRequest(() => {
      throw new Error('hook failed');
    });
    app.onError((error) => new Response(error instanceof Error ? error.message : '', { status: 503 }));

    const response = await app.fetch(request('/missing'));
    expect(response.status).toBe(503);
    await expect(response.text()).resolves.toBe('hook failed');
  });

  it('accepts a custom notFound handler', async () => {
    const app = createApp();
    app.notFound((ctx) => ctx.status(404).json({ missing: new URL(ctx.req.url).pathname }));

    const response = await app.fetch(request('/nope'));
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ missing: '/nope' });
  });

  it('answers 405 with Allow when the path exists under another method', async () => {
    const app = createApp();
    app.register(createModule().access('public').get('/items', { handler: () => [] }).post('/items', { handler: () => ({}) }));

    const response = await app.fetch(request('/items', { method: 'DELETE' }));
    expect(response.status).toBe(405);
    expect(response.headers.get('allow')).toBe('GET, HEAD, POST, OPTIONS');
    await expect(response.json()).resolves.toEqual({ code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
  });

  it('answers OPTIONS automatically with 204 + Allow', async () => {
    const app = createApp();
    app.register(createModule().access('public').put('/items/:id', { handler: () => ({}) }));

    const response = await app.fetch(request('/items/1', { method: 'OPTIONS' }));
    expect(response.status).toBe(204);
    expect(response.headers.get('allow')).toBe('PUT, OPTIONS');
    expect((await app.fetch(request('/other', { method: 'OPTIONS' }))).status).toBe(404);
  });

  it('lets a global middleware answer a preflight before the automatic OPTIONS', async () => {
    const app = createApp();
    app.use(async (ctx, next) => {
      if (ctx.req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-methods': 'PUT' } });
      return next();
    });
    app.register(createModule().access('public').put('/items/:id', { handler: () => ({}) }));

    const response = await app.fetch(request('/items/1', { method: 'OPTIONS' }));
    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-methods')).toBe('PUT');
    expect(response.headers.get('allow')).toBeNull();
  });

  it('keeps an explicit OPTIONS route', async () => {
    const app = createApp();
    app.register(createModule().access('public').options('/x', { handler: () => 'mine' }).get('/x', { handler: () => 'get' }));

    const response = await app.fetch(request('/x', { method: 'OPTIONS' }));
    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toBe('mine');
  });
});

describe('throwing validators (0.7) and default error log (0.8)', () => {
  it('turns a throwing validator into a generic 500 routed to onError', async () => {
    const onError = vi.fn(() => undefined);
    const app = createApp({ exposeErrors: false });
    app.onError(onError);
    app.register(
      createModule().access('public').get('/', {
        schema: {
          query: schema(() => {
            throw new Error('db password is hunter2');
          }),
        },
        handler: () => 'x',
      }),
    );

    const response = await app.fetch(request('/'));
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).not.toContain('hunter2');
    expect(onError).toHaveBeenCalledOnce();
  });

  it('logs a 500 with method and path when no onError hook is registered', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = createApp();
    const failure = new Error('boom');
    app.register(
      createModule().access('public').get('/boom', {
        handler: () => {
          throw failure;
        },
      }),
    );

    expect((await app.fetch(request('/boom?x=1'))).status).toBe(500);
    expect(log).toHaveBeenCalledWith('[tupik] %s %s failed:', 'GET', '/boom', failure);
  });

  it('logs a path with printf specifiers as data, not as a format string', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = createApp();
    const failure = new Error('boom');
    const path = '/x/%d/%c/%s/%o/%%';
    app.register(
      createModule().access('public').get(path, {
        handler: () => {
          throw failure;
        },
      }),
    );

    expect((await app.fetch(request(path))).status).toBe(500);
    const call = log.mock.calls[0];
    expect(call?.[0]).toBe('[tupik] %s %s failed:');
    const format = call?.[0] as string;
    expect(format.match(/%/g) ?? []).toEqual(['%', '%']);
    expect(call?.slice(1)).toEqual(['GET', path, failure]);
    expect((call?.[3] as Error).message).toBe('boom');
    expect((call?.[3] as Error).stack).toBe(failure.stack);
  });

  it('does not log when an onError hook is registered', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = createApp();
    app.onError(() => undefined);
    app.register(
      createModule().access('public').get('/boom', {
        handler: () => {
          throw new Error('boom');
        },
      }),
    );

    expect((await app.fetch(request('/boom'))).status).toBe(500);
    expect(log).not.toHaveBeenCalled();
  });
});

describe('onRequest hook reading the body (0.9)', () => {
  it('keeps the JSON body available after a hook reads ctx.req.text()', async () => {
    let raw = '';
    const app = createApp();
    app.onRequest(async (ctx) => {
      raw = await ctx.req.text();
    });
    app.register(
      createModule().access('public').post('/hook', {
        schema: { body: schema((value) => ({ value })) },
        handler: (ctx) => ({ body: ctx.body }),
      }),
    );

    const response = await app.fetch(
      request('/hook', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"a":1}' }),
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ body: { a: 1 } });
    expect(raw).toBe('{"a":1}');
  });
});

describe('routing details', () => {
  it('falls back to GET for HEAD when another path has a HEAD route (0.10)', async () => {
    const app = createApp();
    app.register(
      createModule().access('public')
        .head('/only-head', { handler: () => new Response(null, { status: 200 }) })
        .get('/page', { handler: () => 'page' }),
    );

    const response = await app.fetch(request('/page', { method: 'HEAD' }));
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/plain');
    expect(await response.text()).toBe('');
  });

  it('matches a static route with an accented segment', async () => {
    const app = createApp();
    app.register(createModule().access('public').get('/café', { handler: () => 'ok' }));

    const response = await app.fetch(request('/café'));
    expect(response.status).toBe(200);
  });

  it('matches a wildcard route on its bare prefix and keeps %2F encoded in the value', async () => {
    const app = createApp();
    app.register(createModule().access('public').get('/files/*', { handler: (ctx) => ({ rest: ctx.params['*'] }) }));

    await expect((await app.fetch(request('/files'))).json()).resolves.toEqual({ rest: '' });
    await expect((await app.fetch(request('/files/a%20b/c'))).json()).resolves.toEqual({ rest: 'a b/c' });
    await expect((await app.fetch(request('/files/..%2F..%2Fetc'))).json()).resolves.toEqual({
      rest: '..%2F..%2Fetc',
    });
  });

  it('validates a headers schema declared with mixed-case names', async () => {
    const app = createApp();
    app.register(
      createModule().access('public').get('/key', {
        schema: {
          headers: schema((value) => {
            const key = (value as Record<string, unknown>)['X-Api-Key'];
            return typeof key === 'string'
              ? { value: { 'X-Api-Key': key } }
              : { issues: [{ message: 'missing', path: ['X-Api-Key'] }] };
          }),
        },
        handler: (ctx) => ({ key: (ctx.headers as Record<string, string>)['X-Api-Key'] }),
      }),
    );

    const response = await app.fetch(request('/key', { headers: { 'x-api-key': 'k1' } }));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ key: 'k1' });
  });
});
