import { once } from 'node:events';
import type { Server } from 'node:http';
import { connect } from 'node:net';
import type { Socket } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { serve, upgradeWebSocket } from '../server.js';
import type { ServeOptions } from '../server.js';
import { drain } from '../shutdown.js';

const servers: Server[] = [];
const sockets: Socket[] = [];

afterEach(() => {
  for (const socket of sockets.splice(0)) socket.destroy();
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    server.close();
  }
});

/** App whose `/slow` answers when `release()` is called; `calls` has the path of every request that ran. */
function gated(errorFormat?: 'problem') {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => (release = resolve));
  let enter: () => void = () => undefined;
  const entered = new Promise<void>((resolve) => (enter = resolve));
  const calls: string[] = [];
  const app = createApp(errorFormat === undefined ? {} : { errorFormat }).register(
    createModule('', { access: 'public' })
      .get('/slow', {
        handler: async () => {
          calls.push('/slow');
          enter();
          await gate;
          return { slow: true };
        },
      })
      .get('/fast', { handler: () => (calls.push('/fast'), { ok: true }) })
      .post('/fast', { handler: () => (calls.push('POST /fast'), { ok: true }) })
      .get('/ws', { handler: (ctx) => (calls.push('/ws'), upgradeWebSocket(ctx, { open: (ws) => ws.send('hi') })) }),
  );
  return { app, release: () => release(), entered, calls };
}

async function start(app: Parameters<typeof serve>[0], options: Omit<ServeOptions, 'workers'>): Promise<{ server: Server; port: number }> {
  const server = serve(app, { port: 0, gracefulShutdown: false, keepAliveTimeout: 60_000, ...options });
  servers.push(server);
  if (!server.listening) await once(server, 'listening');
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('no address');
  return { server, port: address.port };
}

interface Client {
  readonly socket: Socket;
  /** Everything received so far. */
  readonly text: () => string;
  readonly closed: Promise<void>;
  send(path: string, head?: string): void;
  received(part: string): Promise<void>;
}

/** A raw keep-alive client: the test decides when each request is written, and sees the exact bytes. */
async function client(port: number): Promise<Client> {
  const socket = connect(port, '127.0.0.1');
  sockets.push(socket);
  let data = '';
  socket.setEncoding('latin1');
  socket.on('data', (chunk: string) => (data += chunk));
  socket.on('error', () => undefined);
  const closed = new Promise<void>((resolve) => socket.once('close', () => resolve()));
  await once(socket, 'connect');
  return {
    socket,
    text: () => data,
    closed,
    send: (path, head = '') => void socket.write('GET ' + path + ' HTTP/1.1\r\nHost: a\r\n' + head + '\r\n'),
    async received(part) {
      while (!data.includes(part)) await Promise.race([once(socket, 'data'), closed.then(() => Promise.reject(new Error('closed before ' + part + ': ' + data)))]);
    },
  };
}

const UPGRADE = 'Connection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n';

const statuses = (text: string): string[] => [...text.matchAll(/HTTP\/1\.1 (\d{3})/g)].map((match) => match[1] ?? '');

