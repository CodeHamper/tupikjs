import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { createTypedClient } from '../index.js';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

/** One module, verbs chained (Phase U), handlers returning object literals. */
const app = createApp().register(
  createModule('/api').access('public')
    .get('/items', { handler: (ctx) => ({ items: [{ id: 1, name: 'a' }], q: ctx.query['q'] }) })
    .post('/items', {
      handler: (ctx) => {
        ctx.status(201);
        return { created: true, id: 2 };
      },
    })
    .get('/items/:id', { handler: (ctx) => ({ id: ctx.params['id'], tags: ['x'] }) })
    .put('/items/:id', { handler: (ctx) => ({ updated: ctx.params['id'] }) })
    .delete('/items/:id', { handler: () => ({ deleted: true as const }) })
    .patch('/items/:id', { handler: async () => ({ patched: 1 }) })
    .get('/health', { handler: () => ({ up: true }) }),
);

describe('typed client — single module with chained verbs (Phase U)', () => {
  it("derives data from each chained route's object literal", async () => {
    const client = createTypedClient<typeof app>({
      baseUrl: 'http://api',
      fetch: (async (input: RequestInfo | URL, init?: RequestInit) => app.fetch(new Request(input, init))) as typeof fetch,
    });

    const list = await client.get('/api/items', { query: { q: 'z' } });
    const created = await client.post('/api/items');
    const item = await client.get('/api/items/:id', { params: { id: '7' } });
    const updated = await client.put('/api/items/:id', { params: { id: '8' } });
    const deleted = await client.delete('/api/items/:id', { params: { id: '9' } });
    const patched = await client.patch('/api/items/:id', { params: { id: '10' } });
    const health = await client.get('/api/health');
    if (!list.ok || !created.ok || !item.ok || !updated.ok || !deleted.ok || !patched.ok || !health.ok) {
      throw new Error('expected every call to succeed');
    }

    const types: [
      Equal<typeof list.data, { items: { id: number; name: string }[]; q: string | string[] | undefined }>,
      Equal<typeof created.data, { created: boolean; id: number }>,
      Equal<typeof item.data, { id: string | undefined; tags: string[] }>,
      Equal<typeof updated.data, { updated: string | undefined }>,
      Equal<typeof deleted.data, { deleted: true }>,
      Equal<typeof patched.data, { patched: number }>,
      Equal<typeof health.data, { up: boolean }>,
    ] = [true, true, true, true, true, true, true];
    expect(types.every(Boolean)).toBe(true);

    expect(list.data).toEqual({ items: [{ id: 1, name: 'a' }], q: 'z' });
    expect(created.response.status).toBe(201);
    expect(created.data).toEqual({ created: true, id: 2 });
    expect(item.data).toEqual({ id: '7', tags: ['x'] });
    expect(updated.data).toEqual({ updated: '8' });
    expect(deleted.data).toEqual({ deleted: true });
    expect(patched.data).toEqual({ patched: 1 });
    expect(health.data).toEqual({ up: true });
  });

  it('rejects paths and methods the chained module does not declare', () => {
    const client = createTypedClient<typeof app>({ baseUrl: 'http://api', fetch: (async () => new Response('{}')) as typeof fetch });
    const reject = (): void => {
      // @ts-expect-error — `/api/nope` is not a route of the module
      void client.get('/api/nope');
      // @ts-expect-error — `/api/health` is GET-only
      void client.post('/api/health');
      // @ts-expect-error — the prefix is part of the path
      void client.get('/items');
    };
    expect(typeof reject).toBe('function');
  });
});
