import { connect } from 'node:net';
import { once } from 'node:events';
import type { AddressInfo, Socket } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { serve as serveNode } from '@tupik/node';
import { serveUws } from '../uws.js';
import type { UwsServer } from '../uws.js';

/**
 * Parity with `@tupik/node` (its streaming-body, lazy-body and coverage-branches suites): the same cases, run
 * against uWS. Raw sockets, because the cases are about the connection (keep-alive, idle flush, close).
 */

// Guards for a stuck test, not waits: every test goes on as soon as the event it waits for happens.
vi.setConfig({ testTimeout: 30_000 });
const GUARD = { timeout: 10_000, interval: 5 };

const servers: UwsServer[] = [];
const sockets: Socket[] = [];
afterEach(() => {
  for (const socket of sockets.splice(0)) socket.destroy();
  for (const server of servers.splice(0)) server.close();
  vi.restoreAllMocks();
});

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function serve(app: Parameters<typeof serveUws>[0], options: Parameters<typeof serveUws>[1] = {}): UwsServer {
  const server = serveUws(app, options);
  servers.push(server);
  return server;
}

interface Client {
  readonly socket: Socket;
  readonly text: () => string;
  /** Resolves once the received text passes `check`; fails at the guard, or when the connection closes before that. */
  readonly until: (check: (text: string) => boolean) => Promise<void>;
  /** Resolves once the connection is closed, which only the server does here; fails at the guard. */
  readonly closed: () => Promise<void>;
}

/** A keep-alive client socket that records everything it receives. */
function client(port: number): Client {
  const socket = connect(port, '127.0.0.1');
  sockets.push(socket);
  let data = '';
  socket.on('data', (chunk: Buffer) => (data += chunk.toString('latin1')));
  socket.on('error', () => undefined);
  const settle = (what: string, events: readonly ('data' | 'close')[], done: () => boolean): Promise<void> =>
    new Promise((resolve, reject) => {
      const finish = (error?: Error): void => {
        clearTimeout(guard);
        for (const event of events) socket.off(event, check);
        if (error === undefined) resolve();
        else reject(error);
      };
      const check = (): void => {
        if (done()) finish();
        else if (socket.closed) finish(new Error(`the connection closed before ${what}; received: ${JSON.stringify(data)}`));
      };
      const guard = setTimeout(() => finish(new Error(`no ${what} after ${GUARD.timeout} ms; received: ${JSON.stringify(data)}`)), GUARD.timeout);
      for (const event of events) socket.on(event, check);
      check();
    });
  return {
    socket,
    text: () => data,
    until: (check) => settle('the expected answer', ['data', 'close'], () => check(data)),
    closed: () => settle('close', ['close'], () => socket.closed),
  };
}

const responses = (text: string): number => text.split('HTTP/1.1 ').length - 1;
const headersOut = (text: string): boolean => text.includes('\r\n\r\n');

describe('@tupik/uws close()', () => {
  it('drops idle keep-alive connections, and a request after close() fails', async () => {
    const server = serve({ fetch: async () => new Response('ok') });
    const idle = client(server.port);
    idle.socket.write('GET / HTTP/1.1\r\nHost: x\r\n\r\n');
    await idle.until((text) => text.endsWith('\r\n\r\nok'));

    server.close();
    await idle.closed();
    const refused = await new Promise((resolve) => idle.socket.write('GET / HTTP/1.1\r\nHost: x\r\n\r\n', resolve));
    expect(refused).toBeInstanceOf(Error);
    expect(responses(idle.text())).toBe(1);
    await expect(fetch('http://127.0.0.1:' + server.port + '/')).rejects.toThrow();
  });

  it('lets an in-flight response finish, ends its connection, then drops the socket', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const started = vi.fn();
    const server = serve({
      fetch: async () => {
        started();
        await gate;
        return new Response('late');
      },
    });
    const pending = client(server.port);
    pending.socket.write('GET / HTTP/1.1\r\nHost: x\r\n\r\n');
    await vi.waitFor(() => expect(started).toHaveBeenCalled(), GUARD);
    server.close();
    release();
    await pending.closed();
    expect(pending.text()).toContain('HTTP/1.1 200 OK');
    expect(pending.text().toLowerCase()).toContain('connection: close');
  });

  it('closes twice without error', () => {
    const server = serve({ fetch: async () => new Response('ok') });
    server.close();
    expect(() => server.close()).not.toThrow();
  });
});

