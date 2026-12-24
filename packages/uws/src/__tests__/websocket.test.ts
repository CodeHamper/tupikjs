import { once } from 'node:events';
import { request as httpRequest } from 'node:http';
import type { IncomingMessage } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { upgradeWebSocket } from '@tupik/node';
import type { ServerWebSocket, UpgradeWebSocketOptions } from '@tupik/node';
import { serveUws } from '../uws.js';
import type { UwsServeOptions, UwsServer } from '../uws.js';

interface User {
  id: string;
}

vi.setConfig({ testTimeout: 30_000 });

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

const servers: UwsServer[] = [];

function start(options: UpgradeWebSocketOptions = {}, serveOptions: UwsServeOptions = {}): number {
  const server = serveUws(chatApp(options), serveOptions);
  servers.push(server);
  return server.port;
}

afterEach(async () => {
  vi.restoreAllMocks();
  for (const server of servers.splice(0)) server.close();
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
  // The deadline is a guard for a stuck test; the assertion that follows reports what is missing.
  const deadline = Date.now() + 10_000;
  while (!check() && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 5));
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

describe('@tupik/uws WebSocket upgrade', () => {
  it('completes the handshake through access and exchanges text and binary messages', async () => {
    const port = start();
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
    const port = start();
    const ws = client(port);
    await once(ws as unknown as EventTarget, 'open');
    const done = closed(ws);
    ws.send('bye');
    const event = await done;
    expect(event.code).toBe(4000);
    expect(event.reason).toBe('done');
  });

  it('refuses the upgrade with 401 over plain HTTP before any handler runs when there is no principal', async () => {
    const port = start();
    const response = await rawUpgrade(port, {});
    expect(response.statusCode).toBe(401);
    expect(JSON.parse(await readBody(response))).toMatchObject({ code: 'UNAUTHORIZED' });

    // On Node 22 a failed handshake fires `error` and never `close`: assert the socket never opens.
    const ws = client(port, {});
    let opened = false;
    ws.addEventListener('open', () => (opened = true));
    await new Promise((resolve) => ws.addEventListener('error', resolve, { once: true }));
    expect(opened).toBe(false);
    expect(events).toEqual([]);
  });

  it('answers 404 for an unknown path, 426 for a plain GET on the WebSocket route and serves other routes', async () => {
    const port = start();
    expect((await rawUpgrade(port, { authorization: 'Bearer ana' }, '/missing')).statusCode).toBe(404);
    const plainUpgrade = await rawUpgrade(port, {}, '/plain');
    expect(plainUpgrade.statusCode).toBe(200);
    expect(JSON.parse(await readBody(plainUpgrade))).toEqual({ ok: true });

    const plain = await fetch(`http://127.0.0.1:${port}/ws`, { headers: { authorization: 'Bearer ana' } });
    expect(plain.status).toBe(426);
    expect(plain.headers.get('upgrade')).toBe('websocket');
    expect((await fetch(`http://127.0.0.1:${port}/plain`)).status).toBe(200);
  });

  it('rejects a malformed key (400) and a refused Origin (403), and accepts an allowed one', async () => {
    const port = start({ origin: ['https://app.example'] });
    const badKey = await rawUpgrade(port, { authorization: 'Bearer ana', origin: 'https://app.example', 'sec-websocket-key': 'short' });
    expect(badKey.statusCode).toBe(400);
    const badOrigin = await rawUpgrade(port, { authorization: 'Bearer ana', origin: 'https://evil.example' });
    expect(badOrigin.statusCode).toBe(403);
    const good = await rawUpgrade(port, { authorization: 'Bearer ana', origin: 'https://app.example' });
    expect(good.statusCode).toBe(101);
    expect(good.headers['sec-websocket-accept']).toBe('s3pPLMBiTxaQ9kYGzzhZRbK+xOo=');
    good.socket.destroy();
  });

  it('closes with 1009 when a message exceeds maxPayload', async () => {
    const port = start({ maxPayload: 1024 });
    const ws = client(port);
    await once(ws as unknown as EventTarget, 'open');
    const done = closed(ws);
    ws.send('x'.repeat(2048));
    expect((await done).code).toBe(1009);
  });

  it('reports a throwing handler and closes with 1011', async () => {
    const port = start();
    const ws = client(port);
    await once(ws as unknown as EventTarget, 'open');
    const done = closed(ws);
    ws.send('boom');
    expect((await done).code).toBe(1011);
    expect(events).toContain('error:handler failed');
  });

  it('closes an idle connection with 1001', async () => {
    const port = start({ idleTimeout: 50 });
    const ws = client(port);
    await once(ws as unknown as EventTarget, 'open');
    expect((await closed(ws)).code).toBe(1001);
  });

  it('round-trips large messages sent back to back', async () => {
    const port = start({ maxPayload: 4 * 1024 * 1024 });
    const ws = client(port);
    expect(await nextMessage(ws)).toBe('welcome ana');
    const received: number[] = [];
    ws.addEventListener('message', (event) => received.push((event.data as ArrayBuffer).byteLength));
    const big = new Uint8Array(3 * 1024 * 1024).fill(7);
    ws.send(big);
    ws.send(big);
    await waitFor(() => received.length === 2);
    expect(received).toEqual([big.byteLength, big.byteLength]);
    ws.close();
  });

  it('server.close() sends 1001 to open sockets', async () => {
    const port = start();
    const ws = client(port);
    await once(ws as unknown as EventTarget, 'open');
    const done = closed(ws);
    (servers.splice(0)[0] as UwsServer).close();
    expect((await done).code).toBe(1001);
    await waitFor(() => events.some((event) => event.startsWith('close:')));
    expect(events).toContain('close:1001:Server shutting down');
  });

  it('negotiates a subprotocol', async () => {
    const port = start({ protocols: ['chat.v2', 'chat.v1'] });
    const ws = client(port, { headers: { authorization: 'Bearer ana' }, protocols: ['chat.v1', 'other'] });
    await once(ws as unknown as EventTarget, 'open');
    expect(ws.protocol).toBe('chat.v1');
    ws.close();
  });

  it('leaves upgrades to the app HTTP path when turned off', async () => {
    const port = start({}, { webSocket: false });
    // uWS has no `ws` route, so the upgrade request is an ordinary GET: the route answers 426.
    expect((await rawUpgrade(port, { authorization: 'Bearer ana' })).statusCode).toBe(426);
  });

  it('runs a non-Tupik fetch app, forwards gate headers on the 101 and turns a throw into 500', async () => {
    const onError = vi.fn();
    const server = serveUws(
      {
        fetch: async (request: Request) => {
          if (new URL(request.url).pathname === '/fail') throw new Error('nope');
          const response = upgradeWebSocket({ req: request }, { open: (ws: ServerWebSocket) => ws.send('raw') });
          response.headers.set('x-request-id', 'r1');
          response.headers.append('set-cookie', 'sid=1; Path=/');
          return response;
        },
      },
      { onError },
    );
    servers.push(server);
    const failed = await rawUpgrade(server.port, {}, '/fail');
    expect(failed.statusCode).toBe(500);
    expect(onError).toHaveBeenCalledOnce();

    const accepted = await rawUpgrade(server.port, {});
    expect(accepted.statusCode).toBe(101);
    expect(accepted.headers['x-request-id']).toBe('r1');
    expect(accepted.headers['set-cookie']).toEqual(['sid=1; Path=/']);
    accepted.socket.destroy();

    const ws = client(server.port, {});
    expect(await nextMessage(ws)).toBe('raw');
    ws.close();
  });
});
