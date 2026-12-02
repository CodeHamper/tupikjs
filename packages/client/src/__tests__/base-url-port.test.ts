import { describe, expect, it } from 'vitest';
import { createClient } from '../index.js';

function capture(): { fetch: typeof fetch; urls: string[] } {
  const urls: string[] = [];
  const fetchImpl = async (input: RequestInfo | URL): Promise<Response> => {
    urls.push(input instanceof Request ? input.url : String(input));
    return new Response('{}', { headers: { 'content-type': 'application/json' } });
  };
  return { fetch: fetchImpl, urls };
}

describe('@tupik/client — baseUrl with a port (found by the Phase X tarball smoke)', () => {
  it('interpolates :params only in the route path, never in the baseUrl port', async () => {
    const { fetch, urls } = capture();
    const client = createClient({ baseUrl: 'http://127.0.0.1:35719', fetch });
    const result = await client.get('/users/:id', { params: { id: '42' } });
    expect(result.ok).toBe(true);
    expect(urls).toEqual(['http://127.0.0.1:35719/users/42']);
  });

  it('keeps a baseUrl path segment that looks like a param untouched', async () => {
    const { fetch, urls } = capture();
    const client = createClient({ baseUrl: 'http://localhost:3000/v1/', fetch });
    await client.delete('/items/:itemId/tags/:tag', { params: { itemId: 'a b', tag: 'x' }, query: { force: true } });
    expect(urls).toEqual(['http://localhost:3000/v1/items/a%20b/tags/x?force=true']);
  });
});