describe('@tupik/uws request body', () => {
  it('closes the connection when the app reads a few bytes and abandons the body', async () => {
    const server = serve(
      {
        fetch: async (request: Request) => {
          const reader = request.body?.getReader();
          await reader?.read();
          return new Response('early');
        },
      },
      { bodyLimit: 1024 },
    );
    const upload = client(server.port);
    upload.socket.write('POST /x HTTP/1.1\r\nHost: x\r\nTransfer-Encoding: chunked\r\n\r\n4\r\nabcd\r\n');
    await upload.until((text) => text.includes('early'));
    // More than the limit arrives after the response went out: the rest is never read, so the socket must close.
    upload.socket.write('800\r\n' + 'z'.repeat(2048) + '\r\n0\r\n\r\n');
    await upload.closed();
    expect(upload.text().split('\r\n')[0]).toBe('HTTP/1.1 200 OK');
    expect(responses(upload.text())).toBe(1);
  });

  it('answers a bodyless GET that declares a Content-Length, and keeps the connection', async () => {
    const server = serve({ fetch: async (request: Request) => new Response(request.method) });
    const conn = client(server.port);
    conn.socket.write('GET / HTTP/1.1\r\nHost: x\r\nContent-Length: 5\r\n\r\nhello');
    await conn.until((text) => responses(text) === 1 && text.endsWith('GET'));
    conn.socket.write('GET / HTTP/1.1\r\nHost: x\r\n\r\n');
    await conn.until((text) => responses(text) === 2 && text.endsWith('GET'));
    expect(conn.text().split('\r\n')[0]).toBe('HTTP/1.1 200 OK');
    expect(responses(conn.text())).toBe(2);
    expect(conn.text()).not.toContain('500');
  });
});

describe('@tupik/uws streaming responses', () => {
  it('flushes the headers of an idle stream before its first chunk', async () => {
    const server = serve({
      fetch: async () =>
        new Response(new ReadableStream<Uint8Array>({ pull: () => new Promise<void>(() => undefined) }), {
          headers: { 'content-type': 'text/event-stream' },
        }),
    });
    const sse = client(server.port);
    sse.socket.write('GET /sse HTTP/1.1\r\nHost: x\r\n\r\n');
    await sse.until(headersOut);
    expect(sse.text()).toContain('content-type: text/event-stream');
    expect(sse.text().toLowerCase()).toContain('transfer-encoding: chunked');
  });

  it('cancels an idle stream when the client leaves', async () => {
    let cancelled = false;
    const server = serve({
      fetch: async () =>
        new Response(
          new ReadableStream<Uint8Array>({
            pull: () => new Promise<void>(() => undefined),
            cancel() {
              cancelled = true;
            },
          }),
          { headers: { 'content-type': 'text/event-stream' } },
        ),
    });
    const sse = client(server.port);
    sse.socket.write('GET /sse HTTP/1.1\r\nHost: x\r\n\r\n');
    await sse.until(headersOut);
    sse.socket.destroy();
    await vi.waitFor(() => expect(cancelled).toBe(true), GUARD);
  });
});

