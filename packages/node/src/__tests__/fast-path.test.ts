import { once } from 'node:events';
import { Agent, request as httpRequest } from 'node:http';
import type { IncomingMessage, Server } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { NodeRequest, serve } from '../server.js';
import { requestUrl } from '../fast-path.js';

async function listen(server: Server): Promise<number> {
  await once(server, 'listening');
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('no address');
  return address.port;
}

async function close(server: Server): Promise<void> {
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
}

interface Reply {
  status: number;
  text: string;
  headers: IncomingMessage['headers'];
}

function send(
  port: number,
  method: string,
  path: string,
  options: { body?: string | string[]; headers?: Record<string, string | number | string[]>; agent?: Agent } = {},
): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      { port, method, path, headers: options.headers ?? {}, agent: options.agent ?? false },
      (res: IncomingMessage) => {
        let text = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => (text += chunk));
        res.on('end', () => resolve({ status: res.statusCode ?? 0, text, headers: res.headers }));
      },
    );
    req.on('error', reject);
    const body = options.body;
    if (Array.isArray(body)) {
      for (const chunk of body) req.write(chunk);
      req.end();
    } else {
      req.end(body);
    }
  });
}

/** Counts native `Request` constructions while installed. */
function countRequests(): { readonly count: number; restore(): void } {
  const Native = globalThis.Request;
  let count = 0;
  globalThis.Request = new Proxy(Native, {
    construct(target, args: [RequestInfo | URL, RequestInit?], newTarget) {
      count += 1;
      // `Reflect.construct` returns `object`; the target is the native class.
      return Reflect.construct(target, args, newTarget) as Request;
    },
  });
  return {
    get count() {
      return count;
    },
    restore() {
      globalThis.Request = Native;
    },
  };
}

