import { describe, expect, it } from 'vitest';
import { createContext } from '../context.js';
import { Lifecycle } from '../lifecycle.js';
import { ModuleBuilder } from '../module.js';
import { compose, createPipeline, toResponse } from '../pipeline.js';
import type { MiddlewareHandler } from '../types.js';

const request = (url = 'http://localhost/users/42?notify=true&tag=a&tag=b'): Request => new Request(url);

const makeContext = () => createContext({ req: request(), deps: {} });

describe('createContext — request data', () => {
  it('exposes the request, deps, params, body and a raw store', () => {
    const req = request();
    const deps = { db: 'database' };
    const body = { name: 'Alice' };
    const ctx = createContext<typeof deps, { params: { id: string }; body: { name: string } }>({
      req,
      deps,
      params: { id: '42' },
      body,
    });

    expect(ctx.req).toBe(req);
    expect(ctx.deps).toBe(deps);
    expect(ctx.params.id).toBe('42');
    expect(ctx.body.name).toBe('Alice');
    expect(ctx.rawStore).toBeInstanceOf(Map);
  });

  it('parses query strings and groups duplicate keys into arrays', () => {
    const ctx = createContext<{}, { query: { notify: string; tag: string[] } }>({
      req: request(),
      deps: {},
    });

    expect(ctx.query).toEqual({ notify: 'true', tag: ['a', 'b'] });
  });

  it('exposes request headers lowercased', () => {
    const req = new Request('http://localhost/', { headers: { 'X-Trace-Id': 'abc' } });
    const ctx = createContext<{}, { headers: { 'x-trace-id': string } }>({ req, deps: {} });

    expect(ctx.headers['x-trace-id']).toBe('abc');
  });

  it('defaults params to an empty object, body to undefined and query to empty', () => {
    const ctx = createContext<{}, { query: Record<string, string | string[]> }>({
      req: request('http://localhost/plain'),
      deps: {},
    });

    expect(ctx.params).toEqual({});
    expect(ctx.body).toBeUndefined();
    expect(Object.keys(ctx.query)).toEqual([]);
  });

  it('isolates the raw store between contexts', () => {
    const first = makeContext();
    const second = makeContext();

    first.rawStore.set('seen', true);

    expect(first.rawStore.get('seen')).toBe(true);
    expect(second.rawStore.has('seen')).toBe(false);
  });

  it('prefers provided query and headers over the request values', () => {
    const ctx = createContext<{}, { query: { page: string }; headers: { 'x-test': string } }>({
      req: request('http://localhost/?page=1'),
      deps: {},
      query: { page: '2' },
      headers: { 'x-test': 'yes' },
    });

    expect(ctx.query.page).toBe('2');
    expect(ctx.headers['x-test']).toBe('yes');
  });
});

describe('createContext — response helpers', () => {
  it('defaults to status 200 and serializes json with a json content type', async () => {
    const ctx = makeContext();
    const response = ctx.json({ ok: true });

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8');
    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it('chains status into the response helpers', () => {
    const ctx = makeContext();
    const response = ctx.status(201).json({ id: '1' });

    expect(response.status).toBe(201);
  });

  it('chains header and copies it to the response', async () => {
    const ctx = makeContext();
    const response = ctx.header('x-request-id', 'r1').text('ok');

    expect(response.headers.get('x-request-id')).toBe('r1');
    await expect(response.text()).resolves.toBe('ok');
  });

  it('applies several headers through setHeaders', () => {
    const ctx = makeContext();
    const response = ctx.setHeaders({ 'x-a': '1', 'x-b': '2' }).text('ok');

    expect(response.headers.get('x-a')).toBe('1');
    expect(response.headers.get('x-b')).toBe('2');
  });

  it('sets text and html content types', async () => {
    const ctx = makeContext();

    const text = ctx.text('hello');
    const html = ctx.html('<h1>hello</h1>');

    expect(text.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(html.headers.get('content-type')).toBe('text/html; charset=utf-8');
    await expect(text.text()).resolves.toBe('hello');
    await expect(html.text()).resolves.toBe('<h1>hello</h1>');
  });

  it('streams a readable stream', async () => {
    const ctx = makeContext();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('streamed'));
        controller.close();
      },
    });

    const response = ctx.stream(stream);

    await expect(response.text()).resolves.toBe('streamed');
  });

  it('keeps an explicitly set content type', () => {
    const ctx = makeContext();
    const response = ctx.header('content-type', 'application/vnd.api+json').json({ a: 1 });

    expect(response.headers.get('content-type')).toBe('application/vnd.api+json');
  });
});

