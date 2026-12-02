import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { createWebSocket } from '@tupik/client';
import type { ReconnectingWebSocket, WebSocketEventType } from '@tupik/client';
import { serve } from '@tupik/node';
import { afterAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import type { ChatEvent } from '../src/hub.js';
import { attachWebSockets } from '../src/websocket.js';
import { BEARERS, realtime } from './support.js';

const { app, hub } = realtime();
const server = serve(app, { port: 0 });
attachWebSockets(server, app, hub);
await once(server, 'listening');
const url = `ws://127.0.0.1:${(server.address() as AddressInfo).port}/ws`;

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

/** Node's built-in WebSocket cannot send headers; `ws` can, like a mobile or server client. */
function signedIn(bearer: string) {
  return class extends WebSocket {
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

  it('refuses the upgrade without a principal', async () => {
    const [error] = (await once(new WebSocket(url), 'error')) as [Error];
    expect(error.message).toContain('401');
  });
});
