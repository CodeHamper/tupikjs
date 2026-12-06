import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { ClientRequestError, createClient, createRpcProxy, createTypedClient } from '../index.js';
import type { Problem } from '../index.js';

type Responder = (request: Request, attempt: number) => Response | Promise<Response>;

function recorder(respond: Responder): { fetch: typeof fetch; requests: Request[] } {
  const requests: Request[] = [];
  const impl = async (input: RequestInfo | URL): Promise<Response> => {
    if (!(input instanceof Request)) throw new Error('expected a Request');
    requests.push(input);
    return respond(input, requests.length);
  };
  return { fetch: impl as typeof fetch, requests };
}

/** fetch that never settles until the request signal aborts (like a real hung socket). */
const hangingFetch = (async (input: RequestInfo | URL): Promise<Response> => {
  const signal = input instanceof Request ? input.signal : undefined;
  return new Promise<Response>((_resolve, reject) => {
    if (signal?.aborted === true) { reject(signal.reason); return; }
    signal?.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
}) as typeof fetch;

describe('@tupik/client — fetch options (0.17)', () => {
  it('forwards credentials from the client and lets the call override it', async () => {
    const r = recorder(() => new Response(null));
    const client = createClient({ baseUrl: 'http://h', fetch: r.fetch, credentials: 'include' });
    await client.get('/a');
    await client.get('/b', { credentials: 'omit' });
    expect(r.requests[0]?.credentials).toBe('include');
    expect(r.requests[1]?.credentials).toBe('omit');
  });

  it('aborts with the caller signal and resolves ok:false kind abort (no rejection)', async () => {
    const controller = new AbortController();
    const client = createClient({ baseUrl: 'http://h', fetch: hangingFetch });
    const pending = client.get('/slow', { signal: controller.signal });
    controller.abort();
    const result = await pending;
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.kind).toBe('abort');
    expect(result.response).toBeUndefined();
    expect(result.error).toBeInstanceOf(ClientRequestError);
  });

  it('honours a client-level signal', async () => {
    const controller = new AbortController();
    controller.abort();
    const client = createClient({ baseUrl: 'http://h', fetch: hangingFetch, signal: controller.signal });
    const result = await client.get('/x');
    expect(!result.ok && result.kind).toBe('abort');
  });

  it('times out (client default, call override) as ok:false kind timeout', async () => {
    const client = createClient({ baseUrl: 'http://h', fetch: hangingFetch, timeout: 5 });
    const first = await client.get('/slow');
    expect(!first.ok && first.kind).toBe('timeout');
    const second = await client.get('/slow', { timeout: 1 });
    expect(!second.ok && second.kind).toBe('timeout');
  });

  it('turns a network failure into ok:false kind network', async () => {
    const failing = (async () => { throw new TypeError('fetch failed'); }) as typeof fetch;
    const result = await createClient({ baseUrl: 'http://h', fetch: failing }).post('/x', { body: {} });
    expect(result.ok).toBe(false);
    if (result.ok || result.kind !== 'network') throw new Error('expected a network error');
    expect(result.error.kind).toBe('network');
    expect(result.error.cause).toBeInstanceOf(TypeError);
  });

  it('types an application/problem+json body as Problem', async () => {
    const body = { type: 'https://e/x', title: 'Bad', status: 422, detail: 'no', instance: '/x', field: 'name' };
    const r = recorder(() => new Response(JSON.stringify(body), { status: 422, headers: { 'content-type': 'application/problem+json' } }));
    const result = await createClient({ baseUrl: 'http://h', fetch: r.fetch }).post('/x');
    if (result.ok || result.kind !== 'problem') throw new Error('expected a problem');
    const problem: Problem = result.error;
    expect(problem.title).toBe('Bad');
    expect(problem['field']).toBe('name');
    expect(result.response.status).toBe(422);
  });

  it('keeps non-problem error bodies as kind http', async () => {
    const r = recorder(() => new Response('boom', { status: 500 }));
    const result = await createClient({ baseUrl: 'http://h', fetch: r.fetch }).post('/x');
    expect(!result.ok && result.kind).toBe('http');
    expect(!result.ok && result.error).toBe('boom');
  });

  it('appends array query values and omits undefined', async () => {
    const r = recorder(() => new Response(null));
    await createClient({ baseUrl: 'http://h', fetch: r.fetch }).get('/s', { query: { tag: ['a', 'b'], page: 2, skip: undefined } });
    expect(r.requests[0]?.url).toBe('http://h/s?tag=a&tag=b&page=2');
  });
});

describe('@tupik/client — retry (0.17)', () => {
  const fast = { attempts: 2, baseDelayMs: 1 };

  it('is off by default', async () => {
    const r = recorder(() => new Response(null, { status: 503 }));
    await createClient({ baseUrl: 'http://h', fetch: r.fetch }).get('/x');
    expect(r.requests).toHaveLength(1);
  });

  it('retries idempotent methods on retryable status and network errors', async () => {
    let calls = 0;
    const flaky = (async () => {
      calls += 1;
      if (calls === 1) throw new TypeError('fetch failed');
      if (calls === 2) return new Response(null, { status: 503 });
      return new Response('ok');
    }) as typeof fetch;
    const result = await createClient({ baseUrl: 'http://h', fetch: flaky, retry: fast }).get('/x');
    expect(calls).toBe(3);
    expect(result.ok && result.data).toBe('ok');
  });

  it('never retries non-idempotent methods', async () => {
    const r = recorder(() => new Response(null, { status: 503 }));
    await createClient({ baseUrl: 'http://h', fetch: r.fetch, retry: fast }).post('/x');
    expect(r.requests).toHaveLength(1);
  });

  it('does not retry a non-retryable status', async () => {
    const r = recorder(() => new Response(null, { status: 404 }));
    await createClient({ baseUrl: 'http://h', fetch: r.fetch }).get('/x', { retry: fast });
    expect(r.requests).toHaveLength(1);
  });

  it('waits Retry-After and gives up when it exceeds maxDelayMs', async () => {
    const r = recorder((_req, n) => (n === 1 ? new Response(null, { status: 429, headers: { 'retry-after': '0' } }) : new Response('ok')));
    const ok = await createClient({ baseUrl: 'http://h', fetch: r.fetch }).get('/x', { retry: fast });
    expect(r.requests).toHaveLength(2);
    expect(ok.ok).toBe(true);

    const slow = recorder(() => new Response(null, { status: 429, headers: { 'retry-after': '120' } }));
    const result = await createClient({ baseUrl: 'http://h', fetch: slow.fetch }).get('/x', { retry: { attempts: 3, baseDelayMs: 1, maxDelayMs: 50 } });
    expect(slow.requests).toHaveLength(1);
    expect(!result.ok && result.response?.status).toBe(429);
  });
});

describe('@tupik/client — path segment encoding', () => {
  it('encodes RPC segments and rejects dot segments', async () => {
    const r = recorder(() => new Response(null));
    const rpc = createRpcProxy(createClient({ baseUrl: 'http://h', fetch: r.fetch }), '/rpc') as Record<string, unknown>;
    const fn = rpc['a b?c'] as () => Promise<unknown>;
    await fn();
    expect(r.requests[0]?.url).toBe('http://h/rpc/a%20b%3Fc');
    expect(() => rpc['..']).toThrow(TypeError);
    expect(() => rpc['.']).toThrow(TypeError);
  });

  it('rejects dot-segment route params', async () => {
    const r = recorder(() => new Response(null));
    const client = createClient({ baseUrl: 'http://h', fetch: r.fetch });
    await expect(client.get('/users/:id', { params: { id: '..' } })).rejects.toThrow(TypeError);
  });
});

describe('@tupik/client — typed client fetch controls', () => {
  it('accepts signal, timeout, credentials, retry and array query per call', async () => {
    const app = createApp().register(createModule().access('public').get('/items', { handler: (ctx) => ({ q: ctx.req.url }) }));
    const r = recorder((request) => app.fetch(request));
    const client = createTypedClient<typeof app>({ baseUrl: 'http://h', fetch: r.fetch });
    const result = await client.get('/items', {
      query: { tag: ['a', 'b'] },
      signal: new AbortController().signal,
      timeout: 1000,
      credentials: 'same-origin',
      retry: { attempts: 1 },
    });
    expect(result.ok).toBe(true);
    expect(r.requests[0]?.url).toBe('http://h/items?tag=a&tag=b');
  });
});

describe('@tupik/client — body on GET and HEAD (review)', () => {
  it('refuses a body on GET and HEAD instead of silently dropping it', async () => {
    const r = recorder(() => new Response(null));
    const client = createClient({ baseUrl: 'http://h', fetch: r.fetch });
    await expect(client.get('/x', { body: { a: 1 } })).rejects.toThrow(TypeError);
    await expect(client.head('/x', { body: { a: 1 } })).rejects.toThrow(TypeError);
    expect(r.requests).toHaveLength(0);
  });
});

describe('@tupik/client — retry discards the failed body safely', () => {
  it('still retries when cancelling the failed response body rejects', async () => {
    const failing = new ReadableStream<Uint8Array>({
      pull(controller) { controller.enqueue(new TextEncoder().encode('busy')); },
      cancel() { throw new Error('cancel failed'); },
    });
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      return calls === 1
        ? new Response(failing, { status: 503 })
        : new Response('{"ok":1}', { headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;
    const result = await createClient({ baseUrl: 'http://h', fetch: fetchImpl }).get('/x', { retry: { attempts: 1, baseDelayMs: 1 } });
    expect(result).toMatchObject({ ok: true, data: { ok: 1 } });
    expect(calls).toBe(2);
  });
});
