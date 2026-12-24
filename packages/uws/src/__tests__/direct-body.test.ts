import { connect } from 'node:net';
import type { Socket } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';
import { serveUws } from '../uws.js';
import type { UwsApp, UwsServer } from '../uws.js';

const NOTE = '{"title":"hi"}';
const note: StandardSchemaV1<unknown, { title: string }> = {
  '~standard': {
    version: 1,
    vendor: 'test',
    validate: (value) =>
      typeof (value as { title?: unknown } | null)?.title === 'string' ? { value: value as { title: string } } : { issues: [{ message: 'title' }] },
  },
};

// Guards for a stuck test, not waits.
vi.setConfig({ testTimeout: 30_000 });
const GUARD = { timeout: 10_000, interval: 5 };

const servers: UwsServer[] = [];
afterEach(() => {
  vi.unstubAllGlobals();
  for (const server of servers.splice(0)) server.close();
});

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function open(app: UwsApp, bodyLimit = 1024 * 1024): Socket {
  const server = serveUws(app, { bodyLimit });
  servers.push(server);
  return connect(server.port, '127.0.0.1');
}

async function answer(socket: Socket): Promise<string> {
  let text = '';
  for await (const chunk of socket) text += String(chunk);
  return text;
}

const head = (length: number, type = 'application/json'): string =>
  `POST /notes HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\nContent-Type: ${type}\r\nContent-Length: ${length}\r\n\r\n`;

/** An app that gets the driver's `NodeRequest` without the engine in between. */
const rawApp = (fetch: (request: Request) => Promise<Response>): UwsApp => Object.assign({ fetch }, { [Symbol.for('tupik.acceptsRequestLike')]: true });

const code = (read: Promise<unknown>): Promise<unknown> => read.then(() => 'read', (error: unknown) => (error as { code?: string }).code);

describe('request body read straight from uWebSockets.js', () => {
  it('answers a validated JSON POST without a web stream', async () => {
    const app = createApp().register(
      createModule().access('public').post('/notes', { schema: { body: note }, handler: (ctx) => ctx.json(ctx.body) }),
    );
    let streams = 0;
    vi.stubGlobal('ReadableStream', new Proxy(ReadableStream, { construct: (target, args) => ((streams += 1), Reflect.construct(target, args)) }));
    const socket = open(app);
    socket.write(head(NOTE.length) + NOTE);
    expect(await answer(socket)).toContain(NOTE);
    expect(streams).toBe(0);
  });

  it.each(['text', 'stream'] as const)('keeps every chunk that arrives before a late %s read, in order', async (how) => {
    const body = Array.from({ length: 400_000 }, (_, index) => String(index)).join(',');
    const socket = open(
      rawApp(async (request) => {
        await delay(50);
        return new Response(await (how === 'text' ? request.text() : new Response(request.body).text()));
      }),
      Number.POSITIVE_INFINITY,
    );
    socket.write(head(body.length, 'text/plain') + body);
    const text = await answer(socket);
    // Chunked or not, every byte is there.
    expect(text.replace(/\r\n[0-9a-f]+\r\n/gi, '')).toContain(body.slice(-1000));
    expect(text.length).toBeGreaterThan(body.length);
  });

  it('fails a read that starts after the client left, and one in progress', async () => {
    const codes: unknown[] = [];
    const started = vi.fn();
    let finished = false;
    const app = rawApp(async (request) => {
      const early = request.headers.get('x-read') === 'early';
      // The read (early) or the abort listener (late) is in place before the client can see this call.
      started();
      if (!early) {
        await new Promise<void>((done) => request.signal.addEventListener('abort', () => done()));
        await delay(10);
      }
      codes.push(await code(request.text()), await code(new Response(request.body).text()));
      finished = codes.length === 4;
      return new Response('late');
    });
    for (const mode of ['early', 'late']) {
      const socket = open(app);
      socket.write(`POST / HTTP/1.1\r\nHost: localhost\r\nX-Read: ${mode}\r\nContent-Length: 100\r\n\r\nstart`);
      await vi.waitFor(() => expect(started).toHaveBeenCalled(), GUARD);
      started.mockClear();
      socket.destroy();
    }
    await vi.waitFor(() => expect(finished).toBe(true), GUARD);
    expect(new Set(codes)).toEqual(new Set(['CLIENT_DISCONNECTED']));
  });

  it('is locked during the read, and closed after one that passed the limit of the reader', async () => {
    const seen: unknown[] = [];
    const socket = open(
      rawApp(async (request) => {
        const once = request as unknown as Record<symbol, (limit: number) => Promise<Uint8Array | null>>;
        seen.push(await once[Symbol.for('tupik.readBodyOnce')]?.(4), await request.text());
        return new Response('refused', { status: 413 });
      }),
    );
    socket.write(head(NOTE.length) + NOTE);
    expect(await answer(socket)).toContain('413');
    const second = open(
      rawApp(async (request) => {
        const reading = request.text();
        seen.push(request.body?.locked);
        return new Response(await reading);
      }),
    );
    second.write(head(NOTE.length) + NOTE);
    expect(await answer(second)).toContain(NOTE);
    expect(seen).toEqual([null, '', true]);
  });

  it('answers 413 when a chunked body passes the limit during the read', async () => {
    const app = createApp().register(createModule().access('public').post('/notes', { schema: { body: note }, handler: (ctx) => ctx.json(ctx.body) }));
    const socket = open(app, 16);
    socket.write('POST /notes HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\nTransfer-Encoding: chunked\r\n\r\n8\r\n{"title"\r\n');
    await delay(20);
    socket.write('10\r\n:"0123456789abcd\r\n0\r\n\r\n');
    expect(await answer(socket)).toContain('413 Payload Too Large');
  });
});
