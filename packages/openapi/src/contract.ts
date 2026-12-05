import type { AccessKind, AuthLevel, ClassPaths, RouteDataClasses, RouteMeta, RouteSchema } from '@tupik/core';
import { publicRouteSecurity } from './generator.js';
import type { OpenApiSecurityRequirement, RouteSecurityResolver } from './generator.js';
import { isRecord, jsonSchemaOf } from './schema-json.js';
import type { SchemaConverter } from './schema-json.js';

/**
 * Contract snapshots capture only what is inspectable at runtime: the route
 * set, methods, paths, declared response status codes and whether a request
 * schema exists for `body`/`query`/`params`/`headers`. The TypeScript types
 * behind a Standard Schema (`~standard.types`) are erased at runtime, so shape
 * changes *inside* a schema are NOT detected — use typecheck/tests for that.
 * Routes with metadata (`CompiledRoute.meta`) also record their access kind,
 * auth level and data classes; required body fields are recorded when the body
 * schema exposes a JSON Schema. Route security (scheme names) is recorded only
 * when `snapshotContract` gets a `security` resolver.
 */
export interface ContractSnapshot {
  version: 1;
  generatedWith: string;
  routes: ContractRoute[];
}

export interface ContractRequestFlags {
  body: boolean;
  query: boolean;
  params: boolean;
  headers: boolean;
}

export interface ContractRoute {
  method: string;
  path: string;
  request: ContractRequestFlags;
  /** Declared response status codes, ascending. */
  responses: number[];
  /**
   * Accepted security alternatives, sorted: each is its scheme names joined by
   * `+` (`(none)` for an anonymous `{}` alternative); `[]` means no auth, and
   * `(inherited)` means the route takes the document-level security. Absent
   * when the snapshot was taken without a security resolver.
   */
  security?: string[];
  /** Access kind from the route meta. */
  access?: AccessKind;
  /** Auth level from the route meta. */
  auth?: AuthLevel;
  /** Classified fields, sorted: `body.email:pii`, `response.200.profile.diagnosis:health`. */
  dataClasses?: string[];
  /** Required top-level body fields, sorted (only when the body schema has a JSON Schema). */
  requiredBody?: string[];
}

export type ContractChangeKind =
  | 'route-removed'
  | 'route-added'
  | 'response-removed'
  | 'response-added'
  | 'request-schema-added'
  | 'request-schema-removed'
  | 'method-removed'
  | 'method-added'
  | 'security-changed'
  | 'access-changed'
  | 'data-class-added'
  | 'data-class-removed'
  | 'required-field-added'
  | 'required-field-removed';

/** `warning`: not a removal, but clients may need to handle it (e.g. a new 4xx/5xx). */
export type ContractChangeSeverity = 'breaking' | 'warning' | 'compatible';

export interface ContractChange {
  kind: ContractChangeKind;
  severity: ContractChangeSeverity;
  method: string;
  path: string;
  detail?: string;
}

export interface SnapshotContractOptions {
  generatedWith?: string;
  /** Same resolver as `generateOpenApiDocument`'s `routeSecurity`; recorded per route. */
  security?: RouteSecurityResolver;
  /** Standard Schema → JSON Schema, to learn required body fields of schemas without their own. */
  schemaConverter?: SchemaConverter;
}

export interface ContractAppLike {
  routes: readonly { method: string; path: string; schema?: RouteSchema | undefined; meta?: RouteMeta | undefined }[];
}

const REQUEST_PARTS = ['body', 'query', 'params', 'headers'] as const;

/** Default severity; `response-added` (4xx/5xx → warning) and `security-changed` depend on the detail. */
const SEVERITY: Readonly<Record<ContractChangeKind, ContractChangeSeverity>> = {
  'route-removed': 'breaking',
  'route-added': 'compatible',
  'response-removed': 'breaking',
  'response-added': 'compatible',
  // New requirements break callers that do not send them; removing auth does not.
  'security-changed': 'breaking',
  // Callers must now send a part that previously was not validated at all.
  'request-schema-added': 'breaking',
  'request-schema-removed': 'compatible',
  'method-removed': 'breaking',
  'method-added': 'compatible',
  // Stricter auth breaks callers; looser auth is reported as a warning (data may now be exposed).
  'access-changed': 'breaking',
  // A response field newly classified as pii/health/secret is new sensitive output.
  'data-class-added': 'warning',
  'data-class-removed': 'compatible',
  'required-field-added': 'breaking',
  'required-field-removed': 'compatible',
};

