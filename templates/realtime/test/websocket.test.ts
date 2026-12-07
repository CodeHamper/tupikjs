import { once } from 'node:events';
import { request as httpRequest } from 'node:http';
import type { IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createWebSocket } from '@tupik/client';
import type { ReconnectingWebSocket, WebSocketEventType } from '@tupik/client';
import { serve } from '@tupik/node';
import { afterAll, describe, expect, it } from 'vitest';
import type { ChatEvent } from '../src/hub.js';
import { BEARERS, realtime } from './support.js';

const { app, hub } = realtime();
const server = serve(app, { port: 0 });
await once(server, 'listening');
const url = `ws://127.0.0.1:${(server.address() as AddressInfo).port}/ws`;

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

/** Node's built-in client (undici) takes `headers` as a non-standard option, like a mobile or server client. */
const NodeWebSocket = globalThis.WebSocket as unknown as new (url: string, init?: { headers?: Record<string, string> }) => WebSocket;

function signedIn(bearer: string) {
  return class extends NodeWebSocket {
    constructor(address: string) {
      super(address, { headers: { authorization: bearer } });
    }
  };
}

/** Next event of `type` on the socket (listeners survive reconnects). */
function next(socket: ReconnectingWebSocket, type: WebSocketEventType): Promise<unknown> {
  return new Promise((resolve) => {
    const listener = (event: unknown): void => {
      socket.removeEventListener(type, listener);
      resolve(event);
    };
    socket.addEventListener(type, listener);
  });
}

async function nextMessage(socket: ReconnectingWebSocket): Promise<ChatEvent> {
  const message = (await next(socket, 'message')) as { data: unknown };
  return JSON.parse(String(message.data)) as ChatEvent;
}

describe('WebSocket', () => {
  it('delivers messages and reconnects after the server closes the socket', async () => {
    const socket = createWebSocket(url, { WebSocket: signedIn(BEARERS.ana), reconnect: { baseDelayMs: 10 } });
    await next(socket, 'open');

    const echoed = nextMessage(socket);
    socket.send('hello from ana');
    expect(await echoed).toEqual({ id: 1, from: 'ana', text: 'hello from ana' });

    const reopened = next(socket, 'open');
    hub.disconnectAll();
    await reopened;
    const live = nextMessage(socket);
    hub.publish('bia', 'after the reconnect');
    expect((await live).text).toBe('after the reconnect');
    socket.close();
  });

  it('refuses the upgrade with 401 without a principal', async () => {
    // `node:http` shows the status of the refused handshake (the browser API only reports an error).
    const request = httpRequest(url.replace('ws:', 'http:'), {
      headers: { connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': 'dGhlIHNhbXBsZSBub25jZQ==' },
    });
    request.end();
    const [response] = (await once(request, 'response')) as [IncomingMessage];
    expect(response.statusCode).toBe(401);
    response.resume();

    // The client sees a failed handshake. On Node 24 it then moves to CLOSED; the Node 22 client fires `error`
    // but stays CONNECTING and never fires `close`, so the check is only that the socket never opens.
    const socket = new NodeWebSocket(url);
    let opened = false;
    socket.addEventListener('open', () => (opened = true));
    await new Promise((resolve) => socket.addEventListener('error', resolve, { once: true }));
    expect(opened).toBe(false);
    expect(socket.readyState).not.toBe(socket.OPEN);
    socket.close();
  });
});
