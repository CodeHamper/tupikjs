import { once } from 'node:events';
import { request as httpRequest } from 'node:http';
import type { Server, ServerResponse } from 'node:http';
import { describe, expect, it } from 'vitest';
import { sendResponse, serve } from '../server.js';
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

function infiniteStream(onCancel: () => void, onPull?: () => void): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('data: hi\n\n'));
    },
    pull() {
      onPull?.();
      // Never enqueues again and never closes: an infinite SSE stream.
      return new Promise<void>(() => undefined);
    },
    cancel() {
      onCancel();
    },
  });
}

describe('B1 — disconnect while app.fetch is pending', () => {
  it('cancels the SSE body when the client left before the handler resolved', async () => {
    let cancelled = false;
    let release: (() => void) | undefined;
    let markStarted: (() => void) | undefined;
    const handlerStarted = new Promise<void>((resolve) => {
      markStarted = resolve;
    });
    const app: NodeApp = {
      fetch: async () => {
        markStarted?.();
        await new Promise<void>((done) => {
          release = done;
        });
        return new Response(infiniteStream(() => (cancelled = true)), {
          headers: { 'content-type': 'text/event-stream' },
        });
      },
    };
    const server = serve(app);
    const port = await listen(server);
    try {
      const req = httpRequest({ port, path: '/events' });
      req.on('error', () => undefined);
      req.end();
      await handlerStarted;

      // The client leaves while the handler is still pending.
      req.destroy();
      await wait(50);
      release?.();
      await wait(100);

      expect(cancelled).toBe(true);
    } finally {
      await close(server);
    }
  });

  it('sendResponse cancels the body of a response written to a destroyed socket', async () => {
    let cancelled = false;
    let pulled = false;
    let sendDone: Promise<void> | undefined;
    const server = serve({ fetch: async () => new Response('unused') });
    server.removeAllListeners('request');
    server.on('request', (_req, res: ServerResponse) => {
      res.destroy();
      // Call after 'close' was already emitted: no listener can observe it.
      sendDone = once(res, 'close').then(() => sendResponse(
        res,
        new Response(
          infiniteStream(
            () => (cancelled = true),
            () => (pulled = true),
          ),
        ),
      ));
    });
    const port = await listen(server);
    try {
      const req = httpRequest({ port, path: '/' });
      req.on('error', () => undefined);
      req.end();
      await wait(100);
      expect(sendDone).toBeDefined();
      // Must settle instead of waiting on the infinite stream forever.
      await Promise.race([sendDone, wait(500).then(() => Promise.reject(new Error('sendResponse hung')))]);
      expect(cancelled).toBe(true);
      void pulled;
    } finally {
      await close(server);
    }
  });
});
