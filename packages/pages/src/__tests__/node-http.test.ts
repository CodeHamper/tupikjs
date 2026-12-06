import { createServer, request as httpRequest } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { toWebRequest, writeWebResponse } from '../node-http.js';

type Handler = (req: IncomingMessage, res: ServerResponse) => void | Promise<void>;

let server: Server | undefined;

afterEach(async () => {
  await new Promise<void>((done) => (server ? server.close(() => done()) : done()));
  server = undefined;
});

/** Starts a server on a free port with the given handler and returns its origin. */
async function listen(handler: Handler): Promise<string> {
  server = createServer((req, res) => void handler(req, res));
  await new Promise<void>((done) => server!.listen(0, '127.0.0.1', done));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

/** A raw Node request (fetch would merge repeated headers before they reach the server). */
function raw(origin: string, path: string, options: { method?: string; headers?: Record<string, string | string[]> } = {}) {
  return new Promise<{ status: number; headers: IncomingMessage['headers']; body: string }>((done, fail) => {
    const req = httpRequest(origin + path, { method: options.method ?? 'GET', headers: options.headers }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => (body += chunk));
      res.on('end', () => done({ status: res.statusCode ?? 0, headers: res.headers, body }));
    });
    req.on('error', fail);
    req.end();
  });
}

describe('toWebRequest', () => {
  it('builds the URL from host and target, copies headers and leaves GET without a body', async () => {
    let seen: Request | undefined;
    const origin = await listen(async (req, res) => {
      seen = toWebRequest(req);
      res.end('ok');
    });
    await raw(origin, '/a/b?x=1', { headers: { 'x-one': 'a', 'x-many': ['1', '2'] } });
    expect(seen?.method).toBe('GET');
    expect(seen?.url).toBe(origin + '/a/b?x=1');
    expect(seen?.headers.get('x-one')).toBe('a');
    expect(seen?.headers.get('x-many')).toBe('1, 2');
    expect(seen?.body).toBeNull();
  });

  it('prefers originalUrl over a rewritten url and streams the body of a POST', async () => {
    let url = '';
    let body = '';
    const origin = await listen(async (req, res) => {
      Object.assign(req, { originalUrl: '/mounted/path', url: '/path' });
      const request = toWebRequest(req);
      url = request.url;
      body = await request.text();
      res.end('ok');
    });
    const response = await fetch(origin + '/path', { method: 'post', body: 'hello' });
    await response.text();
    expect(url).toBe(origin + '/mounted/path');
    expect(body).toBe('hello');
  });

  it('aborts the signal when the client leaves before the request is complete', async () => {
    const aborted = new Promise<boolean>((done) => {
      void listen((req) => {
        const request = toWebRequest(req);
        request.signal.addEventListener('abort', () => done(true));
      }).then((origin) => {
        const req = httpRequest(origin + '/', { method: 'POST', headers: { 'content-length': '100' } });
        req.on('error', () => undefined);
        req.write('partial');
        setTimeout(() => req.destroy(), 50);
      });
    });
    expect(await aborted).toBe(true);
  });
});

describe('writeWebResponse', () => {
  it('writes status, headers, each set-cookie apart and the streamed body', async () => {
    const origin = await listen(async (_req, res) => {
      const headers = new Headers({ 'content-type': 'text/plain', 'x-a': 'b' });
      headers.append('set-cookie', 'a=1; Expires=Wed, 21 Oct 2026 07:28:00 GMT');
      headers.append('set-cookie', 'b=2');
      const encoder = new TextEncoder();
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode('one '));
          controller.enqueue(new Uint8Array(0));
          controller.enqueue(encoder.encode('two'));
          controller.close();
        },
      });
      await writeWebResponse(res, new Response(body, { status: 201, headers }));
    });
    const response = await raw(origin, '/');
    expect(response.status).toBe(201);
    expect(response.headers['x-a']).toBe('b');
    expect(response.headers['set-cookie']).toEqual(['a=1; Expires=Wed, 21 Oct 2026 07:28:00 GMT', 'b=2']);
    expect(response.body).toBe('one two');
  });

  it('ends a response without a body and sends only headers to HEAD', async () => {
    const origin = await listen(async (req, res) => {
      const response = req.url === '/empty' ? new Response(null, { status: 204 }) : new Response('body');
      await writeWebResponse(res, response);
    });
    expect((await raw(origin, '/empty')).status).toBe(204);
    const head = await raw(origin, '/', { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(head.body).toBe('');
  });

  it('waits for drain on a large body', async () => {
    const big = 'x'.repeat(4 * 1024 * 1024);
    const origin = await listen(async (_req, res) => {
      await writeWebResponse(res, new Response(big));
    });
    expect((await raw(origin, '/')).body.length).toBe(big.length);
  });

  it('cancels the source when the client leaves mid-stream', async () => {
    const cancelled = new Promise<boolean>((done) => {
      void listen(async (_req, res) => {
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('first'));
          },
          cancel() {
            done(true);
          },
        });
        await writeWebResponse(res, new Response(body)).catch(() => undefined);
      }).then((origin) => {
        const req = httpRequest(origin + '/', (res) => res.once('data', () => req.destroy()));
        req.on('error', () => undefined);
        req.end();
      });
    });
    expect(await cancelled).toBe(true);
  });

  it('destroys the response and rethrows when the body stream fails', async () => {
    let thrown: unknown;
    const origin = await listen(async (_req, res) => {
      const body = new ReadableStream<Uint8Array>({
        pull() {
          throw new Error('broken source');
        },
      });
      try {
        await writeWebResponse(res, new Response(body));
      } catch (error) {
        thrown = error;
      }
    });
    await expect(raw(origin, '/')).rejects.toThrow();
    expect(thrown).toBeInstanceOf(Error);
    expect((thrown as Error).message).toBe('broken source');
  });
});
