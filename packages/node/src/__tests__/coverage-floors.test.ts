import { once } from 'node:events';
import { createServer, IncomingMessage, request as httpRequest } from 'node:http';
import type { Server, ServerResponse } from 'node:http';
import { connect, Socket } from 'node:net';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { dispatch, dispatchUpgrade, NodeRequest, sendResponse, serve, toWebRequest, upgradeWebSocket } from '../server.js';
import type { NodeApp, ServeOptions } from '../server.js';
import { stopApp } from '../lifecycle.js';
import { shutdownTimeoutOf } from '../shutdown.js';

vi.setConfig({ testTimeout: 30_000 });

const READ_BODY_ONCE = Symbol.for('tupik.readBodyOnce');
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

type ReadOnceHook = Record<symbol, (limit: number) => Promise<Uint8Array | null>>;

async function readOnce(request: NodeRequest, limit: number): Promise<Uint8Array | null> {
  const hook = request as unknown as ReadOnceHook;
  return hook[READ_BODY_ONCE]?.(limit) ?? Promise.resolve(null);
}

async function start(app: NodeApp, options: ServeOptions = {}): Promise<{ server: Server; port: number; base: string }> {
  const server = serve(app, { port: 0, gracefulShutdown: false, ...options });
  await once(server, 'listening');
  const port = (server.address() as AddressInfo).port;
  return { server, port, base: 'http://127.0.0.1:' + port };
}

async function stop(server: Server): Promise<void> {
  server.closeAllConnections();
  if (!server.listening) return;
  await new Promise<void>((resolve) => server.close(() => resolve()));
}

const servers: Server[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const server of servers.splice(0)) await stop(server);
});

function tracked<T extends { server: Server }>(value: T): T {
  servers.push(value.server);
  return value;
}

/** Raw HTTP exchange over one socket; the server closes the connection on refusals and errors. */
function rawExchange(port: number, request: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = connect(port, '127.0.0.1', () => socket.write(request));
    socket.setEncoding('latin1');
    let text = '';
    socket.on('data', (chunk: string) => (text += chunk));
    socket.on('close', () => resolve(text));
    socket.on('error', reject);
  });
}

