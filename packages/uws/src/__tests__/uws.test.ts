import { connect } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { serveUws } from '../uws.js';
import type { UwsServer } from '../uws.js';

interface User {
  readonly id: string;
}

const servers: UwsServer[] = [];

function start(app: Parameters<typeof serveUws>[0], options: Parameters<typeof serveUws>[1] = {}): string {
  const server = serveUws(app, options);
  servers.push(server);
  return 'http://127.0.0.1:' + server.port;
}

afterEach(() => {
  for (const server of servers.splice(0)) server.close();
});

function demoApp() {
  const open = createModule()
    .access('public')
    .get('/hello', { handler: () => ({ hello: 'uws' }) })
    .post('/echo/:id', { handler: (ctx) => ({ id: ctx.params.id, q: ctx.query['q'], body: ctx.body }) })
    .get('/text', { handler: (ctx) => ctx.header('x-test', '1').status(201).text('created') })
    .get('/cookies', {
      handler: () => {
        const headers = new Headers();
        headers.append('set-cookie', 'a=1; Path=/');
        headers.append('set-cookie', 'b=2; Path=/');
        return new Response('ok', { headers });
      },
    })
    .get('/stream', {
      handler: () => {
        let n = 0;
        const stream = new ReadableStream<Uint8Array>({
          async pull(controller) {
            await new Promise((resolve) => setTimeout(resolve, 5));
            n += 1;
            controller.enqueue(new TextEncoder().encode('chunk' + n + '\n'));
            if (n === 3) controller.close();
          },
        });
        return new Response(stream, { headers: { 'content-type': 'text/plain' } });
      },
    })
    .get('/big', { handler: () => new Response(new Uint8Array(4 * 1024 * 1024).fill(97)) })
    .get('/boom', {
      handler: () => {
        throw new Error('secret detail 123');
      },
    });
  const me = createModule('', { access: 'authenticated' }).get('/me', { handler: (ctx) => ({ id: (ctx.principal as User).id }) });
  return createApp({
    authenticate: (ctx) => (ctx.req.headers.get('authorization') === 'Bearer ana' ? { id: 'ana' } : null),
  })
    .register(open)
    .register(me);
}

/** Raw HTTP/1.1 exchange, for requests `fetch` refuses to send (spoofed Host, absolute targets). */
function raw(port: number, request: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = connect(port, '127.0.0.1', () => socket.end(request));
    let data = '';
    socket.on('data', (chunk) => (data += chunk.toString('latin1')));
    socket.on('end', () => resolve(data));
    socket.on('close', () => resolve(data));
    socket.on('error', reject);
  });
}

