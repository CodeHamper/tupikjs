import { once } from 'node:events';
import { request as httpRequest } from 'node:http';
import type { IncomingMessage, Server } from 'node:http';
import { connect } from 'node:net';
import type { Socket } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { serve, upgradeWebSocket } from '../index.js';
import type { ServerWebSocket, UpgradeWebSocketOptions } from '../index.js';
import { acceptKey } from '../websocket.js';

interface User {
  id: string;
}

const events: string[] = [];

function chatApp(options: UpgradeWebSocketOptions = {}) {
  const live = createModule('', { access: 'authenticated' }).get('/ws', {
    handler: (ctx) => {
      const user = ctx.principal as User;
      return upgradeWebSocket(
        ctx,
        {
          open: (ws) => {
            events.push('open:' + user.id);
            ws.send('welcome ' + user.id);
          },
          message: (ws, data) => {
            if (data === 'boom') throw new Error('handler failed');
            if (data === 'bye') return ws.close(4000, 'done');
            ws.send(typeof data === 'string' ? 'echo:' + data : data);
          },
          close: (_ws, code, reason) => events.push('close:' + code + ':' + reason),
          error: (_ws, error) => events.push('error:' + (error as Error).message),
        },
        options,
      );
    },
  });
  const open = createModule('', { access: 'public' }).get('/plain', { handler: (ctx) => ctx.json({ ok: true }) });
  return createApp({
    authenticate: (ctx) => (ctx.req.headers.get('authorization') === 'Bearer ana' ? { id: 'ana' } : null),
  })
    .register(live)
    .register(open);
}

const servers: Server[] = [];

async function start(options: UpgradeWebSocketOptions = {}, serveOptions: Parameters<typeof serve>[1] = {}): Promise<number> {
  const server = serve(chatApp(options), { port: 0, ...serveOptions });
  servers.push(server);
  await once(server, 'listening');
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('no address');
  return address.port;
}

afterEach(async () => {
  vi.restoreAllMocks();
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  // Close handlers of sockets the test left open run during the shutdown above.
  await new Promise((resolve) => setTimeout(resolve, 10));
  events.length = 0;
});

/** Node's built-in client (undici) accepts `headers` as a non-standard init option. */
type NodeWebSocketInit = { headers?: Record<string, string>; protocols?: string[] };
const NativeWebSocket = globalThis.WebSocket as unknown as new (url: string, init?: NodeWebSocketInit) => WebSocket;

function client(port: number, init: NodeWebSocketInit = { headers: { authorization: 'Bearer ana' } }): WebSocket {
  const ws = new NativeWebSocket(`ws://127.0.0.1:${port}/ws`, init);
  ws.binaryType = 'arraybuffer';
  return ws;
}

function nextMessage(ws: WebSocket): Promise<unknown> {
  return new Promise((resolve) => ws.addEventListener('message', (event) => resolve(event.data), { once: true }));
}

function closed(ws: WebSocket): Promise<CloseEvent> {
  return new Promise((resolve) => ws.addEventListener('close', (event) => resolve(event), { once: true }));
}

async function waitFor(check: () => boolean): Promise<void> {
  for (let i = 0; i < 200 && !check(); i++) await new Promise((resolve) => setTimeout(resolve, 5));
}

/** Upgrade request over `node:http`, to see the HTTP status of a refused handshake. */
async function rawUpgrade(port: number, headers: Record<string, string>, path = '/ws'): Promise<IncomingMessage> {
  const req = httpRequest({
    port,
    path,
    headers: {
      connection: 'Upgrade',
      upgrade: 'websocket',
      'sec-websocket-version': '13',
      'sec-websocket-key': 'dGhlIHNhbXBsZSBub25jZQ==',
      ...headers,
    },
  });
  req.end();
  const [response] = (await Promise.race([once(req, 'response'), once(req, 'upgrade')])) as [IncomingMessage];
  return response;
}

async function readBody(response: IncomingMessage): Promise<string> {
  let body = '';
  for await (const chunk of response) body += String(chunk);
  return body;
}

