import type { AccessKind, HTTPMethod, RouteMeta, RouteSchema, StandardSchemaV1 } from '@tupik/core';
import { problemResponses, routeProblems, securityFor } from './access.js';
import type { OpenApiSecurityRequirement } from './access.js';
import { classifiedJsonSchema, isRecord } from './schema-json.js';
import type { JsonSchemaObject, SchemaConverter, SchemaDirection } from './schema-json.js';

export type { JsonSchemaObject, SchemaConverter } from './schema-json.js';
export type { OpenApiSecurityRequirement } from './access.js';

export interface OpenApiInfo { title: string; version: string; description?: string }
export interface OpenApiParameter { name: string; in: 'path' | 'query' | 'header'; required?: boolean; schema: JsonSchemaObject }
export type OpenApiSecurityScheme =
  | { type: 'http'; scheme: string; bearerFormat?: string; description?: string }
  | { type: 'apiKey'; name: string; in: 'query' | 'header' | 'cookie'; description?: string }
  | { type: 'oauth2'; flows: Record<string, unknown>; description?: string }
  | { type: 'openIdConnect'; openIdConnectUrl: string; description?: string }
  | { type: 'mutualTLS'; description?: string };
export interface OpenApiOperation {
  operationId: string;
  tags?: string[];
  responses: Record<string, unknown>;
  parameters?: OpenApiParameter[];
  requestBody?: { required: boolean; content: Record<string, { schema: JsonSchemaObject }> };
  security?: OpenApiSecurityRequirement[];
  /** Access kind of the route (`public`, `authenticated`, `policy`, `owner`). */
  'x-access'?: AccessKind;
}
export interface OpenApiPathItem {
  get?: OpenApiOperation; post?: OpenApiOperation; put?: OpenApiOperation;
  delete?: OpenApiOperation; patch?: OpenApiOperation; head?: OpenApiOperation; options?: OpenApiOperation;
}
/** Versions the generator writes. Tools read 3.2.1 documents as 3.2.0: a patch release changes no feature. */
export type OpenApiVersion = '3.1.0' | '3.2.0';
export interface OpenApiDocument<TVersion extends OpenApiVersion = '3.1.0'> {
  openapi: TVersion;
  info: OpenApiInfo;
  paths: Record<string, OpenApiPathItem>;
  components?: { securitySchemes: Record<string, OpenApiSecurityScheme> };
  security?: OpenApiSecurityRequirement[];
}

/** Security of one route; `undefined` inherits the document-level `security`. */
export type RouteSecurityResolver = (route: { readonly method: string; readonly path: string }) => OpenApiSecurityRequirement[] | undefined;

export interface GenerateOpenApiOptions<TVersion extends OpenApiVersion = '3.1.0'> {
  /** Version of the document. Default `3.1.0`; `3.2.0` also describes each event of an `eventStream` route. */
  openapiVersion?: TVersion;
  info?: OpenApiInfo;
  /** Standard Schema → JSON Schema. Without it, only schemas exposing `jsonSchema` convert. */
  schemaConverter?: SchemaConverter;
  /** Without `schemaConverter`, a schema with no `jsonSchema` throws (default) or warns and emits `{}`. */
  onMissingConverter?: 'error' | 'warn';
  securitySchemes?: Record<string, OpenApiSecurityScheme>;
  /**
   * Scheme required by routes whose `access` needs a principal. Default: the
   * only entry of `securitySchemes`; without any, routes get no `security`.
   * With several entries and no document-level `security`, it is required as
   * soon as a route takes its security from `access`: the generator throws
   * rather than leave that route without one. With a document-level `security`,
   * such a route gets no `security` of its own and inherits it.
   */
  securityScheme?: string;
  /** Document-level default requirement. */
  security?: OpenApiSecurityRequirement[];
  /**
   * Per-route override of the requirement derived from `access` (`undefined`
   * keeps it). A route with `auth: 'none'` always gets `security: []`: the
   * resolver cannot add a requirement to a public route.
   */
  routeSecurity?: RouteSecurityResolver;
  /**
   * Schema of the JSON in `data` of each event, for routes that answer `text/event-stream` (`undefined` for the others).
   * It becomes the 200 response, in place of a declared one: per event in 3.2, text in 3.1, which cannot describe the events of a stream.
   */
  eventStream?: (route: OpenApiRouteInfo) => StandardSchemaV1 | undefined;
  /** Operation tags. Default: the first static path segment (`/users/:id` → `users`). */
  tags?: (route: OpenApiRouteInfo) => string[] | undefined;
}

