import { describe, expect, it } from 'vitest';
import { classify, createApp, createModule } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';
import { createMcpServer } from '../index.js';

let nextId = 1;

function post(server: ReturnType<typeof createMcpServer>, body: string, headers: Record<string, string> = {}): Promise<Response> {
  return server.fetch(new Request('http://mcp.local/mcp', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body }));
}

async function call(server: ReturnType<typeof createMcpServer>, name: string, args: unknown): Promise<{ result?: Record<string, unknown>; error?: { code: number; message: string } }> {
  const response = await post(server, JSON.stringify({ jsonrpc: '2.0', id: nextId++, method: 'tools/call', params: { name, arguments: args } }));
  return await response.json() as never;
}

describe('createMcpServer — calls stay on the opted-in route', () => {
  const admin = createModule('/admin').get('/drop', { access: 'public', handler: () => ({ dropped: true }) });

  it('keeps a root wildcard from turning into a protocol-relative URL that reaches another route', async () => {
    const root = createModule('/').get('/*path', { access: 'public', tags: ['mcp'], handler: (ctx) => ({ path: ctx.params['path'] }) });
    const server = createMcpServer(createApp().register(admin, root));
    const { result } = await call(server, server.tools[0]?.name ?? '', { params: { path: '/evil.example/admin/drop' } });
    expect(result?.['structuredContent']).not.toEqual({ dropped: true });
  });

  it('refuses an empty :param, which would collapse the path', async () => {
    const pair = createModule('/').get('/:org/:repo', { access: 'public', tags: ['mcp'], handler: (ctx) => ({ ...ctx.params }) });
    const server = createMcpServer(createApp().register(admin, pair));
    const { error } = await call(server, server.tools[0]?.name ?? '', { params: { org: '', repo: 'admin' } });
    expect(error).toMatchObject({ code: -32602 });
  });
});

describe('createMcpServer — input limits and argument checks', () => {
  const echo = createModule('/echo')
    .get('/', { access: 'public', tags: ['mcp'], handler: () => ({ ok: true }) })
    .post('/', { access: 'public', tags: ['mcp'], handler: () => ({ ok: true }) });

  it('answers 413 for a body above maxBodyBytes, declared or streamed', async () => {
    const server = createMcpServer(createApp().register(echo), { maxBodyBytes: 64 });
    const big = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping', params: { pad: 'x'.repeat(200) } });
    const declared = await post(server, big);
    expect(declared.status).toBe(413);
    expect(await declared.json()).toMatchObject({ error: { code: -32600 } });
    const stream = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(new TextEncoder().encode(big)); controller.close(); } });
    const streamed = await server.fetch(new Request('http://mcp.local/mcp', { method: 'POST', body: stream, duplex: 'half' } as RequestInit));
    expect(streamed.status).toBe(413);
    expect((await post(server, JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'ping' }))).status).toBe(200);
  });

  it('refuses a body argument on a method that cannot carry one with -32602, not an internal error', async () => {
    const server = createMcpServer(createApp().register(echo));
    const { error } = await call(server, 'getEcho', { body: { a: 1 } });
    expect(error).toMatchObject({ code: -32602 });
    expect((await call(server, 'postEcho', { body: { a: 1 } })).result).toMatchObject({ isError: false });
  });
});

function schema<T>(jsonSchema: Record<string, unknown>): StandardSchemaV1<unknown, T> & { jsonSchema: Record<string, unknown> } {
  return { jsonSchema, '~standard': { version: 1, vendor: 'test', validate: (value: unknown) => ({ value: value as T }) } };
}

describe('createMcpServer — redaction on an undeclared status', () => {
  it('removes the classified fields of every declared status when the reply status has no schema', async () => {
    const user = classify(schema<{ id: string; email: string }>({ type: 'object', properties: { id: { type: 'string' }, email: { type: 'string' } } }), { email: 'pii' });
    const users = createModule('/users').get('/', {
      access: 'public',
      tags: ['mcp'],
      schema: { response: { 200: user } },
      handler: (ctx) => ctx.status(203).json({ id: 'u1', email: 'u1@example.com' }),
    });
    const server = createMcpServer(createApp().register(users));
    const { result } = await call(server, 'getUsers', {});
    expect(result?.['structuredContent']).toEqual({ id: 'u1' });
    expect(result?.['_meta']).toEqual({ 'tupik/removed': ['email (pii)'] });
  });
});
