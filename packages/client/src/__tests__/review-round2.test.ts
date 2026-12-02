import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { createClient, createTypedClient } from '../index.js';

interface Deps extends Record<string, unknown> {
  greeting: string;
}

describe('M8 — wide module prefixes never match arbitrary paths', () => {
  // `createModule<Deps>('/users').access('public')` cannot infer the prefix literal (TPrefix is
  // the wide `string`), so its routes must not be exposed to the typed client.
  const wide = createApp<Deps>({ services: { greeting: 'hi' } }).register(
    createModule<Deps>('/users').access('public').get('/:id', { handler: (ctx) => ({ id: ctx.params['id'] }) }),
  );
  // Passing the prefix as a type argument keeps the routes typed.
  const literal = createApp<Deps>({ services: { greeting: 'hi' } }).register(
    createModule<Deps, '/users'>('/users').access('public').get('/:id', { handler: (ctx) => ({ id: ctx.params['id'] }) }),
  );

  it('rejects paths from modules with a non-literal prefix', () => {
    const client = createTypedClient<typeof wide>({ baseUrl: 'http://api', fetch: vi.fn() as unknown as typeof fetch });
    const neverCalled = (): void => {
      // @ts-expect-error a wide prefix must not accept an arbitrary path
      void client.get('/anything/:id', { params: { id: '1' } });
    };
    expect(typeof neverCalled).toBe('function');
  });

  it('rejects modules whose prefix is a runtime string', () => {
    const prefix: string = '/dyn';
    const app = createApp().register(createModule(prefix).access('public').get('/:id', { handler: () => 'x' }));
    const client = createTypedClient<typeof app>({ baseUrl: 'http://api', fetch: vi.fn() as unknown as typeof fetch });
    const neverCalled = (): void => {
      // @ts-expect-error a runtime prefix must not accept an arbitrary path
      void client.get('/anything/:id', { params: { id: '1' } });
    };
    expect(typeof neverCalled).toBe('function');
  });

  it('keeps routes typed when the prefix is passed as a type argument', async () => {
    const client = createTypedClient<typeof literal>({
      baseUrl: 'http://api',
      fetch: (async (input: RequestInfo | URL, init?: RequestInit) =>
        literal.fetch(input instanceof Request ? input : new Request(String(input), init))) as typeof fetch,
    });
    const result = await client.get('/users/:id', { params: { id: '7' } });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expectTypeOf(result.data).toEqualTypeOf<{ id: string | undefined }>();
      expect(result.data).toEqual({ id: '7' });
    }
    const neverCalled = (): void => {
      // @ts-expect-error only the declared prefix is accepted
      void client.get('/anything/:id', { params: { id: '1' } });
    };
    expect(typeof neverCalled).toBe('function');
  });
});

describe('M8 — HEAD and OPTIONS in the typed client', () => {
  const app = createApp().register(
    createModule('/r').access('public')
      .head('/', { handler: () => undefined })
      .options('/', { handler: (ctx) => ctx.header('allow', 'GET, HEAD, OPTIONS').text('') }),
  );

  it('exposes typed head() and options()', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
      app.fetch(input instanceof Request ? input : new Request(String(input), init)),
    );
    const client = createTypedClient<typeof app>({ baseUrl: 'http://api', fetch: fetchMock as typeof fetch });

    const head = await client.head('/r');
    // A void handler answers 204 (core contract, see pipeline.toResponse).
    expect(head.response?.status).toBe(204);
    const options = await client.options('/r');
    expect(options.response?.headers.get('allow')).toBe('GET, HEAD, OPTIONS');
    // TupikClient calls `fetch(request)` with a single `Request`.
    expect(fetchMock.mock.calls.map((call) => (call[0] as Request).method)).toEqual(['HEAD', 'OPTIONS']);

    const neverCalled = (): void => {
      // @ts-expect-error HEAD is not declared for /nope
      void client.head('/nope');
    };
    expect(typeof neverCalled).toBe('function');
  });

  it('exposes head() and options() on the untyped client', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    const client = createClient({ baseUrl: 'http://api', fetch: fetchMock as unknown as typeof fetch });
    await client.head('/x');
    await client.options('/x');
    expect(fetchMock.mock.calls.map((call) => ((call as unknown[])[0] as Request).method)).toEqual([
      'HEAD',
      'OPTIONS',
    ]);
  });
});
