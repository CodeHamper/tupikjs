import { once } from 'node:events';
import { IncomingMessage, request as httpRequest } from 'node:http';
import type { IncomingHttpHeaders, Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Socket } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { PayloadTooLargeError, serve, toWebRequest } from '../server.js';
import type { NodeApp, ServeOptions } from '../server.js';

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function start(app: NodeApp, options: ServeOptions = {}): Promise<{ server: Server; base: string; port: number }> {
  const server = serve(app, { port: 0, ...options });
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  return { server, base: 'http://127.0.0.1:' + port, port };
}

function stop(server: Server): Promise<void> {
  server.closeAllConnections();
  return new Promise((resolve) => server.close(() => resolve()));
}

/** Raw chunked upload via node:http so the body can be paced. */
function chunkedPost(
  port: number,
  chunks: readonly string[],
): Promise<{ status: number | undefined; error: unknown; body: string }> {
  return new Promise((resolve) => {
    let status: number | undefined;
    let body = '';
    const req = httpRequest({ port, host: '127.0.0.1', method: 'POST', path: '/', headers: { 'transfer-encoding': 'chunked' } });
    req.on('response', (res) => {
      status = res.statusCode;
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => { body += chunk; });
      res.on('end', () => resolve({ status, error: undefined, body }));
      res.on('error', (error) => resolve({ status, error, body }));
      res.on('aborted', () => resolve({ status, error: new Error('aborted'), body }));
    });
    req.on('error', (error) => resolve({ status, error, body }));
    void (async () => {
      for (const chunk of chunks) {
        if (req.destroyed) return;
        req.write(chunk);
        await delay(15);
      }
      if (!req.destroyed) req.end();
    })();
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('@tupik/node — toWebRequest adaptation', () => {
  it('defaults method, url and host and copies multi-value headers', async () => {
    const req = new IncomingMessage(new Socket());
    req.method = undefined;
    req.url = undefined;
    const headers: IncomingHttpHeaders = { 'x-multi': ['a', 'b'], 'x-none': undefined, 'x-one': '1' };
    req.headers = headers;
    const request = await toWebRequest(req);
    expect(request.method).toBe('GET');
    expect(request.url).toBe('http://localhost/');
    expect(request.headers.get('x-multi')).toBe('a, b');
    expect(request.headers.has('x-none')).toBe(false);
    expect(request.headers.get('x-one')).toBe('1');
    expect(request.body).toBeNull();
  });

  it('rejects a declared content-length above the limit before reading', async () => {
    const req = new IncomingMessage(new Socket());
    req.method = 'post';
    req.url = '/up';
    req.headers = { host: 'h', 'content-length': '10' };
    await expect(toWebRequest(req, { bodyLimit: 4 })).rejects.toBeInstanceOf(PayloadTooLargeError);
  });

  it('tells a client that left from any other failure of the upload', async () => {
    const read = async (error?: Error): Promise<unknown> => {
      const req = new IncomingMessage(new Socket());
      req.method = 'POST';
      req.url = '/up';
      req.headers = { host: 'h', 'content-length': '10' };
      const text = (await toWebRequest(req)).text().catch((reason: unknown) => reason);
      req.destroy(error);
      return text;
    };
    const left = { status: 499, code: 'CLIENT_DISCONNECTED' };
    expect(await read()).toMatchObject(left);
    expect(await read(Object.assign(new Error('aborted'), { code: 'ECONNRESET' }))).toMatchObject(left);
    const other = Object.assign(new Error('read failed'), { code: 'EIO' });
    expect(await read(other)).toBe(other);
  });
});

describe('@tupik/node — response writing edges', () => {
  it('keeps a custom statusText and sends a null body', async () => {
    const { server, base } = await start({ fetch: async () => new Response(null, { status: 418, statusText: 'Teapot' }) });
    try {
      const res = await fetch(base);
      expect(res.status).toBe(418);
      expect(res.statusText).toBe('Teapot');
      expect(await res.text()).toBe('');
    } finally { await stop(server); }
  });

  it('ends immediately for an empty stream body', async () => {
    const empty = (): Response => new Response(new ReadableStream<Uint8Array>({ start(c) { c.close(); } }));
    const { server, base } = await start({ fetch: async () => empty() });
    try {
      const res = await fetch(base);
      expect(res.status).toBe(200);
      expect(await res.text()).toBe('');
    } finally { await stop(server); }
  });

  it('honours backpressure on large streamed responses', async () => {
    const size = 4 * 1024 * 1024;
    const { server, base } = await start({
      fetch: async () => {
        let sent = 0;
        const stream = new ReadableStream<Uint8Array>({
          start(c) { c.enqueue(new Uint8Array(size).fill(97)); c.enqueue(new Uint8Array(size).fill(98)); sent = 2; },
          pull(c) {
            if (sent < 3) { c.enqueue(new Uint8Array(size).fill(99)); sent += 1; } else { c.close(); }
          },
        }, { highWaterMark: 0 });
        return new Response(stream);
      },
    });
    try {
      const res = await fetch(base);
      const bytes = new Uint8Array(await res.arrayBuffer());
      expect(bytes.byteLength).toBe(3 * size);
      expect([bytes[0], bytes[size], bytes[2 * size]]).toEqual([97, 98, 99]);
    } finally { await stop(server); }
  });
});

describe('@tupik/node — error handling edges', () => {
  it('reports through console.error by default and aborts a stream that fails mid-way', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { server, port } = await start({
      fetch: async () => {
        let step = 0;
        return new Response(new ReadableStream<Uint8Array>({
          async pull(c) {
            step += 1;
            if (step === 1) { c.enqueue(new TextEncoder().encode('partial')); return; }
            await delay(20);
            c.error(new Error('stream boom'));
          },
        }, { highWaterMark: 0 }));
      },
    });
    try {
      const result = await new Promise<{ status: number | undefined; failed: boolean }>((resolve) => {
        httpRequest({ port, host: '127.0.0.1', path: '/' }, (res) => {
          res.resume();
          res.on('end', () => resolve({ status: res.statusCode, failed: false }));
          res.on('error', () => resolve({ status: res.statusCode, failed: true }));
          res.on('aborted', () => resolve({ status: res.statusCode, failed: true }));
        }).on('error', () => resolve({ status: undefined, failed: true })).end();
      });
      expect(result).toEqual({ status: 200, failed: true });
      await vi.waitFor(() => expect(logged).toHaveBeenCalled());
      expect(logged.mock.calls[0]).toEqual(['[@tupik/node] unhandled error: Error']);
    } finally { await stop(server); }
  });

  it('logs the error name only, never its message', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { server, base } = await start({
      fetch: async () => { throw new Error('card 4111 1111 1111 1111'); },
    });
    try {
      await fetch(base);
      await vi.waitFor(() => expect(logged).toHaveBeenCalled());
      expect(logged.mock.calls.flat().map(String).join(' ')).not.toContain('4111');
    } finally {
      logged.mockRestore();
      await stop(server);
    }
  });

  it('still answers 500 when the error reporter itself throws', async () => {
    const { server, base } = await start(
      { fetch: async () => { throw new Error('app boom'); } },
      { onError: () => { throw new Error('reporter boom'); } },
    );
    try {
      const res = await fetch(base);
      expect(res.status).toBe(500);
      expect(await res.json()).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal Server Error' });
    } finally { await stop(server); }
  });

  it('stays silent when the app fails after the client disconnected', async () => {
    const onError = vi.fn();
    let failed!: () => void;
    const settled = new Promise<void>((resolve) => { failed = resolve; });
    const { server, base } = await start(
      {
        fetch: async (request) => {
          await new Promise((resolve) => request.signal.addEventListener('abort', resolve, { once: true }));
          failed();
          throw new Error('after abort');
        },
      },
      { onError },
    );
    try {
      const controller = new AbortController();
      const pending = fetch(base, { signal: controller.signal }).catch((error: unknown) => error);
      await delay(30);
      controller.abort();
      await pending;
      await settled;
      await delay(20);
      expect(onError).not.toHaveBeenCalled();
    } finally { await stop(server); }
  });

  it('answers 413 when the app swallows the overflow and throws something else', async () => {
    const onError = vi.fn();
    const { server, port } = await start(
      {
        fetch: async (request) => {
          try { await request.text(); } catch { throw new Error('different error'); }
          return new Response('unreachable');
        },
      },
      { bodyLimit: 8, onError },
    );
    try {
      const result = await chunkedPost(port, ['12345', '67890', 'abcde']);
      expect(result.status).toBe(413);
      expect(JSON.parse(result.body)).toEqual({ code: 'PAYLOAD_TOO_LARGE', message: 'Payload Too Large' });
      expect(onError).not.toHaveBeenCalled();
    } finally { await stop(server); }
  });

  it('answers 413 for a Tupik app without logging it nor calling its onError hooks', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const onError = vi.fn();
    const hook = vi.fn();
    const route = () => createModule().post('/', { access: 'public', handler: async (ctx) => ({ body: await ctx.req.text() }) });
    for (const app of [createApp().register(route()), createApp().onError(hook).register(route())]) {
      const { server, port, base } = await start(app, { bodyLimit: 8, onError });
      try {
        // Without a declared length the overflow is found while the app reads.
        const chunked = await chunkedPost(port, ['12345', '67890', 'abcde']);
        expect(chunked.status).toBe(413);
        expect(JSON.parse(chunked.body)).toEqual({ code: 'PAYLOAD_TOO_LARGE', message: 'Payload Too Large' });
        expect((await fetch(base + '/', { method: 'POST', body: 'a'.repeat(50) })).status).toBe(413);
      } finally { await stop(server); }
    }
    expect([logged, onError, hook].map((spy) => spy.mock.calls)).toEqual([[], [], []]);
    logged.mockRestore();
  });

  it('destroys the socket when the body overflows after the response headers are out', async () => {
    const { server, port } = await start(
      {
        fetch: async (request) => {
          const body = request.body;
          if (body === null) throw new Error('expected a body');
          // Echo the upload: headers leave before the body is fully read.
          return new Response(body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>()));
        },
      },
      { bodyLimit: 8 },
    );
    try {
      const result = await chunkedPost(port, ['1234', '5678', '9abc', 'defg']);
      expect(result.status).toBe(200);
      expect(result.error).toBeDefined();
    } finally { await stop(server); }
  });
});