const METHOD_KEYS: Record<HTTPMethod, keyof OpenApiPathItem> = {
  GET: 'get', POST: 'post', PUT: 'put', DELETE: 'delete', PATCH: 'patch', HEAD: 'head', OPTIONS: 'options',
};

/**
 * Name of a named route param, as the core router reads it: a segment `:id`
 * or the named wildcard `*path`. A bare `*` has no name and yields `undefined`.
 */
function paramNameOf(segment: string): string | undefined {
  if (segment.length < 2 || (segment[0] !== ':' && segment[0] !== '*')) return undefined;
  return segment.slice(1);
}

/** `/users/:id` and `/files/*path` → `/users/{id}` and `/files/{path}`; a bare `*` stays as written. */
export function toOpenApiPath(path: string): string {
  return path.split('/').map((segment) => {
    const name = paramNameOf(segment);
    return name === undefined ? segment : `{${name}}`;
  }).join('/');
}

function pathParameterNames(path: string): string[] {
  return path.split('/').map(paramNameOf).filter((name): name is string => name !== undefined);
}

/** Header parameters OpenAPI ignores (its spec drops them from `parameters`); they are described elsewhere. */
const RESERVED_HEADERS: ReadonlySet<string> = new Set(['accept', 'content-type', 'authorization']);

type RouteConverter = (schema: StandardSchemaV1, slot: string, direction?: SchemaDirection) => JsonSchemaObject;

export type MissingConverterMode = 'error' | 'warn' | 'ignore';

/**
 * Converter bound to one route: JSON Schema with `x-data-class` marks. A
 * schema that cannot be converted throws (naming the route and slot), warns
 * or silently yields `{}`, per `onMissing`.
 */
export function routeSchemaConverter(
  route: { readonly method: string; readonly path: string },
  converter: SchemaConverter | undefined,
  onMissing: MissingConverterMode = 'error',
): RouteConverter {
  return (schema, slot, direction = 'input') => {
    const json = classifiedJsonSchema(schema, direction, converter);
    if (json !== undefined) return json;
    const message = `@tupik/openapi: ${route.method} ${route.path} ${slot}: the "${schema['~standard'].vendor}" schema has no JSON Schema; `
      + 'pass options.schemaConverter (e.g. z.toJSONSchema) or onMissingConverter: \'warn\'';
    if (onMissing === 'error') throw new Error(message);
    if (onMissing === 'warn') console.warn(message);
    return {};
  };
}

/** Object schema `properties` with their `required` flags. Non-object schemas yield none. */
function objectProperties(json: JsonSchemaObject): { name: string; required: boolean; schema: JsonSchemaObject }[] {
  const properties = json['properties'];
  if (!isRecord(properties)) return [];
  const required = Array.isArray(json['required']) ? json['required'] : [];
  return Object.entries(properties).map(([name, schema]) => ({
    name, required: required.includes(name), schema: isRecord(schema) ? schema : {},
  }));
}

function parametersOf(route: OpenApiRouteInfo, convert: RouteConverter): OpenApiParameter[] {
  const schema = route.schema;
  const pathSchemas = new Map<string, JsonSchemaObject>();
  if (schema?.params !== undefined) {
    for (const p of objectProperties(convert(schema.params, 'params'))) pathSchemas.set(p.name, p.schema);
  }
  const parameters: OpenApiParameter[] = pathParameterNames(route.path).map((name) => ({
    name, in: 'path', required: true, schema: pathSchemas.get(name) ?? { type: 'string' },
  }));
  for (const [slot, location] of [['query', 'query'], ['headers', 'header']] as const) {
    const slotSchema = schema?.[slot];
    if (slotSchema === undefined) continue;
    for (const p of objectProperties(convert(slotSchema, slot))) {
      if (location === 'header' && RESERVED_HEADERS.has(p.name.toLowerCase())) continue;
      parameters.push({ name: p.name, in: location, required: p.required, schema: p.schema });
    }
  }
  return parameters;
}

function pascal(text: string): string {
  return text.split(/[^A-Za-z0-9]+/).filter((word) => word !== '').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join('');
}

/** `GET /users/:id/avatar-url` → `getUsersByIdAvatarUrl`; `/` → `getRoot`; `*` → `Wildcard`. */
export function operationIdOf(route: { readonly method: string; readonly path: string }): string {
  const words = route.path.split('/').filter((segment) => segment !== '').map((segment) => {
    if (segment.startsWith(':')) return 'By' + pascal(segment.slice(1));
    if (segment.startsWith('*')) return 'Wildcard' + pascal(segment.slice(1));
    return pascal(segment);
  });
  return route.method.toLowerCase() + (words.join('') || 'Root');
}

