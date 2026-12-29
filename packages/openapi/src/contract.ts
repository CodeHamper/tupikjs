import type { AccessKind, AuthLevel, ClassPaths, RouteDataClasses, RouteMeta, RouteSchema, StandardSchemaV1 } from '@tupik/core';
import { publicRouteSecurity } from './generator.js';
import type { OpenApiSecurityRequirement, RouteSecurityResolver } from './generator.js';
import { classPath, fieldPaths } from './field-paths.js';
import { isRecord, jsonSchemaOf } from './schema-json.js';
import type { SchemaConverter } from './schema-json.js';

/**
 * Contract snapshots capture what is inspectable at runtime: the route set,
 * methods, paths, declared response status codes and whether a request schema
 * exists for `body`/`query`/`params`/`headers`. Routes with metadata
 * (`CompiledRoute.meta`) also record their access kind, auth level, data
 * classes and declared errors. When a schema exposes a JSON Schema, its property paths, required
 * fields, types and enum values are recorded per slot (`schemas`, version 2), for the
 * request slots and for each declared response status. The TypeScript types
 * behind a Standard Schema (`~standard.types`) are erased at runtime, so shape
 * changes that no JSON Schema describes are NOT detected: use typecheck/tests for those.
 * The snapshot also records what `detectWeakenings` reads: statuses that are not
 * shaped, whether the route is rate limited and the fields a JSON Schema does not list.
 * Route security (scheme names) is recorded only when `snapshotContract` gets a
 * `security` resolver.
 */
export interface ContractSnapshot {
  /** 2 since the schema facts (`schemas`) were added; 1 baselines are still read (they lack those facts). */
  version: 1 | 2;
  generatedWith: string;
  routes: ContractRoute[];
}

/**
 * What a JSON Schema says about one slot (`body`, `query`, `params`, `headers`
 * or `response.<status>`). Paths are relative to the slot: `email`,
 * `address.zip`, `tags[].name`. Recorded only when the schema exposes a JSON Schema.
 */
