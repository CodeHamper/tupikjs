import cluster from 'node:cluster';
import type { Worker } from 'node:cluster';
import { EventEmitter, once } from 'node:events';
import { request as httpRequest } from 'node:http';
import type { IncomingMessage, Server } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { serve, toWebRequest, upgradeWebSocket } from '../index.js';
import { serveCluster } from '../cluster.js';
import { MessageBuffer } from '../websocket-message.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('byte limits fail closed', () => {
  it.each([Number.NaN, -1, '1024' as unknown as number])('serve refuses bodyLimit %s at startup', (bodyLimit) => {
    expect(() => serve({ fetch: async () => new Response('ok') }, { port: 0, bodyLimit })).toThrow(RangeError);
  });

  it('toWebRequest rejects a NaN bodyLimit instead of reading without limit', async () => {
    const req = { method: 'POST', url: '/', headers: { host: 'a', 'content-length': '5' } } as unknown as IncomingMessage;
    await expect(toWebRequest(req, { bodyLimit: Number.NaN })).rejects.toThrow(RangeError);
  });

  it('upgradeWebSocket refuses a NaN maxPayload (the route answers 500, no socket opens)', async () => {
    const route = createModule('', { access: 'public' }).get('/ws', {
      handler: (ctx) => upgradeWebSocket(ctx, {}, { maxPayload: Number.NaN }),
    });
    const server: Server = serve(createApp().register(route), { port: 0, onError: () => undefined });
    await once(server, 'listening');
    const address = server.address();
    if (address === null || typeof address === 'string') throw new Error('no address');
    const req = httpRequest({
      port: address.port,
      path: '/ws',
      headers: { connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': 'dGhlIHNhbXBsZSBub25jZQ==' },
    });
    req.end();
    const [response] = (await Promise.race([once(req, 'response'), once(req, 'upgrade')])) as [IncomingMessage];
    expect(response.statusCode).toBe(500);
    response.socket.destroy();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });
});

describe('WebSocket fragments', () => {
  it('keeps one backing buffer whatever the number of fragments (no per-frame objects)', () => {
    const message = new MessageBuffer();
    for (let i = 0; i < 100_000; i++) message.append(Buffer.alloc(0));
    for (let i = 0; i < 1000; i++) message.append(Buffer.from([i & 0xff]));
    expect(message.size).toBe(1000);
    expect(message.capacity).toBeLessThanOrEqual(2048);
    const bytes = message.take();
    expect(bytes.byteLength).toBe(1000);
    expect(bytes[999]).toBe(999 & 0xff);
    expect(message.size).toBe(0);
  });
});

/** A stand-in cluster worker: only what `serveCluster` touches. */
class FakeWorker extends EventEmitter {
  dead = false;
  isDead(): boolean {
    return this.dead;
  }
  disconnect(): void {
    this.dead = true;
    queueMicrotask(() => this.emit('exit', 0));
  }
  kill(): void {
    this.disconnect();
  }
}

describe('cluster shutdown', () => {
  it('does not respawn workers that died together once close() started', async () => {
    vi.useFakeTimers();
    const forked: FakeWorker[] = [];
    vi.spyOn(cluster, 'fork').mockImplementation(() => {
      const worker = new FakeWorker();
      forked.push(worker);
      return worker as unknown as Worker;
    });
    const handle = serveCluster(2, { port: 4321, hostname: '127.0.0.1', reusePort: false, shutdownTimeout: 1000 });
    handle.ready.catch(() => undefined);
    await vi.advanceTimersByTimeAsync(0);
    expect(forked).toHaveLength(2);
    // Both crash at once: two respawns are scheduled.
    for (const worker of forked.slice()) {
      worker.dead = true;
      worker.emit('exit', 1);
    }
    await handle.close();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(forked).toHaveLength(2);
    expect(handle.workers).toHaveLength(0);
  });
});
