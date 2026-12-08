import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createModule } from '../module.js';
import { RadixRouter } from '../router/radix.js';
import type { StandardSchemaV1 } from '../types.js';

function passthrough<T>(): StandardSchemaV1<unknown, T> {
  return { '~standard': { version: 1, vendor: 'test', validate: (value) => ({ value: value as T }) } };
}

function request(path: string, init?: RequestInit): Request {
  return new Request('http://localhost' + path, init);
}

function postJson(path: string, body: unknown, headers: Record<string, string> = {}): Request {
  return request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

describe('B2 — status and headers survive object/string/void results', () => {
  it('keeps ctx.status() and middleware headers when the handler returns an object', async () => {
    const app = createApp().register(
      createModule().access('public')
        .use(async (ctx, next) => {
          ctx.header('x-mw', '1');
          return next();
        })
        .post('/items', {
          handler: (ctx) => {
            ctx.status(201);
            return { created: true };
          },
        }),
    );

    const response = await app.fetch(postJson('/items', {}));

    expect(response.status).toBe(201);
    expect(response.headers.get('x-mw')).toBe('1');
    expect(response.headers.get('content-type')).toContain('application/json');
    await expect(response.json()).resolves.toEqual({ created: true });
  });

  it('keeps status and headers for string results', async () => {
    const app = createApp().register(
      createModule().access('public').get('/s', { handler: (ctx) => { ctx.status(202).header('x-a', 'b'); return 'hi'; } }),
    );
    const response = await app.fetch(request('/s'));
    expect(response.status).toBe(202);
    expect(response.headers.get('x-a')).toBe('b');
    expect(response.headers.get('content-type')).toContain('text/plain');
  });

  it('answers 204 for void results but keeps headers', async () => {
    const app = createApp().register(
      createModule().access('public').get('/v', { handler: (ctx) => { ctx.header('x-v', '1'); } }),
    );
    const response = await app.fetch(request('/v'));
    expect(response.status).toBe(204);
    expect(response.headers.get('x-v')).toBe('1');
  });
});

describe('M1 — route params are percent-decoded', () => {
  it('decodes params and wildcards', async () => {
    const app = createApp().register(
      createModule().access('public')
        .get('/u/:name', { handler: (ctx) => ({ name: ctx.params.name }) })
        .get('/files/*path', { handler: (ctx) => ({ path: ctx.params['path'] }) }),
    );

    await expect((await app.fetch(request('/u/jo%C3%A3o'))).json()).resolves.toEqual({ name: 'joão' });
    await expect((await app.fetch(request('/files/a%20b/c'))).json()).resolves.toEqual({ path: 'a b/c' });
  });

  it('answers 400 for malformed percent-encoding', async () => {
    const app = createApp().register(createModule().access('public').get('/u/:name', { handler: () => 'x' }));
    const response = await app.fetch(request('/u/%E0%A4%A'));
    expect(response.status).toBe(400);
  });

  it('MatchState decodes on demand', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/u/:name', 'u');
    const state = router.createState();
    expect(router.matchInto('GET', '/u/a%2Fb', state)).toBe(true);
    // `%2F` stays encoded (no `/` from a single segment), other escapes decode.
    expect(state.param('name')).toBe('a%2Fb');
    expect(state.params()).toEqual({ name: 'a%2Fb' });
  });
});