describe('@tupik/uws error reporting', () => {
  it('logs the error name only, never its message', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const server = serve({ fetch: async () => { throw new Error('card 4111 1111 1111 1111'); } });
    const response = await fetch('http://127.0.0.1:' + server.port + '/');
    expect(response.status).toBe(500);
    expect(logged.mock.calls.flat().map(String).join(' ')).toBe('[@tupik/uws] unhandled error: Error');
  });

  it('still answers 500 when the error reporter itself throws', async () => {
    const server = serve(
      { fetch: async () => { throw new Error('app boom'); } },
      { onError: () => { throw new Error('reporter boom'); } },
    );
    const response = await fetch('http://127.0.0.1:' + server.port + '/');
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal Server Error' });
  });

  it('logs the same as @tupik/node: nothing for a refused request, the failure of a handler once', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const onError = vi.fn();
    const ran = vi.fn();
    const routes = createModule()
      .post('/read', { access: 'public', handler: async (ctx) => ({ body: await ctx.req.text() }) })
      .post('/ignore', { access: 'public', handler: () => { ran(); return {}; } })
      .get('/boom', { access: 'public', handler: () => { throw new Error('boom'); } })
      .get('/private', { access: 'authenticated', handler: () => ({}) });
    const app = createApp({ authenticate: () => null }).register(routes);
    const uws = serve(app, { bodyLimit: 8, onError });
    const node = serveNode(app, { bodyLimit: 8, onError });
    if (!node.listening) await once(node, 'listening');
    const chunked = 'Transfer-Encoding: chunked\r\n\r\n5\r\n12345\r\n5\r\n67890\r\n5\r\nabcde\r\n0\r\n\r\n';
    const declared = 'Content-Length: 12\r\n\r\n123456789012';
    const cases: readonly (readonly [string, number])[] = [
      ['POST /read HTTP/1.1\r\nHost: x\r\n' + declared, 413],
      ['POST /read HTTP/1.1\r\nHost: x\r\n' + chunked, 413],
      ['POST /ignore HTTP/1.1\r\nHost: x\r\n' + declared, 413],
      ['GET /missing HTTP/1.1\r\nHost: x\r\n\r\n', 404],
      ['GET /private HTTP/1.1\r\nHost: x\r\n\r\n', 401],
      ['GET / HTTP/1.1\r\nHost: a b\r\n\r\n', 400],
    ];
    try {
      for (const port of [uws.port, (node.address() as AddressInfo).port]) {
        for (const [request, status] of cases) {
          const conn = client(port);
          conn.socket.write(request);
          await conn.until(headersOut);
          expect(conn.text(), request).toContain('HTTP/1.1 ' + status + ' ');
        }
        expect(logged.mock.calls).toEqual([]);
        // A declared length above the limit is refused before the app runs.
        expect(ran).not.toHaveBeenCalled();
        // The failure of a handler is still logged, once, by the app.
        expect((await fetch('http://127.0.0.1:' + port + '/boom')).status).toBe(500);
        expect(logged).toHaveBeenCalledOnce();
        expect(logged.mock.calls[0]?.[0]).toBe('[tupik] %s %s failed:');
        expect(logged.mock.calls[0]?.slice(1, 3)).toEqual(['GET', '/boom']);
        logged.mockClear();
      }
      expect(onError).not.toHaveBeenCalled();
    } finally {
      node.closeAllConnections();
      node.close();
    }
  });

  it('does not log a client that leaves in the middle of an upload, as @tupik/node; a real failure is still logged', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const onError = vi.fn();
    const hook = vi.fn();
    const started = vi.fn();
    const answered = vi.fn();
    const routes = () =>
      createModule()
        .post('/text', { access: 'public', handler: async (ctx) => ({ body: await ctx.req.text() }) })
        // Read by the engine, before the handler.
        .post('/json', { access: 'public', handler: (ctx) => ({ body: ctx.body }) })
        .post('/stream', {
          access: 'public',
          handler: async (ctx) => {
            for await (const _chunk of ctx.req.body as unknown as AsyncIterable<Uint8Array>); // missing from the DOM lib
            return {};
          },
        })
        .post('/bug', {
          access: 'public',
          handler: async (ctx) => {
            await ctx.req.text().catch(() => undefined);
            throw new Error('a bug, not the client');
          },
        });
    const base = () =>
      createApp()
        .onRequest(() => void started())
        .onSend((_ctx, response) => void answered(response.status))
        .register(routes());
    const headers = ['Content-Length: 100\r\n\r\n{"partial":', 'Transfer-Encoding: chunked\r\n\r\n5\r\n{"a":\r\n'];
    for (const app of [base(), base().onError(hook)]) {
      const uws = serve(app, { onError });
      const node = serveNode(app, { onError });
      if (!node.listening) await once(node, 'listening');
      /** Leaves with the upload open; resolves with the status an access log or a trace sees. */
      const leave = async (port: number, path: string, rest: string): Promise<unknown> => {
        started.mockClear();
        answered.mockClear();
        const type = path === '/json' ? 'application/json' : 'text/plain';
        const conn = client(port);
        conn.socket.write('POST ' + path + ' HTTP/1.1\r\nHost: x\r\nContent-Type: ' + type + '\r\n' + rest);
        await vi.waitFor(() => expect(started).toHaveBeenCalled(), GUARD);
        expect(answered).not.toHaveBeenCalled();
        conn.socket.destroy();
        await vi.waitFor(() => expect(answered).toHaveBeenCalledOnce(), GUARD);
        return answered.mock.calls[0]?.[0];
      };
      try {
        for (const port of [uws.port, (node.address() as AddressInfo).port]) {
          for (const path of ['/text', '/json', '/stream']) {
            for (const rest of headers) expect(await leave(port, path, rest), path).toBe(499);
          }
          expect([logged, hook, onError].map((spy) => spy.mock.calls)).toEqual([[], [], []]);
          expect(await leave(port, '/bug', headers[0] ?? '')).toBe(500);
          expect(logged.mock.calls.length + hook.mock.calls.length).toBe(1);
          logged.mockClear();
          hook.mockClear();
        }
      } finally {
        node.closeAllConnections();
        node.close();
      }
    }
  });

  it('does not report a client that leaves in the middle of an upload to a plain fetch app, as @tupik/node', async () => {
    const onError = vi.fn();
    const failed = vi.fn();
    const started = vi.fn();
    const app = {
      fetch: async (request: Request): Promise<Response> => {
        started();
        return new Response(await request.text().catch((error: unknown) => {
          failed(error);
          throw error;
        }));
      },
    };
    const uws = serve(app, { onError });
    const node = serveNode(app, { onError });
    if (!node.listening) await once(node, 'listening');
    try {
      for (const port of [uws.port, (node.address() as AddressInfo).port]) {
        started.mockClear();
        failed.mockClear();
        const conn = client(port);
        conn.socket.write('POST / HTTP/1.1\r\nHost: x\r\nContent-Length: 100\r\n\r\npartial');
        await vi.waitFor(() => expect(started).toHaveBeenCalled(), GUARD);
        conn.socket.destroy();
        await vi.waitFor(() => expect(failed).toHaveBeenCalledOnce(), GUARD);
        expect(failed.mock.calls[0]?.[0]).toMatchObject({ status: 499, code: 'CLIENT_DISCONNECTED' });
        // The driver hears of the rejection after the app does.
        await delay(20);
      }
      expect(onError).not.toHaveBeenCalled();
    } finally {
      node.closeAllConnections();
      node.close();
    }
  });

  it('answers 413 when the app swallows the overflow and throws something else', async () => {
    const onError = vi.fn();
    const server = serve(
      {
        fetch: async (request: Request) => {
          try {
            await request.text();
          } catch {
            throw new Error('different error');
          }
          return new Response('unreachable');
        },
      },
      { bodyLimit: 8, onError },
    );
    const upload = client(server.port);
    upload.socket.write('POST /x HTTP/1.1\r\nHost: x\r\nTransfer-Encoding: chunked\r\n\r\n5\r\n12345\r\n5\r\n67890\r\n5\r\nabcde\r\n0\r\n\r\n');
    await upload.closed();
    expect(upload.text().split('\r\n')[0]).toBe('HTTP/1.1 413 Payload Too Large');
    expect(upload.text()).toContain('PAYLOAD_TOO_LARGE');
    expect(onError).not.toHaveBeenCalled();
  });
});
