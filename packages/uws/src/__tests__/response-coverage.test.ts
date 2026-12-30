import { describe, expect, it, vi } from 'vitest';
import type { HttpResponse } from 'uWebSockets.js';
import { discard, Exchange, writeResponse } from '../response.js';

/** Minimal transport double for the response writer: records status, headers and body calls. */
class FakeHttpResponse {
  status = '';
  readonly headers: [string, string][] = [];
  readonly writes: unknown[] = [];
  readonly ended: { body: unknown; close: boolean | undefined }[] = [];
  readonly endWithoutBodyCalls: (readonly [number | undefined, boolean | undefined])[] = [];
  began = 0;
  corked = 0;
  closed = false;
  writeResults: boolean[] = [];
  onWritableCallback: (() => boolean) | undefined;

  cork(callback: () => void): void {
    this.corked += 1;
    callback();
  }
  writeStatus(status: string): this {
    this.status = status;
    return this;
  }
  writeHeader(key: string, value: string): this {
    this.headers.push([key, value]);
    return this;
  }
  end(body?: unknown, close?: boolean): this {
    this.ended.push({ body, close });
    return this;
  }
  endWithoutBody(length?: number, close?: boolean): this {
    this.endWithoutBodyCalls.push([length, close]);
    return this;
  }
  beginWrite(): this {
    this.began += 1;
    return this;
  }
  write(chunk: unknown): boolean {
    this.writes.push(chunk);
    return this.writeResults.shift() ?? true;
  }
  onWritable(callback: () => boolean): this {
    this.onWritableCallback = callback;
    return this;
  }
  close(): void {
    this.closed = true;
  }
}

function exchangeFor(fake: FakeHttpResponse, forceClose = false): Exchange {
  return new Exchange(fake as unknown as HttpResponse, forceClose);
}

const enc = (text: string): Uint8Array => new TextEncoder().encode(text);

function lightResponse(status: number, body: string): Response {
  const response = new Response(body);
  Object.defineProperty(response, Symbol.for('tupik.lightResponse'), {
    value: { status, body, contentType: 'text/plain; charset=utf-8' },
  });
  return response;
}

describe('Exchange state guards', () => {
  it('tracks abort callbacks, signals and connection-close policy', () => {
    const fake = new FakeHttpResponse();
    const exchange = exchangeFor(fake);
    expect(exchange.closeConnection).toBe(false);
    exchange.closeWhen = () => true;
    expect(exchange.closeConnection).toBe(true);
    const callbacks: string[] = [];
    exchange.onAbort(() => callbacks.push('first'));
    const signal = exchange.signal();
    expect(signal.aborted).toBe(false);
    exchange.abort();
    expect(callbacks).toEqual(['first']);
    expect(signal.aborted).toBe(true);
    exchange.onAbort(() => callbacks.push('late'));
    expect(callbacks).toEqual(['first', 'late']);
    exchange.write(() => callbacks.push('write'));
    expect(callbacks).toEqual(['first', 'late']);
    exchange.close();
    expect(fake.closed).toBe(false);
  });

  it('aborts a signal created after the abort and closes a fresh exchange once', () => {
    const fake = new FakeHttpResponse();
    const aborted = exchangeFor(fake);
    aborted.abort();
    expect(aborted.signal().aborted).toBe(true);
    aborted.close();
    expect(fake.closed).toBe(false);

    const freshFake = new FakeHttpResponse();
    const fresh = exchangeFor(freshFake);
    fresh.close();
    expect(fresh.done).toBe(true);
    expect(freshFake.closed).toBe(true);
    fresh.write(() => {
      throw new Error('write after close must not run');
    });
    fresh.close();
    const forced = exchangeFor(new FakeHttpResponse(), true);
    expect(forced.closeConnection).toBe(true);
  });
});

describe('discard()', () => {
  it('cancels a streamed body and skips a light response', async () => {
    let cancelled = false;
    const response = new Response(
      new ReadableStream<Uint8Array>({
        start() {
          // Nothing is produced: only cancelling the body matters.
        },
        cancel() {
          cancelled = true;
        },
      }),
    );
    discard(response);
    await vi.waitFor(() => expect(cancelled).toBe(true));
    expect(() => discard(lightResponse(200, 'x'))).not.toThrow();

    const rejecting = new Response(
      new ReadableStream<Uint8Array>({
        start() {
          // Nothing is produced: only the rejecting cancel matters.
        },
        cancel() {
          return Promise.reject(new Error('cancel failed'));
        },
      }),
    );
    expect(() => discard(rejecting)).not.toThrow();
    await new Promise((resolve) => setImmediate(resolve));
  });
});