describe('NodeRequest edges', () => {
  it('cancels a stream body that passes the one-shot read limit', async () => {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(new Uint8Array([1, 2, 3]));
      },
      cancel() {
        cancelled = true;
        return Promise.reject(new Error('cancel failed'));
      },
    });
    const request = new NodeRequest('POST', 'http://x.example/up', {}, body);
    expect(await readOnce(request, 4)).toBeNull();
    await vi.waitFor(() => expect(cancelled).toBe(true));
  });

  it('refuses a second one-shot read, before or after text()', async () => {
    const first = new NodeRequest('POST', 'http://x.example/up', {}, new Response('abcd').body);
    const bytes = await readOnce(first, 10);
    if (bytes === null) throw new Error('expected the body bytes');
    expect(new TextDecoder().decode(bytes)).toBe('abcd');
    await expect(readOnce(first, 10)).rejects.toThrow(TypeError);

    const second = new NodeRequest('POST', 'http://x.example/up', {}, new Response('abcd').body);
    expect(await second.text()).toBe('abcd');
    await expect(readOnce(second, 10)).rejects.toThrow(TypeError);
  });

  it('accepts an AbortSignal directly, a factory signal and a request with none', () => {
    const controller = new AbortController();
    const direct = new NodeRequest('GET', 'http://x.example/', {}, null, controller.signal);
    expect(direct.signal).toBe(controller.signal);
    const factory = new NodeRequest('GET', 'http://x.example/', {}, null, () => controller.signal);
    expect(factory.signal).toBe(controller.signal);
    const none = new NodeRequest('GET', 'http://x.example/', {}, null);
    expect(none.signal.aborted).toBe(false);
  });

  it('reads bytes into a Blob with and without a content type', async () => {
    const typed = new NodeRequest('POST', 'http://x.example/', { 'content-type': 'text/plain' }, new Response('hello').body);
    const blob = await typed.blob();
    expect(blob.type).toBe('text/plain');
    expect(await blob.text()).toBe('hello');
    const plain = new NodeRequest('POST', 'http://x.example/', {}, new Response('raw').body);
    const other = await plain.blob();
    expect(other.type).toBe('');
    expect(await other.text()).toBe('raw');
  });

  it('clones from kept bytes, copies headers and refuses a used request', async () => {
    const used = new NodeRequest('POST', 'http://x.example/', {}, new Response('abcd').body);
    await used.text();
    expect(() => used.clone()).toThrow(TypeError);

    const kept = new NodeRequest('POST', 'http://x.example/', { 'content-type': 'text/plain' }, new Response('abcd').body);
    await readOnce(kept, 10);
    expect(kept.headers.get('content-type')).toBe('text/plain');
    const copy = kept.clone();
    expect(copy.headers.get('content-type')).toBe('text/plain');
    expect(await copy.text()).toBe('abcd');

    const materialized = new NodeRequest('POST', 'http://x.example/', { 'content-type': 'text/plain' }, new Response('wxyz').body);
    await readOnce(materialized, 10);
    expect(materialized.body).not.toBeNull();
    const fromBody = materialized.clone();
    expect(await fromBody.text()).toBe('wxyz');
  });

  it('keeps an abort signal factory shared with the clone', () => {
    const controller = new AbortController();
    const original = new NodeRequest('GET', 'http://x.example/', {}, null, () => controller.signal);
    const copy = original.clone();
    expect(copy.signal.aborted).toBe(false);
    controller.abort();
    expect(original.signal.aborted).toBe(true);
    expect(copy.signal.aborted).toBe(true);
  });

  it('refuses toRequest() once the body was consumed, with or without kept bytes', async () => {
    const kept = new NodeRequest('POST', 'http://x.example/', { 'content-type': 'text/plain' }, new Response('abcd').body);
    await readOnce(kept, 10);
    await kept.text();
    expect(() => kept.toRequest()).toThrow(TypeError);

    const streamed = new NodeRequest('POST', 'http://x.example/', { 'content-type': 'text/plain' }, new Response('abcd').body);
    await streamed.text();
    expect(() => streamed.toRequest()).toThrow(TypeError);
  });
});

describe('serve() lifecycle edges', () => {
  it('listens after an in-process onStartup hook resolves', async () => {
    const app = createApp().onStartup(async () => {
      await delay(5);
    });
    const { server } = tracked(await start(app));
    expect(server.listening).toBe(true);
  });

  it('logs a failing onShutdown hook and waits without a limit for Infinity', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const failing = createApp().onShutdown(() => {
      throw new Error('shutdown boom');
    });
    await failing.start();
    await stopApp(failing, 100);
    expect(log.mock.calls.some((call) => String(call[0]).includes('onShutdown hook failed'))).toBe(true);

    const closed: string[] = [];
    const finite = createApp().onShutdown(async () => {
      await delay(5);
      closed.push('done');
    });
    await finite.start();
    await stopApp(finite, Number.POSITIVE_INFINITY);
    expect(closed).toEqual(['done']);
  });

  it('validates shutdownTimeout values', () => {
    expect(shutdownTimeoutOf(undefined)).toBe(10_000);
    expect(shutdownTimeoutOf(1500)).toBe(1500);
    expect(shutdownTimeoutOf(Number.POSITIVE_INFINITY)).toBe(Number.POSITIVE_INFINITY);
    expect(() => shutdownTimeoutOf(-1)).toThrow(RangeError);
    expect(() => shutdownTimeoutOf(Number.NaN)).toThrow(RangeError);
  });
});

