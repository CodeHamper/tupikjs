import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { createBunHandler, serveBun, toBunPath } from '../index.js';
import type { BunApp, BunRouteHandler, BunRuntime, BunServer } from '../index.js';

function app() {
  return createApp().register(createModule().access('public').get('/ping', { handler: () => 'pong' }));
}

describe('@tupik/bun', () => {
  it('createBunHandler is a Bun.serve-compatible fetch', async () => {
    const response = await createBunHandler(app())(new Request('http://bun/ping'));
    expect(await response.text()).toBe('pong');
  });

  it('serveBun delegates to Bun.serve with the fetch handler', () => {
    let captured: { fetch?: BunRouteHandler; port?: number; hostname?: string } | undefined;
    const server: BunServer = { stop() {} };
    const fake: BunRuntime = {
      serve(options) {
        captured = options;
        return server;
      },
    };
    const result = serveBun(app(), { port: 3000, hostname: '0.0.0.0', bun: fake });
    expect(result).toBe(server);
    expect(captured?.port).toBe(3000);
    expect(captured?.hostname).toBe('0.0.0.0');
    expect(typeof captured?.fetch).toBe('function');
  });

  it('serveBun throws when no Bun runtime is available', () => {
    expect(() => serveBun(app())).toThrow(/Bun runtime not found/);
  });
});

describe('@tupik/bun — optional serve options', () => {
  it('omits port and hostname when not provided', () => {
    let captured: Record<string, unknown> | undefined;
    const fake: BunRuntime = {
      serve(options) {
        captured = { ...options };
        return { stop() {} };
      },
    };
    serveBun(app(), { bun: fake });
    expect(Object.keys(captured ?? {})).toEqual(['fetch', 'routes']);
  });
});

describe('@tupik/bun — native routes (Fase 7)', () => {
  function capture(target: BunApp) {
    let captured: { fetch: BunRouteHandler; routes?: Record<string, BunRouteHandler> } | undefined;
    serveBun(target, {
      bun: {
        serve(options) {
          captured = options;
          return { stop() {} };
        },
      },
    });
    if (captured === undefined) throw new Error('serve not called');
    return captured;
  }

  it('maps registered paths to Bun routes, falling back to fetch for the rest', async () => {
    const target = createApp().register(
      createModule()
        .access('public')
        .get('/ping', { handler: () => 'pong' })
        .get('/users/:id', { handler: (ctx) => ({ id: ctx.params.id }) })
        .post('/users/:id', { handler: () => 'posted' })
        .get('/files/*rest', { handler: (ctx) => ({ rest: ctx.params.rest }) }),
    );
    const { fetch, routes } = capture(target);
    expect(Object.keys(routes ?? {}).sort()).toEqual(['/files/*', '/ping', '/users/:id']);
    const users = routes?.['/users/:id'];
    if (users === undefined) throw new Error('missing route');
    // The app still resolves the route itself: params, method and 405 behave as with fetch.
    expect(await (await users(new Request('http://bun/users/a%20b'))).json()).toEqual({ id: 'a b' });
    expect(await (await users(new Request('http://bun/users/1', { method: 'POST' }))).text()).toBe('posted');
    expect((await users(new Request('http://bun/users/1', { method: 'DELETE' }))).status).toBe(405);
    expect((await fetch(new Request('http://bun/nope'))).status).toBe(404);
  });

  it('answers synchronously through app.handle when nothing awaits', () => {
    const target = createApp().register(createModule().access('public').get('/ping', { handler: () => 'pong' }));
    const result = capture(target).routes?.['/ping']?.(new Request('http://bun/ping'));
    expect(result).toBeInstanceOf(Response);
  });

  it('translates only the paths Bun expresses with the same meaning', () => {
    expect(toBunPath('/a/:id/b')).toBe('/a/:id/b');
    expect(toBunPath('/static/*path')).toBe('/static/*');
    expect(toBunPath('/static/*')).toBe('/static/*');
    expect(toBunPath('/caf\u00e9')).toBeUndefined();
    expect(toBunPath('/a b')).toBeUndefined();
  });
});

describe('@tupik/bun — other Bun.serve options', () => {
  it('forwards every other Bun.serve option and keeps fetch under the adapter', () => {
    let captured: Record<string, unknown> | undefined;
    const fake: BunRuntime = {
      serve(options) {
        captured = { ...options };
        return { port: 4100, stop() {} };
      },
    };
    const server = serveBun(app(), { bun: fake, port: 4100, idleTimeout: 10, maxRequestBodySize: 2048, fetch: 'ignored' } as Parameters<typeof serveBun>[1]);
    expect(captured?.['idleTimeout']).toBe(10);
    expect(captured?.['maxRequestBodySize']).toBe(2048);
    expect(captured?.['port']).toBe(4100);
    expect(typeof captured?.['fetch']).toBe('function');
    expect(server.port).toBe(4100);
  });
});
