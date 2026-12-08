import type { DataClass } from '@tupik/core';
import type { SchemaConverter } from '@tupik/openapi';
import { JSON_RPC_ERRORS, JsonRpcError, jsonRpcError, jsonRpcResult, MCP_PROTOCOL_VERSIONS, parseMessage } from './protocol.js';
import type { JsonRpcRequest } from './protocol.js';
import { DEFAULT_MAX_BODY_BYTES, readBodyText } from './body.js';
import { redact } from './redact.js';
import { bindTool, callTarget } from './tools.js';
import type { McpRoute, McpTool, ToolBinding } from './tools.js';

export { JSON_RPC_ERRORS, JsonRpcError, MCP_PROTOCOL_VERSIONS } from './protocol.js';
export type { McpRoute, McpTool, McpToolAnnotations } from './tools.js';

/** The app slice the server needs (a `TupikApp` fits). */
export interface McpApp {
  readonly routes: readonly McpRoute[];
  fetch(request: Request): Promise<Response>;
}

export interface McpServerOptions {
  /** `serverInfo` sent on `initialize`. Default `tupik` / `0.0.0`. */
  readonly name?: string;
  readonly version?: string;
  /** Free text for the model on `initialize`. */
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

/**
 * MCP server (Streamable HTTP, JSON-RPC 2.0, stateless) over a Tupik app.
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
  if (!Number.isFinite(maxBodyBytes) || maxBodyBytes < 0) throw new RangeError('@tupik/mcp: maxBodyBytes must be a non-negative number');

  async function callTool(request: Request, params: unknown): Promise<unknown> {
    const name = (params as { name?: unknown } | undefined)?.name;
    const binding = typeof name === 'string' ? bindings.get(name) : undefined;
    if (binding === undefined) throw new JsonRpcError(JSON_RPC_ERRORS.invalidParams, `Unknown tool ${JSON.stringify(name)}; call tools/list for the available tools`);
    const target = callTarget(binding, (params as { arguments?: unknown }).arguments);
    const headers = new Headers();
    for (const header of forward) {
      const value = request.headers.get(header);
      if (value !== null) headers.set(header, value);
    }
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
    if (typeof data === 'object' && data !== null && !Array.isArray(data)) result['structuredContent'] = data;
    if (removed.length > 0) result['_meta'] = { 'tupik/removed': removed };
    return result;
  }

  const METHODS: Readonly<Record<string, (request: Request, params: unknown) => unknown>> = {
    initialize: (_request, params) => ({
      protocolVersion: negotiate(params),
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: options.name ?? 'tupik', version: options.version ?? '0.0.0' },
      ...(options.instructions === undefined ? {} : { instructions: options.instructions }),
    }),
    ping: () => ({}),
    'tools/list': () => ({ tools }),
    'tools/call': callTool,
  };

  async function dispatch(request: Request, message: JsonRpcRequest & { readonly id: string | number }): Promise<Response> {
    const method = Object.hasOwn(METHODS, message.method) ? METHODS[message.method] : undefined;
    if (method === undefined) return jsonRpcError(message.id, JSON_RPC_ERRORS.methodNotFound, `Method not found: ${message.method}`);
    try {
      return jsonRpcResult(message.id, await method(request, message.params));
    } catch (error) {
      if (error instanceof JsonRpcError) return jsonRpcError(message.id, error.code, error.message);
      return jsonRpcError(message.id, JSON_RPC_ERRORS.internal, 'Internal error');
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
      const version = request.headers.get('mcp-protocol-version');
      if (version !== null && !(MCP_PROTOCOL_VERSIONS as readonly string[]).includes(version)) {
        return jsonRpcError(null, JSON_RPC_ERRORS.invalidRequest, `Unsupported MCP-Protocol-Version ${version}`, 400);
      }
      const text = await readBodyText(request, maxBodyBytes);
      if (text === undefined) return jsonRpcError(null, JSON_RPC_ERRORS.invalidRequest, `Payload too large: the limit is ${maxBodyBytes} bytes`, 413);
      const parsed = parseMessage(text);
      if (parsed.kind === 'invalid') return parsed.response;
      if (parsed.kind === 'notification') return new Response(null, { status: 202 });
      return dispatch(request, parsed.request);
    },
  };
}
