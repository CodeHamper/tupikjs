import { once } from 'node:events';
import type { Server } from 'node:http';
import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { serve } from '../server.js';

async function listen(server: Server): Promise<string> {
  await once(server, 'listening');
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('no address');
  return 'http://127.0.0.1:' + address.port;
}

async function close(server: Server): Promise<void> {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
}

describe('@tupik/node — native HTTP driver', () => {
  it('dispatches a GET route and returns JSON', async () => {
    const app = createApp();
    app.register(createModule().access('public').get('/users', { handler: () => ({ ok: true }) }));
    const server = serve(app, { port: 0 });
    try {
      const base = await listen(server);
      const response = await fetch(base + '/users');
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ ok: true });
    } finally { await close(server); }
  });

  it('passes params, query and JSON body through to the handler', async () => {
    const app = createApp();
    app.register(createModule().access('public').post('/users/:id', { handler: (ctx) => ({ id: ctx.params.id, q: ctx.query['q'], body: ctx.body }) }));
    const server = serve(app, { port: 0 });
    try {
      const base = await listen(server);
      const response = await fetch(base + '/users/42?q=x', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ a: 1 }) });
      expect(await response.json()).toEqual({ id: '42', q: 'x', body: { a: 1 } });
    } finally { await close(server); }
  });

  it('flips req.signal.aborted on client disconnect even when the handler never reads body or signal first', async () => {
    let captured: Request | undefined;
    let handlerCalled: (() => void) | undefined;
    const called = new Promise<void>((resolve) => { handlerCalled = resolve; });
    let releaseHandler: (() => void) | undefined;
    const release = new Promise<void>((resolve) => { releaseHandler = resolve; });

    const app = createApp();
    app.register(
      createModule().access('public').get('/', {
        handler: async (ctx) => {
          captured = ctx.req as Request;
          handlerCalled?.();
          await release; // stays pending; never reads body or signal
          return new Response('ok');
        },
      }),
    );
    const server = serve(app, { port: 0 });
    try {
      const base = await listen(server);
      const clientReq = (await import('node:http')).request(new URL('/', base), { method: 'GET' });
      clientReq.on('error', () => undefined); // destroyed client socket
      clientReq.end();
      await called;
      clientReq.destroy(); // client disconnects before any response
      await new Promise<void>((resolve) => setImmediate(resolve));
      await new Promise<void>((resolve) => setImmediate(resolve));
      releaseHandler?.();
      await new Promise<void>((resolve) => setImmediate(resolve));
      expect(captured?.signal.aborted).toBe(true);
    } finally {
      releaseHandler?.();
      await close(server);
    }
  });

  it('returns core 404 for unknown routes', async () => {
    const app = createApp();
    const server = serve(app, { port: 0 });
    try {
      const base = await listen(server);
      const response = await fetch(base + '/nope');
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ code: 'NOT_FOUND', message: 'Route not found' });
    } finally { await close(server); }
  });

  it('preserves status, headers and body from the app', async () => {
    const app = createApp();
    app.register(createModule().access('public').get('/t', { handler: (ctx) => ctx.header('x-test', '1').status(201).text('hello') }));
    const server = serve(app, { port: 0 });
    try {
      const base = await listen(server);
      const response = await fetch(base + '/t');
      expect(response.status).toBe(201);
      expect(response.headers.get('x-test')).toBe('1');
      expect(await response.text()).toBe('hello');
    } finally { await close(server); }
  });

  it('propagates core 400 for invalid JSON', async () => {
    const app = createApp();
    app.register(createModule().access('public').post('/echo', { handler: (ctx) => ({ body: ctx.body }) }));
    const server = serve(app, { port: 0 });
    try {
      const base = await listen(server);
      const response = await fetch(base + '/echo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' });
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ code: 'INVALID_BODY', message: 'Invalid JSON body' });
    } finally { await close(server); }
  });
});
