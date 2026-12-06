import type { DataClass, RouteMeta, RouteSchema } from '@tupik/core';
import { operationIdOf, routeSchemaConverter } from '@tupik/openapi';
import type { JsonSchemaObject, SchemaConverter } from '@tupik/openapi';
import { JSON_RPC_ERRORS, JsonRpcError } from './protocol.js';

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

export interface ToolBinding {
  readonly tool: McpTool;
  readonly route: McpRoute;
  readonly params: readonly string[];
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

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

/** Binds an opted-in route to its tool definition. */
export function bindTool(route: McpRoute, converter: SchemaConverter | undefined): ToolBinding {
  const params = pathParams(route.path);
  const hints = METHOD_HINTS[route.method] ?? METHOD_HINTS['POST'];
  const label = `${route.method} ${route.path}`;
  return {
    route,
    params,
    tool: {
      name: operationIdOf(route),
      description: `${label} (access: ${route.meta.access}). Arguments: params (path), query and body as the API contract declares them.`,
      inputSchema: inputSchemaOf(route, params, converter),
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
      if (typeof value !== 'string' && typeof value !== 'number') throw invalid(`${binding.tool.name}: arguments.params.${name} is required (string)`);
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
  return { path: text === '' ? path : `${path}?${text}`, body: body === undefined ? undefined : JSON.stringify(body) };
}

/** Copy of `value` without `path` (arrays transparent); `true` in `removed` when something went. */
function omit(value: unknown, path: readonly string[], removed: { found: boolean }): unknown {
  if (Array.isArray(value)) return value.map((item) => omit(item, path, removed));
  const [head, ...rest] = path;
  if (head === undefined || !isRecord(value) || !Object.hasOwn(value, head)) return value;
  if (rest.length === 0) {
    removed.found = true;
    const { [head]: _dropped, ...kept } = value;
    return kept;
  }
  return { ...value, [head]: omit(value[head], rest, removed) };
}

const MODEL_CLASSES: readonly DataClass[] = ['secret', 'health', 'pii'];

/**
 * Removes the classified fields the model may not see: `secret` always,
 * `pii`/`health` unless `allowed`. Returns the data and the removed fields.
 */
export function redact(route: McpRoute, status: number, data: unknown, allowed: ReadonlySet<DataClass>): { readonly data: unknown; readonly removed: string[] } {
  const classes = route.meta.dataClasses.response?.[status] ?? {};
  const removed: string[] = [];
  let value = data;
  for (const dataClass of MODEL_CLASSES) {
    if (dataClass !== 'secret' && allowed.has(dataClass)) continue;
    for (const path of classes[dataClass] ?? []) {
      const flag = { found: false };
      value = omit(value, path.split('.'), flag);
      if (flag.found) removed.push(`${path} (${dataClass})`);
    }
  }
  return { data: value, removed: removed.sort() };
}
