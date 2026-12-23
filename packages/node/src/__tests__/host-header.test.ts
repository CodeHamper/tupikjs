import { once } from 'node:events';
import type { Server } from 'node:http';
import { connect } from 'node:net';
import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { serve } from '../server.js';

/** Sends one raw HTTP/1.1 request and returns the status line, after the server closes or the wait ends. */
function rawRequest(port: number, head: string): Promise<string> {
  return new Promise((resolve) => {
    const socket = connect(port, '127.0.0.1', () => socket.write(head));
    let received = '';
    socket.on('data', (chunk: Buffer) => (received += chunk.toString()));
    socket.on('close', () => resolve(received));
    socket.on('error', () => resolve(received));
    setTimeout(() => socket.destroy(), 300);
  });
}

describe('a Host header that would change the request URL', () => {
  it('answers 400 and never routes the request by it', async () => {
    const app = createApp();
    let reached = 0;
    app.register(createModule().access('public').get('/public', { handler: () => void (reached += 1) }));
    const server: Server = serve(app);
    await once(server, 'listening');
    const port = (server.address() as { port: number }).port;
    try {
      for (const host of ['x/admin#', 'x/admin?', 'x\\admin']) {
        const response = await rawRequest(port, `GET /public HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\n\r\n`);
        expect(response.split('\r\n')[0], host).toContain('400');
      }
      expect(reached).toBe(0);
    } finally {
      server.closeAllConnections();
      server.close();
    }
  });
});
