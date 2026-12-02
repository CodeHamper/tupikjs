import { once } from 'node:events';
import { request as httpRequest } from 'node:http';
import type { IncomingMessage, Server } from 'node:http';
import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { serve } from '../server.js';
import type { NodeApp } from '../server.js';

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

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function timeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([promise, wait(ms).then(() => Promise.reject(new Error(label + ' timed out')))]);
}

describe('NODE-01 — request body is streamed, not buffered', () => {
  it('hands the first body chunk to the app before the upload finishes', async () => {
    const app: NodeApp = {
      fetch: async (request) => {
        const reader = request.body?.getReader();
        if (reader === undefined) return new Response('no body', { status: 500 });
        const first = await reader.read();
        reader.cancel().catch(() => undefined);
        return new Response('got:' + new TextDecoder().decode(first.value));
      },
    };
    const server = serve(app);
    try {
      const port = await listen(server);
      const req = httpRequest({
        port,
        method: 'POST',
        path: '/upload',
        headers: { 'transfer-encoding': 'chunked' },
      });
      req.on('error', () => undefined);
      req.write('hello');
      // The upload stays open: a buffering driver would never call the app.
      const [res] = (await timeout(once(req, 'response'), 1000, 'response')) as [IncomingMessage];
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => (text += chunk));
      await once(res, 'end');
      expect(text).toBe('got:hello');
      req.destroy();
    } finally {
      await close(server);
    }
  });

  it('answers 413 and cancels the origin stream when a chunked body exceeds the limit mid-stream', async () => {
    let serverReq: IncomingMessage | undefined;
    let seenError: unknown;
    const app: NodeApp = {
      fetch: async (request) => {
        try {
          await request.text();
        } catch (error) {
          seenError = error;
        }
        return new Response('should not be sent');
      },
    };
    const server = serve(app, { bodyLimit: 1024 });
    server.on('request', (req: IncomingMessage) => {
      serverReq = req;
    });
    try {
      const port = await listen(server);
      const req = httpRequest({
        port,
        method: 'POST',
        path: '/upload',
        headers: { 'transfer-encoding': 'chunked' },
      });
      req.on('error', () => undefined);
      let writing = true;
      const chunk = 'z'.repeat(256);
      const pump = (): void => {
        // An endless upload: only a server-side cancel can stop it.
        while (writing && req.write(chunk));
        if (writing) req.once('drain', pump);
      };
      pump();
      const [res] = (await timeout(once(req, 'response'), 2000, 'response')) as [IncomingMessage];
      writing = false;
      expect(res.statusCode).toBe(413);
      res.resume();
      await wait(100);
      expect(seenError).toBeDefined();
      expect(serverReq?.destroyed).toBe(true);
      req.destroy();
    } finally {
      await close(server);
    }
  });

  it('delivers a body within the limit to the handler via ctx.req.text()', async () => {
    const app = createApp().register(
      createModule().access('public').post('/echo', { handler: async (ctx) => ctx.text('echo:' + (await ctx.req.text())) }),
    );
    const server = serve(app, { bodyLimit: 1024 });
    try {
      const port = await listen(server);
      const response = await fetch('http://127.0.0.1:' + port + '/echo', {
        method: 'POST',
        headers: { 'content-type': 'text/plain' },
        body: 'x'.repeat(1000),
      });
      expect(response.status).toBe(200);
      expect(await response.text()).toBe('echo:' + 'x'.repeat(1000));
    } finally {
      await close(server);
    }
  });

  it('gives GET requests a null body', async () => {
    let body: ReadableStream<Uint8Array> | null | undefined;
    const app: NodeApp = {
      fetch: async (request) => {
        body = request.body;
        return new Response('ok');
      },
    };
    const server = serve(app);
    try {
      const port = await listen(server);
      const response = await fetch('http://127.0.0.1:' + port + '/');
      expect(await response.text()).toBe('ok');
      expect(body).toBeNull();
    } finally {
      await close(server);
    }
  });
});

describe('NODE-02 — response write path', () => {
  it('sends a complete body in one write with an exact content-length', async () => {
    const app = createApp().register(createModule().access('public').get('/', { handler: (ctx) => ctx.json({ hello: 'wörld' }) }));
    const server = serve(app);
    try {
      const port = await listen(server);
      const response = await fetch('http://127.0.0.1:' + port + '/');
      const text = await response.text();
      expect(text).toBe('{"hello":"wörld"}');
      expect(response.headers.get('content-length')).toBe(String(new TextEncoder().encode(text).byteLength));
      expect(response.headers.get('transfer-encoding')).toBeNull();
    } finally {
      await close(server);
    }
  });

  it('flushes headers of an idle stream before its first chunk', async () => {
    let cancelled = false;
    const app: NodeApp = {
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
    };
    const server = serve(app);
    try {
      const port = await listen(server);
      const controller = new AbortController();
      const response = await timeout(fetch('http://127.0.0.1:' + port + '/sse', { signal: controller.signal }), 1000, 'headers');
      expect(response.headers.get('content-type')).toBe('text/event-stream');
      expect(response.headers.get('content-length')).toBeNull();
      controller.abort();
      await response.body?.cancel().catch(() => undefined);
      await wait(100);
      expect(cancelled).toBe(true);
    } finally {
      await close(server);
    }
  });
});