export interface ContractSchemaFacts {
  /** Every property path, sorted. */
  fields: string[];
  /** Property paths that must be present, sorted (not those inside `anyOf`/`oneOf` branches). */
  required: string[];
  /** Enum values per path: each value as JSON (`"a"`, `1`), sorted. */
  enums: Record<string, string[]>;
  /**
   * JSON types per path, sorted (`['null', 'string']`); the empty path is the slot itself. A path that accepts any type,
   * or whose type cannot be read, has no entry. Absent in baselines written before types were recorded.
   */
  types?: Record<string, string[]>;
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
  /** Errors the route declares (`errors`), sorted: `EMAIL_TAKEN:409`. Those the access rule adds follow from `access`. */
  errors?: string[];
  /** Required top-level body fields, sorted (only when the body schema has a JSON Schema). */
  requiredBody?: string[];
  /** Schema facts per slot (version 2 snapshots only); a slot without a JSON Schema has no entry. */
  schemas?: Record<string, ContractSchemaFacts>;
  /**
   * Field paths per slot that `schemas` does not list, in the syntax of `dataClasses` (`settings.*.token`, or every
   * field of a schema without a JSON Schema whose structure is readable). Read by `detectWeakenings`.
   */
  fields?: Record<string, string[]>;
  /** Declared statuses whose undeclared fields are not cut (`RouteMeta.unshaped`), ascending. */
  unshaped?: number[];
  /** Whether a middleware tagged `rate-limited` (or `rateLimitTag`) guards the route. */
  rateLimited?: boolean;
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
  | 'error-added'
  | 'error-removed'
  | 'error-status-changed'
  | 'required-field-added'
  | 'required-field-removed'
  | 'field-added'
  | 'field-removed'
  | 'enum-added'
  | 'enum-removed'
  | 'enum-value-added'
  | 'enum-value-removed'
  | 'type-changed';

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
  /**
   * Same resolver as `generateOpenApiDocument`'s `routeSecurity`; recorded per route.
   * A route with `auth: 'none'` is recorded as `[]` whatever it returns, as in the document.
   */
  security?: RouteSecurityResolver;
  /** Standard Schema → JSON Schema, to learn required body fields of schemas without their own. */
  schemaConverter?: SchemaConverter;
  /** Tag a rate-limit middleware adds to `meta.tags`. Default `'rate-limited'`. */
  rateLimitTag?: string;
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
  // A code clients never saw; same severity as a new 4xx/5xx response.
  'error-added': 'warning',
  // Clients branch on `code`: once it is gone, that branch never runs.
  'error-removed': 'breaking',
  'error-status-changed': 'breaking',
  'required-field-added': 'breaking',
  'required-field-removed': 'compatible',
  // Request-side defaults; the response side and the direction of each change are set in `diffSchemas`.
  'field-added': 'compatible',
  'field-removed': 'compatible',
  'enum-added': 'breaking',
  'enum-removed': 'compatible',
  'enum-value-added': 'compatible',
  'enum-value-removed': 'breaking',
  'type-changed': 'breaking',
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

/** Sorted `CODE:status` list. A code listed twice counts once, with the status `ctx.fail` answers (the first). */
function errorEntries(errors: RouteMeta['errors']): string[] {
  const statuses = new Map<string, number>();
  for (const { code, status } of errors) if (!statuses.has(code)) statuses.set(code, status);
  return [...statuses].map(([code, status]) => `${code}:${status}`).sort();
}

/** `CODE:status` entries by code (a code may itself have a colon). */
function errorStatuses(entries: readonly string[]): Map<string, string> {
  return new Map(entries.map((entry) => [entry.slice(0, entry.lastIndexOf(':')), entry.slice(entry.lastIndexOf(':') + 1)]));
}

const MAX_FACT_STEPS = 4096;
/** Target of a local `#/...` JSON pointer, or `undefined` when it does not resolve. */
function pointerTarget(root: Record<string, unknown>, ref: string): Record<string, unknown> | undefined {
  if (!ref.startsWith('#/')) return undefined;
  let node: unknown = root;
  for (const raw of ref.slice(2).split('/')) {
    if (!isRecord(node)) return undefined;
    node = node[raw.replace(/~1/g, '/').replace(/~0/g, '~')];
  }
  return isRecord(node) ? node : undefined;
}

function arrayOf(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function jsonTypeOf(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value === 'number' && Number.isInteger(value) ? 'integer' : typeof value;
}

/** Reads the JSON types a node of `root` accepts; `undefined` when it accepts any type or cannot be read. */
function typeReader(root: Record<string, unknown>): (node: Record<string, unknown>) => ReadonlySet<string> | undefined {
  let steps = 0;
  const read = (node: Record<string, unknown>, refs: readonly string[]): ReadonlySet<string> | undefined => {
    if (steps++ > MAX_FACT_STEPS) return undefined;
    const ref = node['$ref'];
    if (typeof ref === 'string') {
      const target = refs.includes(ref) ? undefined : pointerTarget(root, ref);
      return target === undefined ? undefined : read(target, [...refs, ref]);
    }
    const type = node['type'];
    if (typeof type === 'string') return new Set([type]);
    if (isStringList(type)) return new Set(type as string[]);
    if ('const' in node) return new Set([jsonTypeOf(node['const'])]);
    if (Array.isArray(node['enum'])) return new Set(node['enum'].map(jsonTypeOf));
    for (const key of ['anyOf', 'oneOf'] as const) {
      const branches = arrayOf(node[key]).map((branch) => read(branch, refs));
      if (branches.length > 0) return branches.every((types) => types !== undefined) ? new Set(branches.flatMap((types) => [...types])) : undefined;
    }
    // Every `allOf` branch holds, so one that states a type is enough.
    return arrayOf(node['allOf']).map((branch) => read(branch, refs)).find((types) => types !== undefined);
  };
  return (node) => read(node, []);
}

/**
 * Fields, required paths, enum values and types of a JSON Schema. Local `$ref`s are
 * followed; a `$ref` already on the current branch is not expanded again, and a
 * total step budget keeps very large schemas bounded (the budget is deterministic).
 */
export function schemaFacts(root: Record<string, unknown>): ContractSchemaFacts {
  const fields = new Set<string>();
  const required = new Set<string>();
  const enums = new Map<string, Set<string>>();
  // `undefined`: one of the schemas of the path accepts any type.
  const types = new Map<string, Set<string> | undefined>();
  const typesOf = typeReader(root);
  let steps = 0;

  /** Types of a slot, field or array item. A field of several union branches has the types of all of them. */
  const addTypes = (node: Record<string, unknown>, path: string): void => {
    const found = typesOf(node);
    const known = types.has(path) ? types.get(path) : new Set<string>();
    types.set(path, found === undefined || known === undefined ? undefined : new Set([...known, ...found]));
  };

  const visit = (node: Record<string, unknown>, prefix: string, optional: boolean, refs: readonly string[]): void => {
    if (steps++ > MAX_FACT_STEPS) return;
    const ref = node['$ref'];
    if (typeof ref === 'string') {
      const target = pointerTarget(root, ref);
      if (target !== undefined && !refs.includes(ref)) visit(target, prefix, optional, [...refs, ref]);
      return;
    }
    if (Array.isArray(node['enum']) && prefix !== '') {
      const values = enums.get(prefix) ?? new Set<string>();
      for (const value of node['enum']) values.add(JSON.stringify(value));
      enums.set(prefix, values);
    }
    for (const branch of arrayOf(node['allOf'])) visit(branch, prefix, optional, refs);
    for (const key of ['anyOf', 'oneOf'] as const) {
      for (const branch of arrayOf(node[key])) visit(branch, prefix, true, refs);
    }
    const items = node['items'];
    if (isRecord(items)) {
      addTypes(items, `${prefix}[]`);
      visit(items, `${prefix}[]`, optional, refs);
    }
    // `required` may name a property another allOf branch declares, so each name is a field too.
    const names = Array.isArray(node['required']) ? node['required'].filter(isString) : [];
    for (const name of names) {
      const path = prefix === '' ? name : `${prefix}.${name}`;
      fields.add(path);
      if (!optional) required.add(path);
    }
    const properties = node['properties'];
    if (!isRecord(properties)) return;
    for (const [name, child] of Object.entries(properties)) {
      const path = prefix === '' ? name : `${prefix}.${name}`;
      fields.add(path);
      if (isRecord(child)) {
        addTypes(child, path);
        visit(child, path, optional, refs);
      }
    }
  };
  addTypes(root, '');
  visit(root, '', false, []);

  const sortedEnums: Record<string, string[]> = {};
  for (const path of [...enums.keys()].sort()) sortedEnums[path] = [...(enums.get(path) ?? [])].sort();
  const sortedTypes: Record<string, string[]> = {};
  for (const path of [...types.keys()].sort()) {
    const found = types.get(path);
    if (found !== undefined && found.size > 0) sortedTypes[path] = [...found].sort();
  }
  return { fields: [...fields].sort(), required: [...required].sort(), enums: sortedEnums, types: sortedTypes };
}

/** Facts of every slot of `schema` that exposes a JSON Schema; `undefined` when none does. */
function schemaSlotsOf(schema: RouteSchema | undefined, converter: SchemaConverter | undefined): Record<string, ContractSchemaFacts> | undefined {
  if (schema === undefined) return undefined;
  const slots: Record<string, ContractSchemaFacts> = {};
  for (const part of REQUEST_PARTS) {
    const slot = schema[part];
    const json = slot === undefined ? undefined : jsonSchemaOf(slot, 'input', converter);
    if (json !== undefined) slots[part] = schemaFacts(json);
  }
  for (const [status, response] of Object.entries(schema.response ?? {})) {
    const json = jsonSchemaOf(response, 'output', converter);
    if (json !== undefined) slots[`response.${status}`] = schemaFacts(json);
  }
  return Object.keys(slots).length === 0 ? undefined : slots;
}

/** Readable field paths per slot that the slot's schema facts do not have; `undefined` when there are none. */
function extraFieldsOf(schema: RouteSchema | undefined, facts: Record<string, ContractSchemaFacts> | undefined): Record<string, string[]> | undefined {
  const slots: Record<string, string[]> = {};
  const add = (slot: string, value: StandardSchemaV1 | undefined): void => {
    if (value === undefined) return;
    const known = new Set((facts?.[slot]?.fields ?? []).map(classPath));
    const extra = [...fieldPaths(value)].filter((path) => !known.has(path)).sort();
    if (extra.length > 0) slots[slot] = extra;
  };
  for (const part of REQUEST_PARTS) add(part, schema?.[part]);
  for (const [status, response] of Object.entries(schema?.response ?? {})) add(`response.${status}`, response);
  return Object.keys(slots).length === 0 ? undefined : slots;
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
    if (options.security !== undefined) route.security = securityNames(publicRouteSecurity(r) ?? options.security(r));
    if (r.meta !== undefined) {
      route.access = r.meta.access;
      route.auth = r.meta.auth;
      route.dataClasses = flattenDataClasses(r.meta.dataClasses);
      route.errors = errorEntries(r.meta.errors);
      route.unshaped = [...(r.meta.unshaped ?? [])].sort((a, b) => a - b);
      route.rateLimited = r.meta.tags.has(options.rateLimitTag ?? 'rate-limited');
    }
    const requiredBody = requiredBodyOf(schema, options.schemaConverter);
    if (requiredBody !== undefined) route.requiredBody = requiredBody;
    const schemas = schemaSlotsOf(schema, options.schemaConverter);
    if (schemas !== undefined) route.schemas = schemas;
    const fields = extraFieldsOf(schema, schemas);
    if (fields !== undefined) route.fields = fields;
    return route;
  });
  routes.sort(compareRoutes);
  return { version: 2, generatedWith: options.generatedWith ?? '@tupik/openapi', routes };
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
  'field-removed',
  'field-added',
  'type-changed',
  'enum-value-removed',
  'enum-added',
  'enum-removed',
  'enum-value-added',
  'data-class-added',
  'data-class-removed',
  'error-removed',
  'error-status-changed',
  'error-added',
];