describe('M2 — request body handling', () => {
  it('keeps ctx.req readable after JSON parsing', async () => {
    const app = createApp().register(
      createModule().access('public').post('/hook', {
        handler: async (ctx) => ({ raw: await ctx.req.text(), parsed: ctx.body }),
      }),
    );
    const response = await app.fetch(postJson('/hook', { a: 1 }));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ raw: '{"a":1}', parsed: { a: 1 } });
  });

  it('answers 413 when the body exceeds bodyLimit', async () => {
    const app = createApp({ bodyLimit: 8 }).register(
      createModule().access('public').post('/big', { handler: (ctx) => ({ body: ctx.body }) }),
    );
    const response = await app.fetch(postJson('/big', { long: 'xxxxxxxxxxxxxxxx' }));
    expect(response.status).toBe(413);
  });

  it('answers 413 for oversized bodies without content-length', async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"a":"'));
        controller.enqueue(new TextEncoder().encode('y'.repeat(64)));
        controller.enqueue(new TextEncoder().encode('"}'));
        controller.close();
      },
    });
    const app = createApp({ bodyLimit: 16 }).register(
      createModule().access('public').post('/big', { handler: (ctx) => ({ body: ctx.body }) }),
    );
    const response = await app.fetch(
      new Request('http://localhost/big', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: stream,
        // Required by undici for streamed request bodies.
        duplex: 'half',
      } as RequestInit),
    );
    expect(response.status).toBe(413);
  });

  it('answers 415 when a body schema exists and the content-type is not JSON', async () => {
    const app = createApp().register(
      createModule().access('public').post('/typed', { schema: { body: passthrough<{ a: number }>() }, handler: (ctx) => ctx.body }),
    );
    const response = await app.fetch(
      request('/typed', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: 'a=1' }),
    );
    expect(response.status).toBe(415);
  });
});

describe('M9 — lifecycle order and short-circuit', () => {
  it('runs onRequest before body parsing and validation', async () => {
    const log: string[] = [];
    const body: StandardSchemaV1<unknown, unknown> = {
      '~standard': {
        version: 1,
        vendor: 'test',
        validate: (value) => {
          log.push('validate');
          return { value };
        },
      },
    };
    const app = createApp().register(
      createModule().access('public')
        .onRequest(() => { log.push('onRequest'); })
        .preHandler(() => { log.push('preHandler'); })
        .post('/x', { schema: { body }, handler: () => { log.push('handler'); return 'ok'; } }),
    );
    await app.fetch(postJson('/x', {}));
    expect(log).toEqual(['onRequest', 'validate', 'preHandler', 'handler']);
  });

  it('lets onRequest short-circuit with a Response before parsing the body', async () => {
    let validated = false;
    const body: StandardSchemaV1 = {
      '~standard': { version: 1, vendor: 'test', validate: (value) => { validated = true; return { value }; } },
    };
    const app = createApp().register(
      createModule().access('public')
        .onRequest((ctx) => (ctx.req.headers.get('authorization') === null ? new Response('no', { status: 401 }) : undefined))
        .post('/x', { schema: { body }, handler: () => 'ok' }),
    );
    const response = await app.fetch(postJson('/x', {}));
    expect(response.status).toBe(401);
    expect(validated).toBe(false);
  });

  it('runs onRequest even when validation fails', async () => {
    const log: string[] = [];
    const body: StandardSchemaV1 = {
      '~standard': { version: 1, vendor: 'test', validate: () => ({ issues: [{ message: 'bad' }] }) },
    };
    const app = createApp().register(
      createModule().access('public')
        .onRequest(() => { log.push('onRequest'); })
        .post('/x', { schema: { body }, handler: () => 'ok' }),
    );
    const response = await app.fetch(postJson('/x', {}));
    expect(response.status).toBe(400);
    expect(log).toEqual(['onRequest']);
  });

  it('lets preHandler short-circuit with a Response', async () => {
    const app = createApp().register(
      createModule().access('public')
        .preHandler(() => new Response('blocked', { status: 403 }))
        .get('/x', { handler: () => 'ok' }),
    );
    const response = await app.fetch(request('/x'));
    expect(response.status).toBe(403);
  });
});