const AUTH_RANK: Readonly<Record<AuthLevel, number>> = { none: 0, optional: 1, required: 2 };
const ACCESS_KINDS: readonly AccessKind[] = ['public', 'authenticated', 'policy', 'owner'];

function classEntries(prefix: string, paths: ClassPaths | undefined): string[] {
  return Object.entries(paths ?? {}).flatMap(([dataClass, list]) => (list ?? []).map((path) => `${prefix}.${path}:${dataClass}`));
}

/** Flat, sorted `slot.path:class` list of a route's data classes. */
export function flattenDataClasses(classes: RouteDataClasses): string[] {
  const entries = [
    ...(['body', 'query', 'params', 'headers'] as const).flatMap((slot) => classEntries(slot, classes[slot])),
    ...Object.entries(classes.response ?? {}).flatMap(([status, paths]) => classEntries(`response.${status}`, paths)),
  ];
  return entries.sort();
}

function requiredBodyOf(schema: RouteSchema | undefined, converter: SchemaConverter | undefined): string[] | undefined {
  if (schema?.body === undefined) return undefined;
  const json = jsonSchemaOf(schema.body, 'input', converter);
  if (json === undefined) return undefined;
  const required = json['required'];
  return Array.isArray(required) ? required.filter((name): name is string => typeof name === 'string').sort() : [];
}

function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function compareRoutes(a: { method: string; path: string }, b: { method: string; path: string }): number {
  return compareStrings(a.path, b.path) || compareStrings(a.method, b.method);
}

function routeKey(method: string, path: string): string {
  return `${method} ${path}`;
}

/** Recorded for a route that inherits the document-level security: distinct from `[]` (no auth). */
const INHERITED_SECURITY = '(inherited)';

function securityNames(requirements: readonly OpenApiSecurityRequirement[] | undefined): string[] {
  if (requirements === undefined) return [INHERITED_SECURITY];
  const names = requirements.map((requirement) => Object.keys(requirement).sort().join('+') || '(none)');
  return [...new Set(names)].sort();
}

function formatSecurity(security: readonly string[]): string {
  return security.length === 0 ? '(none)' : security.join(' | ');
}

/** Builds a deterministic, JSON-serialisable snapshot of the app's route contract. */
export function snapshotContract(app: ContractAppLike, options: SnapshotContractOptions = {}): ContractSnapshot {
  const routes = app.routes.map((r): ContractRoute => {
    const schema = r.schema;
    const responses = schema?.response === undefined
      ? []
      : Object.keys(schema.response).map(Number).filter((code) => Number.isInteger(code)).sort((a, b) => a - b);
    const route: ContractRoute = {
      method: r.method,
      path: r.path,
      request: {
        body: schema?.body !== undefined,
        query: schema?.query !== undefined,
        params: schema?.params !== undefined,
        headers: schema?.headers !== undefined,
      },
      responses,
    };
    if (options.security !== undefined) route.security = securityNames(options.security(r) ?? publicRouteSecurity(r));
    if (r.meta !== undefined) {
      route.access = r.meta.access;
      route.auth = r.meta.auth;
      route.dataClasses = flattenDataClasses(r.meta.dataClasses);
    }
    const requiredBody = requiredBodyOf(schema, options.schemaConverter);
    if (requiredBody !== undefined) route.requiredBody = requiredBody;
    return route;
  });
  routes.sort(compareRoutes);
  return { version: 1, generatedWith: options.generatedWith ?? '@tupik/openapi', routes };
}

function indexRoutes(snapshot: ContractSnapshot): Map<string, ContractRoute> {
  const map = new Map<string, ContractRoute>();
  for (const r of snapshot.routes) {
    const key = routeKey(r.method, r.path);
    if (!map.has(key)) map.set(key, r);
  }
  return map;
}

