import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createModule } from '../module.js';

function countingSource(chunks: Uint8Array[]): { stream: ReadableStream<Uint8Array>; cancelled: () => boolean } {
  let cancelled = false;
  let index = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      const chunk = chunks[index];
      index += 1;
      if (chunk === undefined) controller.close();
      else controller.enqueue(chunk);
    },
    cancel() {
      cancelled = true;
    },
  });
  return { stream, cancelled: () => cancelled };
}

function streamingPost(stream: ReadableStream<Uint8Array>): Request {
  return new Request('http://localhost/echo', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: stream,
    // Required by Node's fetch for streaming bodies.
    duplex: 'half',
  } as RequestInit);
}

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

describe('M2 — a 413 body cancels the original request stream', () => {
  it('cancels the source stream when the body exceeds bodyLimit', async () => {
    const chunk = new TextEncoder().encode('"' + 'x'.repeat(30) + '"');
    const source = countingSource([chunk, chunk, chunk, chunk]);
    const app = createApp({ bodyLimit: 40 }).register(
      createModule().access('public').post('/echo', { handler: (ctx) => ({ body: ctx.body }) }),
    );

    const response = await app.fetch(streamingPost(source.stream));

    expect(response.status).toBe(413);
    await tick();
    expect(source.cancelled()).toBe(true);
  });

  it('cancels the source when content-length is declared above bodyLimit', async () => {
    const source = countingSource([new TextEncoder().encode('{}')]);
    const request = new Request('http://localhost/echo', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': '1000' },
      body: source.stream,
      duplex: 'half',
    } as RequestInit);
    const app = createApp({ bodyLimit: 10 }).register(
      createModule().access('public').post('/echo', { handler: () => 'ok' }),
    );

    const response = await app.fetch(request);

    expect(response.status).toBe(413);
    await tick();
    expect(source.cancelled()).toBe(true);
  });

  it('keeps the original body readable on success', async () => {
    const source = countingSource([new TextEncoder().encode('{"a":1}')]);
    const app = createApp().register(
      createModule().access('public').post('/echo', {
        handler: async (ctx) => ({ parsed: ctx.body, raw: await ctx.req.text() }),
      }),
    );

    const response = await app.fetch(streamingPost(source.stream));

    expect(await response.json()).toEqual({ parsed: { a: 1 }, raw: '{"a":1}' });
    expect(source.cancelled()).toBe(false);
  });
});

describe('M10 — a throwing module onError still reaches the global onError', () => {
  it('falls back to the app onError when the module hook throws', async () => {
    const seen: unknown[] = [];
    const app = createApp()
      .onError((error) => {
        seen.push(error);
        return new Response('global', { status: 503 });
      })
      .register(
        createModule().access('public')
          .onError(() => {
            throw new Error('module hook failed');
          })
          .get('/boom', {
            handler: () => {
              throw new Error('handler failed');
            },
          }),
      );

    const response = await app.fetch(new Request('http://localhost/boom'));

    expect(response.status).toBe(503);
    expect(await response.text()).toBe('global');
    expect(seen).toHaveLength(1);
    expect((seen[0] as Error).message).toBe('handler failed');
  });

  it('answers 500 when both hooks throw', async () => {
    const app = createApp()
      .onError(() => {
        throw new Error('global hook failed');
      })
      .register(
        createModule().access('public')
          .onError(() => {
            throw new Error('module hook failed');
          })
          .get('/boom', {
            handler: () => {
              throw new Error('handler failed');
            },
          }),
      );

    const response = await app.fetch(new Request('http://localhost/boom'));

    expect(response.status).toBe(500);
  });
});