describe('M10 — module hooks are scoped to their routes', () => {
  it('does not run module A hooks on module B routes', async () => {
    const log: string[] = [];
    const a = createModule('/a').access('public')
      .onRequest(() => { log.push('a:request'); })
      .onSend(() => { log.push('a:send'); })
      .get('/', { handler: () => 'a' });
    const b = createModule('/b').access('public').get('/', { handler: () => 'b' });
    const app = createApp().register(a).register(b);

    await app.fetch(request('/b'));
    expect(log).toEqual([]);

    await app.fetch(request('/a'));
    expect(log).toEqual(['a:request', 'a:send']);
  });

  it('offers app-level hooks and middleware for every route', async () => {
    const log: string[] = [];
    const app = createApp()
      .use(async (ctx, next) => {
        log.push('app:mw');
        ctx.header('x-global', '1');
        return next();
      })
      .onRequest(() => { log.push('app:request'); })
      .onSend(() => { log.push('app:send'); })
      .register(
        createModule().access('public')
          .onRequest(() => { log.push('mod:request'); })
          .onSend(() => { log.push('mod:send'); })
          .get('/', { handler: () => { log.push('handler'); return 'ok'; } }),
      );

    const response = await app.fetch(request('/'));
    expect(response.headers.get('x-global')).toBe('1');
    expect(log).toEqual(['app:request', 'mod:request', 'app:mw', 'handler', 'mod:send', 'app:send']);
  });

  it('lets app-level onError handle errors from any module', async () => {
    const app = createApp()
      .onError(() => new Response('global', { status: 503 }))
      .register(createModule().access('public').get('/', { handler: () => { throw new Error('x'); } }));
    const response = await app.fetch(request('/'));
    expect(response.status).toBe(503);
  });
});

describe('M11 — router cache and state stay coherent after insert', () => {
  it('invalidates the cache when a route is inserted', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/a/:x', 'param');
    expect(router.match('GET', '/a/1')?.value).toBe('param');
    router.insert('GET', '/a/1', 'static');
    expect(router.match('GET', '/a/1')?.value).toBe('static');
  });

  it('grows a MatchState created before a route with more params', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/a/:x', 'one');
    const state = router.createState();
    router.insert('GET', '/b/:x/:y/:z', 'three');

    expect(router.matchInto('GET', '/b/1/2/3', state)).toBe(true);
    expect(state.params()).toEqual({ x: '1', y: '2', z: '3' });
    // Second lookup comes from the cache and must load into the grown state.
    const other = new RadixRouter<string>();
    other.insert('GET', '/b/:x/:y/:z', 'three');
    const small = new RadixRouter<string>().createState();
    expect(other.matchInto('GET', '/b/1/2/3', other.createState())).toBe(true);
    expect(other.matchInto('GET', '/b/1/2/3', small)).toBe(true);
    expect(small.params()).toEqual({ x: '1', y: '2', z: '3' });
  });
});

describe('M12 — cache eviction is amortized O(1) (second chance)', () => {
  it('keeps recently hit entries and evicts an unreferenced one', () => {
    const router = new RadixRouter<string>({ cacheSize: 2 });
    router.insert('GET', '/items/:id', 'item');
    const state = router.createState();

    router.matchInto('GET', '/items/1', state);
    router.matchInto('GET', '/items/2', state);
    router.matchInto('GET', '/items/1', state); // 1 becomes most recent
    router.matchInto('GET', '/items/3', state); // evicts 2

    const before = router.cacheStats.hits;
    router.matchInto('GET', '/items/1', state);
    expect(router.cacheStats.hits).toBe(before + 1);
    router.matchInto('GET', '/items/2', state);
    expect(router.cacheStats.hits).toBe(before + 1);
    expect(router.cacheStats.evictions).toBeGreaterThanOrEqual(1);
  });

  it('evicts one entry per miss under a flood of unique paths', () => {
    const router = new RadixRouter<string>({ cacheSize: 1024 });
    router.insert('GET', '/users/:id', 'u');
    const state = router.createState();
    for (let i = 0; i < 50_000; i += 1) router.matchInto('GET', '/users/' + i, state);
    expect(router.cacheStats.evictions).toBe(50_000 - 1024);
  });
});
