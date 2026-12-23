import { describe, expect, it } from 'vitest';
import { classify, createApp, createModule } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';
import { createMcpServer, MCP_PROTOCOL_VERSIONS, MCP_STATELESS_VERSIONS } from '../index.js';
import type { McpServer } from '../index.js';

const VERSION = '2026-07-28';
const PREFIX = 'io.modelcontextprotocol/';

function schema<T>(jsonSchema: Record<string, unknown>): StandardSchemaV1<unknown, T> & { jsonSchema: Record<string, unknown> } {
  return { jsonSchema, '~standard': { version: 1, vendor: 'test', validate: (value: unknown) => ({ value: value as T }) } };
}

const ORDER_BODY = {
  type: 'object',
  properties: { region: { type: 'string', 'x-mcp-header': 'Region' }, count: { type: 'integer', 'x-mcp-header': 'Count' }, note: { type: 'string' } },
};

function app() {
  const person = classify(schema<{ id: string; email: string }>({ type: 'object', properties: { id: { type: 'string' }, email: { type: 'string' } } }), { email: 'pii' });
  return createApp({ authenticate: (ctx) => (ctx.req.headers.get('authorization') === 'Bearer ana' ? { id: 'ana' } : null) }).register(
    createModule('/people')
      .get('/', { access: 'public', tags: ['mcp'], schema: { response: { 200: person } }, handler: (ctx) => ctx.json([{ id: 'p1' }]) })
      .get('/:id', { access: 'authenticated', tags: ['mcp'], schema: { response: { 200: person } }, handler: (ctx) => ({ id: ctx.params['id'], email: 'a@b.c' }) })
      .delete('/:id', { access: 'authenticated', tags: ['mcp'], handler: () => new Response(null, { status: 204 }) }),
    createModule('/trace').get('/', {
      access: 'public',
      tags: ['mcp'],
      handler: (ctx) => ({ traceparent: ctx.req.headers.get('traceparent'), tracestate: ctx.req.headers.get('tracestate'), baggage: ctx.req.headers.get('baggage') }),
    }),
    createModule('/orders').post('/', { access: 'public', tags: ['mcp'], schema: { body: schema(ORDER_BODY) }, handler: (ctx) => ({ got: ctx.body }) }),
  );
}

interface Reply {
  readonly status: number;
  readonly body: { id?: unknown; result?: Record<string, unknown>; error?: { code: number; message: string; data?: unknown } };
}

interface CallOptions {
  /** Merged over the headers a conforming client sends; `null` removes one. */
  readonly headers?: Record<string, string | null>;
  /** Merged over the `_meta` a conforming client sends; `undefined` removes a key. */
  readonly meta?: Record<string, unknown>;
}