function compareChanges(a: ContractChange, b: ContractChange): number {
  return compareRoutes(a, b)
    || compareStrings(a.detail ?? '', b.detail ?? '')
    || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind);
}

/**
 * Diffs two snapshots. Removing a route/method/response or adding a request
 * schema is `breaking`; the inverse operations are `compatible`, except a new
 * 4xx/5xx response, which is a `warning`. A declared error code that is gone or
 * answers another status is `breaking`; a new one is a `warning`. When the previous snapshot recorded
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
    diffErrors(before, after, push);
    diffSchemas(before, after, push);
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

/** Declared error codes. A baseline without them (written before they were recorded) is not compared. */
function diffErrors(before: ContractRoute, after: ContractRoute, push: PushChange): void {
  if (before.errors === undefined || after.errors === undefined) return;
  const { method, path } = after;
  const was = errorStatuses(before.errors);
  const now = errorStatuses(after.errors);
  for (const [code, status] of was) {
    const current = now.get(code);
    if (current === undefined) push('error-removed', method, path, `${code} (${status})`);
    else if (current !== status) push('error-status-changed', method, path, `${code} (${status} -> ${current})`);
  }
  for (const [code, status] of now) if (!was.has(code)) push('error-added', method, path, `${code} (${status})`);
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
  // Once both sides carry body facts, `diffSchemas` compares the body's required fields as well.
  if (before.schemas?.['body'] === undefined || after.schemas?.['body'] === undefined) {
    diffLists(
      before.requiredBody,
      after.requiredBody,
      (field) => push('required-field-added', method, path, `body.${field}`),
      (field) => push('required-field-removed', method, path, `body.${field}`),
    );
  }
}

