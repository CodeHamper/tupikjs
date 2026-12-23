import type { RouteMeta, RouteSchema } from '@tupik/core';
import { operationIdOf, routeSchemaConverter } from '@tupik/openapi';
import type { JsonSchemaObject, SchemaConverter } from '@tupik/openapi';
import { isRecord, JSON_RPC_ERRORS, JsonRpcError } from './protocol.js';

/** A route as `app.routes` exposes it (a `CompiledRoute` fits). */
export interface McpRoute {
  readonly method: string;
  readonly path: string;
  readonly schema?: RouteSchema | undefined;
  readonly meta: RouteMeta;
}

export interface McpToolAnnotations {
  readonly title: string;
  readonly readOnlyHint: boolean;
  readonly destructiveHint: boolean;
  readonly idempotentHint: boolean;
  readonly openWorldHint: false;
}

/** A tool as `tools/list` describes it. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: JsonSchemaObject;
  readonly annotations: McpToolAnnotations;
}

/** An argument repeated in the `Mcp-Param-<name>` request header (`x-mcp-header` in its JSON Schema). */
export interface HeaderParam {
  readonly header: string;
  readonly path: readonly string[];
}

export interface ToolBinding {
  readonly tool: McpTool;
  readonly route: McpRoute;
  readonly params: readonly string[];
  readonly headerParams: readonly HeaderParam[];
}

/** Method facts for the MCP tool annotations. */
const METHOD_HINTS: Readonly<Record<string, { readonly readOnly: boolean; readonly destructive: boolean; readonly idempotent: boolean }>> = {
  GET: { readOnly: true, destructive: false, idempotent: true },
  HEAD: { readOnly: true, destructive: false, idempotent: true },
  OPTIONS: { readOnly: true, destructive: false, idempotent: true },
  POST: { readOnly: false, destructive: false, idempotent: false },
  PUT: { readOnly: false, destructive: true, idempotent: true },
  PATCH: { readOnly: false, destructive: true, idempotent: false },
  DELETE: { readOnly: false, destructive: true, idempotent: true },
};
const BODY_METHODS: ReadonlySet<string> = new Set(['POST', 'PUT', 'PATCH']);

/** Capture name of a path segment: `:id`, or `*path` (`*` alone is `*`), as the core router reads them. */
function captureName(segment: string): string | undefined {
  if (segment.startsWith(':')) return segment.slice(1);
  if (segment.startsWith('*')) return segment.slice(1) || '*';
  return undefined;
}

function pathParams(path: string): string[] {
  return path.split('/').flatMap((segment) => {
    const name = captureName(segment);
    return name === undefined ? [] : [name];
  });
}

/** JSON Schema of the tool arguments: `{ params?, query?, body? }` from the route contract. */
function inputSchemaOf(route: McpRoute, params: readonly string[], converter: SchemaConverter | undefined): JsonSchemaObject {
  const convert = routeSchemaConverter(route, converter, 'ignore');
  const schema = route.schema;
  const properties: Record<string, JsonSchemaObject> = {};
  const required: string[] = [];
  if (params.length > 0) {
    const declared = schema?.params === undefined ? {} : convert(schema.params, 'params');
    properties['params'] = isRecord(declared['properties'])
      ? { ...declared, required: params }
      : { type: 'object', properties: Object.fromEntries(params.map((name) => [name, { type: 'string' }])), required: [...params] };
    required.push('params');
  }
  if (schema?.query !== undefined) {
    const query = convert(schema.query, 'query');
    properties['query'] = Object.keys(query).length === 0 ? { type: 'object' } : query;
    if (Array.isArray(query['required']) && query['required'].length > 0) required.push('query');
  }
  if (schema?.body !== undefined) {
    properties['body'] = convert(schema.body, 'body');
    required.push('body');
  } else if (BODY_METHODS.has(route.method)) {
    properties['body'] = {};
  }
  return { type: 'object', properties, required, additionalProperties: false };
}

const HTTP_TOKEN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const HEADER_TYPES: ReadonlySet<unknown> = new Set(['string', 'integer', 'boolean']);

/**
 * Arguments annotated with `x-mcp-header`, reached through `properties` only.
 * Clients drop a tool with an invalid annotation, so one throws here instead.
 */
