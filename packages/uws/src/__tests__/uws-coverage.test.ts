import { once } from 'node:events';
import { connect } from 'node:net';
import type { Socket } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { createUwsHandler, serveUws } from '../uws.js';
import type { UwsApp, UwsServer } from '../uws.js';

vi.setConfig({ testTimeout: 30_000 });

const servers: UwsServer[] = [];
const sockets: Socket[] = [];

afterEach(() => {
  vi.restoreAllMocks();
  for (const socket of sockets.splice(0)) socket.destroy();
  for (const server of servers.splice(0)) server.close();
});

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function serve(app: UwsApp, options: Parameters<typeof serveUws>[1] = {}): UwsServer {
  const server = serveUws(app, options);
  servers.push(server);
  return server;
}

const rawApp = (fetch: (request: Request) => Promise<Response>): UwsApp =>
  Object.assign({ fetch }, { [Symbol.for('tupik.acceptsRequestLike')]: true });

function open(port: number, request: string): Socket {
  const socket = connect(port, '127.0.0.1');
  sockets.push(socket);
  socket.on('error', () => undefined);
  socket.write(request);
  return socket;
}

async function rawUntil(port: number, request: string, expected: string): Promise<string> {
  const socket = open(port, request);
  return new Promise((resolve, reject) => {
    let text = '';
    const timer = setTimeout(() => reject(new Error('timed out waiting for ' + JSON.stringify(expected) + '; got ' + JSON.stringify(text))), 10_000);
    socket.setEncoding('latin1');
    socket.on('data', (chunk: string) => {
      text += chunk;
      if (text.includes(expected)) {
        clearTimeout(timer);
        resolve(text);
      }
    });
    socket.on('close', () => {
      clearTimeout(timer);
      if (text.includes(expected)) resolve(text);
      else reject(new Error('closed before ' + JSON.stringify(expected) + '; got ' + JSON.stringify(text)));
    });
  });
}