function defaultTags(route: OpenApiRouteInfo): string[] | undefined {
  const first = route.path.split('/').find((segment) => segment !== '');
  return first === undefined || first.startsWith(':') || first.startsWith('*') ? undefined : [first];
}

const STATUS_DESCRIPTIONS: Readonly<Record<string, string>> = {
  '200': 'OK', '201': 'Created', '202': 'Accepted', '204': 'No Content',
  '400': 'Bad Request', '401': 'Unauthorized', '403': 'Forbidden', '404': 'Not Found',
  '409': 'Conflict', '422': 'Unprocessable Content', '500': 'Internal Server Error',
};

/**
 * Response object for one declared `schema.response` entry. 204 carries no
 * body (RFC 9110 §15.3.5), so its schema is not converted.
 */
function describeResponse(status: string, schema: StandardSchemaV1, convert: RouteConverter): Record<string, unknown> {
  const description = STATUS_DESCRIPTIONS[status] ?? `Response ${status}`;
  if (status === '204') return { description };
  return { description, content: { 'application/json': { schema: convert(schema, `response ${status}`, 'output') } } };
}

/**
 * 200 response of a Server-Sent Events route. `itemSchema` (3.2) applies to each parsed event, whose `data` is text
 * that holds JSON, so the schema of the application goes in `contentSchema`.
 */
function describeEventStream(schema: StandardSchemaV1, version: OpenApiVersion, convert: RouteConverter): Record<string, unknown> {
  const data = convert(schema, 'eventStream', 'output');
  const mediaType = version === '3.1.0' ? { schema: { type: 'string' } } : {
    itemSchema: {
      type: 'object',
      required: ['data'],
      properties: {
        data: { type: 'string', contentMediaType: 'application/json', contentSchema: data },
        event: { type: 'string' },
        id: { type: 'string' },
        retry: { type: 'integer', minimum: 0 },
      },
    },
  };
  return { description: 'Server-Sent Events', content: { 'text/event-stream': mediaType } };
}

/**
 * Route view consumed by the generator. It omits `pipeline`, whose parameter is
 * contravariant in `deps`, so any `TupikApp<TDeps>` (or `CompiledRoute<TDeps>`)
 * is accepted regardless of its service types.
 */
export interface OpenApiRouteInfo {
  readonly method: HTTPMethod;
  readonly path: string;
  readonly schema?: RouteSchema | undefined;
  /** Access, data classes and errors (`CompiledRoute.meta`); hand-built route lists may omit it. */
  readonly meta?: RouteMeta;
}

/** Scheme of a route that needs a principal, by route; `undefined` when there is no scheme at all. */
type SchemeOf = (route: OpenApiRouteInfo) => string | undefined;

/**
 * Scheme for routes that need a principal. Throws at once when `securityScheme`
 * names an unknown scheme, and for the first route that needs one when several
 * schemes exist, none was chosen and the document has no `security`: guessing
 * would document the wrong one, and none at all would document the route as
 * anonymous. With a document-level `security`, such a route states nothing
 * and inherits that requirement.
 */
function defaultScheme(options: GenerateOpenApiOptions<OpenApiVersion>): SchemeOf {
  const names = Object.keys(options.securitySchemes ?? {});
  const scheme = options.securityScheme;
  if (scheme === undefined) {
    if (names.length < 2) return () => names[0];
    if (options.security !== undefined) return () => undefined;
    return (route) => {
      const need = route.meta?.auth === 'optional' ? 'takes its security from its access' : 'needs a principal';
      throw new Error(
        `@tupik/openapi: ${route.method} ${route.path} ${need} and securitySchemes has several entries (${names.join(', ')}): ` +
          'set securityScheme to the one access requires, state the security of the route with routeSecurity, or set a document-level security',
      );
    };
  }
  if (!names.includes(scheme)) {
    throw new Error(`@tupik/openapi: securityScheme "${scheme}" is not in securitySchemes (${names.join(', ') || 'none'})`);
  }
  return () => scheme;
}

/**
 * Security a public route states on its own: `[]` for `auth: 'none'`, so the
 * document-level requirement does not reach it; `undefined` means it inherits.
 * `snapshotContract` uses it too, so the contract agrees with the document.
 */
