import type { DataClass } from '@tupik/core';
import type { SchemaConverter } from '@tupik/openapi';
import { isRecord, JSON_RPC_ERRORS, JsonRpcError, jsonRpcError, jsonRpcResult, MCP_PROTOCOL_VERSIONS, MCP_STATELESS_VERSIONS, parseMessage } from './protocol.js';
import type { JsonRpcRequest } from './protocol.js';
import { DEFAULT_MAX_BODY_BYTES, readBodyText } from './body.js';
import { pageOf } from './pagination.js';
import { redact } from './redact.js';
import { bindTool, callTarget } from './tools.js';
import type { McpRoute, McpTool, ToolBinding } from './tools.js';
import { checkHeaderParams, checkStatelessRequest, isStatelessRequest, metaOf, SERVER_INFO_KEY, traceHeaders, unsupportedVersion } from './stateless.js';

export { JSON_RPC_ERRORS, JsonRpcError, MCP_PROTOCOL_VERSIONS, MCP_STATELESS_VERSIONS } from './protocol.js';
export type { McpRoute, McpTool, McpToolAnnotations } from './tools.js';

/** The app slice the server needs (a `TupikApp` fits). */
export interface McpApp {
  readonly routes: readonly McpRoute[];
  fetch(request: Request): Promise<Response>;
}

export interface McpServerOptions {
  /** `serverInfo` sent on `initialize` and in the results of version 2026-07-28. Default `tupik` / `0.0.0`. */
  readonly name?: string;
  readonly version?: string;
  /** Free text for the model on `initialize` and `server/discover`. */
  readonly instructions?: string;
  /**
   * Routes exposed as tools (opt-in): routes tagged with `tag` (default
   * `{ tag: 'mcp' }`, i.e. `tags: ['mcp']` on the route) or a list of `'METHOD /path'`.
   */
  readonly tools?: { readonly tag: string } | readonly string[];
  /** Classes the model may receive. Default none: `pii` and `health` fields are removed; `secret` always is. */
  readonly allowDataClasses?: readonly Exclude<DataClass, 'secret'>[];
  /** Request headers copied to the app call (so `authenticate` sees them). Default `authorization`, `cookie`. */
  readonly forwardHeaders?: readonly string[];
  /** Allowed `Origin` values (DNS rebinding guard). Requests without `Origin` pass; others need a listed origin. */
  readonly allowedOrigins?: readonly string[];
  /** Largest JSON-RPC request body accepted, in bytes; bigger ones get 413. Default 1 MiB. */
  readonly maxBodyBytes?: number;
  /**
   * Caching hint of `tools/list` and `server/discover` (version 2026-07-28). Default 5 minutes, `private`: reused only
   * with the same credentials. `public` lets a shared proxy hand the tool list to anyone.
   */
  readonly cache?: { readonly ttlMs?: number; readonly scope?: 'public' | 'private' };
  /**
   * Largest number of tools per `tools/list` page (a positive integer). When set, a longer list is split into pages:
   * the result carries an opaque `nextCursor` while tools remain, and the client sends it back as `params.cursor`;
   * a cursor the server did not hand out is an `invalidParams` error. Default: no pages, every tool in one result
   * and any `cursor` ignored.
   */
  readonly toolsPageSize?: number;
  /** Standard Schema → JSON Schema for the tool input schemas. */
  readonly schemaConverter?: SchemaConverter;
}

export interface McpServer {
  /** Streamable HTTP endpoint: mount it on a route (`POST /mcp`) or serve it directly. */
  fetch(request: Request): Promise<Response>;
  readonly tools: readonly McpTool[];
}

function selectRoutes(app: McpApp, selection: McpServerOptions['tools']): McpRoute[] {
  if (selection === undefined || !Array.isArray(selection)) {
    const tag = (selection as { readonly tag: string } | undefined)?.tag ?? 'mcp';
    return app.routes.filter((route) => route.meta.tags.has(tag));
  }
  return (selection as readonly string[]).map((key) => {
    const route = app.routes.find((candidate) => `${candidate.method} ${candidate.path}` === key);
    if (route === undefined) throw new Error(`@tupik/mcp: ${key} is not a route of the app; list routes as 'METHOD /path' (e.g. 'GET /users/:id')`);
    return route;
  });
}

function negotiate(params: unknown): string {
  const requested = (params as { protocolVersion?: unknown } | undefined)?.protocolVersion;
  return (MCP_PROTOCOL_VERSIONS as readonly unknown[]).includes(requested) ? String(requested) : MCP_PROTOCOL_VERSIONS[0];
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text === '') return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

