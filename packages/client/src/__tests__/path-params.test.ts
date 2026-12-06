import { describe, expect, expectTypeOf, it } from 'vitest';
import { createClient } from '../client.js';
import type { PathParams } from '../typed.js';

function capture(): { fetch: typeof fetch; urls: string[] } {
  const urls: string[] = [];
  const fetchImpl = (async (input: RequestInfo | URL) => {
    urls.push((input as Request).url);
    return new Response('{}', { headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  return { fetch: fetchImpl, urls };
}

describe('@tupik/client — PathParams type', () => {
  it('names named wildcards by their name and the bare wildcard as "*"', () => {
    expectTypeOf<PathParams<'/files/*rest'>>().toEqualTypeOf<{ rest: string }>();
    expectTypeOf<PathParams<'/files/*'>>().toEqualTypeOf<{ '*': string }>();
    expectTypeOf<PathParams<'/users/:id/*rest'>>().toEqualTypeOf<{ id: string } & { rest: string }>();
  });

  it('keeps params for plain placeholders and unknown for static paths', () => {
    expectTypeOf<PathParams<'/users/:id'>>().toEqualTypeOf<{ id: string }>();
    expectTypeOf<PathParams<'/health'>>().toEqualTypeOf<unknown>();
  });
});

describe('@tupik/client — path interpolation (runtime)', () => {
  it('interpolates a named wildcard per subsegment, keeping the slashes', async () => {
    const server = capture();
    const client = createClient({ baseUrl: 'http://h', fetch: server.fetch });
    await client.get('/files/*rest', { params: { rest: 'a/b c' } });
    expect(server.urls).toEqual(['http://h/files/a/b%20c']);
  });

  it('interpolates the bare wildcard under the key "*"', async () => {
    const server = capture();
    const client = createClient({ baseUrl: 'http://h', fetch: server.fetch });
    await client.get('/static/*', { params: { '*': 'css/site.css' } });
    expect(server.urls).toEqual(['http://h/static/css/site.css']);
  });

  it('encodes a slash inside a plain param as %2F and keeps encoded characters', async () => {
    const server = capture();
    const client = createClient({ baseUrl: 'http://h', fetch: server.fetch });
    await client.get('/users/:id/*rest', { params: { id: 'a/b', rest: 'x?y#z/%2e' } });
    expect(server.urls).toEqual(['http://h/users/a%2Fb/x%3Fy%23z/%252e']);
  });

  it('refuses dot-segments inside a wildcard value', async () => {
    const server = capture();
    const client = createClient({ baseUrl: 'http://h', fetch: server.fetch });
    await expect(client.get('/files/*rest', { params: { rest: '../secret' } })).rejects.toThrow(TypeError);
    await expect(client.get('/files/*rest', { params: { rest: 'a/./b' } })).rejects.toThrow(TypeError);
    await expect(client.get('/files/*', { params: { '*': 'a/..' } })).rejects.toThrow(TypeError);
    expect(server.urls).toEqual([]);
  });

  it('reports a missing wildcard param', async () => {
    const client = createClient({ baseUrl: 'http://h', fetch: capture().fetch });
    await expect(client.get('/files/*rest', { params: {} })).rejects.toThrow('Missing route param: rest');
    await expect(client.get('/files/*', { params: {} })).rejects.toThrow('Missing route param: *');
  });

  it('does not read inherited object members as param values', async () => {
    const server = capture();
    const client = createClient({ baseUrl: 'http://h', fetch: server.fetch });
    await expect(client.get('/x/:toString', { params: {} })).rejects.toThrow('Missing route param: toString');
    expect(server.urls).toEqual([]);
  });
});
