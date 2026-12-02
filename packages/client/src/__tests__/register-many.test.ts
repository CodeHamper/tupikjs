import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { createTypedClient } from '../index.js';

const app = createApp().register(
  createModule('/users').access('public').get('/:id', { handler: (ctx) => ({ id: ctx.params.id }) }),
  createModule('/posts').access('public').post('/', { handler: () => ({ created: true }) }),
);

describe('typed client — routes from a variadic register', () => {
  it('sees every module passed to one register call', async () => {
    const seen: string[] = [];
    const client = createTypedClient<typeof app>({
      baseUrl: 'http://api',
      fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        seen.push(`${request.method} ${new URL(request.url).pathname}`);
        return app.fetch(request);
      }) as typeof fetch,
    });

    const user = await client.get('/users/:id', { params: { id: '7' } });
    const post = await client.post('/posts');
    expect(user.ok && user.data).toEqual({ id: '7' });
    expect(post.ok && post.data).toEqual({ created: true });
    expect(seen).toEqual(['GET /users/7', 'POST /posts']);

    // @ts-expect-error '/missing' is not a registered GET path
    const missing = () => client.get('/missing');
    expect(typeof missing).toBe('function');
  });
});
