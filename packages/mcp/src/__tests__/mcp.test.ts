import { describe, expect, it } from 'vitest';
import { classify, createApp, createModule } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';
import { createMcpServer, MCP_PROTOCOL_VERSIONS } from '../index.js';

function schema<T>(jsonSchema: Record<string, unknown>): StandardSchemaV1<unknown, T> & { jsonSchema: Record<string, unknown> } {
  return { jsonSchema, '~standard': { version: 1, vendor: 'test', validate: (value: unknown) => ({ value: value as T }) } };
}

interface Patient {
  id: string;
  name: string;
  email: string;
  diagnosis: string;
}

const patientSchema = classify(
  schema<Patient>({ type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' }, email: { type: 'string' }, diagnosis: { type: 'string' } } }),
  { email: 'pii', diagnosis: 'health' },
);

const PATIENTS: Record<string, Patient & { owner: string }> = {
  p1: { id: 'p1', name: 'Ana', email: 'ana@example.com', diagnosis: 'flu', owner: 'doc1' },
};

function app() {
  const patients = createModule('/patients')
    .get('/:id', {
      access: { owner: (ctx) => PATIENTS[ctx.params['id'] ?? '']?.owner },
      tags: ['mcp'],
      schema: { response: { 200: patientSchema } },
      handler: (ctx) => PATIENTS[ctx.params['id'] ?? ''] ?? {},
    })
    .post('/', {
      access: 'authenticated',
      tags: ['mcp'],
      schema: { body: schema<{ name: string }>({ type: 'object', properties: { name: { type: 'string' } }, required: ['name'] }) },
      handler: (ctx) => ctx.status(201).json({ id: 'p2', name: ctx.body.name }),
    })
    .delete('/:id', { access: 'authenticated', handler: () => new Response(null, { status: 204 }) });
  const search = createModule('/search').get('/', {
    access: 'public',
    tags: ['mcp'],
    schema: { query: schema<{ q: string }>({ type: 'object', properties: { q: { type: 'string' } }, required: ['q'] }) },
    handler: (ctx) => ({ q: ctx.query.q }),
  });
  return createApp({
    authenticate: (ctx) => {
      const header = ctx.req.headers.get('authorization');
      return header === null ? null : { id: header.replace('Bearer ', '') };
    },
  }).register(patients, search);
}

let nextId = 1;

async function rpc(server: ReturnType<typeof createMcpServer>, method: string, params?: unknown, headers: Record<string, string> = {}): Promise<{ status: number; body: { result?: Record<string, unknown>; error?: { code: number; message: string } } }> {
  const response = await server.fetch(new Request('http://mcp.local/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers },
    body: JSON.stringify({ jsonrpc: '2.0', id: nextId++, method, ...(params === undefined ? {} : { params }) }),
  }));
  return { status: response.status, body: await response.json() as never };
}

describe('createMcpServer — protocol', () => {
  const server = createMcpServer(app(), { name: 'patients', version: '1.0.0' });

  it('negotiates the protocol version on initialize', async () => {
    const { body } = await rpc(server, 'initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 't', version: '1' } });
    expect(body.result).toMatchObject({ protocolVersion: '2025-03-26', capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'patients', version: '1.0.0' } });
    const latest = await rpc(server, 'initialize', { protocolVersion: '1999-01-01', capabilities: {}, clientInfo: { name: 't', version: '1' } });
    expect(latest.body.result?.['protocolVersion']).toBe(MCP_PROTOCOL_VERSIONS[0]);
  });

  it('answers ping, accepts notifications with 202 and rejects unknown methods', async () => {
    expect((await rpc(server, 'ping')).body.result).toEqual({});
    const notification = await server.fetch(new Request('http://mcp.local/mcp', { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) }));
    expect(notification.status).toBe(202);
    expect(await notification.text()).toBe('');
    expect((await rpc(server, 'resources/list')).body.error).toMatchObject({ code: -32601 });
  });

  it('maps malformed input to JSON-RPC errors', async () => {
    const parse = await server.fetch(new Request('http://mcp.local/mcp', { method: 'POST', body: '{"jsonrpc":' }));
    expect(parse.status).toBe(400);
    expect(await parse.json()).toMatchObject({ jsonrpc: '2.0', id: null, error: { code: -32700 } });
    const batch = await server.fetch(new Request('http://mcp.local/mcp', { method: 'POST', body: '[]' }));
    expect(await batch.json()).toMatchObject({ error: { code: -32600 } });
    expect((await server.fetch(new Request('http://mcp.local/mcp'))).status).toBe(405);
  });

  it('refuses foreign origins and unsupported protocol versions', async () => {
    expect((await rpc(server, 'ping', undefined, { origin: 'https://evil.example' })).status).toBe(403);
    const allowed = createMcpServer(app(), { allowedOrigins: ['https://app.example'] });
    expect((await rpc(allowed, 'ping', undefined, { origin: 'https://app.example' })).status).toBe(200);
    expect((await rpc(server, 'ping', undefined, { 'mcp-protocol-version': '1999-01-01' })).status).toBe(400);
  });
});