/** List recorded for a path; a field may be called `constructor`, which every object inherits. */
function ownList(lists: Record<string, string[]> | undefined, path: string): string[] | undefined {
  return lists !== undefined && Object.hasOwn(lists, path) ? lists[path] : undefined;
}

/**
 * Severity of a change of JSON types, or `undefined` when the two accept the same values. A caller breaks when a type it
 * sends is refused. A reader breaks when none of what it reads is left, and gets a warning for a type it never saw
 * (a field that became nullable), as for a new enum value. `number` covers `integer`.
 */
function typeChange(was: readonly string[], now: readonly string[], response: boolean): ContractChangeSeverity | undefined {
  const missing = (from: readonly string[], to: readonly string[]): string[] => from.filter((type) => !to.includes(type) && !(type === 'integer' && to.includes('number')));
  const lost = missing(was, now);
  const gained = missing(now, was);
  if (lost.length === 0 && gained.length === 0) return undefined;
  if (!response) return lost.length > 0 ? 'breaking' : 'compatible';
  if (gained.length === 0) return 'compatible';
  // An `integer` that became `number` is still a number to the reader.
  return lost.length > 0 ? 'breaking' : 'warning';
}

/**
 * Fields, required paths, types and enum values per slot. Request side: a new required
 * field and a removed enum value break callers; a removed field is compatible.
 * Response side: a removed field breaks readers, a new enum value and a field that
 * stops being guaranteed are warnings. Slots missing on either side are not compared.
 */
