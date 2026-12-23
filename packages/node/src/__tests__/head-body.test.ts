import { once } from 'node:events';
import type { Server } from 'node:http';
import { connect, type Socket } from 'node:net';
import { describe, expect, it } from 'vitest';
import { serve } from '../server.js';
import type { NodeApp } from '../server.js';

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** A stream that never ends: `pulls` counts how often the driver reads it, `cancels` how often it is cancelled. */
function endless(counts: { pulls: number; cancels: number }): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      counts.pulls += 1;
      await wait(5);
      controller.enqueue(new TextEncoder().encode('tick\n'));
    },
    cancel() {
      counts.cancels += 1;
    },
  });
}

describe('HEAD answers never keep a streaming body running', () => {
  it('cancels the body of a raw streaming response to HEAD while the client keeps the connection open', async () => {
    const counts = { pulls: 0, cancels: 0 };
    const app: NodeApp = { fetch: async () => new Response(endless(counts), { headers: { 'content-type': 'text/plain' } }) };
    const server: Server = serve(app);
    await once(server, 'listening');
    const address = server.address();
    if (address === null || typeof address === 'string') throw new Error('no address');
    const socket: Socket = connect(address.port, '127.0.0.1');
    let received = '';
    socket.on('data', (chunk: Buffer) => (received += chunk.toString()));
    try {
      await once(socket, 'connect');
      socket.write('HEAD /stream HTTP/1.1\r\nHost: localhost\r\n\r\n');
      for (let waited = 0; !received.includes('\r\n\r\n') && waited < 2000; waited += 10) await wait(10);
      expect(received.startsWith('HTTP/1.1 200')).toBe(true);
      const pulled = counts.pulls;
      await wait(150);
      expect(counts.pulls).toBe(pulled);
      expect(counts.cancels).toBe(1);
    } finally {
      socket.destroy();
      server.closeAllConnections();
      server.close();
    }
  });
});