describe('@tupik/uws request and body edges', () => {
  it('logs a non-Error rejection by type name', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const server = serve({
      fetch: async () => {
        throw 'plain failure';
      },
    });
    const response = await fetch('http://127.0.0.1:' + server.port + '/');
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal Server Error' });
    expect(logged).toHaveBeenCalledWith('[@tupik/uws] unhandled error: string');
  });

  it('joins repeated headers and refuses an unsafe Host before the app runs', async () => {
    const seen: unknown[] = [];
    const server = serve({
      fetch: async (request: Request) => {
        seen.push({ dup: request.headers.get('x-dup'), cookie: request.headers.get('cookie') });
        return new Response(JSON.stringify(seen.at(-1)), { headers: { 'content-type': 'application/json' } });
      },
    });
    const answer = await rawUntil(
      server.port,
      'GET / HTTP/1.1\r\nHost: localhost\r\nX-Dup: one\r\nX-Dup: two\r\nCookie: a=1\r\nCookie: b=2\r\nConnection: close\r\n\r\n',
      '\r\n\r\n',
    );
    expect(answer.startsWith('HTTP/1.1 200')).toBe(true);
    expect(JSON.parse(/\{.*\}/s.exec(answer)?.[0] ?? 'null')).toEqual({ dup: 'one, two', cookie: 'a=1; b=2' });
    expect(seen).toHaveLength(1);

    const bad = await rawUntil(server.port, 'GET / HTTP/1.1\r\nHost: a%2fb\r\nConnection: close\r\n\r\n', 'BAD_REQUEST');
    expect(bad.startsWith('HTTP/1.1 400')).toBe(true);
    expect(seen).toHaveLength(1);
  });

  it('drains a small unread body so the request succeeds', async () => {
    const app = createApp().register(
      createModule().access('public').post('/ignore', { handler: () => ({ ok: true }) }),
    );
    const server = serve(app);
    const response = await fetch('http://127.0.0.1:' + server.port + '/ignore', {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: 'small',
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });

  it('ignores chunks that arrive after a body stream was cancelled', async () => {
    let markStarted!: () => void;
    const started = new Promise<void>((resolve) => (markStarted = resolve));
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const app = rawApp(async (request) => {
      const reader = request.body?.getReader();
      await reader?.cancel();
      markStarted();
      await gate;
      return new Response('cancelled');
    });
    const server = serve(app);
    const socket = open(
      server.port,
      'POST / HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\nTransfer-Encoding: chunked\r\n\r\n',
    );
    await started;
    socket.write('4\r\nabcd\r\n0\r\n\r\n');
    await delay(20);
    release();
    socket.setEncoding('latin1');
    const text = await new Promise<string>((resolve) => {
      let data = '';
      socket.on('data', (chunk: string) => {
        data += chunk;
        if (data.includes('cancelled')) resolve(data);
      });
      socket.on('close', () => resolve(data));
    });
    expect(text).toContain('cancelled');
  });

  it('ignores chunks that arrive after a one-shot read settled over its own limit', async () => {
    let markRead!: () => void;
    const readSettled = new Promise<void>((resolve) => (markRead = resolve));
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const results: unknown[] = [];
    const app = rawApp(async (request) => {
      const hook = request as unknown as Record<symbol, ((limit: number) => Promise<Uint8Array | null>) | undefined>;
      results.push(await hook[Symbol.for('tupik.readBodyOnce')]?.(4));
      markRead();
      await gate;
      return new Response('refused', { status: 413 });
    });
    const server = serve(app);
    const socket = open(
      server.port,
      'POST / HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\nTransfer-Encoding: chunked\r\n\r\n5\r\n12345\r\n',
    );
    await readSettled;
    socket.write('4\r\nabcd\r\n0\r\n\r\n');
    await delay(20);
    release();
    socket.setEncoding('latin1');
    const text = await new Promise<string>((resolve) => {
      let data = '';
      socket.on('data', (chunk: string) => {
        data += chunk;
        if (data.includes('refused')) resolve(data);
      });
      socket.on('close', () => resolve(data));
    });
    expect(text).toContain('413');
    expect(results).toEqual([null]);
  });

  it('hands an already complete late body to a text read', async () => {
    const app = rawApp(async (request) => {
      await delay(100);
      return new Response(await request.text());
    });
    const server = serve(app);
    const socket = open(
      server.port,
      'POST / HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\nContent-Length: 5\r\n\r\nhello',
    );
    socket.setEncoding('latin1');
    const text = await new Promise<string>((resolve) => {
      let data = '';
      socket.on('data', (chunk: string) => {
        data += chunk;
        if (data.includes('hello')) resolve(data);
      });
      socket.on('close', () => resolve(data));
    });
    expect(text).toContain('hello');
  });

  it('accepts webSocket options, creates a handler connection tracker and reports listen failures', async () => {
    const handler = createUwsHandler({ fetch: async () => new Response('ok') });
    expect(typeof handler).toBe('function');
    const app = createApp().register(createModule().access('public').get('/hello', { handler: () => ({ ok: true }) }));
    const server = serve(app, { webSocket: { maxPayloadLength: 1024 } });
    const response = await fetch('http://127.0.0.1:' + server.port + '/hello');
    expect(await response.json()).toEqual({ ok: true });
    expect(() => serveUws({ fetch: async () => new Response('ok') }, { hostname: 'invalid host' })).toThrow(
      /@tupik\/uws: could not listen on invalid host:0/,
    );
  });

  it('reports a plain HTTP response stream failure and keeps serving', async () => {
    const onError = vi.fn();
    const app = {
      fetch: async () =>
        new Response(
          new ReadableStream<Uint8Array>(
            {
              async pull(controller) {
                controller.enqueue(new TextEncoder().encode('part'));
                await delay(10);
                controller.error(new Error('stream failed'));
              },
            },
            { highWaterMark: 0 },
          ),
        ),
    };
    const server = serve(app, { onError });
    await rawUntil(server.port, 'GET / HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n', 'part').catch(() => undefined);
    await vi.waitFor(() => expect(onError).toHaveBeenCalledOnce());
  });
});
