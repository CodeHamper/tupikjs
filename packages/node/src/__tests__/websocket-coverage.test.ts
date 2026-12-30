import { EventEmitter, once } from 'node:events';
import type { Server } from 'node:http';
import { connect } from 'node:net';
import type { AddressInfo, Socket } from 'node:net';
import type { Duplex } from 'node:stream';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { serve, upgradeWebSocket } from '../index.js';
import type { ServerWebSocket, UpgradeWebSocketOptions, WebSocketHandlers } from '../index.js';
import { openWebSocket } from '../websocket.js';

vi.setConfig({ testTimeout: 30_000 });

type NodeWebSocketInit = { headers?: Record<string, string>; protocols?: string[] };
const NativeWebSocket = globalThis.WebSocket as unknown as new (url: string, init?: NodeWebSocketInit) => WebSocket;

const servers: Server[] = [];
const sockets: Socket[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  for (const socket of sockets.splice(0)) socket.destroy();
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    if (server.listening) await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

async function startApp(
  handlers: WebSocketHandlers,
  options: UpgradeWebSocketOptions = {},
  serverOptions: Parameters<typeof serve>[1] = {},
): Promise<{ port: number; server: Server }> {
  const app = createApp().register(
    createModule('', { access: 'public' }).get('/ws', {
      handler: (ctx) => upgradeWebSocket(ctx, handlers, options),
    }),
  );
  const server = serve(app, { port: 0, gracefulShutdown: false, ...serverOptions });
  servers.push(server);
  await once(server, 'listening');
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('no address');
  return { port: address.port, server };
}

function client(port: number, init: NodeWebSocketInit = {}): WebSocket {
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
  const deadline = Date.now() + 10_000;
  while (!check() && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 5));
}

