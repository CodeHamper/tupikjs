import { once } from 'node:events';
import { request as httpRequest } from 'node:http';
import type { Server } from 'node:http';
import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { serve } from '../server.js';
import type { NodeApp } from '../server.js';

async function listen(server: Server): Promise<string> {
  await once(server, 'listening');
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('no address');
  return 'http://127.0.0.1:' + address.port;
}

async function close(server: Server): Promise<void> {
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
}

describe('B1 — responses are streamed, not buffered', () => {
  it('delivers the first SSE chunk while the stream is still open', async () => {
    const encoder = new TextEncoder();
    let cancelled = false;
    const app: NodeApp = {
      fetch: async () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(encoder.encode('data: hello\n\n'));
              // Never closes: an infinite SSE stream.
            },
            cancel() {
              cancelled = true;
            },
          }),
          { headers: { 'content-type': 'text/event-stream' } },
        ),
    };
    const server = serve(app);
    try {
      const base = await listen(server);
      const controller = new AbortController();
      const response = await fetch(base + '/events', { signal: controller.signal });
      expect(response.headers.get('content-type')).toBe('text/event-stream');
      const reader = response.body?.getReader();
      if (reader === undefined) throw new Error('no body');
      const first = await reader.read();
      expect(new TextDecoder().decode(first.value)).toBe('data: hello\n\n');
      controller.abort();
      await reader.cancel().catch(() => undefined);
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(cancelled).toBe(true);
    } finally {
      await close(server);
    }
  });

  it('streams ctx.stream() bodies from the core', async () => {
    const app = createApp().register(
      createModule().access('public').get('/s', {
        handler: (ctx) =>
          ctx.stream(
            new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(new TextEncoder().encode('a'));
                controller.enqueue(new TextEncoder().encode('b'));
                controller.close();
              },
            }),
          ),
      }),
    );
    const server = serve(app);
    try {
      const base = await listen(server);
      const response = await fetch(base + '/s');
      expect(await response.text()).toBe('ab');
    } finally {
      await close(server);
    }
  });
});

describe('M3 — request body limit', () => {
  it('answers 413 when the body exceeds bodyLimit', async () => {
    let called = false;
    const app: NodeApp = { fetch: async () => { called = true; return new Response('ok'); } };
    const server = serve(app, { bodyLimit: 16 });
    try {
      const base = await listen(server);
      const response = await fetch(base + '/upload', { method: 'POST', body: 'x'.repeat(1024) });
      expect(response.status).toBe(413);
      expect(called).toBe(false);
    } finally {
      await close(server);
    }
  });

  it('answers 413 for chunked bodies without content-length', async () => {
    const app: NodeApp = { fetch: async () => new Response('ok') };
    const server = serve(app, { bodyLimit: 16 });
    try {
      const base = await listen(server);
      const url = new URL(base + '/upload');
      const status = await new Promise<number>((resolve, reject) => {
        const req = httpRequest(
          { method: 'POST', hostname: url.hostname, port: url.port, path: '/upload', headers: { 'transfer-encoding': 'chunked' } },
          (res) => { res.resume(); resolve(res.statusCode ?? 0); },
        );
        req.on('error', reject);
        req.write('y'.repeat(32));
        req.write('y'.repeat(32));
        req.end();
      });
      expect(status).toBe(413);
    } finally {
      await close(server);
    }
  });

  it('aborts the web Request signal when the client disconnects', async () => {
    let aborted: Promise<boolean> | undefined;
    const app: NodeApp = {
      fetch: async (request) => {
        aborted = new Promise<boolean>((resolve) => {
          if (request.signal.aborted) resolve(true);
          request.signal.addEventListener('abort', () => resolve(true));
          setTimeout(() => resolve(false), 2000);
        });
        await aborted;
        return new Response('late');
      },
    };
    const server = serve(app);
    try {
      const base = await listen(server);
      const controller = new AbortController();
      const pending = fetch(base + '/slow', { signal: controller.signal }).catch(() => undefined);
      await new Promise((resolve) => setTimeout(resolve, 100));
      controller.abort();
      await pending;
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(await aborted).toBe(true);
    } finally {
      await close(server);
    }
  });
});

describe('M4 — unexpected errors do not leak details', () => {
  it('answers a generic 500 and reports the error to onError', async () => {
    const seen: unknown[] = [];
    const app: NodeApp = { fetch: async () => { throw new Error('db password is hunter2'); } };
    const server = serve(app, { onError: (error) => { seen.push(error); } });
    try {
      const base = await listen(server);
      const response = await fetch(base + '/x');
      expect(response.status).toBe(500);
      const text = await response.text();
      expect(text).not.toContain('hunter2');
      expect(JSON.parse(text)).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal Server Error' });
      expect(seen).toHaveLength(1);
    } finally {
      await close(server);
    }
  });
});

describe('M5 — multiple Set-Cookie headers', () => {
  it('sends each cookie as its own header', async () => {
    const app: NodeApp = {
      fetch: async () => {
        const headers = new Headers();
        headers.append('set-cookie', 'a=1; Path=/; Expires=Wed, 21 Oct 2026 07:28:00 GMT');
        headers.append('set-cookie', 'b=2; Path=/');
        return new Response('ok', { headers });
      },
    };
    const server = serve(app);
    try {
      const base = await listen(server);
      const url = new URL(base + '/c');
      const cookies = await new Promise<string[] | undefined>((resolve, reject) => {
        const req = httpRequest({ hostname: url.hostname, port: url.port, path: '/c' }, (res) => {
          res.resume();
          resolve(res.headers['set-cookie']);
        });
        req.on('error', reject);
        req.end();
      });
      expect(cookies).toEqual(['a=1; Path=/; Expires=Wed, 21 Oct 2026 07:28:00 GMT', 'b=2; Path=/']);
    } finally {
      await close(server);
    }
  });
});
