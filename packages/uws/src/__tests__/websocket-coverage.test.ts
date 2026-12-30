import { once } from 'node:events';
import { connect } from 'node:net';
import type { Socket } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { upgradeWebSocket } from '@tupik/node';
import type { ServerWebSocket, UpgradeWebSocketOptions, WebSocketHandlers } from '@tupik/node';
import { serveUws } from '../uws.js';
import type { UwsServer } from '../uws.js';

vi.setConfig({ testTimeout: 30_000 });

type NodeWebSocketInit = { headers?: Record<string, string>; protocols?: string[] };
const NativeWebSocket = globalThis.WebSocket as unknown as new (url: string, init?: NodeWebSocketInit) => WebSocket;

const servers: UwsServer[] = [];
const sockets: Socket[] = [];
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(() => {
  vi.restoreAllMocks();
  for (const socket of sockets.splice(0)) socket.destroy();
  for (const server of servers.splice(0)) server.close();
});

function startApp(
  handlers: WebSocketHandlers,
  options: UpgradeWebSocketOptions = {},
  serveOptions: Parameters<typeof serveUws>[1] = {},
): number {
  const app = createApp().register(
    createModule('', { access: 'public' }).get('/ws', {
      handler: (ctx) => upgradeWebSocket(ctx, handlers, options),
    }),
  );
  const server = serveUws(app, serveOptions);
  servers.push(server);
  return server.port;
}

function startPlain(app: Parameters<typeof serveUws>[0], options: Parameters<typeof serveUws>[1] = {}): number {
  const server = serveUws(app, options);
  servers.push(server);
  return server.port;
}

function client(port: number): WebSocket {
  const ws = new NativeWebSocket(`ws://127.0.0.1:${port}/ws`, {});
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
  const deadline = Date.now() + 10_000;
  while (!check() && Date.now() < deadline) await delay(5);
}

async function rawSocket(port: number, extra = ''): Promise<{ socket: Socket; head: string; received: () => Buffer }> {
  const socket = connect(port, '127.0.0.1');
  sockets.push(socket);
  await once(socket, 'connect');
  socket.write(
    'GET /ws HTTP/1.1\r\nHost: localhost\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
      'Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n' + extra + '\r\n',
  );
  const chunks: Buffer[] = [];
  socket.on('data', (chunk: Buffer) => chunks.push(chunk));
  await waitFor(() => Buffer.concat(chunks).includes('\r\n\r\n'));
  const all = Buffer.concat(chunks);
  const headerEnd = all.indexOf('\r\n\r\n') + 4;
  const head = all.subarray(0, headerEnd).toString();
  expect(head).toContain('101 Switching Protocols');
  chunks.length = 0;
  if (all.byteLength > headerEnd) chunks.push(all.subarray(headerEnd));
  return { socket, head, received: () => Buffer.concat(chunks) };
}

function rawRequest(port: number, request: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = connect(port, '127.0.0.1', () => socket.write(request));
    sockets.push(socket);
    socket.setEncoding('latin1');
    let text = '';
    socket.on('data', (chunk: string) => (text += chunk));
    socket.on('close', () => resolve(text));
    socket.on('error', reject);
  });
}

function clientFrame(opcode: number, payload: Buffer, fin = true): Buffer {
  const mask = Buffer.from([1, 2, 3, 4]);
  const length = payload.byteLength;
  let header: Buffer;
  if (length < 126) header = Buffer.from([0, length]);
  else header = Buffer.from([0, 126, length >> 8, length & 0xff]);
  header[0] = (fin ? 0x80 : 0) | opcode;
  header[1] = (header[1] ?? 0) | 0x80;
  const body = Buffer.from(payload);
  for (let i = 0; i < body.byteLength; i += 1) body[i] = (body[i] ?? 0) ^ (mask[i & 3] ?? 0);
  return Buffer.concat([header, mask, body]);
}

function closeCodeIn(data: Buffer): number | undefined {
  let offset = 0;
  while (offset + 2 <= data.byteLength) {
    const opcode = (data[offset] ?? 0) & 0x0f;
    let length = (data[offset + 1] ?? 0) & 0x7f;
    let start = offset + 2;
    if (length === 126) {
      length = data.readUInt16BE(offset + 2);
      start = offset + 4;
    } else if (length === 127) {
      length = data.readUInt32BE(offset + 6);
      start = offset + 10;
    }
    if (opcode === 0x8) return data.readUInt16BE(start);
    offset = start + length;
  }
  return undefined;
}

