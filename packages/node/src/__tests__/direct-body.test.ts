import { once } from 'node:events';
import { connect } from 'node:net';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';

/** Every `HttpError` built, by status: an error costs a stack trace, so a healthy request must not build any. */
const built = vi.hoisted(() => ({ statuses: [] as (number | undefined)[] }));
vi.mock('@tupik/core', async (original) => {
  const core = await original<typeof import('@tupik/core')>();
  class CountedError extends core.HttpError {
    constructor(...args: ConstructorParameters<typeof core.HttpError>) {
      super(...args);
      built.statuses.push(this.status);
    }
  }
  return { ...core, HttpError: CountedError };
});

const { NodeRequest, serve } = await import('../index.js');
type NodeApp = import('../index.js').NodeApp;

const READ_BODY_ONCE = Symbol.for('tupik.readBodyOnce');
const NOTE = '{"title":"hi"}';
const JSON_TYPE = { 'content-type': 'application/json' };

const note: StandardSchemaV1<unknown, { title: string }> = {
  '~standard': {
    version: 1,
    vendor: 'test',
    validate: (value) =>
      typeof (value as { title?: unknown } | null)?.title === 'string' ? { value: value as { title: string } } : { issues: [{ message: 'title' }] },
  },
};

const servers: Server[] = [];
async function start(app: NodeApp, options: { bodyLimit?: number; onError?: (error: unknown) => void } = {}): Promise<number> {
  const server = serve(app, options);
  servers.push(server);
  if (!server.listening) await once(server, 'listening');
  return (server.address() as AddressInfo).port;
}

afterEach(async () => {
  vi.unstubAllGlobals();
  built.statuses.length = 0;
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    await new Promise((done) => server.close(done));
  }
});

