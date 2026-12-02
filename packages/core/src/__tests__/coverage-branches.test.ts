import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createModule } from '../module.js';
import type { StandardSchemaV1 } from '../types.js';

function schemaOf(validate: (value: unknown) => StandardSchemaV1.Result<unknown>): StandardSchemaV1 {
  return { '~standard': { version: 1, vendor: 'test', validate } };
}

describe('@tupik/core — app surface and lifecycle', () => {
  it('exposes services and runs startup, preHandler and shutdown hooks in order', async () => {
    const calls: string[] = [];
    const services = { db: 'memory' };
    const app = createApp({ services })
      .onStartup(() => { calls.push('startup'); })
      .onShutdown(() => { calls.push('shutdown'); })
      .preHandler((ctx) => { calls.push('pre:' + ctx.deps.db); });
    app.register(createModule<typeof services>().access('public').get('/x', { handler: () => { calls.push('handler'); return 'ok'; } }));
    expect(app.services).toBe(services);

    await app.start();
    expect(await (await app.fetch(new Request('http://h/x'))).text()).toBe('ok');
    await app.stop();
    expect(calls).toEqual(['startup', 'pre:memory', 'handler', 'shutdown']);
  });

  it('normalizes a module prefix with a trailing slash', async () => {
    const app = createApp().register(createModule('/api/').access('public').get('/v', { handler: () => 'v' }));
    expect(app.routes.map((route) => route.path)).toEqual(['/api/v']);
    expect((await app.fetch(new Request('http://h/api/v'))).status).toBe(200);
  });
});

describe('@tupik/core — validation pointers', () => {
  it('maps object path segments and escapes ~ and / in JSON pointers', async () => {
    const body = schemaOf(() => ({ issues: [{ message: 'bad', path: [{ key: 'a/b' }, 'c~d', 0] }] }));
    const app = createApp().register(createModule().access('public').post('/v', { schema: { body }, handler: () => 'ok' }));
    const res = await app.fetch(new Request('http://h/v', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }));
    expect(res.status).toBe(400);
    expect(JSON.stringify(await res.json())).toContain('/body/a~1b/c~0d/0');
  });

  it('treats a non-Error thrown by a validator as an internal error', async () => {
    const query = schemaOf(() => { throw 'nope'; });
    const app = createApp().register(createModule().access('public').get('/q', { schema: { query }, handler: () => 'ok' }));
    app.onError(() => undefined);
    const res = await app.fetch(new Request('http://h/q'));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal Server Error' });
  });
});

describe('@tupik/core — request edges', () => {
  it('treats content-length 0 as no body and ignores a non-JSON body without a schema', async () => {
    const app = createApp().register(createModule().access('public').post('/b', { handler: (ctx) => ({ body: ctx.body ?? null }) }));
    const empty = await app.fetch(new Request('http://h/b', { method: 'POST', headers: { 'content-length': '0' }, body: '' }));
    expect(await empty.json()).toEqual({ body: null });
    const text = await app.fetch(new Request('http://h/b', { method: 'POST', body: 'plain' }));
    expect(await text.json()).toEqual({ body: null });
  });

  it('strips a fragment from the request URL before routing', async () => {
    const app = createApp().register(createModule().access('public').get('/frag', { handler: () => 'f' }));
    expect(await (await app.fetch(new Request('http://h/frag#top'))).text()).toBe('f');
  });
});