describe('createMcpServer — tools', () => {
  const server = createMcpServer(app());

  it('lists only the opted-in routes, with input schemas from the contract', async () => {
    const { body } = await rpc(server, 'tools/list');
    const tools = body.result?.['tools'] as { name: string; inputSchema: Record<string, unknown>; annotations: Record<string, unknown> }[];
    expect(tools.map((tool) => tool.name)).toEqual(['getPatientsById', 'postPatients', 'getSearch']);
    expect(tools[0]?.inputSchema).toMatchObject({ type: 'object', properties: { params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } }, required: ['params'] });
    expect(tools[1]?.inputSchema).toMatchObject({ properties: { body: { required: ['name'] } }, required: ['body'] });
    expect(tools[2]?.inputSchema).toMatchObject({ properties: { query: { required: ['q'] } }, required: ['query'] });
    expect(tools[0]?.annotations).toMatchObject({ readOnlyHint: true });
    expect(tools[1]?.annotations).toMatchObject({ readOnlyHint: false });
  });

  it('runs the call through the app: access rules and the principal apply', async () => {
    const anonymous = await rpc(server, 'tools/call', { name: 'getPatientsById', arguments: { params: { id: 'p1' } } });
    expect(anonymous.body.result).toMatchObject({ isError: true });
    expect(JSON.stringify(anonymous.body.result)).toContain('UNAUTHORIZED');
    const stranger = await rpc(server, 'tools/call', { name: 'getPatientsById', arguments: { params: { id: 'p1' } } }, { authorization: 'Bearer doc2' });
    expect(JSON.stringify(stranger.body.result)).toContain('NOT_FOUND');
  });

  it('removes pii and health fields before they reach the model', async () => {
    const { body } = await rpc(server, 'tools/call', { name: 'getPatientsById', arguments: { params: { id: 'p1' } } }, { authorization: 'Bearer doc1' });
    expect(body.result).toMatchObject({ isError: false, structuredContent: { id: 'p1', name: 'Ana' }, _meta: { 'tupik/removed': ['diagnosis (health)', 'email (pii)'] } });
    expect(JSON.stringify(body.result)).not.toContain('ana@example.com');
    expect(JSON.stringify(body.result)).not.toContain('flu');
  });

  it('lets allowDataClasses release a class explicitly', async () => {
    const released = createMcpServer(app(), { allowDataClasses: ['pii'] });
    const { body } = await rpc(released, 'tools/call', { name: 'getPatientsById', arguments: { params: { id: 'p1' } } }, { authorization: 'Bearer doc1' });
    expect(body.result?.['structuredContent']).toEqual({ id: 'p1', name: 'Ana', email: 'ana@example.com' });
  });

  it('sends body and query arguments', async () => {
    const created = await rpc(server, 'tools/call', { name: 'postPatients', arguments: { body: { name: 'Bia' } } }, { authorization: 'Bearer doc1' });
    expect(created.body.result).toMatchObject({ isError: false, structuredContent: { id: 'p2', name: 'Bia' } });
    const found = await rpc(server, 'tools/call', { name: 'getSearch', arguments: { query: { q: 'a b&c' } } });
    expect(found.body.result).toMatchObject({ structuredContent: { q: 'a b&c' } });
  });

  it('rejects unknown tools and invalid arguments with -32602', async () => {
    expect((await rpc(server, 'tools/call', { name: 'deletePatientsById', arguments: {} })).body.error).toMatchObject({ code: -32602 });
    expect((await rpc(server, 'tools/call', { name: 'getPatientsById', arguments: { params: {} } })).body.error?.message).toMatch(/params\.id/);
    expect((await rpc(server, 'tools/call', { name: 'getPatientsById', arguments: 'x' })).body.error).toMatchObject({ code: -32602 });
  });

  it('selects tools by an explicit route list and refuses unknown entries', async () => {
    const listed = createMcpServer(app(), { tools: ['DELETE /patients/:id'] });
    expect(listed.tools.map((tool) => tool.name)).toEqual(['deletePatientsById']);
    expect(listed.tools[0]?.annotations).toMatchObject({ destructiveHint: true });
    expect(() => createMcpServer(app(), { tools: ['GET /nope'] })).toThrow(/GET \/nope is not a route of the app/);
  });
});