const KNOWN_VERSIONS: ReadonlySet<string> = new Set([...MCP_PROTOCOL_VERSIONS, ...MCP_STATELESS_VERSIONS]);
const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000;

/**
 * MCP server (Streamable HTTP, JSON-RPC 2.0, stateless) over a Tupik app. It
 * answers clients of version 2026-07-28 (no handshake) and of the versions
 * with `initialize` on the same endpoint, choosing by request.
 * Opted-in routes become tools; a call is a request to `app.fetch`, so access
 * rules, the principal (from the forwarded headers), validation and response
 * shaping all apply. Classified `pii`/`health` fields are removed from the
 * result unless `allowDataClasses` lists them.
 */
export function createMcpServer(app: McpApp, options: McpServerOptions = {}): McpServer {
  const bindings = new Map<string, ToolBinding>();
  for (const route of selectRoutes(app, options.tools)) {
    const binding = bindTool(route, options.schemaConverter);
    const taken = bindings.get(binding.tool.name);
    if (taken !== undefined) {
      throw new Error(`@tupik/mcp: ${taken.route.method} ${taken.route.path} and ${route.method} ${route.path} both become tool "${binding.tool.name}"; rename one route so the tool names are unique`);
    }
    bindings.set(binding.tool.name, binding);
  }
  const tools = [...bindings.values()].map((binding) => binding.tool);
  const allowed = new Set<DataClass>(options.allowDataClasses ?? []);
  const forward = (options.forwardHeaders ?? ['authorization', 'cookie']).map((name) => name.toLowerCase());
  const origins = new Set(options.allowedOrigins ?? []);
  const maxBodyBytes = options.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;
  const cacheHint = { ttlMs: options.cache?.ttlMs ?? DEFAULT_CACHE_TTL_MS, cacheScope: options.cache?.scope ?? 'private' };
  if (!Number.isSafeInteger(cacheHint.ttlMs) || cacheHint.ttlMs < 0) throw new RangeError('@tupik/mcp: cache.ttlMs must be a non-negative integer (milliseconds)');
  const serverInfo = { name: options.name ?? 'tupik', version: options.version ?? '0.0.0' };
  const capabilities = { tools: { listChanged: false } };
  const instructions = options.instructions === undefined ? {} : { instructions: options.instructions };
  if (!Number.isFinite(maxBodyBytes) || maxBodyBytes < 0) throw new RangeError('@tupik/mcp: maxBodyBytes must be a non-negative number');
  const pageSize = options.toolsPageSize;
  if (pageSize !== undefined && (!Number.isSafeInteger(pageSize) || pageSize < 1)) throw new RangeError('@tupik/mcp: toolsPageSize must be a positive integer');

  /** `tools/list` result: every tool, or one page of them when `toolsPageSize` is set. */
  function listTools(params: unknown): { readonly tools: readonly McpTool[]; readonly nextCursor?: string } {
    if (pageSize === undefined) return { tools };
    const page = pageOf(tools, pageSize, params);
    return page.nextCursor === undefined ? { tools: page.items } : { tools: page.items, nextCursor: page.nextCursor };
  }

  function bindingOf(params: unknown): ToolBinding {
    const name = (params as { name?: unknown } | undefined)?.name;
    const binding = typeof name === 'string' ? bindings.get(name) : undefined;
    if (binding === undefined) throw new JsonRpcError(JSON_RPC_ERRORS.invalidParams, `Unknown tool ${JSON.stringify(name)}; call tools/list for the available tools`);
    return binding;
  }

  /** Runs the tool; `extraHeaders` go to the app call on top of the forwarded ones. */
  async function runTool(request: Request, params: unknown, extraHeaders: readonly [string, string][] = []): Promise<{ readonly data: unknown; readonly result: Record<string, unknown> }> {
    const binding = bindingOf(params);
    const target = callTarget(binding, (params as { arguments?: unknown }).arguments);
    const headers = new Headers();
    for (const header of forward) {
      const value = request.headers.get(header);
      if (value !== null) headers.set(header, value);
    }
    for (const [name, value] of extraHeaders) headers.set(name, value);
    if (target.body !== undefined) headers.set('content-type', 'application/json');
    // Joined to the origin, not resolved against it: a path starting with `//` must stay a path, never become a host.
    const response = await app.fetch(new Request(`${new URL(request.url).origin}${target.path}`, {
      method: binding.route.method,
      headers,
      ...(target.body === undefined ? {} : { body: target.body }),
    }));
    const { data, removed } = redact(binding.route, response.status, await readBody(response), allowed);
    const result: Record<string, unknown> = {
      content: [{ type: 'text', text: JSON.stringify(data) }],
      isError: response.status >= 400,
    };
    if (removed.length > 0) result['_meta'] = { 'tupik/removed': removed };
    return { data, result };
  }

  async function callTool(request: Request, params: unknown): Promise<unknown> {
    const { data, result } = await runTool(request, params);
    // These versions only take an object here.
    return isRecord(data) ? { ...result, structuredContent: data } : result;
  }

  async function callToolStateless(request: Request, params: unknown): Promise<Record<string, unknown>> {
    try {
      const { data, result } = await runTool(request, params, traceHeaders(params));
      return data === null ? result : { ...result, structuredContent: data };
    } catch (error) {
      // Wrong arguments of a known tool are a tool result, so the model reads the message and corrects the call.
      if (!(error instanceof JsonRpcError) || !bindings.has((params as { name: string }).name)) throw error;
      return { content: [{ type: 'text', text: error.message }], isError: true };
    }
  }

  type Method = (request: Request, params: unknown) => unknown;
  const METHODS: Readonly<Record<string, Method>> = {
    initialize: (_request, params) => ({ protocolVersion: negotiate(params), capabilities, serverInfo, ...instructions }),
    ping: () => ({}),
    'tools/list': (_request, params) => listTools(params),
    'tools/call': callTool,
  };
  const STATELESS_METHODS: Readonly<Record<string, Method>> = {
    'server/discover': () => ({ supportedVersions: MCP_STATELESS_VERSIONS, capabilities, ...instructions, ...cacheHint }),
    'tools/list': (_request, params) => ({ ...listTools(params), ...cacheHint }),
    'tools/call': callToolStateless,
  };

  async function dispatch(request: Request, message: JsonRpcRequest & { readonly id: string | number }): Promise<Response> {
    const { id, params } = message;
    const stateless = isStatelessRequest(request.headers, params);
    const methods = stateless ? STATELESS_METHODS : METHODS;
    if (stateless) {
      try {
        checkStatelessRequest(request.headers, message);
        if (message.method === 'tools/call') {
          const { name, arguments: args } = params as { name?: unknown; arguments?: unknown };
          checkHeaderParams(request.headers, bindings.get(String(name))?.headerParams ?? [], args);
        }
      } catch (error) {
        if (error instanceof JsonRpcError) return jsonRpcError(id, error.code, error.message, 400, error.data);
        throw error;
      }
    }
    const method = Object.hasOwn(methods, message.method) ? methods[message.method] : undefined;
    if (method === undefined) return jsonRpcError(id, JSON_RPC_ERRORS.methodNotFound, `Method not found: ${message.method}`, stateless ? 404 : 200);
    try {
      const result = await method(request, params);
      if (!stateless) return jsonRpcResult(id, result);
      const fields = result as Record<string, unknown>;
      return jsonRpcResult(id, { resultType: 'complete', ...fields, _meta: { ...metaOf(fields), [SERVER_INFO_KEY]: serverInfo } });
    } catch (error) {
      if (error instanceof JsonRpcError) return jsonRpcError(id, error.code, error.message, 200, error.data);
      return jsonRpcError(id, JSON_RPC_ERRORS.internal, 'Internal error');
    }
  }

  return {
    tools,
    async fetch(request: Request): Promise<Response> {
      const origin = request.headers.get('origin');
      if (origin !== null && !origins.has(origin)) {
        return jsonRpcError(null, JSON_RPC_ERRORS.invalidRequest, `Origin ${origin} is not allowed: add it to createMcpServer({ allowedOrigins })`, 403);
      }
      if (request.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } });
      const text = await readBodyText(request, maxBodyBytes);
      if (text === undefined) return jsonRpcError(null, JSON_RPC_ERRORS.invalidRequest, `Payload too large: the limit is ${maxBodyBytes} bytes`, 413);
      const parsed = parseMessage(text);
      if (parsed.kind === 'invalid') return parsed.response;
      const id = parsed.kind === 'request' ? parsed.request.id : null;
      const version = request.headers.get('mcp-protocol-version');
      if (version !== null && !KNOWN_VERSIONS.has(version) && !(parsed.kind === 'request' && isStatelessRequest(request.headers, parsed.request.params))) {
        const { code, message, data } = unsupportedVersion(version);
        return jsonRpcError(id, code, message, 400, data);
      }
      if (parsed.kind === 'notification') return new Response(null, { status: 202 });
      return dispatch(request, parsed.request);
    },
  };
}