describe('dispatch and response edges', () => {
  it('dispatch() works with default options and fills missing method, url and host', async () => {
    const app: NodeApp = {
      fetch: async (request: Request) =>
        new Response(
          JSON.stringify({ method: request.method, url: request.url }),
          { headers: { 'content-type': 'application/json' } },
        ),
    };
    const server = createServer((req, res) => {
      req.method = undefined;
      req.url = undefined;
      req.headers = {};
      void dispatch(app, req, res);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const port = (server.address() as AddressInfo).port;
      const response = await fetch('http://127.0.0.1:' + port + '/');
      expect(await response.json()).toEqual({ method: 'GET', url: 'http://localhost/' });
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('sendResponse cancels a body whose cancel rejects when the socket is destroyed', async () => {
    let cancelled = false;
    const response = new Response(
      new ReadableStream<Uint8Array>({
        start() {
          // Nothing is produced before the socket check.
        },
        cancel() {
          cancelled = true;
          return Promise.reject(new Error('cancel failed'));
        },
      }),
    );
    const res = { req: { method: 'GET' }, destroyed: true } as unknown as ServerResponse;
    await sendResponse(res, response);
    await vi.waitFor(() => expect(cancelled).toBe(true));
  });

  it('sendResponse cancels a client stream whose cancel rejects when the client leaves', async () => {
    let cancelled = false;
    const app: NodeApp = {
      fetch: async () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('first'));
            },
            pull() {
              return new Promise<void>(() => undefined);
            },
            cancel() {
              cancelled = true;
              return Promise.reject(new Error('cancel failed'));
            },
          }),
        ),
    };
    const { port } = tracked(await start(app));
    await new Promise<void>((resolve) => {
      const req = httpRequest({ port, host: '127.0.0.1', path: '/' }, (res) => {
        res.once('data', () => {
          req.destroy();
          resolve();
        });
      });
      req.on('error', () => undefined);
      req.end();
    });
    await vi.waitFor(() => expect(cancelled).toBe(true));
  });

  it('logs a non-Error rejection by type name', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { base } = tracked(
      await start({
        fetch: async () => {
          throw 'plain failure';
        },
      }),
    );
    const response = await fetch(base);
    expect(response.status).toBe(500);
    await vi.waitFor(() => expect(logged).toHaveBeenCalledWith('[@tupik/node] unhandled error: string'));
  });

  it('reports a synchronous response stream failure through the sync branch', async () => {
    const onError = vi.fn();
    let step = 0;
    // The driver also accepts a synchronous `fetch` result (its runtime type is MaybeResponse).
    const app = {
      fetch: () =>
        new Response(
          new ReadableStream<Uint8Array>(
            {
              async pull(controller) {
                step += 1;
                if (step === 1) {
                  controller.enqueue(new TextEncoder().encode('part'));
                  return;
                }
                await delay(5);
                controller.error(new Error('sync stream boom'));
              },
            },
            { highWaterMark: 0 },
          ),
        ),
    } as unknown as NodeApp;
    const { port } = tracked(await start(app, { onError }));
    const outcome = await new Promise<{ status: number | undefined; failed: boolean }>((resolve) => {
      httpRequest({ port, host: '127.0.0.1', path: '/' }, (res) => {
        res.resume();
        res.on('end', () => resolve({ status: res.statusCode, failed: false }));
        res.on('error', () => resolve({ status: res.statusCode, failed: true }));
        res.on('aborted', () => resolve({ status: res.statusCode, failed: true }));
      })
        .on('error', () => resolve({ status: undefined, failed: true }))
        .end();
    });
    expect(outcome).toEqual({ status: 200, failed: true });
    await vi.waitFor(() => expect(onError).toHaveBeenCalledOnce());
    expect((onError.mock.calls[0]?.[0] as Error).message).toBe('sync stream boom');
  });

  it('keeps custom statusText on the closing server response path', async () => {
    const { server, base } = tracked(
      await start({ fetch: async () => new Response('x', { status: 201, statusText: 'Created' }) }, { return503OnClosing: true }),
    );
    const response = await fetch(base);
    expect(response.status).toBe(201);
    expect(response.statusText).toBe('Created');
    await stop(server);
  });

  it('ignores a later close after the request body already failed', async () => {
    const req = new IncomingMessage(new Socket());
    req.method = 'POST';
    req.url = '/up';
    req.headers = { host: 'h', 'content-length': '10' };
    const request = await toWebRequest(req);
    const read = request.text().catch((error: unknown) => error);
    const failure = Object.assign(new Error('io failed'), { code: 'EIO' });
    req.emit('error', failure);
    req.emit('close');
    expect(await read).toBe(failure);
  });
});