describe('toResponse', () => {
  it('returns a Response unchanged', () => {
    const original = new Response('body', { status: 202 });

    expect(toResponse(original)).toBe(original);
  });

  it('serializes objects as json', async () => {
    const response = toResponse({ a: 1 });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ a: 1 });
  });

  it('wraps strings as text', async () => {
    const response = toResponse('hello');

    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    await expect(response.text()).resolves.toBe('hello');
  });

  it('returns 204 for undefined', async () => {
    const response = toResponse(undefined);

    expect(response.status).toBe(204);
    await expect(response.text()).resolves.toBe('');
  });
});

describe('compose', () => {
  it('runs middlewares in order and unwinds after next', async () => {
    const order: string[] = [];
    const first: MiddlewareHandler<{}> = async (_ctx, next) => {
      order.push('first:before');
      const response = await next();
      order.push('first:after');
      return response;
    };
    const second: MiddlewareHandler<{}> = async (_ctx, next) => {
      order.push('second:before');
      const response = await next();
      order.push('second:after');
      return response;
    };
    const terminal: MiddlewareHandler<{}> = async () => {
      order.push('terminal');
      return new Response('ok');
    };

    const response = await compose([first, second, terminal])(makeContext());

    expect(response?.status).toBe(200);
    expect(order).toEqual(['first:before', 'second:before', 'terminal', 'second:after', 'first:after']);
  });

  it('short-circuits when a middleware responds without calling next', async () => {
    let called = false;
    const response = await compose<{}>([
      async () => new Response('stop', { status: 418 }),
      async () => {
        called = true;
        return new Response('nope');
      },
    ])(makeContext());

    expect(response?.status).toBe(418);
    expect(called).toBe(false);
  });

  it('returns the downstream response from next', async () => {
    const response = await compose<{}>([
      async (_ctx, next) => {
        const inner = await next();
        const body = inner ? await inner.text() : '';
        return new Response('wrapped:' + body);
      },
      async () => new Response('inner'),
    ])(makeContext());

    await expect(response?.text()).resolves.toBe('wrapped:inner');
  });

  it('rejects when next is called twice', async () => {
    const run = compose<{}>([
      async (_ctx, next) => {
        await next();
        await next();
      },
    ]);

    await expect(run(makeContext())).rejects.toThrow(/multiple times/);
  });

  it('propagates middleware errors', async () => {
    const run = compose<{}>([
      async () => {
        throw new Error('boom');
      },
    ]);

    await expect(run(makeContext())).rejects.toThrow('boom');
  });

  it('resolves to undefined for an empty stack', async () => {
    await expect(compose<{}>([])(makeContext())).resolves.toBeUndefined();
  });
});