describe('NodeRequest fast path (Tupik apps)', () => {
  let server: Server | undefined;
  afterEach(async () => {
    if (server !== undefined) await close(server);
    server = undefined;
  });

  it('serves GET without constructing a native Request and exposes url/method/headers', async () => {
    let seen: Record<string, unknown> = {};
    const app = createApp().register(
      createModule().access('public').get('/users/:id', {
        handler: (ctx) => {
          seen = {
            isNodeRequest: ctx.req instanceof NodeRequest,
            url: ctx.req.url,
            method: ctx.req.method,
            agent: ctx.req.headers.get('x-agent'),
            missing: ctx.req.headers.get('x-missing'),
            body: ctx.req.body,
            headers: ctx.headers['x-agent'],
            query: ctx.query,
          };
          return ctx.json({ id: ctx.params.id });
        },
      }),
    );
    server = serve(app);
    const port = await listen(server);
    const counter = countRequests();
    let reply: Reply;
    try {
      reply = await send(port, 'GET', '/users/42?tag=a&tag=b', { headers: { 'x-agent': 'test' } });
    } finally {
      counter.restore();
    }
    expect(counter.count).toBe(0);
    expect(reply).toMatchObject({ status: 200, text: '{"id":"42"}' });
    expect(seen).toEqual({
      isNodeRequest: true,
      url: 'http://localhost:' + port + '/users/42?tag=a&tag=b',
      method: 'GET',
      agent: 'test',
      missing: null,
      body: null,
      headers: 'test',
      query: { tag: ['a', 'b'] },
    });
  });

  it('keeps HEAD/OPTIONS bodyless and repeated set-cookie headers intact', async () => {
    const app = createApp().register(
      createModule().access('public')
        .get('/cookies', {
          handler: (ctx) => {
            const response = ctx.text('ok');
            response.headers.append('set-cookie', 'a=1; Expires=Wed, 21 Oct 2037 07:28:00 GMT');
            response.headers.append('set-cookie', 'b=2');
            return response;
          },
        })
        .options('/cookies', { handler: (ctx) => ctx.status(204).text('') }),
    );
    server = serve(app);
    const port = await listen(server);
    const get = await send(port, 'GET', '/cookies');
    const head = await send(port, 'HEAD', '/cookies');
    expect(get.headers['set-cookie']).toEqual(['a=1; Expires=Wed, 21 Oct 2037 07:28:00 GMT', 'b=2']);
    expect(get.text).toBe('ok');
    expect(head.status).toBe(200);
    expect(head.text).toBe('');
    expect(head.headers['set-cookie']).toHaveLength(2);
  });

  it('streams a POST body to the handler without buffering it first', async () => {
    let firstChunk = '';
    const app = createApp().register(
      createModule().access('public').post('/stream', {
        handler: async (ctx) => {
          const reader = ctx.req.body?.getReader();
          if (reader === undefined) return ctx.text('no body');
          const first = await reader.read();
          firstChunk = new TextDecoder().decode(first.value);
          let rest = 0;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            rest += value.byteLength;
          }
          return ctx.json({ first: firstChunk.length, rest });
        },
      }),
    );
    server = serve(app);
    const port = await listen(server);
    const counter = countRequests();
    let reply: Reply;
    try {
      reply = await send(port, 'POST', '/stream', {
        body: ['x'.repeat(10), 'y'.repeat(20)],
        headers: { 'content-type': 'application/octet-stream', 'transfer-encoding': 'chunked' },
      });
    } finally {
      counter.restore();
    }
    expect(counter.count).toBe(0);
    expect(reply.status).toBe(200);
    const parsed = JSON.parse(reply.text) as { first: number; rest: number };
    expect(parsed.first + parsed.rest).toBe(30);
    expect(parsed.first).toBeGreaterThan(0);
  });

  it('supports ctx.req.text(), ctx.req.json(), arrayBuffer() and clone()', async () => {
    const app = createApp().register(
      createModule().access('public')
        .post('/text', { handler: async (ctx) => ctx.text(await ctx.req.text()) })
        .post('/json', { handler: async (ctx) => ctx.json({ got: await ctx.req.json() }) })
        .post('/bytes', { handler: async (ctx) => ctx.json({ size: (await ctx.req.arrayBuffer()).byteLength }) })
        .post('/clone', {
          handler: async (ctx) => {
            const copy = ctx.req.clone();
            const [a, b] = await Promise.all([copy.text(), ctx.req.text()]);
            let reused = '';
            try {
              await ctx.req.text();
            } catch (error) {
              reused = error instanceof TypeError ? 'TypeError' : 'other';
            }
            return ctx.json({ a, b, same: a === b, bodyUsed: ctx.req.bodyUsed, reused });
          },
        })
        // Body parsed by the engine (lazy `ctx.body`) and raw bytes still readable.
        .post('/both', { handler: async (ctx) => ctx.json({ body: ctx.body, raw: await ctx.req.text() }) }),
    );
    server = serve(app);
    const port = await listen(server);
    const json = { 'content-type': 'application/json' };
    expect((await send(port, 'POST', '/text', { body: 'héllo', headers: { 'content-type': 'text/plain' } })).text).toBe(
      'héllo',
    );
    expect((await send(port, 'POST', '/json', { body: '{"a":[1,2]}', headers: json })).text).toBe('{"got":{"a":[1,2]}}');
    expect((await send(port, 'POST', '/bytes', { body: 'abcd', headers: json })).text).toBe('{"size":4}');
    expect(JSON.parse((await send(port, 'POST', '/clone', { body: 'dup', headers: json })).text)).toEqual({
      a: 'dup',
      b: 'dup',
      same: true,
      bodyUsed: true,
      reused: 'TypeError',
    });
    expect(JSON.parse((await send(port, 'POST', '/both', { body: '{"k":"v"}', headers: json })).text)).toEqual({
      body: { k: 'v' },
      raw: '{"k":"v"}',
    });
  });

  it('answers 413 for an oversized declared content-length before reading', async () => {
    let called = false;
    const app = createApp().register(
      createModule().access('public').post('/upload', {
        handler: () => {
          called = true;
          return { ok: true };
        },
      }),
    );
    server = serve(app, { bodyLimit: 8 });
    const port = await listen(server);
    const reply = await send(port, 'POST', '/upload', {
      body: 'x'.repeat(16),
      headers: { 'content-type': 'application/octet-stream', 'content-length': 16 },
    });
    expect(reply.status).toBe(413);
    expect(JSON.parse(reply.text)).toEqual({ code: 'PAYLOAD_TOO_LARGE', message: 'Payload Too Large' });
    expect(reply.headers.connection).toBe('close');
    expect(called).toBe(false);
  });

  it('answers 413 when a chunked body overflows while the handler reads it', async () => {
    let readError = '';
    const app = createApp().register(
      createModule().access('public').post('/upload', {
        handler: async (ctx) => {
          try {
            await ctx.req.text();
          } catch (error) {
            readError = error instanceof Error ? error.name : 'unknown';
          }
          return { ok: true };
        },
      }),
    );
    server = serve(app, { bodyLimit: 8 });
    const port = await listen(server);
    const reply = await send(port, 'POST', '/upload', {
      body: ['x'.repeat(6), 'y'.repeat(6)],
      headers: { 'content-type': 'application/octet-stream', 'transfer-encoding': 'chunked' },
    });
    expect(reply.status).toBe(413);
    expect(reply.headers.connection).toBe('close');
    expect(readError).toBe('PayloadTooLargeError');
  });

  it('drains an unread body (keep-alive) and still enforces the byte limit', async () => {
    const app = createApp().register(createModule().access('public').post('/ignore', { handler: () => ({ ok: true }) }));
    server = serve(app, { bodyLimit: 8 });
    const port = await listen(server);
    const agent = new Agent({ keepAlive: true, maxSockets: 1 });
    try {
      const ok = await send(port, 'POST', '/ignore', {
        body: 'small',
        headers: { 'content-type': 'text/plain', 'content-length': 5 },
        agent,
      });
      expect(ok).toMatchObject({ status: 200, text: '{"ok":true}' });
      const big = await send(port, 'POST', '/ignore', {
        body: ['x'.repeat(6), 'y'.repeat(6)],
        headers: { 'content-type': 'text/plain', 'transfer-encoding': 'chunked' },
        agent,
      });
      expect(big.status).toBe(413);
    } finally {
      agent.destroy();
    }
  });

  it('aborts ctx.req.signal on GET when the client disconnects mid-response', async () => {
    let resolveAborted: (value: boolean) => void = () => undefined;
    const aborted = new Promise<boolean>((resolve) => (resolveAborted = resolve));
    let cancelled = false;
    const app = createApp().register(
      createModule().access('public').get('/sse', {
        handler: (ctx) => {
          ctx.req.signal.addEventListener('abort', () => resolveAborted(true), { once: true });
          return ctx.stream(
            new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(new TextEncoder().encode('data: hi\n\n'));
              },
              cancel() {
                cancelled = true;
              },
            }),
          );
        },
      }),
    );
    server = serve(app);
    const port = await listen(server);
    await new Promise<void>((resolve, reject) => {
      const req = httpRequest({ port, path: '/sse', agent: false }, (res) => {
        res.once('data', () => {
          req.destroy();
          resolve();
        });
      });
      req.on('error', () => undefined);
      req.on('close', () => resolve());
      req.once('error', reject);
      req.end();
    });
    expect(await aborted).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(cancelled).toBe(true);
  });
});

