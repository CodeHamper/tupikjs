import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';
import { createTypedClient } from '../index.js';

interface Item { name: string }

/** Schema with a typed input so a body requirement would show in the call type. */
interface ItemSchema extends StandardSchemaV1 {
  readonly '~standard': StandardSchemaV1['~standard'] & {
    readonly types?: { readonly input: Item; readonly output: Item };
  };
}

const itemSchema: ItemSchema = {
  '~standard': { version: 1, vendor: 'body-by-method-test', validate: (value: unknown) => ({ value }) },
};

const items = createModule('/items').access('public')
  .get('/search', { schema: { body: itemSchema }, handler: (ctx) => ctx.json({ found: 0 }) })
  .post('/create', { schema: { body: itemSchema }, handler: (ctx) => ctx.status(201).json({ name: 'a' }) });

const app = createApp().register(items);
const client = createTypedClient<typeof app>({
  baseUrl: 'http://api',
  fetch: (async (input: RequestInfo | URL, init?: RequestInit) =>
    app.fetch(input instanceof Request ? input : new Request(String(input), init))) as typeof fetch,
});

describe('typed client — body by HTTP method', () => {
  it('lets GET omit the body even when the route declares a body schema', async () => {
    // A GET can never carry a body (the runtime refuses it), so the type must not require one.
    const result = await client.get('/items/search');
    expect(result.ok).toBe(true);
  });

  it('refuses a body on GET at compile time and at runtime', async () => {
    // @ts-expect-error GET requests cannot carry a body
    const typed = client.get('/items/search', { body: { name: 'x' } });
    await expect(typed).rejects.toThrow(TypeError);
  });

  it('still requires the body on POST when the route declares one', async () => {
    // @ts-expect-error POST route with a body schema needs a body
    const missing = client.post('/items/create');
    await expect(missing).resolves.toBeDefined();
  });
});