describe('createMcpServer — wildcard and duplicate routes', () => {
  const files = createModule('/files').get('/*path', {
    access: 'public',
    tags: ['mcp'],
    handler: (ctx) => ({ path: ctx.params['path'] }),
  });
  const server = createMcpServer(createApp().register(files));

  it('exposes the wildcard capture as a required string param', async () => {
    const { body } = await rpc(server, 'tools/list');
    const tools = body.result?.['tools'] as { inputSchema: Record<string, unknown> }[];
    expect(tools[0]?.inputSchema).toMatchObject({ properties: { params: { properties: { path: { type: 'string' } }, required: ['path'] } }, required: ['params'] });
  });

  it('sends the rest of the path with its slashes and encodes each segment', async () => {
    const { body } = await rpc(server, 'tools/call', { name: 'getFilesWildcardPath', arguments: { params: { path: 'docs/a b.md' } } });
    expect(body.result).toMatchObject({ isError: false, structuredContent: { path: 'docs/a b.md' } });
  });

  it('refuses dot segments that would leave the wildcard prefix', async () => {
    const { body } = await rpc(server, 'tools/call', { name: 'getFilesWildcardPath', arguments: { params: { path: '../secret' } } });
    expect(body.error).toMatchObject({ code: -32602 });
    expect(body.error?.message).toMatch(/'\.' or '\.\.'/);
  });

  it('refuses a dot segment in a :param too, since it would normalize out of the route', async () => {
    const patients = createModule('/patients').get('/:id', { access: 'public', tags: ['mcp'], handler: (ctx) => ({ id: ctx.params['id'] }) });
    const single = createMcpServer(createApp().register(patients));
    for (const id of ['..', '.']) {
      const { body } = await rpc(single, 'tools/call', { name: 'getPatientsById', arguments: { params: { id } } });
      expect(body.error).toMatchObject({ code: -32602 });
      expect(body.error?.message).toMatch(/'\.' or '\.\.'/);
    }
    const { body } = await rpc(single, 'tools/call', { name: 'getPatientsById', arguments: { params: { id: '../../admin' } } });
    expect(body.result).toMatchObject({ isError: false });
  });

  it('refuses two routes that would become the same tool', () => {
    const twin = createModule('/a-b').get('/', { access: 'public', tags: ['mcp'], handler: () => ({}) });
    const other = createModule('/a/b').get('/', { access: 'public', tags: ['mcp'], handler: () => ({}) });
    expect(() => createMcpServer(createApp().register(twin, other))).toThrow(/both become tool "getAB"/);
  });
});