describe('foreign apps keep receiving a native Request', () => {
  it('materializes Request for apps that do not opt into RequestLike', async () => {
    let isRequest = false;
    const server = serve({
      fetch: async (request: Request) => {
        isRequest = request instanceof Request;
        return new Response('ok');
      },
    });
    try {
      const port = await listen(server);
      const reply = await send(port, 'GET', '/');
      expect(reply.text).toBe('ok');
      expect(isRequest).toBe(true);
    } finally {
      await close(server);
    }
  });
});

describe('requestUrl', () => {
  const hosts = [
    'localhost:3000',
    'localhost',
    'LOCALHOST:3000',
    'localhost:80',
    'localhost:080',
    'example.com',
    'Example.COM',
    'api.example.com:8443',
    '127.0.0.1:3000',
    '127.000.0.1',
    '0x7f.1',
    '1.2.3',
    'host.123',
    'host.0x1',
    'my-host.1password.com',
    'xn--bcher-kva.example',
    '[::1]:3000',
    '[0:0::1]',
    'a..b',
    '127.0.0.1:34979',
    'localhost:65535',
    'localhost:65536',
    'localhost:099999',
    'example.com:12345',
    '1.2.3.4:443',
  ];
  const targets = [
    '/',
    '/users/42',
    '/users/42?tag=a&tag=b',
    '/a/./b/../c',
    '/a/%2e%2E/c',
    '/.well-known/x',
    '/sp ace',
    '/q?x=a b&y="z"',
    "/q?quote='",
    '/back\\slash',
    '/caf\u00e9?x=\u00e9',
    '/pct%20ok%zz',
    '/x?a=1#frag',
    '/{curly}|pipe`tick<lt>^',
    '//double//slash',
  ];

  it('matches the WHATWG serialization used by Request.url', () => {
    for (const host of hosts) {
      for (const target of targets) {
        let expected: string | undefined;
        try {
          expected = new Request('http://' + host + target).url;
        } catch {
          expected = undefined;
        }
        if (expected === undefined) {
          expect(() => requestUrl(host, target), host + ' ' + target).toThrow();
        } else {
          expect(requestUrl(host, target), host + ' ' + target).toBe(expected);
        }
      }
    }
  });

  it('builds plain URLs without the URL parser, including 5-digit ports', () => {
    const Native = globalThis.URL;
    let parsed = 0;
    globalThis.URL = new Proxy(Native, {
      construct(target, args: [string | URL, (string | URL)?], newTarget) {
        parsed += 1;
        // `Reflect.construct` returns `object`; the target is the native class.
        return Reflect.construct(target, args, newTarget) as URL;
      },
    });
    try {
      expect(requestUrl('127.0.0.1:34979', '/users/42')).toBe('http://127.0.0.1:34979/users/42');
      expect(requestUrl('localhost:65535', '/')).toBe('http://localhost:65535/');
      expect(requestUrl('api.example.com:8443', '/x?y=1')).toBe('http://api.example.com:8443/x?y=1');
    } finally {
      globalThis.URL = Native;
    }
    expect(parsed).toBe(0);
  });

  it('rejects what Request rejects', () => {
    expect(() => new Request('http://bad host/')).toThrow();
    expect(() => requestUrl('bad host', '/')).toThrow();
    expect(() => requestUrl('localhost:99999', '/')).toThrow();
  });
});

describe('NodeRequest.formData', () => {
  it('reads a GET or HEAD without a body as an empty form, like a native Request', async () => {
    const headers = { 'content-type': 'application/x-www-form-urlencoded' };
    for (const method of ['GET', 'HEAD']) {
      const request = new NodeRequest(method, 'http://localhost/search', headers, null);
      expect([...(await request.formData()).keys()], method).toEqual([]);
    }
  });

  it('parses a urlencoded body on POST', async () => {
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('a=1&b=two'));
        controller.close();
      },
    });
    const request = new NodeRequest('POST', 'http://localhost/form', { 'content-type': 'application/x-www-form-urlencoded' }, body);
    const form = await request.formData();
    expect(form.get('a')).toBe('1');
    expect(form.get('b')).toBe('two');
  });
});