export function publicRouteSecurity(route: { readonly meta?: RouteMeta | undefined }): OpenApiSecurityRequirement[] | undefined {
  return route.meta?.auth === 'none' ? [] : undefined;
}

/** Public route first (the resolver cannot make it require a principal), then `routeSecurity`, then `access`. */
function routeSecurity(route: OpenApiRouteInfo, options: GenerateOpenApiOptions<OpenApiVersion>, schemeOf: SchemeOf): OpenApiSecurityRequirement[] | undefined {
  const stated = publicRouteSecurity(route);
  if (stated !== undefined) return stated;
  const custom = options.routeSecurity?.(route);
  if (custom !== undefined) return custom;
  if (route.meta === undefined) return undefined;
  const scheme = schemeOf(route);
  return scheme === undefined ? undefined : securityFor(route.meta.auth, scheme);
}

/**
 * Builds an OpenAPI 3.1 (or 3.2, with `openapiVersion`) document: path/query/header parameters and bodies from
 * the route schemas, a stable unique `operationId` per operation, tags and
 * security. Throws when a schema cannot be converted (see `onMissingConverter`).
 */
export function generateOpenApiDocument(app: { readonly routes: readonly OpenApiRouteInfo[] }, options: GenerateOpenApiOptions<'3.2.0'> & { openapiVersion: '3.2.0' }): OpenApiDocument<'3.2.0'>;
export function generateOpenApiDocument(app: { readonly routes: readonly OpenApiRouteInfo[] }, options?: GenerateOpenApiOptions): OpenApiDocument;
export function generateOpenApiDocument(app: { readonly routes: readonly OpenApiRouteInfo[] }, options: GenerateOpenApiOptions<OpenApiVersion> = {}): OpenApiDocument<OpenApiVersion> {
  const version = options.openapiVersion ?? '3.1.0';
  const tagsOf = options.tags ?? defaultTags;
  const schemeOf = defaultScheme(options);
  const paths: Record<string, OpenApiPathItem> = {};
  const operationIds = new Set<string>();

  for (const route of app.routes) {
    const convert = routeSchemaConverter(route, options.schemaConverter, options.onMissingConverter ?? 'error');
    const openApiPath = toOpenApiPath(route.path);
    const item = (paths[openApiPath] ??= {});
    const key = METHOD_KEYS[route.method];

    const responses: Record<string, unknown> = {};
    let hasSuccess = false;
    const responseSchemas = route.schema?.response;
    if (responseSchemas !== undefined) {
      for (const [status, schema] of Object.entries(responseSchemas)) {
        if (status.startsWith('2')) hasSuccess = true;
        responses[status] = describeResponse(status, schema, convert);
      }
    }
    const eventSchema = options.eventStream?.(route);
    if (eventSchema !== undefined) responses['200'] = describeEventStream(eventSchema, version, convert);
    else if (!hasSuccess) responses['200'] = { description: 'Successful response' };

    const baseId = operationIdOf(route);
    let operationId = baseId;
    for (let n = 2; operationIds.has(operationId); n += 1) operationId = `${baseId}_${n}`;
    operationIds.add(operationId);

    const operation: OpenApiOperation = { operationId, responses };
    const tags = tagsOf(route);
    if (tags !== undefined && tags.length > 0) operation.tags = tags;
    const parameters = parametersOf(route, convert);
    if (parameters.length > 0) operation.parameters = parameters;

    const bodySchema = route.schema?.body;
    if (bodySchema !== undefined) {
      operation.requestBody = {
        required: true,
        content: { 'application/json': { schema: convert(bodySchema, 'body') } },
      };
      // An explicit `schema.response[400]` takes precedence over the default.
      responses['400'] ??= {
        description: 'Validation error',
        content: { 'application/problem+json': { schema: { type: 'object' } } },
      };
    }
    if (route.meta !== undefined) {
      // Explicit `schema.response` entries win over the generated problems.
      for (const [status, response] of problemResponses(routeProblems(route.meta))) {
        if (responseSchemas?.[Number(status)] === undefined) responses[status] = response;
      }
      operation['x-access'] = route.meta.access;
    }
    const security = routeSecurity(route, options, schemeOf);
    if (security !== undefined) operation.security = security;

    item[key] = operation;
  }

  const document: OpenApiDocument<OpenApiVersion> = {
    openapi: version,
    info: options.info ?? { title: 'Tupik', version: '0.0.0' },
    paths,
  };
  if (options.securitySchemes !== undefined) document.components = { securitySchemes: options.securitySchemes };
  if (options.security !== undefined) document.security = options.security;
  return document;
}
