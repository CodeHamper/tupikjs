import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { createContext } from '../context.js';
import { createModule } from '../module.js';
import type { StandardSchemaV1 } from '../types.js';

const encoder = new TextEncoder();

function objectSchema(): StandardSchemaV1<unknown, { a: number }> {
  return {
    '~standard': {
      version: 1,
      vendor: 'test',
      validate: (value) =>
        typeof value === 'object' && value !== null && typeof (value as { a?: unknown }).a === 'number'
          ? { value: value as { a: number } }
          : { issues: [{ message: 'a must be a number', path: ['a'] }] },
    },
  };
}

/** Request whose body is a stream that counts pulls and records cancellation. */
function countedRequest(
  path: string,
  chunks: readonly string[],
  contentType = 'application/json',
  endless = false,
) {
  const stats = { pulls: 0, cancelled: false };
  let index = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      stats.pulls += 1;
      const chunk = chunks[index++];
      if (chunk === undefined && endless) controller.enqueue(encoder.encode('x'.repeat(16)));
      else if (chunk === undefined) controller.close();
      else controller.enqueue(encoder.encode(chunk));
    },
    cancel() {
      stats.cancelled = true;
    },
  });
  const request = new Request('http://localhost' + path, {
    method: 'POST',
    headers: { 'content-type': contentType },
    body,
    // Required by undici for streamed request bodies.
    duplex: 'half',
  } as RequestInit);
  return { request, stats };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('lazy JSON body', () => {
  it('does not parse the body when a schema-less handler never reads ctx.body', async () => {
    const parse = vi.spyOn(JSON, 'parse');
    const app = createApp().register(createModule().access('public').post('/ignore', { handler: () => ({ ok: true }) }));

    // Invalid JSON: an eager parser would answer 400 INVALID_BODY.
    const response = await app.fetch(
      new Request('http://localhost/ignore', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{not json',
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });
    expect(parse.mock.calls.filter(([text]) => text === '{not json')).toHaveLength(0);
  });

  it('leaves request.body unconsumed so ctx.req.text() still works when ctx.body is not read', async () => {
    const { request } = countedRequest('/raw', ['{"a":', '1}']);
    const app = createApp().register(
      createModule().access('public').post('/raw', { handler: async (ctx) => ({ raw: await ctx.req.text() }) }),
    );

    const response = await app.fetch(request);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ raw: '{"a":1}' });
  });

  it('never pulls a non-JSON body on a schema-less route (stream counter)', async () => {
    const { request, stats } = countedRequest('/upload', ['a=1', '&b=2'], 'application/x-www-form-urlencoded');
    const app = createApp().register(createModule().access('public').post('/upload', { handler: () => ({ ok: true }) }));

    const response = await app.fetch(request);

    expect(response.status).toBe(200);
    // ReadableStream pulls once on construction to fill its queue (highWaterMark 1);
    // the engine itself must not read further.
    expect(stats.pulls).toBeLessThanOrEqual(1);
    expect(request.bodyUsed).toBe(false);
    expect(request.body?.locked).toBe(false);
  });

  it('parses on first read and caches the value', async () => {
    const parse = vi.spyOn(JSON, 'parse');
    const app = createApp().register(
      createModule().access('public').post('/read', {
        handler: (ctx) => {
          const first = ctx.body;
          const second = ctx.body;
          return { same: first === second, body: first };
        },
      }),
    );

    const { request } = countedRequest('/read', ['{"a":', '1}']);
    const response = await app.fetch(request);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ same: true, body: { a: 1 } });
    expect(parse.mock.calls.filter(([text]) => text === '{"a":1}')).toHaveLength(1);
  });

  it('answers 400 INVALID_BODY when the handler reads an invalid JSON body', async () => {
    const app = createApp().register(createModule().access('public').post('/read', { handler: (ctx) => ({ body: ctx.body }) }));
    const { request } = countedRequest('/read', ['{']);

    const response = await app.fetch(request);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ code: 'INVALID_BODY', message: 'Invalid JSON body' });
  });

  it('allows middleware to overwrite ctx.body', async () => {
    const app = createApp().register(
      createModule().access('public')
        .use(async (ctx, next) => {
          ctx.body = { replaced: true };
          return next();
        })
        .post('/set', { handler: (ctx) => ({ body: ctx.body }) }),
    );
    const { request } = countedRequest('/set', ['{bad']);

    const response = await app.fetch(request);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ body: { replaced: true } });
  });

  it('still validates schema.body before the handler (400 problem)', async () => {
    const handler = vi.fn(() => ({ ok: true }));
    const app = createApp().register(createModule().access('public').post('/typed', { schema: { body: objectSchema() }, handler }));
    const { request } = countedRequest('/typed', ['{"a":"x"}']);

    const response = await app.fetch(request);

    expect(response.status).toBe(400);
    expect(response.headers.get('content-type')).toContain('application/problem+json');
    const problem = (await response.json()) as { errors: unknown };
    expect(problem.errors).toEqual([{ pointer: '/body/a', message: 'a must be a number' }]);
    expect(handler).not.toHaveBeenCalled();
  });

  it('does not touch the body when the schema only covers other fields', async () => {
    const parse = vi.spyOn(JSON, 'parse');
    const query: StandardSchemaV1<unknown, Record<string, unknown>> = {
      '~standard': { version: 1, vendor: 'test', validate: (value) => ({ value: value as Record<string, unknown> }) },
    };
    const app = createApp().register(
      createModule().access('public').post('/q', { schema: { query }, handler: (ctx) => ({ q: ctx.query }) }),
    );

    const response = await app.fetch(
      new Request('http://localhost/q?x=1', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{broken',
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ q: { x: '1' } });
    expect(parse.mock.calls.filter(([text]) => text === '{broken')).toHaveLength(0);
  });

  it('answers 413 and cancels the source for an oversized body even if the handler never reads it', async () => {
    const handler = vi.fn(() => ({ ok: true }));
    const app = createApp({ bodyLimit: 8 }).register(createModule().access('public').post('/big', { handler }));
    const { request, stats } = countedRequest('/big', ['{"a":"'], 'application/json', true);

    const response = await app.fetch(request);

    expect(response.status).toBe(413);
    expect(handler).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(stats.cancelled).toBe(true));
  });
});

