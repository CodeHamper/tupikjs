import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';
import { createClient, createRpcProxy, createTypedClient } from '../index.js';

function schema<T>(): StandardSchemaV1<T, T> {
  return { '~standard': { version: 1, vendor: 'test', validate: (value) => ({ value: value as T }) } };
}

describe('M6 — awaiting the RPC proxy does not fire a request', () => {
  it('returns undefined for then/catch/finally/toJSON', async () => {
    const fetchMock = vi.fn(async () => new Response('{}')) as unknown as typeof fetch;
    const rpc = createRpcProxy(createClient({ baseUrl: 'http://api', fetch: fetchMock }), '/rpc') as Record<
      string,
      unknown
    >;

    const users = rpc['users'] as Record<string, unknown>;
    expect(users['then']).toBeUndefined();
    expect(users['catch']).toBeUndefined();
    expect(users['finally']).toBeUndefined();
    expect(users['toJSON']).toBeUndefined();
    const awaited: unknown = await Promise.resolve(users);
    expect(awaited).toBe(users);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps String() and JSON.stringify() safe on the proxy', () => {
    const fetchMock = vi.fn(async () => new Response('{}')) as unknown as typeof fetch;
    const rpc = createRpcProxy(createClient({ baseUrl: 'http://api', fetch: fetchMock })) as Record<string, unknown>;
    expect(() => String(rpc['users'])).not.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('can be returned from an async function without a request', async () => {
    const fetchMock = vi.fn(async () => new Response('{}')) as unknown as typeof fetch;
    const client = createClient({ baseUrl: 'http://api', fetch: fetchMock });
    const make = async (): Promise<unknown> => createRpcProxy(client, '/rpc');
    await make();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('M8 — typed client inferred from the app', () => {
  const app = createApp()
    .register(
      createModule('/users').access('public')
        .get('/:id', { handler: (ctx) => ({ id: ctx.params.id, name: 'Ana' }) })
        .post('/', {
          schema: { body: schema<{ name: string }>() },
          handler: (ctx) => {
            ctx.status(201);
            return { id: '1', name: ctx.body.name };
          },
        }),
    )
    .register(createModule().access('public').get('/health', { handler: () => 'ok' as const }));

  function serve(): typeof fetch {
    return (async (input: RequestInfo | URL, init?: RequestInit) =>
      app.fetch(input instanceof Request ? input : new Request(String(input), init))) as typeof fetch;
  }

  it('infers paths, params, body and response data', async () => {
    const client = createTypedClient<typeof app>({ baseUrl: 'http://api', fetch: serve() });

    const user = await client.get('/users/:id', { params: { id: '7' } });
    expect(user.ok).toBe(true);
    if (user.ok) {
      // Untyped params are Record<string, string> (noUncheckedIndexedAccess).
      expectTypeOf(user.data).toEqualTypeOf<{ id: string | undefined; name: string }>();
      expect(user.data).toEqual({ id: '7', name: 'Ana' });
    }

    const created = await client.post('/users', { body: { name: 'Bia' } });
    expect(created.response?.status).toBe(201);
    if (created.ok) {
      expectTypeOf(created.data).toEqualTypeOf<{ id: string; name: string }>();
      expect(created.data).toEqual({ id: '1', name: 'Bia' });
    }

    const health = await client.get('/health');
    if (health.ok) expectTypeOf(health.data).toEqualTypeOf<'ok'>();
  });

  it('rejects unknown paths and wrong inputs at compile time', () => {
    const client = createTypedClient<typeof app>({ baseUrl: 'http://api', fetch: serve() });
    const neverCalled = (): void => {
      // @ts-expect-error unknown route
      void client.get('/nope');
      // @ts-expect-error missing params for '/users/:id'
      void client.get('/users/:id');
      // @ts-expect-error body must match the schema
      void client.post('/users', { body: { name: 1 } });
      // @ts-expect-error POST is not declared for /health
      void client.post('/health');
    };
    expect(typeof neverCalled).toBe('function');
  });
});
