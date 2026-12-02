import { once } from 'node:events';
import { Agent, request as httpRequest } from 'node:http';
import type { IncomingMessage, Server } from 'node:http';
import type { Socket } from 'node:net';
import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { serve } from '../server.js';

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

function post(
  agent: Agent,
  port: number,
  path: string,
  body: string,
  contentType: string,
): Promise<{ status: number; text: string; socket: Socket }> {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      { agent, port, method: 'POST', path, headers: { 'content-type': contentType, 'content-length': Buffer.byteLength(body) } },
      (res: IncomingMessage) => {
        let text = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => (text += chunk));
        res.on('end', () => resolve({ status: res.statusCode ?? 0, text, socket: res.socket as Socket }));
      },
    );
    req.on('error', reject);
    req.end(body);
  });
}

describe('lazy body over real HTTP', () => {
  const app = createApp({ bodyLimit: 1024 }).register(
    createModule().access('public')
      .post('/ignore', { handler: () => ({ ok: true }) })
      .post('/read', { handler: (ctx) => ({ body: ctx.body }) }),
  );

  it('ignores an unread (even invalid) JSON body and keeps the connection alive', async () => {
    const server = serve(app, { bodyLimit: 1024 });
    const agent = new Agent({ keepAlive: true, maxSockets: 1 });
    try {
      const port = await listen(server);
      const first = await post(agent, port, '/ignore', '{not json', 'application/json');
      const second = await post(agent, port, '/ignore', 'plain text', 'text/plain');
      expect(first).toMatchObject({ status: 200, text: '{"ok":true}' });
      expect(second).toMatchObject({ status: 200, text: '{"ok":true}' });
      // Same socket: the unread bodies were drained, not left on the wire.
      expect(second.socket).toBe(first.socket);
    } finally {
      agent.destroy();
      await close(server);
    }
  });

  it('parses the body when the handler reads it, and answers INVALID_BODY otherwise', async () => {
    const server = serve(app, { bodyLimit: 1024 });
    const agent = new Agent({ keepAlive: true, maxSockets: 1 });
    try {
      const port = await listen(server);
      const ok = await post(agent, port, '/read', '{"a":1}', 'application/json');
      const bad = await post(agent, port, '/read', '{', 'application/json');
      expect(ok).toMatchObject({ status: 200, text: '{"body":{"a":1}}' });
      expect(bad.status).toBe(400);
      expect(JSON.parse(bad.text)).toEqual({ code: 'INVALID_BODY', message: 'Invalid JSON body' });
    } finally {
      agent.destroy();
      await close(server);
    }
  });

  it('answers 413 for an oversized body the handler never reads (drain enforces the limit)', async () => {
    const server = serve(app, { bodyLimit: 1024 });
    const agent = new Agent({ keepAlive: true, maxSockets: 1 });
    try {
      const port = await listen(server);
      const json = await post(agent, port, '/ignore', JSON.stringify({ a: 'x'.repeat(4096) }), 'application/json');
      const text = await post(agent, port, '/ignore', 'y'.repeat(4096), 'text/plain');
      expect(json.status).toBe(413);
      expect(text.status).toBe(413);
    } finally {
      agent.destroy();
      await close(server);
    }
  });
});