describe('upgrade edges', () => {
  const UPGRADE_HEADERS =
    'Connection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n';

  it('refuses an upgrade with an invalid Host or a request body', async () => {
    const app = createApp().register(
      createModule('', { access: 'public' }).get('/ws', {
        handler: (ctx) => upgradeWebSocket(ctx, { open: (ws) => ws.send('ok') }),
      }),
    );
    const { port } = tracked(await start(app));
    const badHost = await rawExchange(port, 'GET /ws HTTP/1.1\r\nHost: a b\r\n' + UPGRADE_HEADERS + '\r\n');
    expect(badHost.startsWith('HTTP/1.1 400')).toBe(true);
    expect(badHost).toContain('BAD_REQUEST');

    const withBody = await rawExchange(
      port,
      'POST /ws HTTP/1.1\r\nHost: a\r\n' + UPGRADE_HEADERS + 'Content-Length: 2\r\n\r\n{}',
    );
    expect(withBody.startsWith('HTTP/1.1 400')).toBe(true);
    expect(withBody).toContain('Upgrade requests cannot carry a body');
  });

  it('discards the response when the upgrade socket is already gone and ignores its error', async () => {
    let cancelled = false;
    const app = {
      [Symbol.for('tupik.acceptsRequestLike')]: true,
      fetch: async (request: NodeRequest) => {
        expect(request.signal.aborted).toBe(true);
        return new Response(
          new ReadableStream<Uint8Array>({
            start() {
              // Never produces a body: only the cancel matters.
            },
            cancel() {
              cancelled = true;
            },
          }),
        );
      },
    } as unknown as NodeApp;
    const req = new IncomingMessage(new Socket());
    req.method = 'GET';
    req.url = '/ws';
    req.headers = { host: 'localhost' };
    const socket = new Socket();
    socket.destroy();
    await dispatchUpgrade(app, req, socket, Buffer.alloc(0));
    await vi.waitFor(() => expect(cancelled).toBe(true));
    socket.emit('error', new Error('socket failed'));

    const badReq = new IncomingMessage(new Socket());
    badReq.method = 'GET';
    badReq.url = '/ws';
    badReq.headers = { host: 'a b' };
    const badSocket = new Socket();
    badSocket.destroy();
    await dispatchUpgrade(app, badReq, badSocket, Buffer.alloc(0));
  });

  it('uses the default error reporter when an upgrade app fails', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { port } = tracked(
      await start({
        fetch: async () => {
          throw new Error('upgrade app failed');
        },
      }),
    );
    const answer = await rawExchange(port, 'GET /plain HTTP/1.1\r\nHost: a\r\n' + UPGRADE_HEADERS + '\r\n');
    expect(answer.startsWith('HTTP/1.1 500')).toBe(true);
    await vi.waitFor(() => expect(logged).toHaveBeenCalledWith('[@tupik/node] unhandled error: Error'));
  });

  it('destroys the upgrade socket when a streamed HTTP response fails mid-way', async () => {
    const onError = vi.fn();
    const app: NodeApp = {
      fetch: async () =>
        new Response(
          new ReadableStream<Uint8Array>(
            {
              async pull(controller) {
                controller.enqueue(new TextEncoder().encode('part'));
                await delay(10);
                controller.error(new Error('upgrade stream failed'));
              },
            },
            { highWaterMark: 0 },
          ),
        ),
    };
    const { port } = tracked(await start(app, { onError }));
    const answer = await rawExchange(port, 'GET /plain HTTP/1.1\r\nHost: a\r\n' + UPGRADE_HEADERS + '\r\n');
    expect(answer.startsWith('HTTP/1.1 200')).toBe(true);
    expect(answer).toContain('part');
    expect(answer).not.toContain('INTERNAL_ERROR');
    await vi.waitFor(() => expect(onError).toHaveBeenCalledOnce());
  });
});
