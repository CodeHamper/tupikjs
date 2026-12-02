import { describe, expect, it } from 'vitest';
import { bodyLimit, getRawBody, getSignal, timeout } from '../index.js';
import { harness, request } from './helpers.js';

const post = (body: BodyInit, headers: Record<string, string> = {}) => request('/', { method: 'POST', body, headers });

describe('bodyLimit', () => {
  it('answers 413 from content-length without reading the body', async () => {
    const { app, calls } = harness(bodyLimit({ maxBytes: 4 }));
    const response = await app.fetch(post('hello world', { 'content-type': 'text/plain' }));
    expect(response.status).toBe(413);
    expect(await response.json()).toMatchObject({ status: 413, code: 'PAYLOAD_TOO_LARGE' });
    expect(calls()).toBe(0);
  });

  it('counts streamed bytes when content-length is absent or lies', async () => {
    const { app } = harness(bodyLimit({ maxBytes: 4 }));
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(3));
        controller.enqueue(new Uint8Array(3));
        controller.close();
      },
    });
    const req = new Request('http://localhost/', { method: 'POST', body: stream, duplex: 'half' } as RequestInit);
    expect((await app.fetch(req)).status).toBe(413);
  });

  it('keeps the body readable by the handler and exposes the raw bytes', async () => {
    const { app } = harness(bodyLimit({ maxBytes: 64 }), async (ctx) => ({
      text: await ctx.req.text(),
      raw: getRawBody(ctx)?.length,
    }));
    const response = await app.fetch(post('payload', { 'content-type': 'text/plain' }));
    expect(await response.json()).toEqual({ text: 'payload', raw: 7 });
  });

  it('ignores bodyless requests and rejects a bad limit', async () => {
    const { app } = harness(bodyLimit({ maxBytes: 0 }));
    expect((await app.fetch(request('/'))).status).toBe(200);
    expect(() => bodyLimit({ maxBytes: -1 })).toThrow(TypeError);
  });
});

describe('timeout', () => {
  it('answers 503 problem and aborts the signal handed to the handler', async () => {
    let signal: AbortSignal | undefined;
    const { app } = harness(timeout({ ms: 10 }), async (ctx) => {
      signal = getSignal(ctx);
      await new Promise((resolve) => setTimeout(resolve, 50));
      return { late: true };
    });
    const response = await app.fetch(request('/'));
    expect(response.status).toBe(503);
    expect(response.headers.get('content-type')).toContain('application/problem+json');
    expect(await response.json()).toMatchObject({ code: 'TIMEOUT', status: 503 });
    expect(signal?.aborted).toBe(true);
  });

  it('can answer 408 instead', async () => {
    const { app } = harness(timeout({ ms: 5, status: 408 }), () => new Promise(() => undefined));
    const response = await app.fetch(request('/'));
    expect(response.status).toBe(408);
    expect(await response.json()).toMatchObject({ code: 'REQUEST_TIMEOUT' });
  });

  it('passes fast responses through and leaves the signal unaborted', async () => {
    let signal: AbortSignal | undefined;
    const { app } = harness(timeout({ ms: 1000 }), (ctx) => {
      signal = getSignal(ctx);
      return { ok: true };
    });
    expect((await app.fetch(request('/'))).status).toBe(200);
    expect(signal?.aborted).toBe(false);
  });

  it('validates options', () => {
    expect(() => timeout({ ms: 0 })).toThrow(TypeError);
    // @ts-expect-error only 408 or 503
    expect(() => timeout({ ms: 10, status: 500 })).toThrow(TypeError);
  });
});