async function rawSocket(port: number, extra = ''): Promise<{ socket: Socket; head: string; received: () => Buffer }> {
  const socket = connect(port, '127.0.0.1');
  sockets.push(socket);
  await once(socket, 'connect');
  socket.write(
    'GET /ws HTTP/1.1\r\nHost: 127.0.0.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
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

function clientFrame(opcode: number, payload: Buffer, fin = true, masked = true): Buffer {
  const mask = Buffer.from([1, 2, 3, 4]);
  const length = payload.byteLength;
  let header: Buffer;
  if (length < 126) header = Buffer.from([0, length]);
  else if (length < 0x10000) header = Buffer.from([0, 126, length >> 8, length & 0xff]);
  else {
    header = Buffer.alloc(10);
    header[1] = 127;
    header.writeUInt32BE(Math.floor(length / 0x100000000), 2);
    header.writeUInt32BE(length >>> 0, 6);
  }
  header[0] = (fin ? 0x80 : 0) | opcode;
  if (masked) header[1] = (header[1] ?? 0) | 0x80;
  const body = Buffer.from(payload);
  if (masked) for (let i = 0; i < body.byteLength; i += 1) body[i] = (body[i] ?? 0) ^ (mask[i & 3] ?? 0);
  return Buffer.concat(masked ? [header, mask, body] : [header, body]);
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

async function expectCloseCode(port: number, frame: Buffer, code: number): Promise<void> {
  const { socket, received } = await rawSocket(port);
  socket.write(frame);
  await waitFor(() => closeCodeIn(received()) !== undefined);
  expect(closeCodeIn(received())).toBe(code);
  socket.destroy();
}

describe('@tupik/node WebSocket API and handler guards', () => {
  it('exposes readyState, bufferedAmount, send, ping and close guards', async () => {
    let serverSocket: ServerWebSocket | undefined;
    const errors: string[] = [];
    const { port } = await startApp({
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

    const fromArrayBuffer = nextMessage(ws);
    sock.send(new Uint8Array([1, 2]).buffer);
    expect(new Uint8Array((await fromArrayBuffer) as ArrayBuffer)).toEqual(new Uint8Array([1, 2]));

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
    expect(sock.readyState).toBe(2);
    expect(sock.send('late')).toBe(false);
    expect(() => sock.ping('late')).not.toThrow();
    expect(sock.bufferedAmount).toBeGreaterThanOrEqual(0);
    sock.close();
    const event = await done;
    expect(event.code).toBe(4000);
    expect(event.reason).toBe('done');
    await waitFor(() => sock.readyState === 3);
    sock.close();
    expect(errors).toEqual([]);
  });

  it('handles idle timeout edges, socket errors and repeated close on the frame layer', () => {
    class FakeDuplex extends EventEmitter {
      destroyed = false;
      writableLength = 0;
      readonly writes: string[] = [];
      readonly endCalls: unknown[] = [];
      destroyCalls = 0;
      readonly timeouts: { ms: number; callback?: () => void }[] = [];
      write(chunk: Buffer | string): boolean {
        this.writes.push(String(chunk));
        return true;
      }
      end(chunk?: unknown): this {
        this.endCalls.push(chunk);
        return this;
      }
      destroy(): this {
        this.destroyed = true;
        this.destroyCalls += 1;
        return this;
      }
      setNoDelay(): void {}
      setTimeout(ms: number, callback?: () => void): this {
        this.timeouts.push(callback === undefined ? { ms } : { ms, callback });
        return this;
      }
    }
    const socket = new FakeDuplex();
    const events: string[] = [];
    const accepted = {
      key: 'dGhlIHNhbXBsZSBub25jZQ==',
      protocol: '',
      handlers: {
        open: () => events.push('open'),
        close: (_ws: ServerWebSocket, code: number, reason: string) => events.push('close:' + code + ':' + reason),
      },
      maxPayload: 1024,
      idleTimeout: 100,
      closeTimeout: 100,
    };
    const live = openWebSocket(socket as unknown as Duplex, Buffer.alloc(0), accepted, new Headers(), () => undefined);
    expect(socket.writes[0]).toContain('101 Switching Protocols');
    const timeout = socket.timeouts.find((entry) => entry.ms === 100);
    expect(timeout?.callback).toBeDefined();
    timeout?.callback?.();
    expect(live.readyState).toBe(2);
    timeout?.callback?.();
    expect(socket.destroyed).toBe(true);
    socket.emit('error', new Error('socket failed'));
    expect(socket.destroyCalls).toBeGreaterThanOrEqual(1);
    socket.emit('close');
    expect(live.readyState).toBe(3);
    expect(events).toEqual(['open', 'close:1006:']);
    live.close();
    expect(events).toEqual(['open', 'close:1006:']);
  });

  it('closes with the default code and disables idle timeouts with idleTimeout: 0', async () => {
    let serverSocket: ServerWebSocket | undefined;
    const { port } = await startApp(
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
    const { port } = await startApp(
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

  it('calls a throwing error handler, keeps its failure and reports an async rejection', async () => {
    const outer: unknown[] = [];
    const first = await startApp(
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
    const one = client(first.port);
    await once(one as unknown as EventTarget, 'open');
    const oneDone = closed(one);
    one.send('boom');
    expect((await oneDone).code).toBe(1011);
    await waitFor(() => outer.length === 1);
    expect((outer[0] as Error).message).toBe('error handler failed');

    const events: string[] = [];
    const second = await startApp({
      message: async () => {
        throw new Error('async handler failed');
      },
      error: (_ws, error) => events.push((error as Error).message),
    });
    const two = client(second.port);
    await once(two as unknown as EventTarget, 'open');
    const twoDone = closed(two);
    two.send('boom');
    expect((await twoDone).code).toBe(1011);
    await waitFor(() => events.includes('async handler failed'));
    expect(events).toEqual(['async handler failed']);
  });

  it('honours a function origin rule and picks no protocol when none matches', async () => {
    const seen: (string | null)[] = [];
    const onOrigin = (origin: string | null): boolean => {
      seen.push(origin);
      return origin === 'https://ok.example';
    };
    const { port } = await startApp({}, { origin: onOrigin, protocols: ['chat.v1'] });
    const accepted = await rawSocket(port, 'Origin: https://ok.example\r\nSec-WebSocket-Protocol: other\r\n');
    expect(accepted.head.toLowerCase()).not.toContain('sec-websocket-protocol:');
    accepted.socket.destroy();
    expect(seen).toContain('https://ok.example');

    const refused = await new Promise<number>((resolve) => {
      const socket = connect(port, '127.0.0.1', () => {
        socket.write(
          'GET /ws HTTP/1.1\r\nHost: 127.0.0.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
            'Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nOrigin: https://no.example\r\n\r\n',
        );
      });
      sockets.push(socket);
      let text = '';
      socket.on('data', (chunk) => (text += chunk.toString()));
      socket.on('close', () => resolve(Number(/^HTTP\/1\.1 (\d{3})/.exec(text)?.[1])));
    });
    expect(refused).toBe(403);
    expect(seen).toContain('https://no.example');
  });

  it('rejects a handshake with no Sec-WebSocket-Key', async () => {
    const { port } = await startApp({});
    const answer = await new Promise<string>((resolve) => {
      const socket = connect(port, '127.0.0.1', () => {
        socket.write(
          'GET /ws HTTP/1.1\r\nHost: 127.0.0.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\n\r\n',
        );
      });
      sockets.push(socket);
      let text = '';
      socket.on('data', (chunk) => (text += chunk.toString()));
      socket.on('close', () => resolve(text));
    });
    expect(answer).toContain('400 Bad Request');
    expect(answer).toContain('Invalid Sec-WebSocket-Key');
  });

  it('forwards gate headers other than forbidden ones and cookies on the 101', async () => {
    const app = createApp()
      .onSend((_ctx, response) => {
        response.headers.set('x-gate', 'yes');
        response.headers.set('content-type', 'application/octet-stream');
        response.headers.set('sec-websocket-protocol', 'nope');
        response.headers.append('set-cookie', 'sid=1; Path=/');
      })
      .register(
        createModule('', { access: 'public' }).get('/ws', {
          handler: (ctx) => upgradeWebSocket(ctx, { open: (ws) => ws.send('ready') }),
        }),
      );
    const server = serve(app, { port: 0, gracefulShutdown: false });
    servers.push(server);
    await once(server, 'listening');
    const port = (server.address() as AddressInfo).port;
    const answer = await new Promise<{ status: string; head: string }>((resolve) => {
      const socket = connect(port, '127.0.0.1', () => {
        socket.write(
          'GET /ws HTTP/1.1\r\nHost: 127.0.0.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
            'Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n',
        );
      });
      sockets.push(socket);
      let text = '';
      socket.on('data', (chunk) => {
        text += chunk.toString('latin1');
        if (text.includes('\r\n\r\n')) {
          const head = text.slice(0, text.indexOf('\r\n\r\n'));
          socket.destroy();
          resolve({ status: head.split('\r\n')[0] ?? '', head });
        }
      });
    });
    expect(answer.status).toBe('HTTP/1.1 101 Switching Protocols');
    expect(answer.head).toContain('Sec-WebSocket-Accept:');
    expect(answer.head).toContain('x-gate: yes');
    expect(answer.head).toContain('set-cookie: sid=1; Path=/');
    expect(answer.head.toLowerCase()).not.toContain('content-type:');
    expect(answer.head.toLowerCase()).not.toContain('sec-websocket-protocol: nope');
  });
});

describe('@tupik/node WebSocket frame edges', () => {
  it('parses a 16-bit length frame, a pong frame and a close frame without a code', async () => {
    const events: string[] = [];
    const { port } = await startApp({
      message: (ws, data) => {
        ws.send(typeof data === 'string' ? 'echo:' + data : data);
      },
      close: (_ws, code, reason) => events.push('close:' + code + ':' + reason),
    });
    const big = await rawSocket(port);
    big.socket.write(clientFrame(0x1, Buffer.from('x'.repeat(200))));
    await waitFor(() => big.received().toString().includes('echo:' + 'x'.repeat(200)));
    expect(big.received().toString()).toContain('echo:' + 'x'.repeat(200));
    big.socket.write(clientFrame(0xa, Buffer.from('pong')));
    big.socket.write(clientFrame(0x1, Buffer.from('still')));
    await waitFor(() => big.received().toString().includes('echo:still'));
    big.socket.destroy();

    const emptyClose = await rawSocket(port);
    emptyClose.socket.write(clientFrame(0x8, Buffer.alloc(0)));
    await waitFor(() => events.includes('close:1005:'));
    expect(events).toContain('close:1005:');
    emptyClose.socket.destroy();
  });

  it('waits for the extended length fields and rejects the 64-bit high word', async () => {
    const { port } = await startApp({
      message: (ws, data) => {
        ws.send(typeof data === 'string' ? 'echo:' + data : data);
      },
    });
    const fragmentedRead = await rawSocket(port);
    const frame = clientFrame(0x1, Buffer.from('x'.repeat(200)));
    // Only the first two bytes announce length 126: the parser waits for the two length bytes that follow.
    fragmentedRead.socket.write(frame.subarray(0, 2));
    await new Promise((resolve) => setTimeout(resolve, 10));
    fragmentedRead.socket.write(frame.subarray(2));
    await waitFor(() => fragmentedRead.received().toString().includes('echo:' + 'x'.repeat(200)));
    expect(fragmentedRead.received().toString()).toContain('echo:' + 'x'.repeat(200));
    fragmentedRead.socket.destroy();

    const split64 = await rawSocket(port);
    const header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 0x80 | 127;
    header.writeBigUInt64BE(BigInt(200), 2);
    const mask = Buffer.from([1, 2, 3, 4]);
    const payload = Buffer.alloc(200, 120);
    for (let i = 0; i < payload.byteLength; i += 1) payload[i] = (payload[i] ?? 0) ^ (mask[i & 3] ?? 0);
    const frame64 = Buffer.concat([header, mask, payload]);
    split64.socket.write(frame64.subarray(0, 2));
    await new Promise((resolve) => setTimeout(resolve, 10));
    split64.socket.write(frame64.subarray(2));
    await waitFor(() => split64.received().toString().includes('echo:' + 'x'.repeat(200)));
    expect(split64.received().toString()).toContain('echo:' + 'x'.repeat(200));
    split64.socket.destroy();

    const high = Buffer.alloc(14);
    high[0] = 0x82;
    high[1] = 0x80 | 127;
    high.writeUInt32BE(1, 2);
    high.writeUInt32BE(0, 6);
    high.set([1, 2, 3, 4], 10);
    await expectCloseCode(port, high, 1009);
  });

  it('rejects reserved bits, unknown opcodes, invalid control and continuation frames', async () => {
    const { port } = await startApp({
      message: (ws, data) => {
        ws.send('echo:' + String(data));
      },
    });
    const reserved = clientFrame(0x1, Buffer.from('x'));
    reserved[0] = (reserved[0] ?? 0) | 0x40;
    await expectCloseCode(port, reserved, 1002);
    await expectCloseCode(port, clientFrame(0x3, Buffer.from('x')), 1002);
    await expectCloseCode(port, clientFrame(0x9, Buffer.from('x'), false), 1002);
    await expectCloseCode(port, clientFrame(0x9, Buffer.alloc(126)), 1002);
    await expectCloseCode(port, clientFrame(0x0, Buffer.from('x')), 1002);

    const expected = await rawSocket(port);
    expected.socket.write(clientFrame(0x1, Buffer.from('part'), false));
    expected.socket.write(clientFrame(0x1, Buffer.from('again'), true));
    await waitFor(() => closeCodeIn(expected.received()) !== undefined);
    expect(closeCodeIn(expected.received())).toBe(1002);
    expected.socket.destroy();
  });

  it('rejects malformed and invalid close frames and invalid UTF-8 close reasons', async () => {
    const { port } = await startApp({});
    await expectCloseCode(port, clientFrame(0x8, Buffer.from([1])), 1002);
    await expectCloseCode(port, clientFrame(0x8, Buffer.from([0x03, 0xed])), 1002);
    await expectCloseCode(port, clientFrame(0x8, Buffer.from([0x03, 0xe8, 0xff])), 1007);
  });

  it('drops messages that arrive after the server started closing and handles the head bytes', async () => {
    const { port } = await startApp({
      message: (ws, data) => {
        if (data === 'bye') {
          ws.close(4000, 'done');
          return;
        }
        ws.send('echo:' + String(data));
      },
    });
    const raw = await rawSocket(port);
    raw.socket.write(Buffer.concat([clientFrame(0x1, Buffer.from('bye')), clientFrame(0x1, Buffer.from('ignored'))]));
    await waitFor(() => closeCodeIn(raw.received()) !== undefined);
    expect(raw.received().toString()).not.toContain('echo:ignored');
    raw.socket.destroy();

    const headSocket = connect(port, '127.0.0.1');
    sockets.push(headSocket);
    await once(headSocket, 'connect');
    const handshake =
      'GET /ws HTTP/1.1\r\nHost: 127.0.0.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
      'Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n';
    headSocket.write(Buffer.concat([Buffer.from(handshake), clientFrame(0x1, Buffer.from('head'))]));
    const chunks: Buffer[] = [];
    headSocket.on('data', (chunk: Buffer) => chunks.push(chunk));
    await waitFor(() => Buffer.concat(chunks).includes('echo:head'));
    expect(Buffer.concat(chunks).toString()).toContain('echo:head');
    headSocket.destroy();
  });

  it('closes with 1002 when a message is sent after a non-final frame with a different opcode is in progress', async () => {
    const { port } = await startApp({});
    const raw = await rawSocket(port);
    raw.socket.write(clientFrame(0x1, Buffer.from('a'), false));
    raw.socket.write(clientFrame(0x2, Buffer.from('b'), true));
    await waitFor(() => closeCodeIn(raw.received()) !== undefined);
    expect(closeCodeIn(raw.received())).toBe(1002);
    raw.socket.destroy();
  });
});
