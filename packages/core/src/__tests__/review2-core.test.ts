import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createContext } from '../context.js';
import { pathnameOf } from '../http.js';
import { createModule } from '../module.js';

function queryOf(url: string): Record<string, string | string[]> {
  const ctx = createContext<Record<string, unknown>>({ req: { url, method: 'GET', headers: new Headers() } as never, deps: {} });
  return { ...(ctx.query as Record<string, string | string[]>) };
}

describe('pathnameOf and query parsing of unusual URLs', () => {
  it('resolves a relative URL the way the query parser does', () => {
    expect(pathnameOf('/users/7?x=1')).toBe('/users/7');
    expect(pathnameOf('/users/7#top')).toBe('/users/7');
    expect(pathnameOf('users/7')).toBe('/users/7');
  });

  it('reads no query from a "?" that sits after the fragment', () => {
    expect(queryOf('http://l/a#frag?x=1')).toEqual({});
    expect(queryOf('http://l/a?x=1#frag?y=2')).toEqual({ x: '1' });
  });
});

describe('route registration is all or nothing', () => {
  it('leaves no route of a refused module registered (duplicate inside the module)', async () => {
    const app = createApp();
    app.register(createModule().get('/keep', { access: 'public', handler: () => 'kept' }));
    const broken = createModule()
      .get('/fresh', { access: 'public', handler: () => 'fresh' })
      .get('/keep', { access: 'public', handler: () => 'again' });
    expect(() => app.register(broken)).toThrow(/Duplicate route/);
    expect((await app.fetch(new Request('http://l/fresh'))).status).toBe(404);
    expect(await (await app.fetch(new Request('http://l/keep'))).text()).toBe('kept');
    expect(app.routes.map((route) => route.path)).toEqual(['/keep']);
  });

  it('rolls back the earlier modules of one register call', async () => {
    const app = createApp();
    const first = createModule().get('/first', { access: 'public', handler: () => 'first' });
    const clash = createModule().get('/first', { access: 'public', handler: () => 'clash' });
    expect(() => app.register(first, clash)).toThrow(/Duplicate route/);
    expect((await app.fetch(new Request('http://l/first'))).status).toBe(404);
    expect(app.routes).toHaveLength(0);
    // The same modules can be registered once the clash is gone.
    app.register(first);
    expect(await (await app.fetch(new Request('http://l/first'))).text()).toBe('first');
  });
});

describe('matches()', () => {
  const app = createApp().register(createModule().get('/items/:id', { access: 'public', handler: () => 'ok' }));

  it('is true only for a route that answers the method and path', () => {
    expect(app.matches(new Request('http://l/items/1'))).toBe(true);
    expect(app.matches(new Request('http://l/items/1', { method: 'HEAD' }))).toBe(true);
    expect(app.matches(new Request('http://l/items/1', { method: 'POST' }))).toBe(false);
    expect(app.matches(new Request('http://l/nope'))).toBe(false);
  });

  it('does not replace the notFound handler', async () => {
    const custom = createApp().notFound(() => new Response('mine', { status: 404 }));
    expect(custom.matches(new Request('http://l/none'))).toBe(false);
    expect(await (await custom.fetch(new Request('http://l/none'))).text()).toBe('mine');
  });
});

describe('request and response bodies are released', () => {
  it('serves a body read through ctx.req.text() only once, also to a stream taken before', async () => {
    let readTaken: (() => unknown) | undefined;
    let readAgain: (() => unknown) | undefined;
    const app = createApp().register(
      createModule().post('/echo', {
        access: 'public',
        handler: async (ctx) => {
          const stream = ctx.req.body;
          const text = await ctx.req.text();
          readTaken = () => stream?.getReader();
          readAgain = () => ctx.req.body?.getReader();
          return text;
        },
      }),
    );
    const response = await app.fetch(
      new Request('http://l/echo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '"hi"' }),
    );
    expect(await response.json()).toBe('hi');
    // Same as a native Request: the stream is spent, taken before or after the read.
    expect(readTaken).toThrow(TypeError);
    expect(readAgain).toThrow(TypeError);
  });

  it('cancels the response body when an onSend hook throws', async () => {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(new TextEncoder().encode('x'));
      },
      cancel() {
        cancelled = true;
      },
    });
    const app = createApp()
      .onSend(() => {
        throw new Error('refused');
      })
      .register(createModule().get('/stream', { access: 'public', handler: () => new Response(body) }));
    const response = await app.fetch(new Request('http://l/stream'));
    expect(response.status).toBe(500);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(cancelled).toBe(true);
  });
});