describe('createPipeline', () => {
  it('runs route middleware before the handler', async () => {
    const order: string[] = [];
    const pipeline = createPipeline<{}>(
      [
        async (_ctx, next) => {
          order.push('middleware');
          return next();
        },
      ],
      () => {
        order.push('handler');
        return { ok: true };
      },
    );

    const response = await pipeline(makeContext());

    expect(order).toEqual(['middleware', 'handler']);
    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it('wraps string and void handler results', async () => {
    const textPipeline = createPipeline<{}>([], () => 'hello');
    const emptyPipeline = createPipeline<{}>([], () => {});

    await expect((await textPipeline(makeContext())).text()).resolves.toBe('hello');
    expect((await emptyPipeline(makeContext())).status).toBe(204);
  });

  it('keeps a Response returned by the handler', async () => {
    const original = new Response('raw', { status: 202 });
    const pipeline = createPipeline<{}>([], () => original);

    expect(await pipeline(makeContext())).toBe(original);
  });

  it('lets middleware short-circuit the handler', async () => {
    let called = false;
    const pipeline = createPipeline<{}>(
      [async () => new Response('unauthorized', { status: 401 })],
      () => {
        called = true;
        return 'handler';
      },
    );

    expect((await pipeline(makeContext())).status).toBe(401);
    expect(called).toBe(false);
  });

  it('exposes context mutations to the handler', async () => {
    const pipeline = createPipeline<{}>(
      [
        async (ctx, next) => {
          ctx.rawStore.set('seen', true);
          return next();
        },
      ],
      (ctx) => ({ seen: ctx.rawStore.get('seen') }),
    );

    await expect((await pipeline(makeContext())).json()).resolves.toEqual({ seen: true });
  });

  it('propagates handler errors', async () => {
    const pipeline = createPipeline<{}>([], () => {
      throw new Error('handler boom');
    });

    await expect(pipeline(makeContext())).rejects.toThrow('handler boom');
  });
});

describe('Lifecycle', () => {
  it('runs startup hooks in registration order with deps', async () => {
    const calls: string[] = [];
    const deps = { db: 'db' };
    const lifecycle = new Lifecycle<typeof deps>();

    lifecycle.onStartup((d) => {
      calls.push('a:' + d.db);
    });
    lifecycle.onStartup(async (d) => {
      calls.push('b:' + d.db);
    });

    await lifecycle.runStartup(deps);

    expect(calls).toEqual(['a:db', 'b:db']);
  });

  it('stops startup when a hook throws', async () => {
    const calls: string[] = [];
    const lifecycle = new Lifecycle();

    lifecycle.onStartup(() => {
      calls.push('first');
      throw new Error('fail');
    });
    lifecycle.onStartup(() => {
      calls.push('second');
    });

    await expect(lifecycle.runStartup({})).rejects.toThrow('fail');
    expect(calls).toEqual(['first']);
  });

  it('runs shutdown hooks in reverse order', async () => {
    const calls: string[] = [];
    const lifecycle = new Lifecycle();

    lifecycle.onShutdown(() => {
      calls.push('a');
    });
    lifecycle.onShutdown(() => {
      calls.push('b');
    });

    await lifecycle.runShutdown({});

    expect(calls).toEqual(['b', 'a']);
  });

  it('runs onRequest and preHandler hooks in order', async () => {
    const calls: string[] = [];
    const lifecycle = new Lifecycle();

    lifecycle.onRequest((ctx) => {
      calls.push('request:' + ctx.req.method);
    });
    lifecycle.preHandler(() => {
      calls.push('pre');
    });

    const ctx = makeContext();
    await lifecycle.runRequest(ctx);
    await lifecycle.runPreHandler(ctx);

    expect(calls).toEqual(['request:GET', 'pre']);
  });

  it('lets onSend replace the response in order', async () => {
    const lifecycle = new Lifecycle();

    lifecycle.onSend((_ctx, response) => {
      const headers = new Headers(response.headers);
      headers.set('x-a', '1');
      return new Response('first', { status: 201, headers });
    });
    lifecycle.onSend((_ctx, response) => {
      const headers = new Headers(response.headers);
      headers.set('x-b', '2');
      return new Response(response.body, { status: response.status, headers });
    });

    const result = await lifecycle.runSend(makeContext(), new Response('start'));

    expect(result.status).toBe(201);
    expect(result.headers.get('x-a')).toBe('1');
    expect(result.headers.get('x-b')).toBe('2');
  });

  it('keeps the response when onSend returns void', async () => {
    const lifecycle = new Lifecycle();
    const original = new Response('ok');

    lifecycle.onSend(() => undefined);

    expect(await lifecycle.runSend(makeContext(), original)).toBe(original);
  });

  it('returns the first error response and stops', async () => {
    const calls: string[] = [];
    const lifecycle = new Lifecycle();

    lifecycle.onError(() => {
      calls.push('a');
      return undefined;
    });
    lifecycle.onError(() => {
      calls.push('b');
      return new Response('handled', { status: 500 });
    });
    lifecycle.onError(() => {
      calls.push('c');
      return new Response('later');
    });

    const response = await lifecycle.runError(new Error('x'), makeContext());

    expect(response?.status).toBe(500);
    expect(calls).toEqual(['a', 'b']);
  });

  it('returns undefined when no error hook responds', async () => {
    const lifecycle = new Lifecycle();

    await expect(lifecycle.runError(new Error('x'), makeContext())).resolves.toBeUndefined();
  });

  it('propagates errors thrown by error hooks', async () => {
    const lifecycle = new Lifecycle();

    lifecycle.onError(() => {
      throw new Error('hook boom');
    });

    await expect(lifecycle.runError(new Error('x'), makeContext())).rejects.toThrow('hook boom');
  });
});

describe('ModuleBuilder', () => {
  const handler = () => new Response('ok');

  it('joins the module prefix with route paths', () => {
    const builder = new ModuleBuilder('/users').access('public')
      .get('/:id', { handler })
      .get('/', { handler })
      .get('/search', { handler });

    expect(builder.routes.map((route) => route.path)).toEqual(['/users/:id', '/users', '/users/search']);
  });

  it('rejects a prefix without a leading slash', () => {
    expect(() => new ModuleBuilder('users').access('public')).toThrow(/must start with/);
  });

  it('rejects a route path without a leading slash', () => {
    const builder = new ModuleBuilder('/api').access('public');

    expect(() => builder.get('users', { handler })).toThrow(/must start with/);
  });

  it('registers every HTTP method', () => {
    const builder = new ModuleBuilder('/api').access('public')
      .get('/x', { handler })
      .post('/x', { handler })
      .put('/x', { handler })
      .delete('/x', { handler })
      .patch('/x', { handler })
      .head('/x', { handler })
      .options('/x', { handler });

    expect(builder.routes.map((route) => route.method)).toEqual([
      'GET',
      'POST',
      'PUT',
      'DELETE',
      'PATCH',
      'HEAD',
      'OPTIONS',
    ]);
  });

  it('snapshots module middleware at registration time', () => {
    const builder = new ModuleBuilder('/api').access('public');

    builder.get('/before', { handler });
    builder.use(async (_ctx, next) => next());
    builder.get('/after', { handler });

    const [before, after] = builder.routes;

    expect(before?.middlewares).toHaveLength(0);
    expect(after?.middlewares).toHaveLength(1);
  });

  it('compiles registered routes into a working pipeline', async () => {
    const builder = new ModuleBuilder<{ tag: string }>('/api').access('public')
      .use(async (ctx, next) => {
        ctx.rawStore.set('mw', ctx.deps.tag);
        return next();
      })
      .get('/hello', {
        handler: (ctx) => ({ tag: ctx.deps.tag, mw: ctx.rawStore.get('mw') }),
      });

    const route = builder.routes[0];
    if (!route) throw new Error('route missing');

    const run = createPipeline<{ tag: string }>(route.middlewares, route.handler);
    const ctx = createContext<{ tag: string }>({
      req: request('http://localhost/api/hello'),
      deps: { tag: 'x' },
    });

    await expect((await run(ctx)).json()).resolves.toEqual({ tag: 'x', mw: 'x' });
  });

  it('delegates lifecycle hooks', async () => {
    const calls: string[] = [];
    const builder = new ModuleBuilder().access('public').onStartup(() => {
      calls.push('start');
    });

    await builder.lifecycle.runStartup({});

    expect(calls).toEqual(['start']);
  });

  it('returns a copy of the routes array', () => {
    const builder = new ModuleBuilder().access('public').get('/one', { handler });
    const snapshot = builder.routes;

    builder.get('/two', { handler });

    expect(snapshot).toHaveLength(1);
    expect(builder.routes).toHaveLength(2);
  });
});