describe('lazy query and headers', () => {
  function spiedRequest(url: string) {
    const req = new Request(url, { headers: { 'x-a': '1' } });
    const counts = { url: 0, forEach: 0 };
    const headers = req.headers;
    const forEach = headers.forEach.bind(headers);
    vi.spyOn(headers, 'forEach').mockImplementation((...args: Parameters<Headers['forEach']>) => {
      counts.forEach += 1;
      forEach(...args);
    });
    const proxy = new Proxy(req, {
      get(target, key) {
        if (key === 'url') counts.url += 1;
        const value: unknown = Reflect.get(target, key, target);
        return typeof value === 'function' ? (value as (...a: unknown[]) => unknown).bind(target) : value;
      },
    });
    return { req: proxy, counts };
  }

  it('does not parse query or headers until accessed, then caches them', () => {
    const { req, counts } = spiedRequest('http://localhost/p?tag=a&tag=b');
    const ctx = createContext({ req, deps: {} });

    expect(counts.url).toBe(0);
    expect(counts.forEach).toBe(0);

    expect(ctx.query).toEqual({ tag: ['a', 'b'] });
    expect(ctx.query).toBe(ctx.query);
    expect(counts.url).toBe(1);

    expect(ctx.headers).toEqual({ 'x-a': '1' });
    expect(ctx.headers).toBe(ctx.headers);
    expect(counts.forEach).toBe(1);
  });

  it('lets query and headers be reassigned', () => {
    const { req, counts } = spiedRequest('http://localhost/p?x=1');
    const ctx = createContext<Record<string, unknown>, { query: unknown; headers: unknown }>({ req, deps: {} });

    ctx.query = { replaced: true };
    ctx.headers = { h: 'v' };

    expect(ctx.query).toEqual({ replaced: true });
    expect(ctx.headers).toEqual({ h: 'v' });
    expect(counts.url).toBe(0);
    expect(counts.forEach).toBe(0);
  });

  it('supports destructuring of lazy inputs and of response helpers', () => {
    const ctx = createContext({ req: new Request('http://localhost/?a=1'), deps: {}, body: { b: 1 } });
    const { query, body, headers, json, status } = ctx;
    expect(query).toEqual({ a: '1' });
    expect(body).toEqual({ b: 1 });
    expect(headers).toEqual({});
    status(201);
    expect(json({ ok: true }).status).toBe(201);
    expect('body' in ctx && 'query' in ctx && 'headers' in ctx).toBe(true);
  });

  it('skips query/header parsing in the app when the handler does not use them', async () => {
    const forEach = vi.spyOn(Headers.prototype, 'forEach');
    const app = createApp().register(createModule().access('public').get('/', { handler: () => ({ ok: true }) }));

    const response = await app.fetch(new Request('http://localhost/?a=1', { headers: { 'x-a': '1' } }));

    expect(response.status).toBe(200);
    expect(forEach).not.toHaveBeenCalled();
  });
});

describe('deferBody fallback', () => {
  it('parses eagerly on a context object that lacks the engine hook', async () => {
    const { deferBody } = await import('../internal.js');
    const base = createContext({ req: new Request('http://localhost/'), deps: {} });
    // A hand-built context (plain object, no DEFER_BODY hook).
    const plain = { ...base, body: undefined as unknown };

    deferBody(plain, () => ({ eager: true }));

    expect(plain.body).toEqual({ eager: true });
  });
});
