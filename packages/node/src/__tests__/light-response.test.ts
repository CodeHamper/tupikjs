import { once } from 'node:events';
import { Agent, request as httpRequest } from 'node:http';
import type { IncomingMessage, Server } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { ACCEPTS_LIGHT_RESPONSE, LIGHT_RESPONSE } from '@tupik/core';
import { NodeRequest, sendResponse, serve } from '../server.js';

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

/** Counts native `Response` constructions while installed. */
function countResponses(): { readonly count: number; restore(): void } {
  const Native = globalThis.Response;
  let count = 0;
  globalThis.Response = new Proxy(Native, {
    construct(target, args: [BodyInit?, ResponseInit?], newTarget) {
      count += 1;
      // `Reflect.construct` returns `object`; the target is the native class.
      return Reflect.construct(target, args, newTarget) as Response;
    },
  });
  return {
    get count() {
      return count;
    },
    restore() {
      globalThis.Response = Native;
    },
  };
}

describe('light responses (Tupik apps)', () => {
  let server: Server | undefined;
  afterEach(async () => {
    if (server !== undefined) await close(server);
    server = undefined;
  });

  it('marks NodeRequest as accepting light responses', () => {
    const request = new NodeRequest('GET', 'http://localhost/', {}, null);
    expect((request as NodeRequest & { [ACCEPTS_LIGHT_RESPONSE]?: unknown })[ACCEPTS_LIGHT_RESPONSE]).toBe(true);
  });

  it('writes ctx.json/ctx.text without building a native Response, with exact headers', async () => {
    const app = createApp().register(
      createModule().access('public')
        .get('/json', { handler: (ctx) => ctx.json({ name: 'café' }) })
        .get('/text', { handler: (ctx) => ctx.status(201).text('olá') })
        .get('/object', { handler: () => ({ ok: true }) }),
    );
    server = serve(app);
    const port = await listen(server);
    const counter = countResponses();
    let json: Reply;
    let text: Reply;
    let object: Reply;
    try {
      json = await send(port, 'GET', '/json');
      text = await send(port, 'GET', '/text');
      object = await send(port, 'GET', '/object');
    } finally {
      counter.restore();
    }
    expect(counter.count).toBe(0);
    expect(json.status).toBe(200);
    expect(json.text).toBe('{"name":"café"}');
    expect(json.headers['content-type']).toBe('application/json; charset=utf-8');
    expect(json.headers['content-length']).toBe(String(Buffer.byteLength('{"name":"café"}')));
    expect(text).toMatchObject({ status: 201, text: 'olá' });
    expect(text.headers['content-type']).toBe('text/plain; charset=utf-8');
    expect(text.headers['content-length']).toBe('4');
    expect(object).toMatchObject({ status: 200, text: '{"ok":true}' });
  });

  it('falls back to the native path when a hook or header touches the response', async () => {
    const app = createApp()
      .register(
        createModule().access('public')
          .get('/hooked', { handler: (ctx) => ctx.json({ a: 1 }) })
          .get('/header', { handler: (ctx) => ctx.header('x-own', 'yes').json({ b: 2 }) }),
      )
      .onSend((ctx, response) => {
        if (new URL(ctx.req.url).pathname === '/hooked') response.headers.set('x-hook', '1');
      });
    server = serve(app);
    const port = await listen(server);
    const hooked = await send(port, 'GET', '/hooked');
    expect(hooked).toMatchObject({ status: 200, text: '{"a":1}' });
    expect(hooked.headers['x-hook']).toBe('1');
    const header = await send(port, 'GET', '/header');
    expect(header).toMatchObject({ status: 200, text: '{"b":2}' });
    expect(header.headers['x-own']).toBe('yes');
  });

  it('answers HEAD without a body', async () => {
    const app = createApp().register(createModule().access('public').get('/', { handler: (ctx) => ctx.json({ ok: true }) }));
    server = serve(app);
    const port = await listen(server);
    const reply = await send(port, 'HEAD', '/');
    expect(reply.status).toBe(200);
    expect(reply.text).toBe('');
    expect(reply.headers['content-type']).toBe('application/json; charset=utf-8');
  });

  it('skips writing a light response to an already destroyed socket', async () => {
    const request = new NodeRequest('GET', 'http://localhost/', {}, null);
    const response = await createApp()
      .register(createModule().access('public').get('/', { handler: (ctx) => ctx.json({ ok: true }) }))
      .fetch(request);
    expect((response as Response & { [LIGHT_RESPONSE]?: unknown })[LIGHT_RESPONSE]).toBeDefined();
    let wrote = false;
    const res = {
      destroyed: true,
      writeHead: () => {
        wrote = true;
      },
      end: () => {
        wrote = true;
      },
    };
    // A minimal stand-in: only the members `sendResponse` touches for a destroyed socket.
    await sendResponse(res as unknown as Parameters<typeof sendResponse>[0], response);
    expect(wrote).toBe(false);
  });
});

