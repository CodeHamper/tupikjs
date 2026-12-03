import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';
import { NodeRequest } from '../fast-path.js';

const READ_BODY_ONCE = Symbol.for('tupik.readBodyOnce');
const BODY = '{"title":"hi","n":1}';

const note: StandardSchemaV1<unknown, { title: string }> = {
  '~standard': {
    version: 1,
    vendor: 'test',
    validate: (value) =>
      typeof (value as { title?: unknown } | null)?.title === 'string' ? { value: value as { title: string } } : { issues: [{ message: 'title' }] },
  },
};

function streamOf(...parts: string[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const part of parts) controller.enqueue(new TextEncoder().encode(part));
      controller.close();
    },
  });
}

function request(body: ReadableStream<Uint8Array>): NodeRequest {
  return new NodeRequest('POST', 'http://x.example/notes', { 'content-type': 'application/json' }, body);
}

describe('NodeRequest read once (engine hook)', () => {
  it('serves text, json, bytes, the body stream and clone from the bytes the engine read', async () => {
    const read = async () => {
      const req = request(streamOf('{"title":', '"hi","n":1}'));
      const reader = req as unknown as Record<symbol, (limit: number) => Promise<Uint8Array | null>>;
      expect(new TextDecoder().decode((await reader[READ_BODY_ONCE]!(1024))!)).toBe(BODY);
      return req;
    };
    expect(await (await read()).text()).toBe(BODY);
    expect(await (await read()).json()).toEqual({ title: 'hi', n: 1 });
    expect((await (await read()).bytes()).byteLength).toBe(BODY.length);
    expect(await new Response((await read()).body).text()).toBe(BODY);
    const original = await read();
    const copy = original.clone();
    expect([await copy.text(), await original.text()]).toEqual([BODY, BODY]);
    expect(await (await read()).toRequest().text()).toBe(BODY);
    const once = await read();
    await once.text();
    await expect(once.text()).rejects.toThrow(TypeError);
  });

  it('answers null above the limit', async () => {
    const req = request(streamOf('x'.repeat(40)));
    const reader = req as unknown as Record<symbol, (limit: number) => Promise<Uint8Array | null>>;
    expect(await reader[READ_BODY_ONCE]!(16)).toBeNull();
  });

  it('is what the engine uses: the handler can still read the raw body, and 413 above the app limit', async () => {
    const app = createApp({ bodyLimit: 64 }).register(
      createModule()
        .access('public')
        .post('/notes', { schema: { body: note }, handler: async (ctx) => ({ parsed: ctx.body, raw: await ctx.req.text() }) }),
    );
    const ok = await app.fetch(request(streamOf('{"title":', '"hi","n":1}')));
    expect(await ok.json()).toEqual({ parsed: { title: 'hi', n: 1 }, raw: BODY });
    const big = await app.fetch(request(streamOf('{"title":"' + 'x'.repeat(100) + '"}')));
    expect(big.status).toBe(413);
  });
});