/** A raw TCP client: performs the handshake by hand so tests can send malformed frames. */
async function rawSocket(port: number): Promise<{ socket: Socket; frames: Buffer[]; received: () => Buffer }> {
  const socket = connect(port, '127.0.0.1');
  await once(socket, 'connect');
  socket.write(
    'GET /ws HTTP/1.1\r\nHost: 127.0.0.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
      'Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nAuthorization: Bearer ana\r\n\r\n',
  );
  const chunks: Buffer[] = [];
  socket.on('data', (chunk: Buffer) => chunks.push(chunk));
  await waitFor(() => Buffer.concat(chunks).includes('\r\n\r\n'));
  const all = Buffer.concat(chunks);
  const headerEnd = all.indexOf('\r\n\r\n') + 4;
  expect(all.subarray(0, headerEnd).toString()).toContain('101 Switching Protocols');
  chunks.length = 0;
  if (all.byteLength > headerEnd) chunks.push(all.subarray(headerEnd));
  return { socket, frames: chunks, received: () => Buffer.concat(chunks) };
}

/** A masked client frame. */
function clientFrame(opcode: number, payload: Buffer, fin = true, masked = true): Buffer {
  const mask = Buffer.from([1, 2, 3, 4]);
  const length = payload.byteLength;
  const header = length < 126 ? Buffer.from([0, length]) : Buffer.from([0, 126, length >> 8, length & 0xff]);
  header[0] = (fin ? 0x80 : 0) | opcode;
  if (masked) header[1] = (header[1] ?? 0) | 0x80;
  const body = Buffer.from(payload);
  if (masked) for (let i = 0; i < body.byteLength; i++) body[i] = (body[i] ?? 0) ^ (mask[i & 3] ?? 0);
  return Buffer.concat(masked ? [header, mask, body] : [header, body]);
}

/** Close code of the first server close frame in `data`, if any. */
function closeCodeIn(data: Buffer): number | undefined {
  let offset = 0;
  while (offset + 2 <= data.byteLength) {
    const opcode = (data[offset] ?? 0) & 0x0f;
    let length = (data[offset + 1] ?? 0) & 0x7f;
    let start = offset + 2;
    if (length === 126) {
      length = data.readUInt16BE(offset + 2);
      start = offset + 4;
    }
    if (opcode === 0x8) return data.readUInt16BE(start);
    offset = start + length;
  }
  return undefined;
}