/** One request over a raw socket (nothing in this process builds a stream or a `Headers` for it), and the raw answer. */
async function send(port: number, body: string, type = 'application/json'): Promise<string> {
  const socket = connect(port, '127.0.0.1');
  socket.write(`POST /notes HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\nContent-Type: ${type}\r\nContent-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
  let text = '';
  for await (const chunk of socket) text += String(chunk);
  return text;
}

describe('request body read straight from the Node request', () => {
  it('answers a validated JSON POST without a web stream, a Headers or an error', async () => {
    const app = createApp().register(
      createModule().access('public').post('/notes', { schema: { body: note }, handler: (ctx) => ctx.json(ctx.body) }),
    );
    const port = await start(app);
    let streams = 0;
    let headers = 0;
    vi.stubGlobal('ReadableStream', new Proxy(ReadableStream, { construct: (target, args) => ((streams += 1), Reflect.construct(target, args)) }));
    vi.stubGlobal('Headers', new Proxy(Headers, { construct: (target, args) => ((headers += 1), Reflect.construct(target, args)) }));
    expect(await send(port, NOTE)).toContain(NOTE);
    // The request is closed after its answer; an error built there would already be counted.
    await new Promise((done) => setTimeout(done, 20));
    expect({ streams, headers, errors: built.statuses }).toEqual({ streams: 0, headers: 0, errors: [] });
  });

  it('still gives the raw body, a clone and the stream after the engine read it', async () => {
    const app = createApp().register(
      createModule().access('public').post('/notes', {
        schema: { body: note },
        handler: async (ctx) => {
          const copy = ctx.req.clone();
          return ctx.json({ parsed: ctx.body, clone: await copy.text(), stream: await new Response(ctx.req.body).text() });
        },
      }),
    );
    expect(await send(await start(app), NOTE)).toContain(JSON.stringify({ parsed: { title: 'hi' }, clone: NOTE, stream: NOTE }));
  });

  it('honours a content type an onRequest hook set on the request', async () => {
    const app = createApp()
      .onRequest((ctx) => ctx.req.headers.set('content-type', 'application/json'))
      .register(createModule().access('public').post('/notes', { schema: { body: note }, handler: (ctx) => ctx.json(ctx.body) }));
    expect(await send(await start(app), NOTE, 'text/plain')).toContain(NOTE);
    const plain = createApp().register(createModule().access('public').post('/notes', { schema: { body: note }, handler: (ctx) => ctx.json(ctx.body) }));
    expect(await send(await start(plain), NOTE, 'text/plain')).toContain('415 Unsupported Media Type');
  });

  it('gives a body the handler asks for late, whole and in order', async () => {
    const app = createApp().register(
      createModule().access('public').post('/notes', {
        handler: async (ctx) => {
          await new Promise((done) => setTimeout(done, 30));
          return ctx.text(await ctx.req.text());
        },
      }),
    );
    const body = Array.from({ length: 40_000 }, (_, index) => String(index)).join(',');
    expect(await send(await start(app), body, 'text/plain')).toContain('\r\n\r\n' + body);
  });

  it.each(['text', 'stream'] as const)('fails a %s read that starts after the client left, instead of waiting forever', async (how) => {
    let settle!: (value: unknown) => void;
    const outcome = new Promise<unknown>((resolve) => (settle = resolve));
    const app: NodeApp & Record<symbol, unknown> = {
      [Symbol.for('tupik.acceptsRequestLike')]: true,
      fetch: async (request) => {
        await new Promise<void>((done) => request.signal.addEventListener('abort', () => done()));
        await new Promise((done) => setTimeout(done, 20));
        const read = how === 'text' ? request.text() : new Response(request.body).text();
        settle(await read.then(() => 'read', (error: unknown) => (error as { code?: string }).code));
        return new Response('late');
      },
    };
    const socket = connect(await start(app), '127.0.0.1');
    socket.write('POST /notes HTTP/1.1\r\nHost: localhost\r\nContent-Length: 100\r\n\r\nstart');
    setTimeout(() => socket.destroy(), 20);
    expect(await outcome).toBe('CLIENT_DISCONNECTED');
  });

  it('reports the body as locked during a direct read, then as used, and reads it once', async () => {
    const seen: unknown[] = [];
    const app: NodeApp & Record<symbol, unknown> = {
      [Symbol.for('tupik.acceptsRequestLike')]: true,
      fetch: async (request) => {
        const reading = request.text();
        seen.push(request.body?.locked, request.bodyUsed);
        seen.push(await request.text().catch((error: unknown) => (error as Error).name));
        return new Response(await reading);
      },
    };
    expect(await send(await start(app), NOTE)).toContain(NOTE);
    expect(seen).toEqual([true, true, 'TypeError']);
  });

  it('does not start over when an onError hook reads a chunked body that was refused', async () => {
    const later: unknown[] = [];
    const app: NodeApp & Record<symbol, unknown> = {
      [Symbol.for('tupik.acceptsRequestLike')]: true,
      fetch: async (request) => {
        const hook = request as unknown as Record<symbol, (limit: number) => Promise<Uint8Array | null>>;
        later.push(await hook[READ_BODY_ONCE]?.(4), await request.text());
        return new Response('refused', { status: 413 });
      },
    };
    expect(await send(await start(app), NOTE)).toContain('413');
    expect(later).toEqual([null, '']);
  });

  it('keeps the read error for whoever looks at the body afterwards', async () => {
    const codes: unknown[] = [];
    const code = (read: Promise<unknown>): Promise<unknown> => read.then(() => 'read', (error: unknown) => (error as { code?: string }).code);
    const app: NodeApp & Record<symbol, unknown> = {
      [Symbol.for('tupik.acceptsRequestLike')]: true,
      fetch: async (request) => {
        codes.push(await code(request.text()), await code(new Response(request.body).text()));
        return new Response('unsent');
      },
    };
    const port = await start(app, { bodyLimit: 8 });
    const socket = connect(port, '127.0.0.1');
    socket.write('POST /notes HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\nTransfer-Encoding: chunked\r\n\r\n10\r\n0123456789abcdef\r\n0\r\n\r\n');
    let text = '';
    for await (const chunk of socket) text += String(chunk);
    expect(text).toContain('413 Payload Too Large');
    expect(codes).toEqual(['PAYLOAD_TOO_LARGE', 'PAYLOAD_TOO_LARGE']);
  });
});

describe('NodeRequest over a BodySource', () => {
  const source = (text: string) => {
    const calls: string[] = [];
    return {
      calls,
      open: () => (calls.push('open'), new Response(text).body as ReadableStream<Uint8Array>),
      read: async () => (calls.push('read'), new TextEncoder().encode(text)),
    };
  };

  it('opens the stream only when somebody asks for it', async () => {
    const read = source('abc');
    expect(await new NodeRequest('POST', 'http://x.example/', JSON_TYPE, read).text()).toBe('abc');
    expect(read.calls).toEqual(['read']);
    const cloned = source('abc');
    const request = new NodeRequest('POST', 'http://x.example/', JSON_TYPE, cloned);
    expect([await request.clone().text(), await request.text()]).toEqual(['abc', 'abc']);
    expect(cloned.calls).toEqual(['open']);
    const native = source('abc');
    expect(await new NodeRequest('POST', 'http://x.example/', JSON_TYPE, native).toRequest().text()).toBe('abc');
    expect(native.calls).toEqual(['open']);
  });

  it('is read by the engine whatever the case of hand-written header names', async () => {
    const app = createApp().register(createModule().access('public').post('/', { schema: { body: note }, handler: (ctx) => ctx.json(ctx.body) }));
    const response = await app.fetch(new NodeRequest('POST', 'http://x.example/', { 'Content-Type': 'application/json' }, source(NOTE)));
    expect(await response.text()).toBe(NOTE);
  });
});
