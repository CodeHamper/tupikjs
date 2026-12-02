import { once } from 'node:events';
import type { Server } from 'node:http';
import { connect } from 'node:net';
import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { requestUrl } from '../fast-path.js';
import { serve } from '../server.js';

async function port(server: Server): Promise<number> {
  await once(server, 'listening');
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('no address');
  return address.port;
}

async function close(server: Server): Promise<void> {
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
}

/** Sends a raw HTTP/1.1 request (so the Host header and target are not normalized). */
async function raw(portNumber: number, head: string): Promise<string> {
  const socket = connect(portNumber, '127.0.0.1');
  await once(socket, 'connect');
  socket.write(head + '\r\n\r\n');
  let data = '';
  socket.setEncoding('utf8');
  socket.on('data', (chunk: string) => {
    data += chunk;
  });
  await once(socket, 'end');
  return data;
}

function routedApp(): ReturnType<typeof createApp> {
  const app = createApp();
  app.register(
    createModule().access('public')
      .get('/public/x', { handler: () => 'public' })
      .get('/admin', { handler: () => 'admin' }),
  );
  return app;
}

describe('Host header cannot change the route (0.1)', () => {
  it('rejects a Host with path characters with 400 on the fast path', async () => {
    const server = serve(routedApp(), { port: 0 });
    try {
      const p = await port(server);
      for (const host of ['a/admin?', 'a?x', 'a#x', 'user@a', 'a\\b', '']) {
        const response = await raw(p, 'GET /public/x HTTP/1.1\r\nHost: ' + host + '\r\nConnection: close');
        expect(response.split('\r\n')[0], JSON.stringify(host)).toBe('HTTP/1.1 400 Bad Request');
        expect(response).not.toContain('admin');
      }
      const ok = await raw(p, 'GET /public/x HTTP/1.1\r\nHost: example.com\r\nConnection: close');
      expect(ok.split('\r\n')[0]).toBe('HTTP/1.1 200 OK');
    } finally {
      await close(server);
    }
  });

  it('rejects it on the native Request path too', async () => {
    let seen = '';
    const server = serve(
      {
        fetch: (request: Request) => {
          seen = request.url;
          return Promise.resolve(new Response('ok'));
        },
      },
      { port: 0 },
    );
    try {
      const p = await port(server);
      const response = await raw(p, 'GET /public/x HTTP/1.1\r\nHost: a/admin?\r\nConnection: close');
      expect(response.split('\r\n')[0]).toBe('HTTP/1.1 400 Bad Request');
      expect(seen).toBe('');
      await raw(p, 'GET //double HTTP/1.1\r\nHost: h\r\nConnection: close');
      expect(new URL(seen).pathname).toBe('//double');
      expect(new URL(seen).host).toBe('h');
    } finally {
      await close(server);
    }
  });

  it('requestUrl never lets the host or an absolute-form target change the path', () => {
    expect(() => requestUrl('a/admin?', '/public/x')).toThrow(TypeError);
    expect(() => requestUrl('a b', '/')).toThrow(TypeError);
    expect(requestUrl('h', 'http://evil.example/admin?q=1')).toBe('http://h/admin?q=1');
    expect(() => requestUrl('h', '*')).toThrow(TypeError);
  });
});

describe('serve() timeouts', () => {
  it('applies headersTimeout, requestTimeout and keepAliveTimeout', async () => {
    const server = serve(routedApp(), { port: 0, headersTimeout: 7000, requestTimeout: 8000, keepAliveTimeout: 900 });
    try {
      await port(server);
      expect(server.headersTimeout).toBe(7000);
      expect(server.requestTimeout).toBe(8000);
      expect(server.keepAliveTimeout).toBe(900);
    } finally {
      await close(server);
    }
  });
});