describe('@tupik/node WebSocket upgrade', () => {
  it('completes the handshake through access and exchanges text and binary messages', async () => {
    const port = await start();
    const ws = client(port);
    const welcome = nextMessage(ws);
    await once(ws as unknown as EventTarget, 'open');
    expect(await welcome).toBe('welcome ana');

    const echo = nextMessage(ws);
    ws.send('olá');
    expect(await echo).toBe('echo:olá');

    const binary = nextMessage(ws);
    ws.send(new Uint8Array([1, 2, 3]));
    expect(new Uint8Array((await binary) as ArrayBuffer)).toEqual(new Uint8Array([1, 2, 3]));

    const done = closed(ws);
    ws.close(1000, 'client done');
    expect((await done).code).toBe(1000);
    await waitFor(() => events.some((event) => event.startsWith('close:')));
    expect(events).toEqual(['open:ana', 'close:1000:client done']);
  });

  it('closes from the server with the code and reason the handler chose', async () => {
    const port = await start();
    const ws = client(port);
    await once(ws as unknown as EventTarget, 'open');
    const done = closed(ws);
    ws.send('bye');
    const event = await done;
    expect(event.code).toBe(4000);
    expect(event.reason).toBe('done');
  });

  it('refuses the upgrade with 401 before any handler runs when there is no principal', async () => {
    const port = await start();
    const response = await rawUpgrade(port, {});
    expect(response.statusCode).toBe(401);
    expect(JSON.parse(await readBody(response))).toMatchObject({ code: 'UNAUTHORIZED' });
    expect(events).toEqual([]);

    const ws = client(port, {});
    const failed = new Promise((resolve) => ws.addEventListener('error', resolve, { once: true }));
    await failed;
    expect(events).toEqual([]);
  });

  it('answers 404 for an unknown path and 426 for a plain GET on the WebSocket route', async () => {
    const port = await start();
    expect((await rawUpgrade(port, { authorization: 'Bearer ana' }, '/missing')).statusCode).toBe(404);

    const plain = await fetch(`http://127.0.0.1:${port}/ws`, { headers: { authorization: 'Bearer ana' } });
    expect(plain.status).toBe(426);
    expect(plain.headers.get('upgrade')).toBe('websocket');
    expect((await fetch(`http://127.0.0.1:${port}/plain`)).status).toBe(200);
  });

  it('rejects a malformed key (400) and a refused Origin (403)', async () => {
    const port = await start({ origin: ['https://app.example'] });
    const badKey = await rawUpgrade(port, { authorization: 'Bearer ana', origin: 'https://app.example', 'sec-websocket-key': 'short' });
    expect(badKey.statusCode).toBe(400);
    const badOrigin = await rawUpgrade(port, { authorization: 'Bearer ana', origin: 'https://evil.example' });
    expect(badOrigin.statusCode).toBe(403);
    const good = await rawUpgrade(port, { authorization: 'Bearer ana', origin: 'https://app.example' });
    expect(good.statusCode).toBe(101);
    expect(good.headers['sec-websocket-accept']).toBe(acceptKey('dGhlIHNhbXBsZSBub25jZQ=='));
    expect(acceptKey('dGhlIHNhbXBsZSBub25jZQ==')).toBe('s3pPLMBiTxaQ9kYGzzhZRbK+xOo=');
    good.socket.destroy();
  });

  it('closes with 1009 when a message exceeds maxPayload', async () => {
    const port = await start({ maxPayload: 1024 });
    const ws = client(port);
    await once(ws as unknown as EventTarget, 'open');
    const done = closed(ws);
    ws.send('x'.repeat(2048));
    expect((await done).code).toBe(1009);
  });

  it('reassembles fragmented messages and answers pings', async () => {
    const port = await start();
    const { socket, received } = await rawSocket(port);
    socket.write(clientFrame(0x1, Buffer.from('frag'), false));
    socket.write(clientFrame(0x9, Buffer.from('p1')));
    socket.write(clientFrame(0x0, Buffer.from('mented'), true));
    await waitFor(() => received().includes('echo:fragmented'));
    const data = received();
    expect(data.includes('echo:fragmented')).toBe(true);
    // Unmasked pong (0x8a) with the ping payload.
    expect(data.includes(Buffer.from([0x8a, 2, ...Buffer.from('p1')]))).toBe(true);
    socket.destroy();
  });

  it('enforces maxPayload across fragments before buffering them', async () => {
    const port = await start({ maxPayload: 8 });
    const { socket, received } = await rawSocket(port);
    socket.write(clientFrame(0x1, Buffer.from('12345'), false));
    socket.write(clientFrame(0x0, Buffer.from('67890'), true));
    await waitFor(() => closeCodeIn(received()) !== undefined);
    expect(closeCodeIn(received())).toBe(1009);
    socket.destroy();
  });

  it('closes with 1002 on an unmasked client frame and 1007 on invalid UTF-8', async () => {
    const port = await start();
    const unmasked = await rawSocket(port);
    unmasked.socket.write(clientFrame(0x1, Buffer.from('hi'), true, false));
    await waitFor(() => closeCodeIn(unmasked.received()) !== undefined);
    expect(closeCodeIn(unmasked.received())).toBe(1002);
    unmasked.socket.destroy();

    const invalid = await rawSocket(port);
    invalid.socket.write(clientFrame(0x1, Buffer.from([0xff, 0xfe])));
    await waitFor(() => closeCodeIn(invalid.received()) !== undefined);
    expect(closeCodeIn(invalid.received())).toBe(1007);
    invalid.socket.destroy();
  });

  it('reports a throwing handler and closes with 1011', async () => {
    const port = await start();
    const ws = client(port);
    await once(ws as unknown as EventTarget, 'open');
    const done = closed(ws);
    ws.send('boom');
    expect((await done).code).toBe(1011);
    expect(events).toContain('error:handler failed');
  });

  it('closes an idle connection with 1001', async () => {
    const port = await start({ idleTimeout: 50 });
    const ws = client(port);
    await once(ws as unknown as EventTarget, 'open');
    expect((await closed(ws)).code).toBe(1001);
  });

  it('drops a peer that never answers the close frame after closeTimeout', async () => {
    const port = await start({ idleTimeout: 30, closeTimeout: 30 });
    const { socket } = await rawSocket(port);
    await once(socket, 'close');
    await waitFor(() => events.some((event) => event.startsWith('close:')));
    expect(events).toContain('close:1006:');
  });

  it('round-trips a message that needs the 64-bit length', async () => {
    const port = await start();
    const ws = client(port);
    expect(await nextMessage(ws)).toBe('welcome ana');
    const big = new Uint8Array(70_000).fill(7);
    const echoed = nextMessage(ws);
    ws.send(big);
    expect(((await echoed) as ArrayBuffer).byteLength).toBe(70_000);
    ws.close();
  });

  it('server.close() sends 1001 to open sockets and then finishes', async () => {
    const port = await start();
    const ws = client(port);
    await once(ws as unknown as EventTarget, 'open');
    const done = closed(ws);
    const server = servers.splice(0)[0] as Server;
    const stopped = new Promise<void>((resolve) => server.close(() => resolve()));
    expect((await done).code).toBe(1001);
    await stopped;
  });

  it('negotiates a subprotocol', async () => {
    const port = await start({ protocols: ['chat.v2', 'chat.v1'] });
    const ws = client(port, { headers: { authorization: 'Bearer ana' }, protocols: ['chat.v1', 'other'] });
    await once(ws as unknown as EventTarget, 'open');
    expect(ws.protocol).toBe('chat.v1');
    ws.close();
  });

  it('steps aside when another upgrade listener is attached, and can be turned off', async () => {
    const port = await start();
    const server = servers[0] as Server;
    server.on('upgrade', (_req, socket) => socket.end('HTTP/1.1 418 I am a teapot\r\nconnection: close\r\ncontent-length: 0\r\n\r\n'));
    expect((await rawUpgrade(port, { authorization: 'Bearer ana' })).statusCode).toBe(418);

    const off = await start({}, { webSocket: false });
    expect((servers[1] as Server).listenerCount('upgrade')).toBe(0);
    expect(off).toBeGreaterThan(0);
  });

  it('runs a non-Tupik fetch app and turns a throw into 500', async () => {
    const onError = vi.fn();
    const server = serve(
      {
        fetch: async (request: Request) => {
          if (new URL(request.url).pathname === '/fail') throw new Error('nope');
          return upgradeWebSocket({ req: request }, { open: (ws: ServerWebSocket) => ws.send('raw') });
        },
      },
      { port: 0, onError },
    );
    servers.push(server);
    await once(server, 'listening');
    const address = server.address();
    if (address === null || typeof address === 'string') throw new Error('no address');
    const failed = await rawUpgrade(address.port, {}, '/fail');
    expect(failed.statusCode).toBe(500);
    expect(onError).toHaveBeenCalledOnce();

    const ws = client(address.port, {});
    expect(await nextMessage(ws)).toBe('raw');
    ws.close();
  });
});

