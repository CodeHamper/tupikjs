import { describe, expect, it, vi } from 'vitest';
import { createClient, createRpcProxy } from '../index.js';

describe('@tupik/client — RPC proxy (CLNT-01)', () => {
  it('maps rpc.module.method(args) to POST /prefix/module/method', async () => {
    let seen: Request | undefined;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      seen = input instanceof Request ? input : new Request(String(input), init);
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'content-type': 'application/json' } });
    }) as unknown as typeof fetch;
    const client = createClient({ baseUrl: 'http://api', fetch: fetchMock });
    const rpc = createRpcProxy(client, '/rpc') as { users: { create: (args?: { body?: unknown }) => Promise<unknown> } };
    await rpc.users.create({ body: { name: 'A' } });
    expect(seen?.method).toBe('POST');
    expect(seen?.url).toBe('http://api/rpc/users/create');
  });
});