function headerParamsOf(label: string, inputSchema: JsonSchemaObject): HeaderParam[] {
  const found = new Map<string, HeaderParam>();
  const visit = (node: JsonSchemaObject, path: readonly string[]): void => {
    const name = node['x-mcp-header'];
    if (name !== undefined) {
      const refuse = (reason: string): Error => new Error(`@tupik/mcp: ${label} ${path.join('.')}: x-mcp-header ${reason}`);
      if (typeof name !== 'string' || !HTTP_TOKEN.test(name)) throw refuse('must be a valid HTTP header name part, e.g. "Region"');
      if (!HEADER_TYPES.has(node['type'])) throw refuse('is only allowed on a string, integer or boolean');
      if (node['x-data-class'] !== undefined) throw refuse(`would expose a ${String(node['x-data-class'])} field to every proxy on the way; remove it`);
      if (found.has(name.toLowerCase())) throw refuse(`"${name}" is already used by another argument of the tool`);
      found.set(name.toLowerCase(), { header: `Mcp-Param-${name}`, path });
    }
    if (!isRecord(node['properties'])) return;
    for (const [key, child] of Object.entries(node['properties'])) if (isRecord(child)) visit(child, [...path, key]);
  };
  visit(inputSchema, []);
  return [...found.values()];
}

/** Binds an opted-in route to its tool definition. */
export function bindTool(route: McpRoute, converter: SchemaConverter | undefined): ToolBinding {
  const params = pathParams(route.path);
  const hints = METHOD_HINTS[route.method] ?? METHOD_HINTS['POST'];
  const label = `${route.method} ${route.path}`;
  const inputSchema = inputSchemaOf(route, params, converter);
  return {
    route,
    params,
    headerParams: headerParamsOf(label, inputSchema),
    tool: {
      name: operationIdOf(route),
      description: `${label} (access: ${route.meta.access}). Arguments: params (path), query and body as the API contract declares them.`,
      inputSchema,
      annotations: {
        title: label,
        readOnlyHint: hints?.readOnly ?? false,
        destructiveHint: hints?.destructive ?? true,
        idempotentHint: hints?.idempotent ?? false,
        openWorldHint: false,
      },
    },
  };
}

function invalid(message: string): JsonRpcError {
  return new JsonRpcError(JSON_RPC_ERRORS.invalidParams, message);
}

/** `METHOD /path?query` and JSON body of a call; argument errors are JSON-RPC `-32602`. */
export function callTarget(binding: ToolBinding, args: unknown): { readonly path: string; readonly body: string | undefined } {
  if (args !== undefined && !isRecord(args)) throw invalid(`${binding.tool.name}: arguments must be an object { params?, query?, body? }`);
  const params = args?.['params'];
  if (params !== undefined && !isRecord(params)) throw invalid(`${binding.tool.name}: arguments.params must be an object`);
  const path = binding.route.path
    .split('/')
    .map((segment) => {
      const name = captureName(segment);
      if (name === undefined) return segment;
      const value = params?.[name];
      if ((typeof value !== 'string' && typeof value !== 'number') || value === '') throw invalid(`${binding.tool.name}: arguments.params.${name} is required (non-empty string)`);
      // A wildcard takes the rest of the path: its slashes stay separators. A `:param` is one segment.
      // `.` and `..` would be normalized by the URL parser and reach another route, so they are refused.
      const parts = segment.startsWith('*') ? String(value).split('/') : [String(value)];
      if (parts.some((part) => part === '.' || part === '..')) throw invalid(`${binding.tool.name}: arguments.params.${name} must not contain '.' or '..' segments`);
      return parts.map((part) => encodeURIComponent(part)).join('/');
    })
    .join('/');
  const query = args?.['query'];
  if (query !== undefined && !isRecord(query)) throw invalid(`${binding.tool.name}: arguments.query must be an object`);
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    for (const item of Array.isArray(value) ? value : [value]) if (item !== undefined && item !== null) search.append(key, String(item));
  }
  const text = search.toString();
  const body = args?.['body'];
  if (body !== undefined && !BODY_METHODS.has(binding.route.method)) throw invalid(`${binding.tool.name}: ${binding.route.method} takes no body argument`);
  return { path: text === '' ? path : `${path}?${text}`, body: body === undefined ? undefined : JSON.stringify(body) };
}