describe('@tupik/node — WebSocket frame parsing', () => {
  it('parses a large frame that arrives in many small reads', async () => {
    const size = 24 * 1024 * 1024;
    let received = -1;
    const app = createApp().register(
      createModule('', { access: 'public' }).get('/ws', {
        handler: (ctx) =>
          upgradeWebSocket(
            ctx,
            {
              message: (ws, data) => {
                received = (data as Uint8Array).byteLength;
                ws.send('size ' + received);
              },
            },
            { maxPayload: size },
          ),
      }),
    );
    const server = serve(app, { port: 0 });
    servers.push(server);
    await once(server, 'listening');
    const port = (server.address() as { port: number }).port;
    const { socket } = await rawSocket(port);
    const header = Buffer.alloc(10);
    header[0] = 0x82;
    header[1] = 0x80 | 127;
    header.writeBigUInt64BE(BigInt(size), 2);
    const mask = Buffer.from([1, 2, 3, 4]);
    const body = Buffer.alloc(size, 7);
    for (let i = 0; i < size; i++) body[i] = (body[i] ?? 0) ^ (mask[i & 3] ?? 0);
    const frame = Buffer.concat([header, mask, body]);
    for (let offset = 0; offset < frame.byteLength; offset += 16 * 1024) socket.write(frame.subarray(offset, offset + 16 * 1024));
    // Só correção: um limite de tempo aqui não separa o parser quadrático do linear com a cobertura ligada.
    await vi.waitFor(() => expect(received).toBe(size), { timeout: 20_000 });
    socket.destroy();
  }, 30_000);
});