describe('@tupik/uws WebSocket API and handler guards', () => {
  it('exposes readyState, bufferedAmount, send, ping and close guards', async () => {
    let serverSocket: ServerWebSocket | undefined;
    const errors: string[] = [];
    const port = startApp({
      open: (ws) => {
        serverSocket = ws;
        ws.send('ready');
      },
      error: (_ws, error) => errors.push(String(error)),
    });
    const ws = client(port);
    expect(await nextMessage(ws)).toBe('ready');
    const sock = serverSocket;
    if (sock === undefined) throw new Error('socket not captured');
    expect(sock.readyState).toBe(1);
    expect(sock.bufferedAmount).toBeGreaterThanOrEqual(0);

    const fromBuffer = nextMessage(ws);
    sock.send(new Uint8Array([1, 2]).buffer);
    expect(new Uint8Array((await fromBuffer) as ArrayBuffer)).toEqual(new Uint8Array([1, 2]));

    const fromBytes = nextMessage(ws);
    sock.send(new Uint8Array([3, 4]));
    expect(new Uint8Array((await fromBytes) as ArrayBuffer)).toEqual(new Uint8Array([3, 4]));

    sock.ping();
    sock.ping('hi');
    sock.ping(new Uint8Array([5]));
    expect(() => sock.ping('x'.repeat(126))).toThrow(RangeError);
    expect(() => sock.close(1005)).toThrow(RangeError);
    expect(() => sock.close(1000, 'x'.repeat(124))).toThrow(RangeError);

    const done = closed(ws);
    sock.close(4000, 'done');
    expect(sock.readyState).toBe(3);
    expect(sock.send('late')).toBe(false);
    expect(sock.bufferedAmount).toBe(0);
    expect(() => sock.ping('late')).not.toThrow();
    sock.close();
    const event = await done;
    expect(event.code).toBe(4000);
    expect(event.reason).toBe('done');
    expect(errors).toEqual([]);
  });

  it('closes with the default code and disables idle timeouts with idleTimeout: 0', async () => {
    let serverSocket: ServerWebSocket | undefined;
    const port = startApp(
      {
        open: (ws) => {
          serverSocket = ws;
          ws.send('open');
        },
      },
      { idleTimeout: 0 },
    );
    const ws = client(port);
    expect(await nextMessage(ws)).toBe('open');
    const done = closed(ws);
    serverSocket?.close();
    expect((await done).code).toBe(1000);
  });

  it('reports handler failures without an error handler and survives a throwing reporter', async () => {
    const onError = vi.fn(() => {
      throw new Error('reporter failed');
    });
    const port = startApp(
      {
        message: () => {
          throw new Error('no error handler');
        },
      },
      {},
      { onError },
    );
    const ws = client(port);
    await once(ws as unknown as EventTarget, 'open');
    const done = closed(ws);
    ws.send('boom');
    expect((await done).code).toBe(1011);
    expect(onError).toHaveBeenCalledOnce();
  });

  it('calls a throwing error handler, reports its failure and handles async rejections', async () => {
    const outer: unknown[] = [];
    const first = startApp(
      {
        message: () => {
          throw new Error('handler error');
        },
        error: () => {
          throw new Error('error handler failed');
        },
      },
      {},
      { onError: (error) => outer.push(error) },
    );
    const one = client(first);
    await once(one as unknown as EventTarget, 'open');
    const oneDone = closed(one);
    one.send('boom');
    expect((await oneDone).code).toBe(1011);
    await waitFor(() => outer.length === 1);
    expect((outer[0] as Error).message).toBe('error handler failed');

    const events: string[] = [];
    const second = startApp({
      message: async () => {
        throw new Error('async handler failed');
      },
      error: (_ws, error) => events.push((error as Error).message),
    });
    const two = client(second);
    await once(two as unknown as EventTarget, 'open');
    const twoDone = closed(two);
    two.send('boom');
    expect((await twoDone).code).toBe(1011);
    await waitFor(() => events.includes('async handler failed'));
    expect(events).toEqual(['async handler failed']);
  });

  it('negotiates no protocol when none is offered matches', async () => {
    const port = startApp({}, { protocols: ['chat.v1'] });
    const raw = await rawSocket(port, 'Sec-WebSocket-Protocol: other\r\n');
    expect(raw.head.toLowerCase()).not.toContain('sec-websocket-protocol:');
    raw.socket.destroy();
  });

  it('keeps an idle socket alive on ping and pong frames before closing it', async () => {
    const port = startApp({}, { idleTimeout: 1000 });
    const keepAlive = await rawSocket(port);
    let ended = false;
    keepAlive.socket.once('close', () => {
      ended = true;
    });
    await delay(100);
    keepAlive.socket.write(clientFrame(0x9, Buffer.from('p')));
    await delay(100);
    keepAlive.socket.write(clientFrame(0xa, Buffer.from('p')));
    await delay(150);
    expect(ended).toBe(false);
    await waitFor(() => ended);
    expect(ended).toBe(true);
    expect(closeCodeIn(keepAlive.received())).toBe(1001);
  });

  it('guards invalid UTF-8, late messages and repeated close on a live socket', async () => {
    interface InternalSocket extends ServerWebSocket {
      received(message: ArrayBuffer, isBinary: boolean): void;
      closed(code: number, message: ArrayBuffer): void;
      touched(): void;
      shutdown(): void;
    }
    const events: string[] = [];
    let captured: InternalSocket | undefined;
    const port = startApp({
      open: (ws) => {
        captured = ws as InternalSocket;
        ws.send('ready');
      },
      message: (_ws, data) => {
        events.push('message:' + String(data));
      },
      close: (_ws, code, reason) => events.push('close:' + code + ':' + reason),
    });
    const ws = client(port);
    expect(await nextMessage(ws)).toBe('ready');
    const socket = captured;
    if (socket === undefined) throw new Error('socket not captured');
    const done = closed(ws);
    socket.received(new Uint8Array([0xff, 0xfe]).buffer, false);
    expect((await done).code).toBe(1007);
    socket.received(new Uint8Array([0x61]).buffer, true);
    socket.touched();
    socket.closed(1007, new ArrayBuffer(0));
    expect(events.filter((event) => event.startsWith('message:'))).toEqual([]);
  });

  it('reports a close with an invalid UTF-8 reason as empty and ignores a second close', async () => {
    interface InternalSocket extends ServerWebSocket {
      closed(code: number, message: ArrayBuffer): void;
    }
    const events: string[] = [];
    let captured: InternalSocket | undefined;
    const port = startApp({
      open: (ws) => {
        captured = ws as InternalSocket;
        ws.send('ready');
      },
      close: (_ws, code, reason) => events.push('close:' + code + ':' + reason),
    });
    const ws = client(port);
    expect(await nextMessage(ws)).toBe('ready');
    const socket = captured;
    if (socket === undefined) throw new Error('socket not captured');
    socket.closed(1000, new Uint8Array([0xff, 0xfe]).buffer);
    expect(events).toEqual(['close:1000:']);
    socket.closed(1000, new ArrayBuffer(0));
    expect(events).toEqual(['close:1000:']);
    const done = closed(ws);
    ws.close();
    await done;
  });

  it('refuses an unsafe Host on upgrade and discards a response when the client left', async () => {
    const port = startPlain({ fetch: async () => new Response('ok') });
    const bad = await rawRequest(
      port,
      'GET /ws HTTP/1.1\r\nHost: a%2fb\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n' +
        'Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n',
    );
    expect(bad.startsWith('HTTP/1.1 400')).toBe(true);
    expect(bad).toContain('BAD_REQUEST');

    let markEntered!: () => void;
    const entered = new Promise<void>((resolve) => (markEntered = resolve));
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let cancelled = false;
    const slowPort = startPlain({
      fetch: async () => {
        markEntered();
        await gate;
        return new Response(
          new ReadableStream<Uint8Array>({
            start() {
              // Empty: the discard is what matters.
            },
            cancel() {
              cancelled = true;
            },
          }),
        );
      },
    });
    const socket = connect(slowPort, '127.0.0.1');
    sockets.push(socket);
    await once(socket, 'connect');
    socket.write(
      'GET /ws HTTP/1.1\r\nHost: localhost\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n' +
        'Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n',
    );
    await entered;
    socket.destroy();
    await delay(10);
    release();
    await waitFor(() => cancelled);
    expect(cancelled).toBe(true);
  });

  it('closes the upgrade connection when a refused response stream fails', async () => {
    const onError = vi.fn();
    const port = startPlain(
      {
        fetch: async () =>
          new Response(
            new ReadableStream<Uint8Array>(
              {
                async pull(controller) {
                  controller.enqueue(new TextEncoder().encode('part'));
                  await delay(20);
                  controller.error(new Error('upgrade stream failed'));
                },
              },
              { highWaterMark: 0 },
            ),
          ),
      },
      { onError },
    );
    const answer = await rawRequest(
      port,
      'GET /ws HTTP/1.1\r\nHost: localhost\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n' +
        'Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n',
    );
    expect(answer.startsWith('HTTP/1.1 200')).toBe(true);
    expect(answer).toContain('part');
    await waitFor(() => onError.mock.calls.length === 1);
    expect(onError).toHaveBeenCalledOnce();
  });
});
