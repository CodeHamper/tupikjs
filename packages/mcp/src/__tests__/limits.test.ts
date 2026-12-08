import { describe, expect, it } from 'vitest';
import { classify, createApp, createModule } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';
import { createMcpServer } from '../index.js';
import type { McpApp } from '../index.js';

const PING = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping', params: { pad: 'x'.repeat(200) } });

/** A body stream whose `cancel` rejects, as a runtime may do on an already errored source. */
function stubbornStream(text: string): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text));
      controller.close();
    },
    cancel() {
      throw new Error('cancel failed');
    },
  });
}

function streamed(server: ReturnType<typeof createMcpServer>, body: ReadableStream<Uint8Array>, headers: Record<string, string> = {}): Promise<Response> {
  return server.fetch(new Request('http://mcp.local/mcp', { method: 'POST', headers, body, duplex: 'half' } as RequestInit));
}

describe('createMcpServer — body cap', () => {
  const server = createMcpServer(createApp(), { maxBodyBytes: 64 });

  it('refuses a declared Content-Length above the cap before reading, even if cancelling fails', async () => {
    expect((await streamed(server, stubbornStream(PING), { 'content-length': String(PING.length) })).status).toBe(413);
  });

  it('cuts a streamed body at the cap, even if cancelling fails', async () => {
    expect((await streamed(server, stubbornStream(PING))).status).toBe(413);
  });

  it('rejects when the body stream fails before the cap', async () => {
    const broken = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.error(new Error('socket reset'));
      },
    });
    await expect(streamed(server, broken)).rejects.toThrow('socket reset');
  });

  it('reads a body sent in several chunks', async () => {
    const parts = ['{"jsonrpc":"2.0",', '"id":7,"method":"ping"}'];
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const part of parts) controller.enqueue(new TextEncoder().encode(part));
        controller.close();
      },
    });
    const response = await streamed(createMcpServer(createApp()), body);
    expect(await response.json()).toEqual({ jsonrpc: '2.0', id: 7, result: {} });
  });

  it('treats a missing body as an empty one (parse error)', async () => {
    const response = await createMcpServer(createApp()).fetch(new Request('http://mcp.local/mcp', { method: 'POST' }));
    expect(response.status).toBe(400);
  });

  it('refuses an invalid maxBodyBytes', () => {
    for (const maxBodyBytes of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => createMcpServer(createApp(), { maxBodyBytes })).toThrow(RangeError);
    }
  });
});

function schema<T>(jsonSchema: Record<string, unknown>): StandardSchemaV1<unknown, T> & { jsonSchema: Record<string, unknown> } {
  return { jsonSchema, '~standard': { version: 1, vendor: 'test', validate: (value: unknown) => ({ value: value as T }) } };
}

async function call(server: ReturnType<typeof createMcpServer>, name: string): Promise<{ result?: Record<string, unknown>; error?: { code: number; message: string } }> {
  const response = await server.fetch(new Request('http://mcp.local/mcp', { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: {} } }) }));
  return await response.json() as never;
}

describe('createMcpServer — redaction paths', () => {
  it('removes nested classified fields inside arrays and reports each path once', async () => {
    type Row = { id: string; profile: { email: string; city: string } };
    const row = classify(
      schema<Row>({ type: 'object', properties: { id: { type: 'string' }, profile: { type: 'object', properties: { email: { type: 'string' }, city: { type: 'string' } } } } }),
      { 'profile.email': 'pii' },
    );
    const list = schema<{ items: Row[] }>({ type: 'object', properties: { items: { type: 'array', items: row.jsonSchema } } });
    const users = createModule('/users').get('/', {
      access: 'public',
      tags: ['mcp'],
      schema: { response: { 200: classify(list, { 'items.profile.email': 'pii' }) } },
      handler: () => ({ items: [{ id: 'a', profile: { email: 'a@example.com', city: 'X' } }, { id: 'b', profile: { email: 'b@example.com', city: 'Y' } }] }),
    });
    const { result } = await call(createMcpServer(createApp().register(users)), 'getUsers');
    expect(result?.['structuredContent']).toEqual({ items: [{ id: 'a', profile: { city: 'X' } }, { id: 'b', profile: { city: 'Y' } }] });
    expect(result?.['_meta']).toEqual({ 'tupik/removed': ['items.profile.email (pii)'] });
  });

  it('passes a non-JSON reply through as text', async () => {
    const plain = createModule('/plain').get('/', { access: 'public', tags: ['mcp'], handler: () => new Response('hello', { headers: { 'content-type': 'text/plain' } }) });
    const { result } = await call(createMcpServer(createApp().register(plain)), 'getPlain');
    expect(result).toMatchObject({ content: [{ type: 'text', text: '"hello"' }], isError: false });
    expect(result?.['structuredContent']).toBeUndefined();
  });
});

describe('createMcpServer — internal errors', () => {
  it('answers a generic -32603 when the app throws, without its message', async () => {
    const route = createApp().register(createModule('/boom').get('/', { access: 'public', tags: ['mcp'], handler: () => ({}) })).routes[0];
    const app: McpApp = { routes: route === undefined ? [] : [route], fetch: () => Promise.reject(new Error('db password is hunter2')) };
    const { error } = await call(createMcpServer(app), 'getBoom');
    expect(error).toEqual({ code: -32603, message: 'Internal error' });
  });
});
