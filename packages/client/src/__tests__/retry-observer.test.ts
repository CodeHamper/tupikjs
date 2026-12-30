import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { createClient } from '../index.js';
import type { RetryInfo, RetryOptions } from '../index.js';

type Responder = (attempt: number) => Response | Promise<Response>;

function counting(respond: Responder): { fetch: typeof fetch; calls: () => number } {
  let calls = 0;
  const impl = async (): Promise<Response> => {
    calls += 1;
    return respond(calls);
  };
  return { fetch: impl as typeof fetch, calls: () => calls };
}

function observer(): { seen: RetryInfo[]; onRetry: (info: RetryInfo) => void } {
  const seen: RetryInfo[] = [];
  return { seen, onRetry: (info) => { seen.push(info); } };
}

describe('@tupik/client — retry observer (onRetry)', () => {
  it('reports each scheduled status retry with its attempt, delay and status', async () => {
    const r = counting((n) => new Response(null, { status: n < 3 ? 503 : 200 }));
    const o = observer();
    const retry: RetryOptions = { attempts: 3, baseDelayMs: 1, maxDelayMs: 10, onRetry: o.onRetry };
    const result = await createClient({ baseUrl: 'http://h', fetch: r.fetch, retry }).get('/x');
    expect(result.ok).toBe(true);
    expect(r.calls()).toBe(3);
    expect(o.seen).toEqual([
      { attempt: 1, delayMs: 1, status: 503 },
      { attempt: 2, delayMs: 2, status: 503 },
    ]);
    expect(o.seen.every((info) => !('error' in info))).toBe(true);
  });

  it('reports the Retry-After delay when the server sends one', async () => {
    const r = counting((n) => (n === 1 ? new Response(null, { status: 429, headers: { 'retry-after': '0' } }) : new Response('ok')));
    const o = observer();
    await createClient({ baseUrl: 'http://h', fetch: r.fetch }).get('/x', { retry: { attempts: 1, baseDelayMs: 1, onRetry: o.onRetry } });
    expect(o.seen).toEqual([{ attempt: 1, delayMs: 0, status: 429 }]);
  });

  it('reports network-error retries with the caught error and no status', async () => {
    const boom = new TypeError('socket hang up');
    const r = counting((n) => {
      if (n === 1) throw boom;
      return new Response('ok');
    });
    const o = observer();
    const result = await createClient({ baseUrl: 'http://h', fetch: r.fetch }).get('/x', { retry: { attempts: 2, baseDelayMs: 1, onRetry: o.onRetry } });
    expect(result.ok).toBe(true);
    expect(o.seen).toHaveLength(1);
    expect(o.seen[0]).toEqual({ attempt: 1, delayMs: 1, error: boom });
    expect(o.seen[0] !== undefined && 'status' in o.seen[0]).toBe(false);
  });

  it('is not called after the final attempt when retries run out', async () => {
    const r = counting(() => new Response(null, { status: 500 }));
    const o = observer();
    const result = await createClient({ baseUrl: 'http://h', fetch: r.fetch }).get('/x', { retry: { attempts: 2, baseDelayMs: 1, onRetry: o.onRetry } });
    expect(result.ok).toBe(false);
    expect(r.calls()).toBe(3);
    expect(o.seen.map((info) => info.attempt)).toEqual([1, 2]);
  });

  it('is not called for a status outside the retry list, nor for non-idempotent methods', async () => {
    const o = observer();
    const notFound = counting(() => new Response(null, { status: 404 }));
    await createClient({ baseUrl: 'http://h', fetch: notFound.fetch }).get('/x', { retry: { attempts: 3, baseDelayMs: 1, onRetry: o.onRetry } });
    const failing = counting(() => new Response(null, { status: 503 }));
    await createClient({ baseUrl: 'http://h', fetch: failing.fetch, retry: { attempts: 3, baseDelayMs: 1, onRetry: o.onRetry } }).post('/x');
    expect(notFound.calls()).toBe(1);
    expect(failing.calls()).toBe(1);
    expect(o.seen).toEqual([]);
  });

  it('is not called when a Retry-After beyond the ceiling ends the retries', async () => {
    const r = counting(() => new Response(null, { status: 429, headers: { 'retry-after': '120' } }));
    const o = observer();
    await createClient({ baseUrl: 'http://h', fetch: r.fetch }).get('/x', { retry: { attempts: 3, baseDelayMs: 1, maxDelayMs: 50, onRetry: o.onRetry } });
    expect(r.calls()).toBe(1);
    expect(o.seen).toEqual([]);
  });

  it('keeps retrying when the observer throws', async () => {
    const r = counting((n) => new Response(n < 3 ? null : 'ok', { status: n < 3 ? 502 : 200 }));
    let calls = 0;
    const onRetry = (): void => {
      calls += 1;
      throw new Error('observer failure');
    };
    const result = await createClient({ baseUrl: 'http://h', fetch: r.fetch }).get('/x', { retry: { attempts: 3, baseDelayMs: 1, onRetry } });
    expect(result.ok).toBe(true);
    expect(r.calls()).toBe(3);
    expect(calls).toBe(2);
  });

  it('ignores a rejected promise from an async observer without an unhandled rejection', async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown): void => { unhandled.push(reason); };
    process.on('unhandledRejection', onUnhandled);
    try {
      const r = counting((n) => new Response(n < 3 ? null : 'ok', { status: n < 3 ? 502 : 200 }));
      let calls = 0;
      const onRetry = async (): Promise<void> => {
        calls += 1;
        throw new Error('async observer failure');
      };
      // A hand-written thenable (not a Promise of any realm) that rejects is ignored the same way; the next test covers a
      // real Promise from another realm.
      const thenable = { then: (_: unknown, reject: (e: unknown) => void): void => { reject(new Error('thenable failure')); } };
      const result = await createClient({ baseUrl: 'http://h', fetch: r.fetch }).get('/x', { retry: { attempts: 3, baseDelayMs: 1, onRetry } });
      const other = counting((n) => new Response(null, { status: n === 1 ? 503 : 200 }));
      const second = await createClient({ baseUrl: 'http://h', fetch: other.fetch }).get('/x', {
        retry: { attempts: 1, baseDelayMs: 1, onRetry: () => thenable },
      });
      // Let Node run its unhandled-rejection check before asserting.
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(result.ok).toBe(true);
      expect(second.ok).toBe(true);
      expect(r.calls()).toBe(3);
      expect(calls).toBe(2);
      expect(unhandled).toEqual([]);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });

  it('ignores a rejected Promise from another realm without an unhandled rejection', async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown): void => { unhandled.push(reason); };
    process.on('unhandledRejection', onUnhandled);
    try {
      const r = counting((n) => new Response(n < 3 ? null : 'ok', { status: n < 3 ? 502 : 200 }));
      const returned: unknown[] = [];
      const onRetry = (): unknown => {
        // A Promise built by another realm's constructor: `instanceof Promise` is false here, yet it is a real promise.
        const foreign: unknown = runInNewContext('Promise.reject(new Error("x"))');
        returned.push(foreign);
        return foreign;
      };
      const result = await createClient({ baseUrl: 'http://h', fetch: r.fetch }).get('/x', { retry: { attempts: 3, baseDelayMs: 1, onRetry } });
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(result.ok).toBe(true);
      expect(r.calls()).toBe(3);
      expect(returned).toHaveLength(2);
      expect(returned.every((value) => !(value instanceof Promise) && typeof (value as { then?: unknown }).then === 'function')).toBe(true);
      expect(unhandled).toEqual([]);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });

  it('uses the per-call retry options instead of the client defaults', async () => {
    const clientObserver = observer();
    const callObserver = observer();
    const r = counting((n) => new Response(null, { status: n === 1 ? 503 : 200 }));
    const client = createClient({ baseUrl: 'http://h', fetch: r.fetch, retry: { attempts: 5, baseDelayMs: 1, onRetry: clientObserver.onRetry } });
    await client.get('/x', { retry: { attempts: 1, baseDelayMs: 2, onRetry: callObserver.onRetry } });
    expect(clientObserver.seen).toEqual([]);
    expect(callObserver.seen).toEqual([{ attempt: 1, delayMs: 2, status: 503 }]);
  });
});
