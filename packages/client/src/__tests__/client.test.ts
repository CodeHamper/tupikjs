import { describe, expect, it, vi } from 'vitest';
import { createClient } from '../index.js';

function jsonResponse(data: unknown, init?: ResponseInit): Response {
  return new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' }, ...init });
}

describe('@tupik/client — HTTP core (CLNT-01)', () => {
  it('GET returns ok data parsed from JSON', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ id: '1' })) as unknown as typeof fetch;
    const client = createClient({ baseUrl: 'http://api', fetch: fetchMock });
    const result = await client.get('/users/1');
    expect(result.ok).toBe(true);
    expect(result.ok && result.data).toEqual({ id: '1' });
  });

  it('joins baseUrl, interpolates :params, appends query, sends JSON body', async () => {
    let seen: Request | undefined;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      seen = input instanceof Request ? input : new Request(String(input), init);
      return jsonResponse({ ok: true });
    }) as unknown as typeof fetch;
    const client = createClient({ baseUrl: 'http://api/', fetch: fetchMock });
    await client.post('/users/:id', { params: { id: '42' }, query: { notify: 'true' }, body: { name: 'A' } });
    expect(seen?.method).toBe('POST');
    expect(seen?.url).toBe('http://api/users/42?notify=true');
    expect(seen?.headers.get('content-type')).toContain('application/json');
    expect(await seen?.text()).toBe(JSON.stringify({ name: 'A' }));
  });

  it('merges static and per-call headers', async () => {
    let seen: Request | undefined;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => { seen = input instanceof Request ? input : new Request(String(input), init); return jsonResponse({}); }) as unknown as typeof fetch;
    const client = createClient({ baseUrl: 'http://api', fetch: fetchMock, headers: { authorization: 'Bearer x', 'x-a': '1' } });
    await client.get('/ping', { headers: { 'x-b': '2' } });
    expect(seen?.headers.get('authorization')).toBe('Bearer x');
    expect(seen?.headers.get('x-a')).toBe('1');
    expect(seen?.headers.get('x-b')).toBe('2');
  });

  it('returns ok:false with error on non-2xx without throwing', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ message: 'nope' }, { status: 404 })) as unknown as typeof fetch;
    const client = createClient({ baseUrl: 'http://api', fetch: fetchMock });
    const result = await client.get('/missing');
    expect(result.ok).toBe(false);
    expect(!result.ok && result.response?.status).toBe(404);
    expect(!result.ok && result.error).toEqual({ message: 'nope' });
  });
});