function diffSchemas(before: ContractRoute, after: ContractRoute, push: PushChange): void {
  const { method, path } = after;
  for (const slot of Object.keys(after.schemas ?? {})) {
    const was = before.schemas?.[slot];
    const now = after.schemas?.[slot];
    if (was === undefined || now === undefined) continue;
    const response = slot.startsWith('response.');
    const at = (name: string): string => `${slot}.${name}`;
    diffLists(
      was.fields,
      now.fields,
      (field) => push('field-added', method, path, at(field), 'compatible'),
      (field) => push('field-removed', method, path, at(field), response ? 'breaking' : 'compatible'),
    );
    diffLists(
      was.required,
      now.required,
      (field) => push('required-field-added', method, path, at(field), response ? 'compatible' : 'breaking'),
      (field) => push('required-field-removed', method, path, at(field), response ? 'warning' : 'compatible'),
    );
    for (const [name, nowTypes] of Object.entries(now.types ?? {})) {
      const wasTypes = ownList(was.types, name);
      const severity = wasTypes === undefined ? undefined : typeChange(wasTypes, nowTypes, response);
      if (wasTypes === undefined || severity === undefined) continue;
      push('type-changed', method, path, `${name === '' ? slot : at(name)}: ${wasTypes.join('|')} -> ${nowTypes.join('|')}`, severity);
    }
    const names = [...new Set([...Object.keys(was.enums), ...Object.keys(now.enums)])].sort();
    for (const name of names) {
      const wasValues = ownList(was.enums, name);
      const nowValues = ownList(now.enums, name);
      if (wasValues === undefined && nowValues !== undefined) push('enum-added', method, path, at(name), response ? 'compatible' : 'breaking');
      else if (wasValues !== undefined && nowValues === undefined) push('enum-removed', method, path, at(name), response ? 'warning' : 'compatible');
      else if (wasValues !== undefined && nowValues !== undefined) {
        diffLists(
          wasValues,
          nowValues,
          (value) => push('enum-value-added', method, path, `${at(name)}: ${value}`, response ? 'warning' : 'compatible'),
          (value) => push('enum-value-removed', method, path, `${at(name)}: ${value}`, response ? 'compatible' : 'breaking'),
        );
      }
    }
  }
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

function isSchemaFacts(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const enums = value['enums'];
  const types = value['types'];
  return isStringList(value['fields']) && isStringList(value['required'])
    && isRecord(enums) && Object.values(enums).every(isStringList)
    && (types === undefined || (isRecord(types) && Object.values(types).every(isStringList)));
}

function isSchemas(value: unknown): boolean {
  return value === undefined || (isRecord(value) && Object.values(value).every(isSchemaFacts));
}

function copyLists(lists: Record<string, string[]>): Record<string, string[]> {
  return Object.fromEntries(Object.entries(lists).map(([path, values]) => [path, [...values]]));
}

function copySchemas(schemas: Record<string, ContractSchemaFacts>): Record<string, ContractSchemaFacts> {
  const copy: Record<string, ContractSchemaFacts> = {};
  for (const [slot, facts] of Object.entries(schemas)) {
    copy[slot] = {
      fields: [...facts.fields],
      required: [...facts.required],
      enums: copyLists(facts.enums),
      ...(facts.types === undefined ? {} : { types: copyLists(facts.types) }),
    };
  }
  return copy;
}

function isRoute(value: unknown): value is ContractRoute {
  if (!isRecord(value)) return false;
  const request = value['request'];
  const responses = value['responses'];
  return typeof value['method'] === 'string'
    && typeof value['path'] === 'string'
    && isRecord(request)
    && REQUEST_PARTS.every((part) => typeof request[part] === 'boolean')
    && isStatusList(responses)
    && optionalStrings(value['security'])
    && optionalStrings(value['dataClasses'])
    && optionalStrings(value['requiredBody'])
    && optionalStrings(value['errors'])
    && isSchemas(value['schemas'])
    && (value['fields'] === undefined || (isRecord(value['fields']) && Object.values(value['fields']).every(isStringList)))
    && (value['unshaped'] === undefined || isStatusList(value['unshaped']))
    && (value['rateLimited'] === undefined || typeof value['rateLimited'] === 'boolean')
    && (value['access'] === undefined || ACCESS_KINDS.includes(value['access'] as AccessKind))
    && (value['auth'] === undefined || Object.hasOwn(AUTH_RANK, value['auth'] as string));
}

const isString = (value: unknown): value is string => typeof value === 'string';

function optionalStrings(value: unknown): boolean {
  return value === undefined || (Array.isArray(value) && value.every((item) => typeof item === 'string'));
}

function isStringList(value: unknown): boolean {
  return Array.isArray(value) && value.every(isString);
}

function isStatusList(value: unknown): boolean {
  return Array.isArray(value) && value.every((code) => typeof code === 'number' && Number.isInteger(code));
}

const OPTIONAL_FACTS = ['security', 'access', 'auth', 'dataClasses', 'requiredBody', 'errors', 'unshaped', 'rateLimited'] as const;

/** Validates untrusted JSON (e.g. a baseline file) as a `ContractSnapshot`; throws on mismatch. */
export function parseContractSnapshot(value: unknown): ContractSnapshot {
  if (!isRecord(value)) throw new Error('invalid baseline: expected a JSON object');
  const version = value['version'];
  if (version !== 1 && version !== 2) throw new Error(`invalid baseline: unsupported version ${JSON.stringify(version)} (expected 1 or 2)`);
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
    if (r.schemas !== undefined) route.schemas = copySchemas(r.schemas);
    if (r.fields !== undefined) route.fields = copyLists(r.fields);
    for (const fact of OPTIONAL_FACTS) {
      const value = r[fact];
      // Copies keep the parsed snapshot independent of the input JSON.
      if (value !== undefined) Object.assign(route, { [fact]: Array.isArray(value) ? [...value] : value });
    }
    parsed.push(route);
  });
  const generatedWith = value['generatedWith'];
  return { version, generatedWith: typeof generatedWith === 'string' ? generatedWith : 'unknown', routes: parsed };
}
