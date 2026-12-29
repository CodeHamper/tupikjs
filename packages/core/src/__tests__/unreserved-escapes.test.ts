import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { pathnameOf } from '../http.js';
import { createModule } from '../module.js';

function request(path: string, init?: RequestInit): Request {
  return new Request('http://localhost' + path, init);
}

function app() {
  const instance = createApp();
  instance.register(
    createModule()
      .access('public')
      .get('/resumo', { handler: () => 'resumo' })
      .get('/papeis/revisor/token', { handler: () => 'token' })
      .get('/users/:id', { handler: (ctx) => ({ id: ctx.params.id }) })
      .get('/a/b', { handler: () => 'a/b' })
      .get('/one/:x', { handler: (ctx) => ({ x: ctx.params.x }) })
      .get('/files/*', { handler: (ctx) => ({ rest: ctx.params['*'] }) })
      .post('/only-post', { handler: () => 'posted' }),
  );
  return instance;
}

async function body(path: string, init?: RequestInit): Promise<{ status: number; text: string }> {
  const response = await app().fetch(request(path, init));
  return { status: response.status, text: await response.text() };
}

describe('percent-escapes of unreserved characters (RFC 3986 §6.2.2.2)', () => {
  it('match a static segment through an escape, in either hex case', async () => {
    await expect(body('/res%75mo')).resolves.toEqual({ status: 200, text: 'resumo' });
    await expect(body('/papeis/revisor/tok%65n')).resolves.toEqual({ status: 200, text: 'token' });
    await expect(body('/r%65sum%6F')).resolves.toEqual({ status: 200, text: 'resumo' });
    await expect(body('/r%65sum%6f')).resolves.toEqual({ status: 200, text: 'resumo' });
  });

  it('decode inside a parameter', async () => {
    await expect(body('/users/j%6Fao')).resolves.toEqual({ status: 200, text: '{"id":"joao"}' });
    await expect(body('/users/%4A%6f%41%7E%2d%2E%5F%30')).resolves.toEqual({ status: 200, text: '{"id":"JoA~-._0"}' });
  });

  it('never turn an encoded separator into a segment boundary', async () => {
    await expect(body('/a%2Fb')).resolves.toMatchObject({ status: 404 });
    await expect(body('/one/a%2Fb')).resolves.toEqual({ status: 200, text: '{"x":"a%2Fb"}' });
    await expect(body('/one/a%2fb')).resolves.toEqual({ status: 200, text: '{"x":"a%2Fb"}' });
    await expect(body('/one/a%5Cb')).resolves.toEqual({ status: 200, text: '{"x":"a%5Cb"}' });
    await expect(body('/one/a%00b')).resolves.toEqual({ status: 200, text: '{"x":"a%00b"}' });
    await expect(body('/files/%2e%2E%2F%65tc')).resolves.toEqual({ status: 200, text: '{"rest":"..%2Fetc"}' });
  });

  it('leave other escapes to the parameter decoding, as before', async () => {
    await expect(body('/users/a%20b')).resolves.toEqual({ status: 200, text: '{"id":"a b"}' });
    await expect(body('/users/%C3%A7')).resolves.toEqual({ status: 200, text: '{"id":"ç"}' });
    await expect(body('/users/100%25')).resolves.toEqual({ status: 200, text: '{"id":"100%"}' });
    await expect(body('/users/%2575')).resolves.toEqual({ status: 200, text: '{"id":"%75"}' });
  });

  it('keep malformed escapes malformed, without forming a new escape', async () => {
    for (const path of ['/users/%zz', '/users/%E0%A4%A', '/users/%%37%35', '/users/%7%35', '/users/%E0%A4%41']) {
      const { status, text } = await body(path);
      expect(status, path).toBe(400);
      expect(text, path).toContain('INVALID_PARAM');
    }
    expect(pathnameOf('http://h.example/%%37%35')).toBe('/%%375');
    expect(pathnameOf('http://h.example/%7%35')).toBe('/%7%35');
    expect(pathnameOf('http://h.example/%zz/%75')).toBe('/%zz/u');
  });

  it('give matches(), 405 and OPTIONS the same path', async () => {
    const instance = app();
    expect(instance.matches(request('/res%75mo'))).toBe(true);
    expect(instance.matches(request('/res%2575mo'))).toBe(false);

    const refused = await instance.fetch(request('/only-p%6Fst'));
    expect(refused.status).toBe(405);
    expect(refused.headers.get('allow')).toBe('POST, OPTIONS');

    const options = await instance.fetch(request('/res%75mo', { method: 'OPTIONS' }));
    expect(options.status).toBe(204);
    expect(options.headers.get('allow')).toBe('GET, HEAD, OPTIONS');
  });

  it('touch only the path: the query and a path without escapes stay as they are', () => {
    expect(pathnameOf('http://h.example/resumo?q=%75')).toBe('/resumo');
    expect(pathnameOf('http://h.example/res%75mo?to=%2F#%75')).toBe('/resumo');
    expect(pathnameOf('/res%75mo?x=1')).toBe('/resumo');
    const plain = 'http://h.example/users/42';
    expect(pathnameOf(plain)).toBe('/users/42');
  });
});
