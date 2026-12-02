import { describe, expect, it } from 'vitest';
import type { StandardSchemaV1 } from '../types.js';
import { createApp } from '../app.js';
import { createModule } from '../module.js';

/** Accepts `{ title: string }`. */
const note: StandardSchemaV1<unknown, { title: string }> = {
  '~standard': {
    version: 1,
    vendor: 'test',
    validate: (value) =>
      typeof value === 'object' && value !== null && typeof (value as { title?: unknown }).title === 'string'
        ? { value: value as { title: string } }
        : { issues: [{ message: 'title is required' }] },
  },
};

const BODY = '{"title":"hi","n":1}';

function post(path: string, body: string | ReadableStream<Uint8Array> = BODY, length = true): Request {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (length && typeof body === 'string') headers['content-length'] = String(new TextEncoder().encode(body).byteLength);
  return new Request('https://x.example' + path, {
    method: 'POST',
    headers,
    body,
    ...(typeof body === 'string' ? {} : { duplex: 'half' }),
  } as RequestInit);
}

function chunked(...parts: string[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const part of parts) controller.enqueue(new TextEncoder().encode(part));
      controller.close();
    },
  });
}

describe('native Request body read once and replayed', () => {
  it('keeps ctx.req a readable native Request after the engine read the body', async () => {
    const app = createApp().register(
      createModule()
        .access('public')
        .post('/text', {
          schema: { body: note },
          handler: async (ctx) => {
            const before = ctx.req.bodyUsed;
            const raw = await ctx.req.text();
            const again = await ctx.req.text().then(
              () => 'read twice',
              (error: unknown) => (error as Error).name,
            );
            return { parsed: ctx.body, raw, before, after: ctx.req.bodyUsed, again, native: ctx.req instanceof Request };
          },
        }),
    );
    const response = await app.fetch(post('/text'));
    expect(await response.json()).toEqual({
      parsed: { title: 'hi', n: 1 },
      raw: BODY,
      before: false,
      after: true,
      again: 'TypeError',
      native: true,
    });
  });

  it('serves json, arrayBuffer, bytes, blob, the body stream and clone from the same bytes', async () => {
    const app = createApp().register(
      createModule()
        .access('public')
        .post('/json', { schema: { body: note }, handler: async (ctx) => ({ value: await ctx.req.json() }) })
        .post('/buffer', { schema: { body: note }, handler: async (ctx) => ({ size: (await ctx.req.arrayBuffer()).byteLength }) })
        .post('/blob', {
          schema: { body: note },
          handler: async (ctx) => {
            const blob = await ctx.req.blob();
            return { type: blob.type, text: await blob.text() };
          },
        })
        .post('/stream', { schema: { body: note }, handler: async (ctx) => ({ raw: await new Response(ctx.req.body).text(), used: ctx.req.bodyUsed }) })
        .post('/clone', {
          schema: { body: note },
          handler: async (ctx) => {
            const copy = ctx.req.clone();
            return { copy: await copy.text(), original: await ctx.req.text(), header: copy.headers.get('content-type') };
          },
        }),
    );
    expect(await (await app.fetch(post('/json'))).json()).toEqual({ value: { title: 'hi', n: 1 } });
    expect(await (await app.fetch(post('/buffer'))).json()).toEqual({ size: BODY.length });
    expect(await (await app.fetch(post('/blob'))).json()).toEqual({ type: 'application/json', text: BODY });
    expect(await (await app.fetch(post('/stream'))).json()).toEqual({ raw: BODY, used: true });
    expect(await (await app.fetch(post('/clone'))).json()).toEqual({ copy: BODY, original: BODY, header: 'application/json' });
  });

  it('reads a chunked body (no content-length) chunk by chunk', async () => {
    const app = createApp().register(
      createModule()
        .access('public')
        .post('/text', { schema: { body: note }, handler: async (ctx) => ({ parsed: ctx.body, raw: await ctx.req.text() }) }),
    );
    const response = await app.fetch(post('/text', chunked('{"title":', '"hi","n":1}')));
    expect(await response.json()).toEqual({ parsed: { title: 'hi', n: 1 }, raw: BODY });
  });

  it('answers 413 above the limit, declared or chunked', async () => {
    const app = createApp({ bodyLimit: 16 }).register(
      createModule().access('public').post('/text', { schema: { body: note }, handler: () => ({ ok: true }) }),
    );
    expect((await app.fetch(post('/text'))).status).toBe(413);
    expect((await app.fetch(post('/text', chunked('{"title":"', 'x'.repeat(32), '"}')))).status).toBe(413);
  });

  it('still answers 400 for malformed JSON and 415 for another content type', async () => {
    const app = createApp().register(
      createModule().access('public').post('/text', { schema: { body: note }, handler: () => ({ ok: true }) }),
    );
    expect((await app.fetch(post('/text', '{nope'))).status).toBe(400);
    const form = new Request('https://x.example/text', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: 'hi' });
    expect((await app.fetch(form)).status).toBe(415);
  });

  it('keeps using a branch when an onRequest hook may read the body first', async () => {
    let hookRaw = '';
    const app = createApp()
      .onRequest(async (ctx) => {
        hookRaw = await ctx.req.text();
      })
      .register(createModule().access('public').post('/text', { schema: { body: note }, handler: (ctx) => ({ parsed: ctx.body }) }));
    const response = await app.fetch(post('/text'));
    expect(await response.json()).toEqual({ parsed: { title: 'hi', n: 1 } });
    expect(hookRaw).toBe(BODY);
  });
});
