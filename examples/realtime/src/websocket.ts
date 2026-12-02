import { STATUS_CODES } from 'node:http';
import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { toWebRequest } from '@tupik/node';
import { WebSocketServer } from 'ws';
import { MessageText } from './app.js';
import type { Hub } from './hub.js';

interface GateApp {
  fetch(request: Request): Promise<Response>;
}

function refuse(socket: Duplex, status: number): void {
  socket.end(`HTTP/1.1 ${status} ${STATUS_CODES[status] ?? ''}\r\nconnection: close\r\ncontent-length: 0\r\n\r\n`);
}

/**
 * WebSocket on the Node server of `serve(app)`. `@tupik/node` does not upgrade
 * connections itself, so `ws` does it after the app's `GET /ws` route said yes:
 * the upgrade request carries the same headers (bearer or session cookie) as any request.
 */
export function attachWebSockets(server: Server, app: GateApp, hub: Hub): WebSocketServer {
  const sockets = new WebSocketServer({ noServer: true });

  async function upgrade(req: IncomingMessage, socket: Duplex, head: Buffer): Promise<void> {
    if (new URL(req.url ?? '/', 'http://localhost').pathname !== '/ws') return refuse(socket, 404);
    const gate = await app.fetch(await toWebRequest(req));
    if (!gate.ok) return refuse(socket, gate.status);
    const { userId } = (await gate.json()) as { userId: string };
    sockets.handleUpgrade(req, socket, head, (ws) => {
      const unsubscribe = hub.subscribe((event) => ws.send(JSON.stringify(event)), () => ws.close(1012, 'restarting'));
      ws.on('message', (data) => {
        const text = MessageText.safeParse(String(data));
        if (text.success) hub.publish(userId, text.data);
      });
      ws.on('close', unsubscribe);
    });
  }

  server.on('upgrade', (req, socket, head) => {
    upgrade(req, socket, head).catch(() => refuse(socket, 500));
  });
  return sockets;
}