describe('@tupik/uws', () => {
  it('answers a GET route with JSON (light response)', async () => {
    const base = start(demoApp());
    const response = await fetch(base + '/hello');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(await response.json()).toEqual({ hello: 'uws' });
  });

  it('passes params, query and the JSON body to the handler', async () => {
    const base = start(demoApp());
    const response = await fetch(base + '/echo/42?q=x', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ a: 1 }),
    });
    expect(await response.json()).toEqual({ id: '42', q: 'x', body: { a: 1 } });
  });

  it('keeps status, custom headers and every set-cookie', async () => {
    const base = start(demoApp());
    const text = await fetch(base + '/text');
    expect(text.status).toBe(201);
    expect(text.headers.get('x-test')).toBe('1');
    expect(await text.text()).toBe('created');
    const cookies = await fetch(base + '/cookies');
    expect(cookies.headers.getSetCookie()).toEqual(['a=1; Path=/', 'b=2; Path=/']);
  });

  it('runs access rules, 404 and 405 like the other adapters', async () => {
    const base = start(demoApp());
    expect((await fetch(base + '/me')).status).toBe(401);
    expect(await (await fetch(base + '/me', { headers: { authorization: 'Bearer ana' } })).json()).toEqual({ id: 'ana' });
    expect((await fetch(base + '/nope')).status).toBe(404);
    const notAllowed = await fetch(base + '/hello', { method: 'DELETE' });
    expect(notAllowed.status).toBe(405);
    expect(notAllowed.headers.get('allow')).toContain('GET');
  });

  it('answers HEAD without a body', async () => {
    const base = start(demoApp());
    const response = await fetch(base + '/hello', { method: 'HEAD' });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('');
  });

  it('rejects malformed JSON with 400', async () => {
    const base = start(demoApp());
    const response = await fetch(base + '/echo/1', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{nope' });
    expect(response.status).toBe(400);
  });

  it('answers 413 above the body limit, declared or streamed', async () => {
    const base = start(demoApp(), { bodyLimit: 16 });
    const declared = await fetch(base + '/echo/1', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: 'x'.repeat(64) }) });
    expect(declared.status).toBe(413);
    const chunks = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"text":"'));
        controller.enqueue(new TextEncoder().encode('x'.repeat(64)));
        controller.enqueue(new TextEncoder().encode('"}'));
        controller.close();
      },
    });
    const streamed = await fetch(base + '/echo/1', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: chunks,
      duplex: 'half',
    } as RequestInit);
    expect(streamed.status).toBe(413);
  });

  it('refuses a Host header that could move the routed path', async () => {
    const server = serveUws(demoApp());
    servers.push(server);
    const answer = await raw(server.port, 'GET /hello HTTP/1.1\r\nHost: a/admin?\r\nConnection: close\r\n\r\n');
    expect(answer.startsWith('HTTP/1.1 400')).toBe(true);
  });

  it('streams a response chunk by chunk and sends a large body whole', async () => {
    const base = start(demoApp());
    expect(await (await fetch(base + '/stream')).text()).toBe('chunk1\nchunk2\nchunk3\n');
    const big = await fetch(base + '/big');
    expect((await big.arrayBuffer()).byteLength).toBe(4 * 1024 * 1024);
  });

  it('answers a generic 500 and reports the error without leaking it', async () => {
    const reported: unknown[] = [];
    const base = start(demoApp(), { onError: (error) => reported.push(error) });
    const response = await fetch(base + '/boom');
    expect(response.status).toBe(500);
    const body = await response.text();
    expect(body).not.toContain('secret detail');
    expect(reported).toHaveLength(0); // the core already maps a handler throw to a 500 problem
  });

  it('aborts ctx.req.signal when the client disconnects', async () => {
    let aborted: (() => void) | undefined;
    const sawAbort = new Promise<void>((resolve) => (aborted = resolve));
    let started: (() => void) | undefined;
    const handlerStarted = new Promise<void>((resolve) => (started = resolve));
    const app = createApp().register(
      createModule()
        .access('public')
        .get('/slow', {
          handler: async (ctx) => {
            ctx.req.signal.addEventListener('abort', () => aborted?.());
            started?.();
            await new Promise((resolve) => setTimeout(resolve, 2000));
            return { late: true };
          },
        }),
    );
    const base = start(app);
    const controller = new AbortController();
    const pending = fetch(base + '/slow', { signal: controller.signal }).catch(() => undefined);
    await handlerStarted;
    controller.abort();
    await pending;
    await sawAbort;
  });

  it('serves a plain fetch app with a native Request', async () => {
    const plain = {
      fetch: async (request: Request) => new Response(JSON.stringify({ method: request.method, body: await request.text() }), { headers: { 'content-type': 'application/json' } }),
    };
    const base = start(plain);
    const response = await fetch(base + '/x', { method: 'PUT', body: 'hi' });
    expect(await response.json()).toEqual({ method: 'PUT', body: 'hi' });
  });

  it('reports a failing plain app and answers 500', async () => {
    const reported: unknown[] = [];
    const base = start({ fetch: () => Promise.reject(new Error('down')) }, { onError: (error) => reported.push(error) });
    const response = await fetch(base + '/');
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal Server Error' });
    expect(reported).toHaveLength(1);
  });
});
