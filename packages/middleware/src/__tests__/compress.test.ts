import { describe, expect, it } from 'vitest';
import { compress } from '../compress.js';
import { harness, request } from './helpers.js';

const BIG = { items: Array.from({ length: 200 }, (_, index) => ({ id: index, name: 'item-' + index })) };
const BIG_TEXT = JSON.stringify(BIG);

async function decompress(response: Response, format: 'gzip' | 'deflate'): Promise<string> {
  const body = response.body;
  if (body === null) throw new Error('missing body');
  const stream = body.pipeThrough(new DecompressionStream(format));
  return new Response(stream).text();
}

function accepting(encoding: string, init: RequestInit = {}): Request {
  return request('/', { ...init, headers: { 'accept-encoding': encoding } });
}

describe('compress', () => {
  it('gzips a large JSON response and preserves status and headers', async () => {
    const { app, calls } = harness(compress(), (ctx) => ctx.status(201).header('x-custom', '1').json(BIG));
    const response = await app.fetch(accepting('gzip, deflate, br'));

    expect(calls()).toBe(1);
    expect(response.status).toBe(201);
    expect(response.headers.get('content-encoding')).toBe('gzip');
    expect(response.headers.get('vary')).toBe('accept-encoding');
    expect(response.headers.get('x-custom')).toBe('1');
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(response.headers.has('content-length')).toBe(false);
    await expect(decompress(response, 'gzip')).resolves.toBe(BIG_TEXT);
  });

  it('uses deflate when it is the only accepted supported encoding', async () => {
    const { app } = harness(compress(), () => BIG);
    const response = await app.fetch(accepting('deflate'));

    expect(response.headers.get('content-encoding')).toBe('deflate');
    await expect(decompress(response, 'deflate')).resolves.toBe(BIG_TEXT);
  });

  it('honours the configured preference order and q=0', async () => {
    const { app } = harness(compress({ encodings: ['deflate', 'gzip'] }), () => BIG);
    expect((await app.fetch(accepting('gzip, deflate'))).headers.get('content-encoding')).toBe('deflate');
    expect((await app.fetch(accepting('gzip, deflate;q=0'))).headers.get('content-encoding')).toBe('gzip');
    expect((await app.fetch(accepting('*'))).headers.get('content-encoding')).toBe('deflate');
    expect((await app.fetch(accepting('*, deflate;q=0'))).headers.get('content-encoding')).toBe('gzip');
  });

  it('compresses using content-length for a non-textual body', async () => {
    const bytes = new Uint8Array(4096).fill(7);
    const { app } = harness(compress(), () =>
      new Response(bytes, { headers: { 'content-type': 'application/octet-stream', 'content-length': '4096' } }),
    );
    const response = await app.fetch(accepting('gzip'));

    expect(response.headers.get('content-encoding')).toBe('gzip');
    expect(response.headers.has('content-length')).toBe(false);
    const out = new Uint8Array(await new Response(response.body?.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    expect(out).toEqual(bytes);
  });

  it('weakens a strong ETag when compressing', async () => {
    const { app } = harness(compress(), () => new Response(BIG_TEXT, { headers: { etag: '"abc"', 'content-type': 'text/plain' } }));
    const response = await app.fetch(accepting('gzip'));
    expect(response.headers.get('etag')).toBe('W/"abc"');
  });

  it('returns the original response for bodies whose content-length is below the threshold', async () => {
    const original = new Response('tiny', { headers: { 'content-type': 'text/plain', 'content-length': '4' } });
    const { app } = harness(compress(), () => original);
    const response = await app.fetch(accepting('gzip'));

    expect(response).toBe(original);
    expect(response.headers.has('content-encoding')).toBe(false);
    await expect(response.text()).resolves.toBe('tiny');
  });

  it('respects a custom threshold against content-length', async () => {
    const hello = (): Response => new Response('hello', { headers: { 'content-type': 'text/plain', 'content-length': '5' } });
    const response = await harness(compress({ threshold: 2 }), hello).app.fetch(accepting('gzip'));
    expect(response.headers.get('content-encoding')).toBe('gzip');
    await expect(decompress(response, 'gzip')).resolves.toBe('hello');
    const skipped = await harness(compress({ threshold: 10 }), hello).app.fetch(accepting('gzip'));
    expect(skipped.headers.has('content-encoding')).toBe(false);
  });

  it('skips responses rejected by filter(ctx, res) and compresses the rest', async () => {
    const seen: string[] = [];
    const middleware = compress({
      filter: (ctx, res) => {
        seen.push(ctx.req.method + ' ' + String(res.status));
        return ctx.req.headers.get('x-secret-page') === null;
      },
    });
    const { app } = harness(middleware, () => BIG);
    const secret = await app.fetch(request('/', { headers: { 'accept-encoding': 'gzip', 'x-secret-page': '1' } }));
    expect(secret.headers.has('content-encoding')).toBe(false);
    await expect(secret.json()).resolves.toEqual(BIG);
    const normal = await app.fetch(accepting('gzip'));
    expect(normal.headers.get('content-encoding')).toBe('gzip');
    expect(seen).toEqual(['GET 200', 'GET 200']);
  });

  it('does not compress without accept-encoding or with unsupported encodings', async () => {
    const { app } = harness(compress(), () => BIG);
    const none = await app.fetch(request('/'));
    expect(none.headers.has('content-encoding')).toBe(false);
    await expect(none.json()).resolves.toEqual(BIG);

    const brOnly = await app.fetch(accepting('br, identity'));
    expect(brOnly.headers.has('content-encoding')).toBe(false);
  });

  it('never compresses 204/304, encoded, event-stream, no-transform or HEAD responses', async () => {
    const cases: Array<() => Response> = [
      () => new Response(null, { status: 204 }),
      () => new Response(null, { status: 304 }),
      () => new Response(BIG_TEXT, { headers: { 'content-encoding': 'br' } }),
      () => new Response(BIG_TEXT, { headers: { 'content-type': 'text/event-stream' } }),
      () => new Response(BIG_TEXT, { headers: { 'content-type': 'text/plain', 'cache-control': 'no-transform' } }),
    ];
    for (const make of cases) {
      const original = make();
      const { app } = harness(compress(), () => original);
      const response = await app.fetch(accepting('gzip'));
      expect(response).toBe(original);
    }

    const { app } = harness(compress(), () => BIG);
    const head = await app.fetch(request('/', { method: 'HEAD', headers: { 'accept-encoding': 'gzip' } }));
    expect(head.headers.has('content-encoding')).toBe(false);
  });

  it('compresses an unknown-length textual stream without reading it first', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let pulled = 0;
    const stream = new ReadableStream<Uint8Array>({
      async pull(controller) {
        await gate;
        pulled += 1;
        controller.enqueue(new TextEncoder().encode('tick '));
        if (pulled === 3) controller.close();
      },
    });
    const { app } = harness(compress({ threshold: 1024 }), () => new Response(stream, { headers: { 'content-type': 'text/plain' } }));
    // Returns while the source is still blocked: nothing was buffered or awaited.
    const response = await app.fetch(accepting('gzip'));
    expect(pulled).toBe(0);
    expect(response.headers.get('content-encoding')).toBe('gzip');
    release();
    await expect(decompress(response, 'gzip')).resolves.toBe('tick tick tick ');
  });

  it('leaves a streamed body of unknown length untouched', async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(4096));
        controller.close();
      },
    });
    const original = new Response(stream, { headers: { 'content-type': 'application/octet-stream' } });
    const { app } = harness(compress(), () => original);
    expect(await app.fetch(accepting('gzip'))).toBe(original);
  });

  it('does not gzip an already-compressed image even when content-length is above the threshold', async () => {
    const png = new Uint8Array(4096).fill(9);
    const { app } = harness(compress(), () =>
      new Response(png, { headers: { 'content-type': 'image/png', 'content-length': '4096' } }),
    );
    const response = await app.fetch(accepting('gzip'));

    expect(response.headers.has('content-encoding')).toBe(false);
    expect(response.headers.get('content-length')).toBe('4096');
  });

  it('does not gzip video or audio with a declared content-length', async () => {
    for (const type of ['video/mp4', 'audio/mpeg', 'font/woff2', 'application/zip']) {
      const { app } = harness(compress(), () =>
        new Response(new Uint8Array(4096), { headers: { 'content-type': type, 'content-length': '4096' } }),
      );
      expect((await app.fetch(accepting('gzip'))).headers.has('content-encoding'), type).toBe(false);
    }
  });
});
