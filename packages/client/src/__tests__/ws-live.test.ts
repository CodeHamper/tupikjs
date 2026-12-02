import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo, Socket } from 'node:net';
import { describe, expect, it } from 'vitest';
import { createWebSocket } from '../ws.js';

/** RFC 6455 §1.3 magic GUID. */
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function acceptKey(key: string): string {
  return createHash('sha1').update(key + WS_GUID).digest('base64');
}

/** Unmasked server→client frame (FIN set). Payloads here are < 126 bytes. */
function frame(opcode: number, payload: Buffer): Buffer {
  if (payload.length >= 126) throw new Error('test frames must stay small');
  return Buffer.concat([Buffer.from([0x80 | opcode, payload.length]), payload]);
}

interface ClientFrame { opcode: number; payload: Buffer; }

/** Parses one masked client→server frame (small payloads only). */
function parseClientFrame(data: Buffer): ClientFrame | undefined {
  const b0 = data[0];
  const b1 = data[1];
  if (b0 === undefined || b1 === undefined) return undefined;
  const length = b1 & 0x7f;
  if (length >= 126 || (b1 & 0x80) === 0) throw new Error('unexpected client frame');
  if (data.length < 6 + length) return undefined;
  const mask = data.subarray(2, 6);
  const payload = Buffer.alloc(length);
  for (let i = 0; i < length; i += 1) payload[i] = (data[6 + i] ?? 0) ^ (mask[i % 4] ?? 0);
  return { opcode: b0 & 0x0f, payload };
}

/**
 * Minimal RFC 6455 server over `node:http` upgrade: greets with a text frame,
 * echoes the first client text frame, then closes with 1000.
 */
async function startWsServer(received: string[]): Promise<{ server: Server; url: string }> {
  const sockets = new Set<Socket>();
  const server = createServer((_req, res) => res.writeHead(426).end());
  server.on('upgrade', (req, socket: Socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    const key = req.headers['sec-websocket-key'];
    if (typeof key !== 'string' || req.headers.upgrade?.toLowerCase() !== 'websocket') {
      socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
      return;
    }
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
        'Upgrade: websocket\r\n' +
        'Connection: Upgrade\r\n' +
        'Sec-WebSocket-Accept: ' + acceptKey(key) + '\r\n\r\n',
    );
    socket.write(frame(0x1, Buffer.from('hello from tupik')));

    let buffer = Buffer.alloc(0);
    socket.on('data', (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      const parsed = parseClientFrame(buffer);
      if (parsed === undefined) return;
      buffer = Buffer.alloc(0);
      if (parsed.opcode === 0x1) {
        const text = parsed.payload.toString('utf8');
        received.push(text);
        socket.write(frame(0x1, Buffer.from('echo:' + text)));
        // Close 1000 "bye".
        socket.write(frame(0x8, Buffer.concat([Buffer.from([0x03, 0xe8]), Buffer.from('bye')])));
      } else if (parsed.opcode === 0x8) {
        received.push('<close>');
        socket.end();
      }
    });
  });
  server.on('close', () => {
    for (const socket of sockets) socket.destroy();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  return { server, url: 'ws://127.0.0.1:' + port + '/socket' };
}

function closeServer(server: Server): Promise<void> {
  server.closeAllConnections();
  return new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
}

const hasGlobalWebSocket = typeof globalThis.WebSocket === 'function';

describe.skipIf(!hasGlobalWebSocket)('@tupik/client — WebSocket over a real node:http upgrade', () => {
  it('handshakes, receives a text frame, sends, and observes a clean close', async () => {
    const received: string[] = [];
    const { server, url } = await startWsServer(received);
    try {
      const socket = createWebSocket(url);
      if (!(socket instanceof WebSocket)) throw new Error('expected the global WebSocket');

      const messages: string[] = [];
      const closed = new Promise<CloseEvent>((resolve, reject) => {
        socket.addEventListener('close', resolve);
        socket.addEventListener('error', () => reject(new Error('websocket error')));
      });
      socket.addEventListener('message', (event: MessageEvent) => {
        const data: unknown = event.data;
        messages.push(String(data));
        if (messages.length === 1) socket.send('ping');
      });

      const close = await closed;
      expect(messages).toEqual(['hello from tupik', 'echo:ping']);
      expect(received[0]).toBe('ping');
      expect(close.code).toBe(1000);
      expect(close.reason).toBe('bye');
      expect(close.wasClean).toBe(true);
      expect(socket.readyState).toBe(WebSocket.CLOSED);
    } finally {
      await closeServer(server);
    }
  });

  it('forwards the requested subprotocol to the server handshake', async () => {
    let offered: string | undefined;
    const server = createServer();
    server.on('upgrade', (req, socket: Socket) => {
      const header = req.headers['sec-websocket-protocol'];
      offered = typeof header === 'string' ? header : undefined;
      socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const { port } = server.address() as AddressInfo;
    try {
      const socket = createWebSocket('ws://127.0.0.1:' + port + '/', { protocols: ['tupik.v1'] });
      if (!(socket instanceof WebSocket)) throw new Error('expected the global WebSocket');
      // A rejected handshake must "fail the WebSocket connection": `error` then `close`.
      // Node 22's undici fires `error` but never `close` here (readyState stays CONNECTING;
      // Node 24 fires both), so settle on whichever arrives first.
      const outcome = await new Promise<Event>((resolve) => {
        socket.addEventListener('error', resolve);
        socket.addEventListener('close', resolve);
      });
      expect(offered).toBe('tupik.v1');
      if (outcome.type === 'close') expect((outcome as CloseEvent).wasClean).toBe(false);
      else expect(outcome.type).toBe('error');
    } finally {
      await closeServer(server);
    }
  });
});
