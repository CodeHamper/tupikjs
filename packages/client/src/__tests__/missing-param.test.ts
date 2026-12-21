import { describe, expect, it } from 'vitest';
import { createClient } from '../client.js';

function capture(): { fetch: typeof fetch; urls: string[] } {
  const urls: string[] = [];
  const fetchImpl = (async (input: RequestInfo | URL) => {
    urls.push((input as Request).url);
    return new Response('{}', { headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  return { fetch: fetchImpl, urls };
}

/** Params as a caller without types may pass them: a missing value is `undefined`, `null` or `''`. */
const loose = (params: Record<string, string | null | undefined>): Record<string, string> => params as Record<string, string>;

describe('@tupik/client — a route param without a value', () => {
  it('throws before any request when the params object is missing altogether', async () => {
    const server = capture();
    const client = createClient({ baseUrl: 'http://h', fetch: server.fetch });
    await expect(client.get('/p/:id')).rejects.toThrow(/Missing route param: id \(GET \/p\/:id\)/);
    expect(server.urls).toEqual([]);
  });

  it.each([
    ['undefined', { id: undefined }, 'it is undefined'],
    ['null', { id: null }, 'it is null'],
    ['an empty string', { id: '' }, 'it is an empty string'],
  ])('names the param, the method and the path when it is %s', async (_name, params, reason) => {
    const server = capture();
    const client = createClient({ baseUrl: 'http://h', fetch: server.fetch });
    const call = client.delete('/items/:id/tags', { params: loose(params) });
    await expect(call).rejects.toThrow(`Missing route param: id (DELETE /items/:id/tags): ${reason}.`);
    await expect(call).rejects.toThrow('Pass a value for id in the params option.');
    expect(server.urls).toEqual([]);
  });

  it('also refuses a wildcard param without a value, before the request', async () => {
    const server = capture();
    const client = createClient({ baseUrl: 'http://h', fetch: server.fetch });
    await expect(client.get('/files/*rest', { params: loose({ rest: '' }) })).rejects.toThrow('Missing route param: rest (GET /files/*rest)');
    await expect(client.get('/files/*')).rejects.toThrow('Missing route param: * (GET /files/*)');
    expect(server.urls).toEqual([]);
  });

  it('keeps sending paths that have no placeholders, with or without params, and ports in the base URL', async () => {
    const server = capture();
    const client = createClient({ baseUrl: 'http://localhost:3000', fetch: server.fetch });
    await client.get('/health');
    await client.get('/items/:id', { params: { id: '7' } });
    expect(server.urls).toEqual(['http://localhost:3000/health', 'http://localhost:3000/items/7']);
  });
});