describe('writeResponse()', () => {
  it('writes a light response with an explicit head length', async () => {
    const fake = new FakeHttpResponse();
    await writeResponse(exchangeFor(fake), lightResponse(200, 'hi'), true);
    expect(fake.status).toBe('200 OK');
    expect(fake.endWithoutBodyCalls).toEqual([[2, false]]);
    expect(fake.headers).toEqual([['content-type', 'text/plain; charset=utf-8']]);
  });

  it('keeps a custom statusText and an empty reason for an unknown status', async () => {
    const custom = new FakeHttpResponse();
    await writeResponse(exchangeFor(custom), new Response('x', { status: 418, statusText: 'Teapot' }), false);
    expect(custom.status).toBe('418 Teapot');

    const unknown = new FakeHttpResponse();
    await writeResponse(exchangeFor(unknown), new Response('x', { status: 599 }), false);
    expect(unknown.status).toBe('599 ');
  });

  it('handles HEAD with and without a declared content-length, no-body statuses and null bodies', async () => {
    const declared = new FakeHttpResponse();
    await writeResponse(exchangeFor(declared), new Response('abcd', { headers: { 'content-length': '4' } }), true);
    expect(declared.endWithoutBodyCalls).toEqual([[4, false]]);

    const headOnly = new FakeHttpResponse();
    await writeResponse(exchangeFor(headOnly), new Response('abcd'), true);
    expect(headOnly.endWithoutBodyCalls).toEqual([[0, false]]);

    const noContent = new FakeHttpResponse();
    await writeResponse(exchangeFor(noContent), new Response(null, { status: 204 }), false);
    expect(noContent.endWithoutBodyCalls).toEqual([[0, false]]);

    const empty = new FakeHttpResponse();
    await writeResponse(exchangeFor(empty), new Response(null), false);
    expect(empty.ended).toEqual([{ body: undefined, close: false }]);
  });

  it('uses an exact length for empty and single-chunk streams', async () => {
    const empty = new FakeHttpResponse();
    await writeResponse(
      exchangeFor(empty),
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.close();
          },
        }),
      ),
      false,
    );
    expect(empty.ended).toHaveLength(1);
    expect(empty.ended[0]?.body).toBeUndefined();

    const chunk = enc('only');
    const single = new FakeHttpResponse();
    await writeResponse(
      exchangeFor(single),
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(chunk);
            controller.close();
          },
        }),
      ),
      false,
    );
    expect(single.status).toBe('200 OK');
    expect(Array.from((single.ended[0]?.body as Uint8Array) ?? [])).toEqual(Array.from(chunk));
  });

  it('writes a first chunk that has a following chunk and then streams the rest', async () => {
    const first = enc('one');
    const second = enc('two');
    const fake = new FakeHttpResponse();
    await writeResponse(
      exchangeFor(fake),
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(first);
            controller.enqueue(second);
            controller.close();
          },
        }),
      ),
      false,
    );
    expect(fake.writes).toHaveLength(2);
    expect(Array.from(fake.writes[0] as Uint8Array)).toEqual(Array.from(first));
    expect(Array.from(fake.writes[1] as Uint8Array)).toEqual(Array.from(second));
    expect(fake.ended).toHaveLength(1);
  });

  it('waits for onWritable when the socket asks for backpressure', async () => {
    const first = enc('one');
    const second = enc('two');
    const fake = new FakeHttpResponse();
    fake.writeResults = [false, true];
    const stored = fake.onWritable.bind(fake);
    fake.onWritable = (callback) => {
      const result = stored(callback);
      callback();
      return result;
    };
    await writeResponse(
      exchangeFor(fake),
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(first);
            controller.enqueue(second);
            controller.close();
          },
        }),
      ),
      false,
    );
    expect(fake.writes).toHaveLength(2);
    expect(fake.ended).toHaveLength(1);
  });

  it('stops the loop when the client leaves during the first chunk write', async () => {
    const fake = new FakeHttpResponse();
    const exchange = exchangeFor(fake);
    const originalWrite = fake.write.bind(fake);
    fake.write = (chunk: unknown): boolean => {
      const result = originalWrite(chunk);
      exchange.abort();
      return result;
    };
    await writeResponse(
      exchange,
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(enc('one'));
            controller.enqueue(enc('two'));
            controller.close();
          },
        }),
      ),
      false,
    );
    expect(fake.ended).toHaveLength(0);
  });

  it('stops without ending the response when the client leaves while waiting for onWritable', async () => {
    const fake = new FakeHttpResponse();
    fake.writeResults = [false];
    const exchange = exchangeFor(fake);
    const running = writeResponse(
      exchange,
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(enc('one'));
            controller.enqueue(enc('two'));
            controller.close();
          },
        }),
      ),
      false,
    );
    await vi.waitFor(() => expect(fake.onWritableCallback).toBeDefined());
    exchange.abort();
    await running;
    expect(fake.ended).toHaveLength(0);
  });
});
