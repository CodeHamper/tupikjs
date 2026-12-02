import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { createTypedClient } from '../index.js';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const app = createApp()
  .register(createModule('/items').access('public').post('/', {
    handler: (ctx) => {
      ctx.status(201);
      return { created: true, id: 42 };
    },
  }))
  .register(createModule('/items').access('public').get('/:id', { handler: (ctx) => ({ id: ctx.params['id'], tags: ['a'] }) }));

describe('typed client — object-literal handler output (Phase T)', () => {
  it("derives data from the handler's object literal across chained register calls", async () => {
    const client = createTypedClient<typeof app>({
      baseUrl: 'http://api',
      fetch: (async (input: RequestInfo | URL, init?: RequestInit) => app.fetch(new Request(input, init))) as typeof fetch,
    });

    const created = await client.post('/items');
    const item = await client.get('/items/:id', { params: { id: '7' } });
    if (!created.ok || !item.ok) throw new Error('expected both calls to succeed');

    const createdType: Equal<typeof created.data, { created: boolean; id: number }> = true;
    const itemType: Equal<typeof item.data, { id: string | undefined; tags: string[] }> = true;
    expect([createdType, itemType]).toEqual([true, true]);

    expect(created.response.status).toBe(201);
    expect(created.data).toEqual({ created: true, id: 42 });
    expect(item.data).toEqual({ id: '7', tags: ['a'] });
  });
});
