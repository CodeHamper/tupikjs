import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { createContext } from '../context.js';
import { ACCEPTS_LIGHT_RESPONSE, LIGHT_RESPONSE } from '../light-response.js';
import { createModule } from '../module.js';
import type { TupikContext } from '../types.js';

const context = (light: boolean): TupikContext =>
  createContext({ req: Object.assign(new Request('http://localhost/'), light && { [ACCEPTS_LIGHT_RESPONSE]: true }), deps: {} });

const SEND: ReadonlyArray<readonly [string, (ctx: TupikContext) => Response]> = [
  ['json', (ctx) => ctx.json({ ok: true })],
  ['json with a content type', (ctx) => ctx.json({ ok: true }, 'application/vnd.test+json')],
  ['text', (ctx) => ctx.text('hello')],
  ['html', (ctx) => ctx.html('<p>hello</p>')],
  ['stream', (ctx) => ctx.stream(new ReadableStream({ start: (c) => c.enqueue(new Uint8Array([1])) }))],
];

describe('response helpers with a status that carries no body', () => {
  describe.each([204, 205, 304])('status %i', (status) => {
    it.each(SEND)('%s answers an empty response without a content type', async (_name, send) => {
      for (const light of [false, true]) {
        const response = send(context(light).status(status));
        expect(response.status).toBe(status);
        expect((response as { [LIGHT_RESPONSE]?: unknown })[LIGHT_RESPONSE]).toBeUndefined();
        expect(response.body).toBeNull();
        expect(response.headers.get('content-type')).toBeNull();
      }
    });

    it.each(SEND)('%s keeps the caller headers', (_name, send) => {
      const response = send(context(true).status(status).header('etag', '"v1"').header('cache-control', 'no-store'));
      expect(response.status).toBe(status);
      expect(response.headers.get('etag')).toBe('"v1"');
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(response.headers.get('content-type')).toBeNull();
    });

    it('goes through the app as that status, not a 500', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const app = createApp().register(
        createModule().get('/', { access: 'public', handler: (ctx) => ctx.status(status).header('etag', '"v1"').json({ ok: true }) }),
      );
      const response = await app.fetch(new Request('http://localhost/'));
      expect(response.status).toBe(status);
      expect(response.headers.get('etag')).toBe('"v1"');
      expect(await response.text()).toBe('');
      expect(error).not.toHaveBeenCalled();
      error.mockRestore();
    });
  });

  it('cancels the stream it will not send', async () => {
    const cancel = vi.fn();
    context(false).status(204).stream(new ReadableStream({ cancel }));
    await Promise.resolve();
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it('does not throw for a stream that is already locked', () => {
    const readable = new ReadableStream();
    readable.getReader();
    expect(context(false).status(204).stream(readable).status).toBe(204);
  });

  it.each([200, 201, 206, 404, 500])('keeps the body and content type of status %i', async (status) => {
    for (const light of [false, true]) {
      const response = context(light).status(status).text('hello');
      expect(response.status).toBe(status);
      expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
      expect(await response.text()).toBe('hello');
    }
    const custom = context(true).status(status).header('content-type', 'text/csv').text('a,b');
    expect(custom.headers.get('content-type')).toBe('text/csv');
    expect(context(true).status(status).json(1, 'application/vnd.test+json').headers.get('content-type')).toBe('application/vnd.test+json');
  });
});

describe('ctx.redirect with a target it refuses', () => {
  const TARGETS = [
    '//evil.test',
    '//evil.test/path',
    '/\\evil.test',
    '\\\\evil.test',
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'data:text/html,x',
    'evil.test',
    '/ok\r\nset-cookie: a=1',
    'https://a.test/\nx',
    'https://a.test/\rx',
    'https://a.test/\u0000x',
    'https://a.test\\@evil.test',
  ];

  it.each(TARGETS)('throws a TypeError for %j', (url) => {
    expect(() => context(false).header('x-keep', '1').redirect(url)).toThrow(TypeError);
  });

  it.each(TARGETS)('answers 500 without a Location header for %j', async (url) => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = createApp().register(
      createModule().get('/', {
        access: 'public',
        handler: (ctx) => ctx.header('set-cookie', 'a=1').redirect(url, 301),
      }),
    );
    const response = await app.fetch(new Request('http://localhost/'));
    expect(response.status).toBe(500);
    expect(response.headers.get('location')).toBeNull();
    expect(await response.text()).not.toContain('evil.test');
    error.mockRestore();
  });
});

describe('no-body statuses through app.fetch with caller headers', () => {
  const app = createApp().register(
    createModule()
      .access('public')
      .get('/no-content', { handler: (ctx) => ctx.status(204).header('content-type', 'application/json').text('') })
      .get('/not-modified', { handler: (ctx) => ctx.status(304).header('etag', '"v1"').json({ ok: true }) })
      .get('/not-modified-length', { handler: (ctx) => ctx.status(304).header('etag', '"v1"').header('content-length', '5').text('hello') }),
  );

  it('keeps a content type the caller set on a 204, and sends no body', async () => {
    for (const method of ['GET', 'HEAD']) {
      const response = await app.fetch(new Request('http://h/no-content', { method }));
      expect(response.status).toBe(204);
      expect(response.headers.get('content-type')).toBe('application/json');
      expect(response.body).toBeNull();
    }
  });

  it('answers HEAD with the same 304 as GET: no body, no content type, the caller headers kept', async () => {
    const get = await app.fetch(new Request('http://h/not-modified'));
    const head = await app.fetch(new Request('http://h/not-modified', { method: 'HEAD' }));
    for (const response of [get, head]) {
      expect(response.status).toBe(304);
      expect(response.body).toBeNull();
      expect(response.headers.get('etag')).toBe('"v1"');
      expect(response.headers.get('content-type')).toBeNull();
    }
    expect([...head.headers]).toEqual([...get.headers]);
  });

  it('adds no content-length to a 304 and keeps one the caller set', async () => {
    expect((await app.fetch(new Request('http://h/not-modified'))).headers.get('content-length')).toBeNull();
    for (const method of ['GET', 'HEAD']) {
      const response = await app.fetch(new Request('http://h/not-modified-length', { method }));
      expect(response.status).toBe(304);
      expect(response.headers.get('content-length')).toBe('5');
      expect(await response.text()).toBe('');
    }
  });
});