/** Waits until the server has accepted `count` connections. */
async function connections(server: Server, count: number): Promise<void> {
  while ((await new Promise<number>((resolve) => server.getConnections((_error, value) => resolve(value)))) < count) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

describe('return503OnClosing', () => {
  it('answers 503 to new requests on open connections while a slow request finishes', async () => {
    const { app, release, entered, calls } = gated();
    const { server, port } = await start(app, { return503OnClosing: true });
    const slow = await client(port);
    const other = await client(port);
    await connections(server, 2);
    slow.send('/slow');
    await entered;

    const drained = drain(server, 10_000);
    other.send('/fast');
    await other.closed;
    expect(statuses(other.text())).toEqual(['503']);
    expect(other.text()).toMatch(/connection: close/i);
    expect(other.text()).toContain('{"code":"HTTP_ERROR","message":"Service Unavailable"}');

    // The next request of the busy socket, sent before its first answer.
    slow.send('/fast');
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(slow.text()).toBe('');
    release();
    await slow.closed;
    expect(await drained).toBe(true);
    // Its answer says `Connection: close`, so nothing follows it: the client sends the second one again elsewhere.
    expect(statuses(slow.text())).toEqual(['200']);
    expect(slow.text()).toMatch(/connection: close/i);
    expect(slow.text()).toContain('{"slow":true}');
    expect(calls).toEqual(['/slow']);
  });

  it('tells the client of a request in flight not to reuse the connection', async () => {
    for (const return503OnClosing of [true, false]) {
      const { app, release, entered } = gated();
      const { server, port } = await start(app, { return503OnClosing });
      const slow = await client(port);
      slow.send('/slow');
      await entered;
      const drained = drain(server, 10_000);
      release();
      await slow.closed;
      expect(await drained).toBe(true);
      expect(/connection: ([\w-]+)/i.exec(slow.text())?.[1]).toBe(return503OnClosing ? 'close' : 'keep-alive');
    }
  });

  it('also covers a plain server.close(), POST, WebSocket upgrades and the problem format', async () => {
    const { app, release, entered, calls } = gated('problem');
    const { server, port } = await start(app, { return503OnClosing: true });
    const slow = await client(port);
    const post = await client(port);
    const ws = await client(port);
    await connections(server, 3);
    slow.send('/slow');
    await entered;
    server.close();
    post.socket.write('POST /fast HTTP/1.1\r\nHost: a\r\nContent-Type: application/json\r\nContent-Length: 2\r\n\r\n{}');
    ws.send('/ws', UPGRADE);
    await Promise.all([post.closed, ws.closed]);
    for (const each of [post, ws]) {
      expect(statuses(each.text())).toEqual(['503']);
      expect(each.text()).toContain('application/problem+json');
      expect(each.text()).toContain('"code":"HTTP_ERROR"');
    }
    release();
    await slow.closed;
    expect(calls).toEqual(['/slow']);
  });

  it('answers 503 to an upgrade with webSocket: false', async () => {
    const { app, release, entered, calls } = gated();
    const { server, port } = await start(app, { return503OnClosing: true, webSocket: false });
    const slow = await client(port);
    const ws = await client(port);
    await connections(server, 2);
    slow.send('/slow');
    await entered;
    server.close();
    ws.send('/ws', UPGRADE);
    await ws.closed;
    expect(statuses(ws.text())).toEqual(['503']);
    release();
    await slow.closed;
    expect(calls).toEqual(['/slow']);
  });

  it('finishes a stream that started before the close, then answers 503 to the next request of the socket', async () => {
    let part: ReadableStreamDefaultController<Uint8Array> | undefined;
    let runs = 0;
    const fetch = async () => {
      runs += 1;
      return new Response(new ReadableStream<Uint8Array>({ start: (controller) => void (part = controller) }));
    };
    const { server, port } = await start({ fetch }, { return503OnClosing: true });
    const one = await client(port);
    one.send('/');
    while (part === undefined) await new Promise((resolve) => setTimeout(resolve, 5));
    part.enqueue(new TextEncoder().encode('first'));
    await one.received('first');
    server.close();
    one.send('/');
    part.enqueue(new TextEncoder().encode('last'));
    part.close();
    await one.closed;
    expect(statuses(one.text())).toEqual(['200', '503']);
    expect(one.text()).toMatch(/last\r\n0\r\n\r\nHTTP\/1\.1 503/);
    expect(runs).toBe(1);
  });

  it('sends a Connection header set by the handler as it is, and the drain still closes the socket', async () => {
    let answer: (response: Response) => void = () => undefined;
    let enter: () => void = () => undefined;
    const entered = new Promise<void>((resolve) => (enter = resolve));
    const fetch = () => new Promise<Response>((resolve) => ((answer = resolve), enter()));
    const { server, port } = await start({ fetch }, { return503OnClosing: true });
    const one = await client(port);
    one.send('/');
    await entered;
    const drained = drain(server, 10_000);
    answer(new Response('x', { headers: { connection: 'keep-alive' } }));
    await one.closed;
    expect(await drained).toBe(true);
    expect(one.text()).toMatch(/connection: keep-alive/i);
    expect(one.text()).not.toMatch(/connection: close/i);
  });

  it('keeps connections alive and streams as usual until the server closes', async () => {
    const { app, calls } = gated();
    const { port } = await start(app, { return503OnClosing: true });
    const one = await client(port);
    one.send('/fast');
    await one.received('{"ok":true}');
    one.send('/missing');
    await one.received('NOT_FOUND');
    expect(statuses(one.text())).toEqual(['200', '404']);
    expect(one.text()).toMatch(/connection: keep-alive/i);
    expect(calls).toEqual(['/fast']);

    const streamed = await start({ fetch: async () => new Response('x', { status: 201, statusText: 'Made' }) }, { return503OnClosing: true });
    const two = await client(streamed.port);
    two.send('/');
    await two.received('\r\n\r\nx');
    expect(two.text()).toMatch(/^HTTP\/1\.1 201 Made\r\n/);
  });

  it('is off by default: a request on an open connection still runs during the drain', async () => {
    const { app, release, entered, calls } = gated();
    const { server, port } = await start(app, {});
    const slow = await client(port);
    const other = await client(port);
    await connections(server, 2);
    slow.send('/slow');
    await entered;
    const drained = drain(server, 10_000);
    other.send('/fast');
    await other.closed;
    expect(statuses(other.text())).toEqual(['200']);
    release();
    expect(await drained).toBe(true);
    expect(calls).toEqual(['/slow', '/fast']);
  });
});

describe('connectionTimeout', () => {
  it('destroys a silent socket, with or without a request in flight', async () => {
    const { app, entered } = gated();
    const { port } = await start(app, { connectionTimeout: 80 });
    const silent = await client(port);
    const slow = await client(port);
    slow.send('/slow');
    await entered;
    await Promise.all([silent.closed, slow.closed]);
    expect(silent.text() + slow.text()).toBe('');
  });

  it('gives way to keepAliveTimeout between two requests, unless that is 0', async () => {
    const { app } = gated();
    const { port } = await start(app, { connectionTimeout: 300, keepAliveTimeout: 60_000 });
    const idle = await client(port);
    idle.send('/fast');
    await idle.received('{"ok":true}');
    // Only a lower bound: a slow machine waits longer, it does not fail.
    await new Promise((resolve) => setTimeout(resolve, 1_200));
    idle.send('/fast');
    while (statuses(idle.text()).length < 2) await Promise.race([once(idle.socket, 'data'), idle.closed.then(() => Promise.reject(new Error('closed')))]);
    expect(statuses(idle.text())).toEqual(['200', '200']);

    const off = await start(app, { connectionTimeout: 300, keepAliveTimeout: 0 });
    const closing = await client(off.port);
    closing.send('/fast');
    await closing.received('{"ok":true}');
    await closing.closed;
  });

  it('leaves an open WebSocket to its own idleTimeout', async () => {
    const { app } = gated();
    const { port } = await start(app, { connectionTimeout: 80 });
    const ws = await client(port);
    ws.send('/ws', UPGRADE);
    await ws.received('hi');
    expect(await Promise.race([ws.closed.then(() => 'closed'), new Promise((resolve) => setTimeout(() => resolve('open'), 400))])).toBe('open');
  });
});

describe('maxRequestsPerSocket', () => {
  it('asks the client to reconnect with the last answer, and refuses what comes after it', async () => {
    const { app, calls } = gated();
    const { port } = await start(app, { maxRequestsPerSocket: 2 });
    const one = await client(port);
    one.send('/fast');
    await one.received('{"ok":true}');
    expect(one.text()).toMatch(/connection: keep-alive/i);
    expect(one.text()).not.toMatch(/connection: close/i);
    one.send('/fast');
    await one.received('Connection: close');
    one.send('/fast');
    await one.received('503');
    expect(statuses(one.text())).toEqual(['200', '200', '503']);
    expect(calls).toEqual(['/fast', '/fast']);
  });
});

describe('the new limits are checked at startup', () => {
  it('keeps the defaults of Node when they are not set', async () => {
    const { server } = await start(gated().app, {});
    expect([server.timeout, server.maxRequestsPerSocket]).toEqual([0, 0]);
    const off = await start(gated().app, { connectionTimeout: 0, maxRequestsPerSocket: 0 });
    expect([off.server.timeout, off.server.maxRequestsPerSocket]).toEqual([0, 0]);
  });

  it('refuses anything that is not an integer >= 0', () => {
    for (const value of [Number.NaN, -1, 1.5, Number.POSITIVE_INFINITY, '10' as unknown as number]) {
      expect(() => serve(gated().app, { connectionTimeout: value }), String(value)).toThrow(/connectionTimeout must be an integer >= 0/);
      expect(() => serve(gated().app, { maxRequestsPerSocket: value }), String(value)).toThrow(/maxRequestsPerSocket must be an integer >= 0/);
    }
  });
});
