import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { pathnameOf } from '../http.js';
import { createModule } from '../module.js';
import type { RequestLike } from '../types.js';

const app = createApp().register(
  createModule()
    .get('/files/*', { access: 'public', handler: (ctx) => ({ wildcard: ctx.params['*'] }) })
    .get('/one/:name', { access: 'public', handler: (ctx) => ({ name: ctx.params.name }) }),
);

/** A driver's request with the URL exactly as given: no WHATWG parser runs on it. */
const like = (url: string): RequestLike => {
  const request: RequestLike = {
    method: 'GET',
    url,
    headers: new Headers(),
    body: null,
    text: async () => '',
    json: async () => null,
    clone: () => request,
  };
  return request;
};

const FORMS: ReadonlyArray<readonly [string, (path: string) => Request | RequestLike]> = [
  ['a Request', (path) => new Request('http://h' + path)],
  ['a RequestLike with an absolute URL', (path) => like('http://h' + path)],
  ['a RequestLike with a path-only URL', (path) => like(path)],
];

async function capture(request: Request | RequestLike): Promise<{ status: number; body: unknown }> {
  const response = await app.fetch(request);
  return { status: response.status, body: await response.json() };
}

describe.each(FORMS)('dot segments through %s', (_name, make) => {
  it.each([
    // Path, wildcard capture (`undefined`: the route does not match).
    ['/files/../etc/passwd', undefined],
    ['/files/%2E%2E/etc/passwd', undefined],
    ['/files/%2e%2e/etc/passwd', undefined],
    ['/files/.%2E/etc/passwd', undefined],
    ['/files/%2e./etc/passwd', undefined],
    ['/files/a/%2E%2E/b', 'b'],
    ['/files/a/%2e%2E/%2e%2e/b', undefined],
    ['/files/a/./b', 'a/b'],
    ['/files/a/%2E/b', 'a/b'],
    ['/files/a/b/%2E%2E', 'a/'],
  ])('%s never hands a `.` or `..` segment to the wildcard', async (path, expected) => {
    const { status, body } = await capture(make(path));
    if (expected === undefined) {
      expect(status).toBe(404);
      return;
    }
    expect(status).toBe(200);
    expect(body).toEqual({ wildcard: expected });
  });

  it.each([
    ['/files/a..b', 'a..b'],
    ['/files/..hidden', '..hidden'],
    ['/files/dir/file..ext', 'dir/file..ext'],
    ['/files/.well-known/x', '.well-known/x'],
    ['/files/...', '...'],
    // An encoded separator stays encoded: one segment, never a `../` path.
    ['/files/%2E%2E%2Fx', '..%2Fx'],
    ['/files/..%2F..%2Fetc', '..%2F..%2Fetc'],
    ['/files/..%5Cx', '..%5Cx'],
  ])('%s keeps a name that only contains dots', async (path, expected) => {
    expect(await capture(make(path))).toEqual({ status: 200, body: { wildcard: expected } });
  });

  it.each([
    ['/files/a\\b', 'a/b'],
    ['/files/x\\..\\b', 'b'],
    ['/files/a/b\\%2E%2E\\c', 'a/c'],
  ])('%s treats `\\` as `/`, as the URL parser does', async (path, expected) => {
    expect(await capture(make(path))).toEqual({ status: 200, body: { wildcard: expected } });
  });

  it.each(['/files/x\\..\\..\\etc', '/files\\..\\etc', '/files/a\\%2e%2e\\..\\etc'])('%s cannot climb out through `\\`', async (path) => {
    expect((await capture(make(path))).status).toBe(404);
  });

  it.each([
    // Encoded `/`, space and UTF-8 keep their meaning: one segment, a decoded space, a decoded name.
    ['/one/a%2Fb', { name: 'a%2Fb' }],
    ['/one/jo%C3%A3o', { name: 'joão' }],
    ['/files/a%20b/c', { wildcard: 'a b/c' }],
    ['/files/a%00b', { wildcard: 'a%00b' }],
  ])('%s keeps its encoded separators and decodes the rest', async (path, expected) => {
    expect(await capture(make(path))).toEqual({ status: 200, body: expected });
  });

  it.each(['/one/..', '/one/%2E%2E', '/one/.%2e', '/one/x/%2E%2E'])('%s does not reach a parameter as `..`', async (path) => {
    const { status, body } = await capture(make(path));
    expect(body).not.toEqual({ name: '..' });
    expect(body).not.toEqual({ name: '.' });
    expect([200, 404]).toContain(status);
  });
});

describe('dot segments are resolved before matching', () => {
  const routes = createApp().register(
    createModule()
      .get('/admin/secret', { access: 'public', handler: () => ({ route: 'admin' }) })
      .get('/public/*', { access: 'public', handler: (ctx) => ({ route: 'public', wildcard: ctx.params['*'] }) }),
  );

  it.each(FORMS)('a `..` out of a public prefix matches the resolved path through %s', async (_name, make) => {
    for (const path of ['/public/../admin/secret', '/public/%2e%2e/admin/secret', '/public\\..\\admin\\secret']) {
      const response = await routes.fetch(make(path));
      expect(await response.json()).toEqual({ route: 'admin' });
    }
  });
});

describe('a backslash and an encoded `..` resolve the same way for every request form', () => {
  const routes = createApp().register(
    createModule()
      .access('public')
      .get('/a/b', { handler: () => ({ route: 'a/b' }) })
      .get('/one/:name', { handler: (ctx) => ({ name: ctx.params.name }) }),
  );

  it.each(FORMS)('`/a\\b` matches `/a/b` through %s', async (_name, make) => {
    const response = await routes.fetch(make('/a\\b'));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ route: 'a/b' });
  });

  it('`http://h/a\\b` as a RequestLike matches what the parsed Request does', async () => {
    expect(new Request('http://h/a\\b').url).toBe('http://h/a/b');
    const fromLike = await routes.fetch(like('http://h/a\\b'));
    const fromRequest = await routes.fetch(new Request('http://h/a\\b'));
    expect([fromLike.status, await fromLike.json()]).toEqual([200, { route: 'a/b' }]);
    expect([fromRequest.status, await fromRequest.json()]).toEqual([200, { route: 'a/b' }]);
  });

  it.each(FORMS)('`/one/` plus an upper-case percent-encoded `..` resolves to `/`, which has no route, through %s', async (_name, make) => {
    const response = await routes.fetch(make('/one/%2E%2E'));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ code: 'NOT_FOUND', message: 'Route not found' });
  });

  it.each(FORMS)('`/one/a\\b` resolves to `/one/a/b`, two segments past the parameter, through %s', async (_name, make) => {
    expect((await routes.fetch(make('/one/a\\b'))).status).toBe(404);
  });
});

describe('pathnameOf', () => {
  it.each([
    ['http://h/a/../b', '/b'],
    ['http://h/a/%2e%2E/b?x=/../y', '/b'],
    ['http://h//x/../y', '//y'],
    ['http://h/a/b/..', '/a/'],
    ['http://h/a..b/c', '/a..b/c'],
    ['http://h/a/.b/c', '/a/.b/c'],
    ['http://h/a\\b', '/a/b'],
    ['http://h/a\\..\\b?x=\\', '/b'],
    ['http://h/a\\.\\b#\\', '/a/b'],
    ['http://h/a/b?x=1', '/a/b'],
    ['http://h/a/b#c', '/a/b'],
    ['http://h?x=/a', '/'],
  ])('resolves the dot segments of %s as Request.url does', (url, expected) => {
    expect(pathnameOf(url)).toBe(expected);
    expect(pathnameOf(new Request(url).url)).toBe(expected);
  });
});
