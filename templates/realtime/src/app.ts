import { createApp, createModule } from '@tupik/core';
import { rateLimit } from '@tupik/middleware';
import { upgradeWebSocket } from '@tupik/node';
import * as s from '@tupik/schema/builders';
import { z } from 'zod';
import { createHub } from './hub.js';
import type { ChatEvent, Hub } from './hub.js';

export interface User {
  id: string;
}

declare module '@tupik/core' {
  interface TupikRegister {
    principal: User;
  }
}

/** Demo sign-in: a fixed bearer token per user. Browsers would send a session cookie instead (it reaches the WebSocket gate too). */
const USERS_BY_BEARER: Readonly<Record<string, User>> = { 'demo-ana': { id: 'ana' }, 'demo-bia': { id: 'bia' } };

export function userOf(request: Request): User | null {
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '');
  return token === undefined ? null : (USERS_BY_BEARER[token] ?? null);
}

// Zod for the message text and the body that holds it: `trim()` changes the value, and the builders never transform.
export const MessageText = z.string().trim().min(1).max(500);

const encoder = new TextEncoder();
const sseFrame = (event: ChatEvent): Uint8Array => encoder.encode(`id: ${event.id}\nevent: message\ndata: ${JSON.stringify(event)}\n\n`);

export interface RealtimeOptions {
  hub?: Hub;
  /** Reconnect delay the SSE client is told to use (`retry:`). Default 3000 ms. */
  retryMs?: number;
}

export function createRealtimeApp(options: RealtimeOptions = {}) {
  const hub = options.hub ?? createHub();
  const retryMs = options.retryMs ?? 3000;

  const realtime = createModule('', { access: 'authenticated' })
    // Server-Sent Events: replays what the client missed (`Last-Event-ID`), then streams live events.
    .get('/events', {
      schema: { headers: s.object({ 'last-event-id': s.number({ coerce: true, int: true, min: 0, max: Number.MAX_SAFE_INTEGER }).default(0) }) },
      handler: (ctx) => {
        let unsubscribe = (): void => {};
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(encoder.encode(`retry: ${retryMs}\n\n`));
            for (const event of hub.since(ctx.headers['last-event-id'])) controller.enqueue(sseFrame(event));
            unsubscribe = hub.subscribe((event) => controller.enqueue(sseFrame(event)), () => controller.close());
          },
          cancel: () => unsubscribe(),
        });
        return ctx.header('content-type', 'text/event-stream').header('cache-control', 'no-store').stream(stream);
      },
    })
    // WebSocket: the upgrade request runs this route like any other (rate limit, `access`), so an
    // anonymous client gets its 401 before the handshake. `@tupik/node` switches protocols afterwards.
    .get('/ws', {
      handler: (ctx) => {
        const userId = ctx.principal.id;
        let unsubscribe = (): void => {};
        return upgradeWebSocket(ctx, {
          open: (ws) => {
            unsubscribe = hub.subscribe((event) => ws.send(JSON.stringify(event)), () => ws.close(1012, 'restarting'));
          },
          message: (_ws, data) => {
            const text = MessageText.safeParse(String(data));
            if (text.success) hub.publish(userId, text.data);
          },
          close: () => unsubscribe(),
        }, { maxPayload: 4096 });
      },
    })
    .post('/messages', {
      schema: { body: z.object({ text: MessageText }) },
      handler: (ctx) => ctx.status(201).json(hub.publish(ctx.principal.id, ctx.body.text)),
    });

  const app = createApp({ authenticate: (ctx) => userOf(ctx.req) })
    // `getPrincipal()` runs `authenticate` once per request, so the limiter can key on the user before `access`.
    .use(rateLimit({ windowMs: 60_000, limit: 120, keyGenerator: async (ctx) => (await ctx.getPrincipal())?.id }))
    .register(realtime);
  return { app, hub };
}

export const { app } = createRealtimeApp();
export default app;