function pathsOf(routes: Map<string, ContractRoute>): Set<string> {
  const set = new Set<string>();
  for (const r of routes.values()) set.add(r.path);
  return set;
}

const KIND_ORDER: readonly ContractChangeKind[] = [
  'route-removed',
  'route-added',
  'method-removed',
  'method-added',
  'request-schema-added',
  'request-schema-removed',
  'response-removed',
  'response-added',
  'security-changed',
  'access-changed',
  'required-field-added',
  'required-field-removed',
  'data-class-added',
  'data-class-removed',
];

function compareChanges(a: ContractChange, b: ContractChange): number {
  return compareRoutes(a, b)
    || compareStrings(a.detail ?? '', b.detail ?? '')
    || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind);
}

/**
 * Diffs two snapshots. Removing a route/method/response or adding a request
 * schema is `breaking`; the inverse operations are `compatible`, except a new
 * 4xx/5xx response, which is a `warning`. When the previous snapshot recorded
 * security, a change is `security-changed` (`breaking` unless auth was removed). A method
 * removed from a path that still has other methods is `method-removed`; when
 * the whole path disappears it is `route-removed` (and symmetrically for adds).
 * Output is sorted (path, method, detail, kind) and de-duplicated.
 */
export function diffContracts(previous: ContractSnapshot, current: ContractSnapshot): ContractChange[] {
  const prev = indexRoutes(previous);
  const curr = indexRoutes(current);
  const prevPaths = pathsOf(prev);
  const currPaths = pathsOf(curr);
  const out = new Map<string, ContractChange>();

  const push = (kind: ContractChangeKind, method: string, path: string, detail?: string, severity = SEVERITY[kind]): void => {
    const change: ContractChange = detail === undefined
      ? { kind, severity, method, path }
      : { kind, severity, method, path, detail };
    out.set(`${kind}\u0000${method}\u0000${path}\u0000${detail ?? ''}`, change);
  };

  for (const [key, before] of prev) {
    const after = curr.get(key);
    if (after === undefined) {
      push(currPaths.has(before.path) ? 'method-removed' : 'route-removed', before.method, before.path);
      continue;
    }
    for (const part of REQUEST_PARTS) {
      if (!before.request[part] && after.request[part]) push('request-schema-added', after.method, after.path, part);
      if (before.request[part] && !after.request[part]) push('request-schema-removed', after.method, after.path, part);
    }
    const beforeCodes = new Set(before.responses);
    const afterCodes = new Set(after.responses);
    for (const code of beforeCodes) {
      if (!afterCodes.has(code)) push('response-removed', after.method, after.path, String(code));
    }
    for (const code of afterCodes) {
      if (!beforeCodes.has(code)) push('response-added', after.method, after.path, String(code), code >= 400 ? 'warning' : 'compatible');
    }
    // Both sides must have been taken with a security resolver; an absent field is not "no auth".
    if (before.security !== undefined && after.security !== undefined) {
      if (formatSecurity(before.security) !== formatSecurity(after.security)) {
        const detail = `${formatSecurity(before.security)} -> ${formatSecurity(after.security)}`;
        push('security-changed', after.method, after.path, detail, after.security.length === 0 ? 'compatible' : 'breaking');
      }
    }
    diffMetaFacts(before, after, push);
  }
  for (const [key, after] of curr) {
    if (!prev.has(key)) push(prevPaths.has(after.path) ? 'method-added' : 'route-added', after.method, after.path);
  }

  return [...out.values()].sort(compareChanges);
}

type PushChange = (kind: ContractChangeKind, method: string, path: string, detail?: string, severity?: ContractChangeSeverity) => void;

function diffLists(before: readonly string[] | undefined, after: readonly string[] | undefined, onAdded: (item: string) => void, onRemoved: (item: string) => void): void {
  if (before === undefined || after === undefined) return;
  for (const item of after) if (!before.includes(item)) onAdded(item);
  for (const item of before) if (!after.includes(item)) onRemoved(item);
}

