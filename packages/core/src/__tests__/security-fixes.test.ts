import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createApp } from '../app.js';
import { readJsonBody } from '../body.js';
import { serializeCookie } from '../cookies.js';
import { classify } from '../data-classes.js';
import { HttpError } from '../errors.js';
import { createModule } from '../module.js';
import { RadixRouter } from '../router/radix.js';
import type { StandardSchemaV1 } from '../types.js';

afterEach(() => {
  vi.restoreAllMocks();
});

const request = (path: string, init?: RequestInit): Request => new Request('http://localhost' + path, init);

describe('HttpError with a status a response cannot carry (#1)', () => {
  it.each([204, 304, 700])('answers a logged 500 for status %s instead of rejecting app.fetch', async (status) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = createApp().register(
      createModule()
        .access('public')
        .get('/x', {
          handler: () => {
            throw new HttpError('x', { status });
          },
        }),
    );
    expect((await app.fetch(request('/x'))).status).toBe(500);
    expect(log.mock.calls.flat().some((value) => value instanceof RangeError || value instanceof TypeError)).toBe(true);
  });
});

describe('encoded separators in path params (#2, #5)', () => {
  const router = new RadixRouter<string>();
  router.insert('GET', '/f/:name', 'one');
  router.insert('GET', '/w/*', 'rest');

  it('keeps %2F encoded in a single param', () => {
    expect(router.match('GET', '/f/..%2F..%2Fetc%2fpasswd')?.params).toEqual({ name: '..%2F..%2Fetc%2Fpasswd' });
    expect(router.match('GET', '/f/a%20b')?.params).toEqual({ name: 'a b' });
  });

  it('keeps %5C and %00 encoded in single params and wildcards', () => {
    expect(router.match('GET', '/w/..%5C..%5cetc')?.params).toEqual({ '*': '..%5C..%5Cetc' });
    expect(router.match('GET', '/f/..%5Cx%00')?.params).toEqual({ name: '..%5Cx%00' });
  });

  it('still answers 400 for malformed encoding', async () => {
    const app = createApp().register(createModule().access('public').get('/f/:name', { handler: (ctx) => ctx.params }));
    expect((await app.fetch(request('/f/%E0%A4%A'))).status).toBe(400);
  });
});

describe('validated headers and query keep the raw keys (#3)', () => {
  it('lets later middleware read undeclared headers and query keys', async () => {
    const seen: unknown[] = [];
    const app = createApp().register(
      createModule()
        .access('public')
        .use(async (ctx, next) => {
          seen.push((ctx.headers as Record<string, unknown>)['authorization'], (ctx.query as Record<string, unknown>)['trace']);
          await next();
        })
        .get('/h', {
          schema: { headers: z.object({ 'X-Key': z.string() }), query: z.object({ page: z.coerce.number() }) },
          handler: (ctx) => ({ key: ctx.headers['X-Key'], page: ctx.query.page }),
        }),
    );
    const response = await app.fetch(request('/h?page=2&trace=t1', { headers: { 'x-key': 'k', authorization: 'Bearer t' } }));
    expect(await response.json()).toEqual({ key: 'k', page: 2 });
    expect(seen).toEqual(['Bearer t', 't1']);
  });
});

describe('Standard Schema result with empty issues (schema #1)', () => {
  it('is a failure, never the raw value', async () => {
    const empty: StandardSchemaV1 = { '~standard': { version: 1, vendor: 'test', validate: () => ({ issues: [] }) } };
    const app = createApp().register(
      createModule().access('public').post('/b', { schema: { body: empty }, handler: (ctx) => ({ body: ctx.body }) }),
    );
    const response = await app.fetch(
      request('/b', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"admin":true}' }),
    );
    expect(response.status).toBe(400);
  });
});

describe('secret fields on a status without a schema (#4)', () => {
  it('removes them from any status of the route', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const user = classify(z.object({ id: z.string(), passwordHash: z.string() }), { passwordHash: 'secret' });
    const app = createApp().register(
      createModule()
        .access('public')
        .post('/u', {
          schema: { response: { 200: user } },
          handler: (ctx) => ctx.status(201).json({ id: '1', passwordHash: 'h', extra: 1 }),
        }),
    );
    const body = (await (await app.fetch(request('/u', { method: 'POST' }))).json()) as Record<string, unknown>;
    expect(body).toEqual({ id: '1', extra: 1 });
  });
});

describe('onError hooks that do not handle the error (#6)', () => {
  it('logs the error when every hook returns nothing, and a throwing hook', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = createApp().register(
      createModule()
        .access('public')
        .get('/x', {
          handler: () => {
            throw new Error('boom');
          },
        }),
    );
    app.onError(() => {
      throw new Error('hook broke');
    });
    app.onError(() => undefined);
    expect((await app.fetch(request('/x'))).status).toBe(500);
    const logged = log.mock.calls.flat().map((value) => (value instanceof Error ? value.message : value));
    expect(logged).toContain('boom');
    expect(logged).toContain('hook broke');
  });
});

describe('non-numeric content-length (#8)', () => {
  it('reads with the streaming cap instead of buffering the whole body', async () => {
    const native = new Request('http://localhost/', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '"' + 'a'.repeat(64) + '"',
    });
    const spoofed = { headers: new Headers({ 'content-type': 'application/json', 'content-length': 'abc' }) };
    const target = new Proxy(native, {
      get: (source, key) => (key === 'headers' ? spoofed.headers : Reflect.get(source, key, source)),
    });
    const buffer = vi.spyOn(native, 'arrayBuffer');
    await expect(readJsonBody(target, undefined, false, 8)).rejects.toMatchObject({ status: 413 });
    expect(buffer).not.toHaveBeenCalled();
  });
});

describe('failure responses drop draft headers that do not fit (#9)', () => {
  it('drops set-cookie and body headers set before the throw, keeps the rest (CSP too)', async () => {
    const app = createApp().register(
      createModule()
        .access('public')
        .get('/x', {
          handler: (ctx) => {
            ctx.setCookie('session', 'new');
            ctx.header('content-encoding', 'gzip');
            ctx.header('access-control-allow-origin', '*');
            ctx.header('content-security-policy', "default-src 'none'");
            throw HttpError.notFound();
          },
        }),
    );
    const response = await app.fetch(request('/x'));
    expect(response.status).toBe(404);
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('content-encoding')).toBeNull();
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(response.headers.get('content-security-policy')).toBe("default-src 'none'");
  });
});

describe('cookie prefixes are case-insensitive (#11)', () => {
  it('applies the __Host- and __Secure- rules to any casing', () => {
    expect(() => serializeCookie('__host-id', 'x', { secure: false })).toThrow(TypeError);
    expect(() => serializeCookie('__HOST-id', 'x', { path: '/x' })).toThrow(TypeError);
    expect(() => serializeCookie('__secure-id', 'x', { secure: false })).toThrow(TypeError);
  });
});
