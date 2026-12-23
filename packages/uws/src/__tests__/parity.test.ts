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

/** A keep-alive client socket that records everything it receives and whether the server ended it. */
function client(port: number): { socket: Socket; text: () => string; ended: () => boolean; closed: () => boolean } {
  const socket = connect(port, '127.0.0.1');
  sockets.push(socket);
  let data = '';
  let ended = false;
  let closed = false;
  socket.on('data', (chunk: Buffer) => (data += chunk.toString('latin1')));
  socket.on('end', () => (ended = true));
  socket.on('close', () => (closed = true));
  socket.on('error', () => undefined);
  return { socket, text: () => data, ended: () => ended, closed: () => closed };
}

const responses = (text: string): number => text.split('HTTP/1.1 ').length - 1;

describe('@tupik/uws close()', () => {
  it('drops idle keep-alive connections, and a request after close() fails', async () => {
    const server = serve({ fetch: async () => new Response('ok') });
    const idle = client(server.port);
    idle.socket.write('GET / HTTP/1.1\r\nHost: x\r\n\r\n');
    await delay(60);
    expect(responses(idle.text())).toBe(1);

    server.close();
    await delay(60);
    expect(idle.ended() || idle.closed()).toBe(true);
    idle.socket.write('GET / HTTP/1.1\r\nHost: x\r\n\r\n');
    await delay(60);
    expect(responses(idle.text())).toBe(1);
    await expect(fetch('http://127.0.0.1:' + server.port + '/')).rejects.toThrow();
  });

  it('lets an in-flight response finish, ends its connection, then drops the socket', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const server = serve({
      fetch: async () => {
        await gate;
        return new Response('late');
      },
    });
    const pending = client(server.port);
    pending.socket.write('GET / HTTP/1.1\r\nHost: x\r\n\r\n');
    await delay(40);
    server.close();
    release();
    await delay(120);
    expect(pending.text()).toContain('HTTP/1.1 200 OK');
    expect(pending.text().toLowerCase()).toContain('connection: close');
    expect(pending.ended() || pending.closed()).toBe(true);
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
    await delay(60);
    // More than the limit arrives after the response went out: the rest is never read, so the socket must close.
    upload.socket.write('800\r\n' + 'z'.repeat(2048) + '\r\n0\r\n\r\n');
    await delay(150);
    expect(upload.text().split('\r\n')[0]).toBe('HTTP/1.1 200 OK');
    expect(upload.ended() || upload.closed()).toBe(true);
  });

  it('answers a bodyless GET that declares a Content-Length, and keeps the connection', async () => {
    const server = serve({ fetch: async (request: Request) => new Response(request.method) });
    const conn = client(server.port);
    conn.socket.write('GET / HTTP/1.1\r\nHost: x\r\nContent-Length: 5\r\n\r\nhello');
    await delay(60);
    conn.socket.write('GET / HTTP/1.1\r\nHost: x\r\n\r\n');
    await delay(60);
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
    await delay(80);
    expect(sse.text()).toContain('content-type: text/event-stream');
    expect(sse.text()).toContain('\r\n\r\n');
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
    await delay(60);
    sse.socket.destroy();
    await vi.waitFor(() => expect(cancelled).toBe(true));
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
          await vi.waitFor(() => expect(conn.text(), request).toContain('HTTP/1.1 ' + status + ' '));
        }
        expect(logged.mock.calls).toEqual([]);
        // A declared length above the limit is refused before the app runs.
        expect(ran).not.toHaveBeenCalled();
        // The failure of a handler is still logged, once, by the app.
        expect((await fetch('http://127.0.0.1:' + port + '/boom')).status).toBe(500);
        expect(logged).toHaveBeenCalledOnce();
        expect(logged.mock.calls[0]?.[0]).toBe('[tupik] GET /boom failed:');
        logged.mockClear();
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
    await delay(150);
    expect(upload.text().split('\r\n')[0]).toBe('HTTP/1.1 413 Payload Too Large');
    expect(upload.text()).toContain('PAYLOAD_TOO_LARGE');
    expect(onError).not.toHaveBeenCalled();
  });
});
