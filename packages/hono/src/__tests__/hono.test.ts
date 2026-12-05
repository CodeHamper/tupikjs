import { describe, expect, it, vi } from 'vitest';
import { Hono } from 'hono';
import type { Context } from 'hono';
import { createApp, createModule, HttpError } from '@tupik/core';
import { honoAuthenticate, toHono, tupikHandler } from '../index.js';

interface User {
  readonly id: string;
}

type HonoEnv = { Bindings: { GREETING: string }; Variables: { user: User | undefined } };

/** Tupik side of the bridge: modules typed with the principal Hono resolves. */
const userModule = () => createModule<Record<string, unknown>, '', User>('');
const authenticate = honoAuthenticate((c: Context<HonoEnv>) => c.get('user'));

function usersApp() {
  return createApp().register(
    createModule()
      .access('public')
      .get('/users/:id', { handler: (ctx) => ctx.json({ id: ctx.params.id, path: new URL(ctx.req.url).pathname }) })
      .get('/', { handler: () => ({ root: true }) })
      .get('/missing', {
        handler: () => {
          throw new HttpError('gone', { status: 404 });
        },
      }),
  );
}

describe('toHono', () => {
  it('serves the Tupik routes under the hono.route prefix, without it in the path', async () => {
    const hono = new Hono().route('/v2', toHono(usersApp()));

    const response = await hono.request('/v2/users/7');
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ id: '7', path: '/users/7' });
    await expect((await hono.request('/v2')).json()).resolves.toEqual({ root: true });
  });

  it('fills route params of the prefix', async () => {
    const hono = new Hono().route('/:tenant/api', toHono(usersApp()));

    await expect((await hono.request('/acme/api/users/3')).json()).resolves.toEqual({ id: '3', path: '/users/3' });
  });

  it('answers the Tupik 404 by default', async () => {
    const hono = new Hono().route('/v2', toHono(usersApp()));
    hono.get('/v2/legacy', (c) => c.text('hono'));

    const response = await hono.request('/v2/legacy');
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('tupikHandler', () => {
  it('removes an explicit basePath and leaves other paths alone', async () => {
    const hono = new Hono();
    hono.all('/v2/*', tupikHandler(usersApp(), { basePath: '/v2/' }));

    await expect((await hono.request('/v2/users/1')).json()).resolves.toEqual({ id: '1', path: '/users/1' });
    // Same prefix inside a segment: not stripped, so Tupik sees the whole path.
    const other = new Hono();
    other.all('*', tupikHandler(usersApp(), { basePath: '/v2' }));
    expect((await other.request('/v2x/users/1')).status).toBe(404);
  });

  it('forwards c.env and the execution context (waitUntil)', async () => {
    const waitUntil = vi.fn();
    const app = createApp().register(
      createModule()
        .access('public')
        .get('/env', {
          handler: (ctx) => {
            ctx.runtime.executionCtx?.waitUntil(Promise.resolve());
            return { greeting: (ctx.runtime.env as { GREETING: string }).GREETING };
          },
        }),
    );
    const hono = new Hono<HonoEnv>();
    hono.all('/*', tupikHandler(app));

    const response = await hono.request('/env', undefined, { GREETING: 'oi' }, { waitUntil, passThroughOnException: () => {}, props: {} });
    await expect(response.json()).resolves.toEqual({ greeting: 'oi' });
    expect(waitUntil).toHaveBeenCalledOnce();
  });

  it('runs without an execution context (Node.js)', async () => {
    const app = createApp().register(
      createModule().access('public').get('/ctx', { handler: (ctx) => ({ has: ctx.runtime.executionCtx !== undefined }) }),
    );
    const hono = new Hono();
    hono.all('/*', tupikHandler(app));

    await expect((await hono.request('/ctx')).json()).resolves.toEqual({ has: false });
  });

  it('keeps the method, headers and body, and returns the Tupik headers', async () => {
    const app = createApp().register(
      createModule()
        .access('public')
        .post('/echo', {
          handler: async (ctx) => {
            ctx.header('x-tupik', '1');
            return ctx.status(201).json({ body: await ctx.req.text(), auth: ctx.req.headers.get('authorization') });
          },
        }),
    );
    const hono = new Hono();
    hono.use(async (c, next) => {
      await next();
      c.header('x-hono', 'after');
    });
    hono.route('/api', toHono(app));

    const response = await hono.request('/api/echo', { method: 'POST', body: 'hello', headers: { authorization: 'Bearer t' } });
    expect(response.status).toBe(201);
    expect(response.headers.get('x-tupik')).toBe('1');
    expect(response.headers.get('x-hono')).toBe('after');
    await expect(response.json()).resolves.toEqual({ body: 'hello', auth: 'Bearer t' });
  });

  it('streams the response body', async () => {
    const encoder = new TextEncoder();
    const app = createApp().register(
      createModule()
        .access('public')
        .get('/stream', {
          handler: () =>
            new Response(
              new ReadableStream<Uint8Array>({
                start(controller) {
                  controller.enqueue(encoder.encode('a'));
                  controller.enqueue(encoder.encode('b'));
                  controller.close();
                },
              }),
              { headers: { 'content-type': 'text/plain' } },
            ),
        }),
    );
    const hono = new Hono().route('/v2', toHono(app));

    const response = await hono.request('/v2/stream');
    const reader = response.body?.getReader();
    const chunks: string[] = [];
    const decoder = new TextDecoder();
    for (let read = await reader?.read(); read !== undefined && !read.done; read = await reader?.read()) {
      chunks.push(decoder.decode(read.value));
    }
    expect(chunks).toEqual(['a', 'b']);
  });
});

describe('fallthrough', () => {
  it('sends paths without a Tupik route to the next Hono handler', async () => {
    const hono = new Hono().route('/v2', toHono(usersApp(), { fallthrough: true }));
    hono.get('/v2/legacy', (c) => c.text('hono'));

    const response = await hono.request('/v2/legacy');
    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toBe('hono');
    // Hono's own 404 when nobody else answers.
    expect(await (await hono.request('/v2/nobody')).text()).toBe('404 Not Found');
  });

  it('does not make a mount without fallthrough fall through when another mount of the app enabled it', async () => {
    const app = usersApp();
    const hono = new Hono();
    hono.route('/a', toHono(app, { fallthrough: true }));
    hono.route('/b', toHono(app));
    hono.get('/b/legacy', (c) => c.text('hono'));

    const response = await hono.request('/b/legacy');
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('lets a Hono route declared before the mount keep another method of a Tupik path', async () => {
    const hono = new Hono();
    hono.post('/v2/users/:id', (c) => c.text('hono post'));
    hono.route('/v2', toHono(usersApp(), { fallthrough: true }));

    await expect((await hono.request('/v2/users/1', { method: 'POST' })).text()).resolves.toBe('hono post');
    await expect((await hono.request('/v2/users/1')).json()).resolves.toMatchObject({ id: '1' });
  });

  it('falls through a method the Tupik path does not declare, whatever the registration order', async () => {
    const hono = new Hono();
    hono.route('/v2', toHono(usersApp(), { fallthrough: true }));
    hono.post('/v2/users/:id', (c) => c.text('hono post'));

    await expect((await hono.request('/v2/users/1', { method: 'POST' })).text()).resolves.toBe('hono post');
    await expect((await hono.request('/v2/users/1')).json()).resolves.toMatchObject({ id: '1' });
  });

  it('leaves the app notFound to the app: fallthrough does not replace it', async () => {
    const app = usersApp().notFound(() => new Response('app says no', { status: 404 }));
    const passing = new Hono().route('/v2', toHono(app, { fallthrough: true }));
    passing.get('/v2/legacy', (c) => c.text('hono'));
    expect(await (await passing.request('/v2/legacy')).text()).toBe('hono');
    expect(await (await passing.request('/v2/nobody')).text()).toBe('404 Not Found');

    const direct = new Hono().route('/v2', toHono(app));
    expect(await (await direct.request('/v2/nobody')).text()).toBe('app says no');
  });

  it('keeps a 404 thrown by a Tupik handler', async () => {
    const hono = new Hono().route('/v2', toHono(usersApp(), { fallthrough: true }));
    hono.get('/v2/missing', (c) => c.text('hono'));

    const response = await hono.request('/v2/missing');
    expect(response.status).toBe(404);
    expect(await response.text()).not.toBe('hono');
  });

  it('keeps the owner 404 of a protected route', async () => {
    const app = createApp({ authenticate }).register(
      userModule().get('/notes/:owner', {
        access: { owner: (ctx) => ctx.params.owner },
        handler: () => ({ ok: true }),
      }),
    );
    const hono = new Hono<HonoEnv>();
    hono.use(async (c, next) => {
      c.set('user', { id: 'ana' });
      await next();
    });
    hono.route('/', toHono<HonoEnv>(app, { fallthrough: true }));
    hono.get('/notes/:owner', (c) => c.text('hono'));

    expect((await hono.request('/notes/ana')).status).toBe(200);
    const other = await hono.request('/notes/bia');
    expect(other.status).toBe(404);
    expect(await other.text()).not.toBe('hono');
  });
});

describe('honoAuthenticate', () => {
  function meApp() {
    return createApp({ authenticate }).register(
      userModule().get('/me', { access: 'authenticated', handler: (ctx) => ({ id: ctx.principal.id }) }),
    );
  }

  it('reads the principal set by a Hono middleware', async () => {
    const hono = new Hono<HonoEnv>();
    hono.use('/v2/*', async (c, next) => {
      if (c.req.header('authorization') === 'Bearer ana') c.set('user', { id: 'ana' });
      await next();
    });
    hono.route('/v2', toHono<HonoEnv>(meApp()));

    const ok = await hono.request('/v2/me', { headers: { authorization: 'Bearer ana' } });
    await expect(ok.json()).resolves.toEqual({ id: 'ana' });
    expect((await hono.request('/v2/me')).status).toBe(401);
  });

  it('treats a request that did not come through Hono as anonymous', async () => {
    expect((await meApp().fetch(new Request('http://x/me'))).status).toBe(401);
  });
});
