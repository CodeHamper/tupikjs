import { afterEach, describe, expect, it, vi } from 'vitest';
import { createClient, createRpcProxy } from '../index.js';
import { streamSse } from '../sse.js';
import { createWebSocket } from '../ws.js';

function recorder(response: () => Response): { fetch: typeof fetch; requests: Request[] } {
  const requests: Request[] = [];
  const impl = async (input: RequestInfo | URL): Promise<Response> => {
    if (!(input instanceof Request)) throw new Error('expected a Request');
    requests.push(input);
    return response();
  };
  return { fetch: impl as typeof fetch, requests };
}

function streamOf(...chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('@tupik/client — URL building', () => {
  it('uses the path as-is with an empty baseUrl and adds a missing leading slash', async () => {
    const empty = recorder(() => new Response(null));
    await createClient({ baseUrl: '', fetch: empty.fetch }).get('http://h/a');
    expect(empty.requests[0]?.url).toBe('http://h/a');

    const slash = recorder(() => new Response(null));
    await createClient({ baseUrl: 'http://h/api/', fetch: slash.fetch }).get('users');
    expect(slash.requests[0]?.url).toBe('http://h/api/users');
  });

  it('throws on a missing route param', async () => {
    const r = recorder(() => new Response(null));
    await expect(createClient({ baseUrl: 'http://h', fetch: r.fetch }).get('/u/:id', { params: {} })).rejects.toThrow(
      'Missing route param: id',
    );
    expect(r.requests).toHaveLength(0);
  });

  it('skips an empty query and appends with & when the path already has one', async () => {
    const r = recorder(() => new Response(null));
    const client = createClient({ baseUrl: 'http://h', fetch: r.fetch });
    await client.get('/a', { query: {} });
    await client.get('/b?x=1', { query: { y: 2, z: true } });
    expect(r.requests.map((req) => req.url)).toEqual(['http://h/a', 'http://h/b?x=1&y=2&z=true']);
  });
});

describe('@tupik/client — headers, verbs and bodies', () => {
  it('resolves a headers factory per request and keeps an explicit content-type', async () => {
    const r = recorder(() => new Response(null));
    let n = 0;
    const client = createClient({ baseUrl: 'http://h', fetch: r.fetch, headers: () => ({ 'x-n': String(++n) }) });
    await client.put('/a', { body: { a: 1 }, headers: { 'content-type': 'application/vnd.x+json' } });
    await client.patch('/a', { body: [1] });
    await client.delete('/a');
    expect(r.requests.map((req) => [req.method, req.headers.get('x-n'), req.headers.get('content-type')])).toEqual([
      ['PUT', '1', 'application/vnd.x+json'],
      ['PATCH', '2', 'application/json; charset=utf-8'],
      ['DELETE', '3', null],
    ]);
    expect(await r.requests[1]?.text()).toBe('[1]');
  });

  it('returns raw text for invalid JSON, non-JSON or missing content-type', async () => {
    const bodies = [
      new Response('{oops', { headers: { 'content-type': 'application/json' } }),
      new Response('plain', { headers: { 'content-type': 'text/plain' } }),
    ];
    const r = recorder(() => bodies.shift() ?? new Response(new Blob(['raw'])));
    const client = createClient({ baseUrl: 'http://h', fetch: r.fetch });
    expect(await client.get('/1')).toMatchObject({ ok: true, data: '{oops' });
    expect(await client.get('/2')).toMatchObject({ ok: true, data: 'plain' });
    expect(await client.get('/3')).toMatchObject({ ok: true, data: 'raw' });
  });

  it('falls back to globalThis.fetch', async () => {
    const r = recorder(() => Response.json({ ok: 1 }));
    vi.stubGlobal('fetch', r.fetch);
    const result = await createClient({ baseUrl: 'http://h' }).get('/g');
    expect(result).toMatchObject({ ok: true, data: { ok: 1 } });
    expect(r.requests).toHaveLength(1);
  });
});

describe('@tupik/client — RPC proxy edges', () => {
  it('reads symbol props from the target and switches verbs with withMethod', async () => {
    const r = recorder(() => Response.json({}));
    const rpc = createRpcProxy(createClient({ baseUrl: 'http://h', fetch: r.fetch }), '/rpc') as Record<
      PropertyKey,
      unknown
    >;
    expect(rpc[Symbol.toStringTag]).toBeUndefined();
    const users = rpc['users'] as { withMethod: (m: 'GET') => (args?: unknown) => Promise<unknown> };
    await users.withMethod('GET')({ query: { q: 1 } });
    expect(r.requests[0]?.method).toBe('GET');
    expect(r.requests[0]?.url).toBe('http://h/rpc/users?q=1');
  });
});

describe('@tupik/client — SSE parser edges', () => {
  it('handles field-only lines, NaN retry, CRLF and discards an unterminated trailing event', async () => {
    const events: unknown[] = [];
    const input = streamOf('data\r\n', 'retry: soon\r\n\r\n', 'id: 7\n', 'data: tail');
    for await (const event of streamSse(input)) events.push(event);
    expect(events).toEqual([{ event: 'message', data: '' }]);
  });

  it('ignores unknown fields and empty dispatches', async () => {
    const events: unknown[] = [];
    for await (const event of streamSse(streamOf('foo: bar\n\nevent: x\n\n', ': only comment'))) events.push(event);
    expect(events).toEqual([]);
  });
});

describe('@tupik/client — WebSocket factory edges', () => {
  it('throws when no WebSocket implementation exists', () => {
    vi.stubGlobal('WebSocket', undefined);
    expect(() => createWebSocket('ws://x')).toThrow('WebSocket is not available');
  });

  it('uses the global WebSocket without protocols', () => {
    const calls: unknown[][] = [];
    class FakeWebSocket {
      readonly readyState = 0;
      constructor(...args: unknown[]) { calls.push(args); }
      send(): void {}
      close(): void {}
    }
    vi.stubGlobal('WebSocket', FakeWebSocket);
    expect(createWebSocket('ws://x/y')).toBeInstanceOf(FakeWebSocket);
    expect(calls).toEqual([['ws://x/y']]);
  });
});