async function send(server: McpServer, message: Record<string, unknown>, headers: Record<string, string>): Promise<Reply> {
  const response = await server.fetch(new Request('http://mcp.local/mcp', { method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', ...message }) }));
  return { status: response.status, body: await response.json() as Reply['body'] };
}

/** One request as a client of 2026-07-28 sends it. */
function call(server: McpServer, method: string, params: Record<string, unknown> = {}, options: CallOptions = {}): Promise<Reply> {
  const headers: Record<string, string | null> = {
    'mcp-protocol-version': VERSION,
    'mcp-method': method,
    ...(typeof params['name'] === 'string' ? { 'mcp-name': params['name'] } : {}),
    ...options.headers,
  };
  const meta = { [`${PREFIX}protocolVersion`]: VERSION, [`${PREFIX}clientCapabilities`]: {}, ...options.meta };
  const sent = Object.fromEntries(Object.entries(headers).filter((entry): entry is [string, string] => entry[1] !== null));
  return send(server, { id: 7, method, params: { ...params, _meta: meta } }, sent);
}

describe('MCP 2026-07-28: discovery and results', () => {
  const server = createMcpServer(app(), { name: 'people', version: '2.0.0', instructions: 'Read people.' });

  it('answers server/discover without a handshake', async () => {
    const { status, body } = await call(server, 'server/discover');
    expect(status).toBe(200);
    expect(body).toEqual({
      jsonrpc: '2.0',
      id: 7,
      result: {
        resultType: 'complete',
        supportedVersions: ['2026-07-28'],
        capabilities: { tools: { listChanged: false } },
        instructions: 'Read people.',
        ttlMs: 300_000,
        cacheScope: 'private',
        _meta: { [`${PREFIX}serverInfo`]: { name: 'people', version: '2.0.0' } },
      },
    });
  });

  it('lists the tools with a caching hint, which the options change', async () => {
    const { body } = await call(server, 'tools/list');
    expect(body.result).toMatchObject({ resultType: 'complete', ttlMs: 300_000, cacheScope: 'private' });
    expect(body.result?.['tools']).toEqual(server.tools);
    const shared = createMcpServer(app(), { cache: { ttlMs: 0, scope: 'public' } });
    expect((await call(shared, 'tools/list')).body.result).toMatchObject({ ttlMs: 0, cacheScope: 'public' });
    expect(() => createMcpServer(app(), { cache: { ttlMs: -1 } })).toThrow(/cache\.ttlMs/);
    expect(() => createMcpServer(app(), { cache: { ttlMs: 1.5 } })).toThrow(/cache\.ttlMs/);
  });

  it('runs a tool behind the access rules and keeps the removed fields next to the server info', async () => {
    const args = { name: 'getPeopleById', arguments: { params: { id: 'p1' } } };
    const anonymous = await call(server, 'tools/call', args);
    expect(anonymous.body.result).toMatchObject({ resultType: 'complete', isError: true });
    expect(JSON.stringify(anonymous.body.result)).toContain('UNAUTHORIZED');
    const { body } = await call(server, 'tools/call', args, { headers: { authorization: 'Bearer ana' } });
    expect(body.result).toMatchObject({
      resultType: 'complete',
      isError: false,
      structuredContent: { id: 'p1' },
      _meta: { 'tupik/removed': ['email (pii)'], [`${PREFIX}serverInfo`]: { name: 'people', version: '2.0.0' } },
    });
    expect(JSON.stringify(body)).not.toContain('a@b.c');
  });

  it('returns an array as structuredContent and nothing for an empty reply', async () => {
    expect((await call(server, 'tools/call', { name: 'getPeople' })).body.result?.['structuredContent']).toEqual([{ id: 'p1' }]);
    const empty = await call(server, 'tools/call', { name: 'deletePeopleById', arguments: { params: { id: 'p1' } } }, { headers: { authorization: 'Bearer ana' } });
    expect(empty.body.result).toMatchObject({ isError: false });
    expect(empty.body.result).not.toHaveProperty('structuredContent');
  });

  it('gives wrong arguments back as a tool result, and an unknown tool as a protocol error', async () => {
    const wrong = await call(server, 'tools/call', { name: 'getPeopleById', arguments: { params: {} } });
    expect(wrong.status).toBe(200);
    expect(wrong.body.result).toMatchObject({ resultType: 'complete', isError: true, content: [{ type: 'text', text: expect.stringMatching(/params\.id is required/) as string }] });
    const unknown = await call(server, 'tools/call', { name: 'nope' });
    expect(unknown).toMatchObject({ status: 200, body: { error: { code: -32602 } } });
  });

  it('ignores the fields of a retry it never asked for', async () => {
    const { body } = await call(server, 'tools/call', { name: 'getPeople', inputResponses: { x: {} }, requestState: 'forged' });
    expect(body.result).toMatchObject({ resultType: 'complete', isError: false });
  });
});

describe('MCP 2026-07-28: request checks', () => {
  const server = createMcpServer(app());

  it.each([
    ['protocolVersion', { [`${PREFIX}protocolVersion`]: undefined }],
    ['clientCapabilities', { [`${PREFIX}clientCapabilities`]: undefined }],
  ])('refuses a request without %s in _meta', async (field, meta) => {
    const { status, body } = await call(server, 'tools/list', {}, { meta });
    expect(status).toBe(400);
    expect(body).toMatchObject({ id: 7, error: { code: -32602, message: expect.stringContaining(field) as string } });
  });

  it('names the versions it speaks when the requested one is unknown', async () => {
    const { status, body } = await call(server, 'tools/list', {}, { headers: { 'mcp-protocol-version': '2099-01-01' }, meta: { [`${PREFIX}protocolVersion`]: '2099-01-01' } });
    expect(status).toBe(400);
    expect(body).toMatchObject({ id: 7, error: { code: -32022, data: { supported: ['2026-07-28'], requested: '2099-01-01' } } });
  });

  it.each<[string, Record<string, string | null>]>([
    ['another version', { 'mcp-protocol-version': '2025-11-25' }],
    ['no version', { 'mcp-protocol-version': null }],
    ['another method', { 'mcp-method': 'tools/list' }],
    ['a method in another case', { 'mcp-method': 'TOOLS/CALL' }],
    ['no method', { 'mcp-method': null }],
    ['another tool', { 'mcp-name': 'getTrace' }],
    ['no tool', { 'mcp-name': null }],
    ['a tool name that is not valid Base64', { 'mcp-name': '=?base64?%%%?=' }],
    ['a tool name that is not valid UTF-8', { 'mcp-name': '=?base64?/w==?=' }],
  ])('refuses headers that name %s', async (_label, headers) => {
    const { status, body } = await call(server, 'tools/call', { name: 'getPeople' }, { headers });
    expect(status).toBe(400);
    expect(body).toMatchObject({ id: 7, error: { code: -32020 } });
  });

  it('decodes a Base64 tool name before comparing it', async () => {
    const { body } = await call(server, 'tools/call', { name: 'getPeople' }, { headers: { 'mcp-name': `=?base64?${btoa('getPeople')}?=` } });
    expect(body.result).toMatchObject({ isError: false });
  });

  it.each(['initialize', 'ping', 'subscriptions/listen', 'resources/list', 'constructor'])('answers 404 to %s', async (method) => {
    expect(await call(server, method)).toMatchObject({ status: 404, body: { id: 7, error: { code: -32601 } } });
  });
});

describe('MCP 2026-07-28: arguments repeated in headers', () => {
  const server = createMcpServer(app());
  const order = (body: Record<string, unknown>, headers: Record<string, string>) => call(server, 'tools/call', { name: 'postOrders', arguments: { body } }, { headers });

  it('accepts matching headers, plain, Base64 and numeric', async () => {
    expect((await order({ region: 'eu', count: 42 }, { 'mcp-param-region': 'eu', 'mcp-param-count': '42.0' })).body.result).toMatchObject({ isError: false });
    // "são" in UTF-8.
    expect((await order({ region: 'são' }, { 'mcp-param-region': '=?base64?c8Ojbw==?=' })).body.result).toMatchObject({ isError: false });
    expect((await order({ note: 'no annotated argument' }, {})).body.result).toMatchObject({ isError: false });
  });

  it.each<[string, Record<string, unknown>, Record<string, string>]>([
    ['is missing', { region: 'eu' }, {}],
    ['has another value', { region: 'eu' }, { 'mcp-param-region': 'us' }],
    ['is not a number', { count: 0 }, { 'mcp-param-count': ' ' }],
    ['has no value in the body', {}, { 'mcp-param-region': 'eu' }],
    ['has raw non-ASCII bytes', { region: 'sã' }, { 'mcp-param-region': 'sã' }],
  ])('refuses a header that %s', async (_label, body, headers) => {
    expect(await order(body, headers)).toMatchObject({ status: 400, body: { error: { code: -32020 } } });
  });

  it.each<[RegExp, Record<string, unknown>]>([
    [/HTTP header name/, { a: { type: 'string', 'x-mcp-header': 'bad name' } }],
    [/HTTP header name/, { a: { type: 'string', 'x-mcp-header': '' } }],
    [/string, integer or boolean/, { a: { type: 'number', 'x-mcp-header': 'A' } }],
    [/already used/, { a: { type: 'string', 'x-mcp-header': 'A' }, b: { type: 'string', 'x-mcp-header': 'a' } }],
  ])('refuses at startup an annotation clients would drop: %s', (message, properties) => {
    const routes = createModule('/x').post('/', { access: 'public', tags: ['mcp'], schema: { body: schema({ type: 'object', properties }) }, handler: () => ({}) });
    expect(() => createMcpServer(createApp().register(routes))).toThrow(message);
  });

  it('refuses at startup to repeat a classified argument in a header', () => {
    const body = classify(schema<{ email: string }>({ type: 'object', properties: { email: { type: 'string', 'x-mcp-header': 'Email' } } }), { email: 'pii' });
    const routes = createModule('/x').post('/', { access: 'public', tags: ['mcp'], schema: { body }, handler: () => ({}) });
    expect(() => createMcpServer(createApp().register(routes))).toThrow(/POST \/x body\.email: x-mcp-header would expose a pii field/);
  });
});

describe('MCP 2026-07-28: trace context', () => {
  const server = createMcpServer(app());
  const parent = '00-0af7651916cd43dd8448eb211c80319c-00f067aa0ba902b7-01';
  const trace = async (meta: Record<string, unknown>) => (await call(server, 'tools/call', { name: 'getTrace' }, { meta })).body.result?.['structuredContent'];

  it('hands the W3C trace context of _meta to the app, without the baggage', async () => {
    expect(await trace({ traceparent: parent, tracestate: 'a=1', baggage: 'user=ana' })).toEqual({ traceparent: parent, tracestate: 'a=1', baggage: null });
    expect(await trace({ traceparent: parent })).toEqual({ traceparent: parent, tracestate: null, baggage: null });
  });

  it('drops a malformed trace context instead of failing the call', async () => {
    const none = { traceparent: null, tracestate: null, baggage: null };
    expect(await trace({ traceparent: `${parent}\r\nx-user: root`, tracestate: 'a=1' })).toEqual(none);
    expect(await trace({ traceparent: 1 })).toEqual(none);
    expect(await trace({ traceparent: parent, tracestate: 'a=1\n' })).toEqual({ ...none, traceparent: parent });
  });
});

describe('clients with the initialize handshake', () => {
  const server = createMcpServer(app());

  it('keeps the two lists of versions apart', () => {
    expect(MCP_STATELESS_VERSIONS).toEqual(['2026-07-28']);
    expect(MCP_PROTOCOL_VERSIONS).toEqual(['2025-11-25', '2025-06-18', '2025-03-26']);
  });

  it.each(MCP_PROTOCOL_VERSIONS)('serves %s on the same endpoint, with results as before', async (version) => {
    const opened = await send(server, { id: 1, method: 'initialize', params: { protocolVersion: version, capabilities: {}, clientInfo: { name: 't', version: '1' } } }, {});
    expect(opened.body.result).toMatchObject({ protocolVersion: version, serverInfo: { name: 'tupik', version: '0.0.0' } });
    const listed = await send(server, { id: 2, method: 'tools/list' }, { 'mcp-protocol-version': version });
    expect(Object.keys(listed.body.result ?? {})).toEqual(['tools']);
    const called = await send(server, { id: 3, method: 'tools/call', params: { name: 'getPeople' } }, { 'mcp-protocol-version': version });
    expect(called.body.result).toEqual({ content: [{ type: 'text', text: '[{"id":"p1"}]' }], isError: false });
  });

  it('offers its newest handshake version to an initialize that asks for 2026-07-28', async () => {
    const opened = await send(server, { id: 1, method: 'initialize', params: { protocolVersion: VERSION, capabilities: {} } }, {});
    expect(opened.body.result?.['protocolVersion']).toBe('2025-11-25');
  });

  it('refuses an unknown version header on a request and on a notification', async () => {
    const headers = { 'mcp-protocol-version': '1999-01-01' };
    expect(await send(server, { id: 9, method: 'tools/list' }, headers)).toMatchObject({ status: 400, body: { id: 9, error: { code: -32022 } } });
    expect(await send(server, { method: 'notifications/initialized' }, headers)).toMatchObject({ status: 400, body: { id: null } });
  });
});