/** Access, data class and required-field changes; facts an older baseline lacks are not compared. */
function diffMetaFacts(before: ContractRoute, after: ContractRoute, push: PushChange): void {
  const { method, path } = after;
  if (before.auth !== undefined && after.auth !== undefined && (before.access !== after.access || before.auth !== after.auth)) {
    const severity = AUTH_RANK[after.auth] > AUTH_RANK[before.auth] ? 'breaking' : 'warning';
    push('access-changed', method, path, `${before.access ?? '?'}/${before.auth} -> ${after.access ?? '?'}/${after.auth}`, severity);
  }
  diffLists(
    before.dataClasses,
    after.dataClasses,
    (entry) => push('data-class-added', method, path, entry, entry.startsWith('response.') ? 'warning' : 'compatible'),
    (entry) => push('data-class-removed', method, path, entry),
  );
  diffLists(
    before.requiredBody,
    after.requiredBody,
    (field) => push('required-field-added', method, path, `body.${field}`),
    (field) => push('required-field-removed', method, path, `body.${field}`),
  );
}

export function hasBreakingChanges(changes: readonly ContractChange[]): boolean {
  return changes.some((c) => c.severity === 'breaking');
}

const SEVERITY_LABEL: Readonly<Record<ContractChangeSeverity, string>> = { breaking: 'BREAKING', warning: 'WARNING', compatible: 'ok' };

/** `BREAKING route-removed POST /users/:id`, `WARNING response-added GET /a (409)`, `ok route-added GET /health`, or `no changes`. */
export function formatContractChanges(changes: readonly ContractChange[]): string {
  if (changes.length === 0) return 'no changes';
  return changes
    .map((c) => `${SEVERITY_LABEL[c.severity]} ${c.kind} ${c.method} ${c.path}${c.detail === undefined ? '' : ` (${c.detail})`}`)
    .join('\n');
}

function isRoute(value: unknown): value is ContractRoute {
  if (!isRecord(value)) return false;
  const request = value['request'];
  const responses = value['responses'];
  return typeof value['method'] === 'string'
    && typeof value['path'] === 'string'
    && isRecord(request)
    && REQUEST_PARTS.every((part) => typeof request[part] === 'boolean')
    && Array.isArray(responses)
    && responses.every((code) => typeof code === 'number' && Number.isInteger(code))
    && optionalStrings(value['security'])
    && optionalStrings(value['dataClasses'])
    && optionalStrings(value['requiredBody'])
    && (value['access'] === undefined || ACCESS_KINDS.includes(value['access'] as AccessKind))
    && (value['auth'] === undefined || Object.hasOwn(AUTH_RANK, value['auth'] as string));
}

function optionalStrings(value: unknown): boolean {
  return value === undefined || (Array.isArray(value) && value.every((item) => typeof item === 'string'));
}

const OPTIONAL_FACTS = ['security', 'access', 'auth', 'dataClasses', 'requiredBody'] as const;

/** Validates untrusted JSON (e.g. a baseline file) as a `ContractSnapshot`; throws on mismatch. */
export function parseContractSnapshot(value: unknown): ContractSnapshot {
  if (!isRecord(value)) throw new Error('invalid baseline: expected a JSON object');
  if (value['version'] !== 1) throw new Error(`invalid baseline: unsupported version ${JSON.stringify(value['version'])} (expected 1)`);
  const routes = value['routes'];
  if (!Array.isArray(routes)) throw new Error('invalid baseline: "routes" must be an array');
  const parsed: ContractRoute[] = [];
  routes.forEach((r: unknown, i) => {
    if (!isRoute(r)) throw new Error(`invalid baseline: routes[${i}] is malformed`);
    const route: ContractRoute = {
      method: r.method,
      path: r.path,
      request: { body: r.request.body, query: r.request.query, params: r.request.params, headers: r.request.headers },
      responses: [...r.responses],
    };
    for (const fact of OPTIONAL_FACTS) {
      const value = r[fact];
      // Copies keep the parsed snapshot independent of the input JSON.
      if (value !== undefined) Object.assign(route, { [fact]: Array.isArray(value) ? [...value] : value });
    }
    parsed.push(route);
  });
  const generatedWith = value['generatedWith'];
  return { version: 1, generatedWith: typeof generatedWith === 'string' ? generatedWith : 'unknown', routes: parsed };
}
