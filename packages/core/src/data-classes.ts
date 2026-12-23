import type { InferSchemaOutput, RouteSchema, StandardSchemaV1 } from './types.js';

/**
 * Data classes live on the field schema: `classify(User, { email: 'pii' })`
 * marks the schema instance of `User`'s `email` field, so every schema built
 * from it (`z.array(User)`, `User.extend()`, `.pick()`, `.partial()`, nesting,
 * unions) carries the class too. `classify(z.email(), 'pii')` marks a field
 * directly; a JSON Schema node says `'x-data-class': 'pii'`. The classes of a
 * schema are found by walking its structure (Zod, Valibot, JSON Schema); a
 * path `classify` cannot reach stays on that schema object only.
 * Paths use dots and see through arrays (`'tags.label'`); the values of a
 * dictionary (record, map, catchall, `additionalProperties`) sit at `*`
 * (`'settings.*.token'`).
 */
export type DataClass = 'pii' | 'health' | 'secret';

const CLASSES: readonly unknown[] = ['pii', 'health', 'secret'];

type PrevDepth = [never, 0, 1, 2, 3];

/** Dot paths of `T` (up to 4 levels, arrays are transparent). */
export type DataPath<T, TDepth extends number = 4> = [TDepth] extends [never]
  ? never
  : unknown extends T
    ? string
    : T extends readonly (infer TItem)[]
      ? DataPath<TItem, TDepth>
      : T extends Date | ((...args: never[]) => unknown)
        ? never
        : T extends object
          ? { [K in keyof T & string]: K | `${K}.${DataPath<NonNullable<T[K]>, PrevDepth[TDepth]>}` }[keyof T & string]
          : never;

export type DataClassMap<TSchema extends StandardSchemaV1> = {
  readonly [TPath in DataPath<InferSchemaOutput<TSchema>>]?: DataClass;
};

export interface ClassifyOptions<TSchema extends StandardSchemaV1> {
  /**
   * Fields the response may carry, for schemas without a JSON Schema
   * (Standard Schema does not expose its shape). Anything else is stripped.
   */
  readonly fields?: readonly DataPath<InferSchemaOutput<TSchema>>[];
}

/** Paths per class, e.g. `{ pii: ['email'], secret: ['passwordHash'] }`. */
export type ClassPaths = { readonly [TClass in DataClass]?: readonly string[] };

/** Class paths of every schema slot of a route. */
export interface RouteDataClasses {
  readonly body?: ClassPaths;
  readonly query?: ClassPaths;
  readonly params?: ClassPaths;
  readonly headers?: ClassPaths;
  readonly response?: Readonly<Record<number, ClassPaths>>;
}

interface Classification {
  readonly classes: ClassPaths;
  readonly fields: readonly string[] | undefined;
}

/** Field marks, keyed by schema identity: schemas stay untouched (converters keep working). */
const marks = new WeakMap<object, DataClass>();
/** `fields`, and the paths `classify` found no field schema for. */
const registry = new WeakMap<object, Classification>();

type Node = Record<string, unknown>;
const isObject = (value: unknown): value is Node => typeof value === 'object' && value !== null;
const isNode = (value: unknown): value is Node => isObject(value) || typeof value === 'function';
/** Named object fields (Zod `shape`, Valibot `entries`, JSON Schema `properties`): each key is a path segment. */
const FIELD_KEYS = ['shape', 'entries', 'properties'] as const;
/**
 * Dictionary-like children, whose keys (or items, for sets) are not names:
 * Zod `record`/`map`/`set`/`catchall`, Valibot `record`/`map`/`set` (`key`,
 * `value`) and JSON Schema `additionalProperties`. Their path segment is `*`.
 */
const ANY_KEY_CHILDREN = ['keyType', 'valueType', 'key', 'value', 'catchall', 'additionalProperties'] as const;
/** JSON Schema `patternProperties`: a map of patterns to schemas, each value at `*`. */
const PATTERN_CHILDREN = 'patternProperties';
/**
 * Transparent children, walked at the same path: wrappers, pipes (Zod `in`/`out`,
 * Valibot `pipe`), unions and intersections, arrays and tuples, `$ref` targets.
 */
const TRANSPARENT_CHILDREN = [
  'element',
  'item',
  'items',
  'prefixItems',
  'rest',
  'wrapped',
  'innerType',
  'in',
  'out',
  'left',
  'right',
  'options',
  'anyOf',
  'oneOf',
  'allOf',
  'pipe',
  'jsonSchema',
] as const;
/** The path segment of a dictionary child (any key of a record or map). */
const ANY_KEY = '*';
const joinPath = (path: string, name: string): string => (path === '' ? name : path + '.' + name);

/**
 * Deepest nesting `walk` follows. A schema deeper than this is refused instead
 * of walked partway: its secret or classified fields could sit past the cut.
 */
const MAX_WALK_DEPTH = 256;

/**
 * Calls `visit` with every node reachable from `node` and its dot path. Local
 * `$ref`s resolve against `root` (the JSON Schema being walked); a node already
 * on the way down is not entered again (recursive schemas, via `stack`).
 */
function walk(
  node: unknown,
  path: string,
  visit: (node: Node, path: string) => void,
  root = node,
  stack = new Set<unknown>(),
  depth = 0,
): void {
  if (!isNode(node) || stack.has(node)) return;
  if (depth > MAX_WALK_DEPTH) {
    throw new TypeError(
      `data classes: a schema is nested deeper than ${MAX_WALK_DEPTH} levels; flatten it so its secret and classified fields can be checked`,
    );
  }
  visit(node, path);
  stack.add(node);
  // Zod 4 keeps the structure in `_zod.def`; Valibot and JSON Schema on the node.
  const source = ((node['_zod'] as Node | undefined)?.['def'] ?? node) as Node;
  const child = (value: unknown, at: string, childRoot = root): void => walk(value, at, visit, childRoot, stack, depth + 1);
  for (const key of FIELD_KEYS) {
    const fields = source[key];
    if (isNode(fields)) for (const name in fields) child(fields[name], joinPath(path, name));
  }
  for (const key of ANY_KEY_CHILDREN) for (const item of [source[key]].flat()) child(item, joinPath(path, ANY_KEY));
  const patterns = source[PATTERN_CHILDREN];
  if (isNode(patterns)) for (const name in patterns) child(patterns[name], joinPath(path, ANY_KEY));
  for (const key of TRANSPARENT_CHILDREN) {
    for (const item of [source[key]].flat()) child(item, path, key === 'jsonSchema' ? item : root);
  }
  // Zod and Valibot `lazy` schemas: the getter returns the schema (recursion is cut by `stack`).
  const getter = source['getter'];
  if (typeof getter === 'function') child((getter as () => unknown)(), path);
  const ref = source['$ref'];
  if (typeof ref === 'string' && ref.startsWith('#/')) {
    const target = ref.slice(2).split('/').reduce<unknown>((at, part) => (isNode(at) ? at[part.replace(/~1/g, '/').replace(/~0/g, '~')] : undefined), root);
    walk(target, path, visit, root, stack, depth + 1);
  }
  stack.delete(node);
}

function checked(dataClass: unknown, path: string): DataClass {
  if (!CLASSES.includes(dataClass)) {
    throw new TypeError(`classify: unknown data class '${String(dataClass)}' for '${path}': use 'pii', 'health' or 'secret'`);
  }
  return dataClass as DataClass;
}

/**
 * Marks the fields of `schema` with their data classes (given one class, the
 * schema itself: `email: classify(z.email(), 'pii')`) and returns the same schema.
 */
export function classify<TSchema extends StandardSchemaV1>(schema: TSchema, dataClass: DataClass): TSchema;
export function classify<TSchema extends StandardSchemaV1>(
  schema: TSchema,
  classes: DataClassMap<TSchema>,
  options?: ClassifyOptions<TSchema>,
): TSchema;
export function classify<TSchema extends StandardSchemaV1>(
  schema: TSchema,
  classes: DataClass | DataClassMap<TSchema>,
  options: ClassifyOptions<TSchema> = {},
): TSchema {
  if (typeof classes === 'string') {
    marks.set(schema, checked(classes, ''));
    return schema;
  }
  const kept: { [TClass in DataClass]?: string[] } = {};
  for (const [path, value] of Object.entries(classes as Record<string, unknown>)) {
    const dataClass = checked(value, path);
    let found = false;
    // Standard Schema instances only: a plain JSON Schema node may be shared, it carries `x-data-class` itself.
    walk(schema, '', (node, at) => {
      if (at === path && '~standard' in node) found = !!marks.set(node, dataClass);
    });
    if (!found) (kept[dataClass] ??= []).push(path);
  }
  registry.set(schema, { classes: kept, fields: options.fields });
  return schema;
}

/** Class paths of `schema`: marked fields, `x-data-class` nodes and what `classify` kept on a schema (`{}` for none). */
export function schemaDataClasses(schema: StandardSchemaV1): ClassPaths {
  const found: { [TClass in DataClass]?: string[] } = {};
  const add = (dataClass: unknown, path: string): void => {
    const paths = (found[dataClass as DataClass] ??= []);
    if (!paths.includes(path)) paths.push(path);
  };
  walk(schema, '', (node, path) => {
    const own = marks.get(node) ?? node['x-data-class'];
    if (CLASSES.includes(own)) add(own, path);
    for (const [dataClass, paths] of Object.entries(registry.get(node)?.classes ?? {})) {
      for (const kept of paths) add(dataClass, joinPath(path, kept));
    }
  });
  return found;
}

/** Class paths of a route's schemas, for loggers, error reporters and audits. */
export function routeDataClasses(route: { readonly schema?: RouteSchema | undefined }): RouteDataClasses {
  const result: Record<string, unknown> = {};
  const keep = (target: Record<string, unknown>, key: string, schema: StandardSchemaV1): void => {
    const paths = schemaDataClasses(schema);
    if (Object.keys(paths).length > 0) target[key] = paths;
  };
  for (const [slot, schema] of Object.entries(route.schema ?? {})) {
    if (slot !== 'response') keep(result, slot, schema as StandardSchemaV1);
  }
  const response: Record<string, unknown> = {};
  for (const [status, schema] of Object.entries(route.schema?.response ?? {})) keep(response, status, schema);
  if (Object.keys(response).length > 0) result['response'] = response;
  return result;
}

// ---------------------------------------------------------------------------
// Response shaping
// ---------------------------------------------------------------------------

/**
 * `'strip'` (default) drops fields the response schema does not declare, when
 * its field list is known; `'validate'` also runs the schema and sends its
 * output; `'off'` sends the value as is. Secret fields are removed in every mode. Applies to returned objects and
 * `ctx.json` only (see `compileResponseShaper`).
 */
export type ResponseMode = 'strip' | 'validate' | 'off';

export type JsonSchemaObject = Record<string, unknown>;

/** Standard Schema → JSON Schema (e.g. `z.toJSONSchema`), same as `@tupik/openapi`'s option. */
export type SchemaConverter = (schema: StandardSchemaV1) => JsonSchemaObject | undefined;

export type ResponseShaper = (data: unknown, status: number) => unknown;

/** Allowed keys; `undefined` keeps the value whole. */
type FieldTree = Map<string, FieldTree | undefined>;

/** Allowed keys per dot path; `null` keeps the value at that path whole. */
type FieldKeys = Map<string, Set<string> | null>;

function allow(keys: FieldKeys, path: string, names: readonly string[] | null): void {
  const known = keys.get(path);
  if (known !== null) keys.set(path, names === null ? null : new Set([...(known ?? []), ...names]));
}

function treeAt(keys: FieldKeys, path: string): FieldTree | undefined {
  const names = keys.get(path);
  return names ? new Map([...names].map((name) => [name, treeAt(keys, joinPath(path, name))])) : undefined;
}

/** Field tree of `fields` paths (a listed parent is kept whole). */
function treeFromPaths(paths: readonly string[]): FieldTree | undefined {
  const keys: FieldKeys = new Map([['', new Set()]]);
  for (const path of paths) {
    const segments = path.split('.');
    segments.forEach((segment, index) => allow(keys, segments.slice(0, index).join('.'), [segment]));
    allow(keys, path, null);
  }
  return treeAt(keys, '');
}

/**
 * Field tree of a JSON Schema: closed objects only (union branches merged,
 * items and `$ref` followed); an open object keeps the value whole.
 */
function treeOf(json: JsonSchemaObject): FieldTree | undefined {
  const keys: FieldKeys = new Map();
  walk(json, '', (node, path) => {
    // Under `*` (dictionary values) the fields cannot be named: such a value stays whole.
    if (path.split('.').includes(ANY_KEY)) return;
    const properties = node['properties'];
    const extra = node['additionalProperties'];
    const closed = isNode(properties) && (extra === undefined || extra === false);
    if (closed || extra !== undefined) allow(keys, path, closed ? Object.keys(properties) : null);
  });
  return treeAt(keys, '');
}

/**
 * What `JSON.stringify` writes for `value`: the result of its `toJSON` (an ORM entity, a class), called once.
 * A primitive result (a Date's ISO string) has no fields, so callers keep the original value.
 */
function serialized(value: object): unknown {
  const { toJSON } = value as { toJSON?: unknown };
  return typeof toJSON === 'function' ? toJSON.call(value) : value;
}

function pick(value: unknown, tree: FieldTree): unknown {
  if (!isObject(value)) return value;
  // Cut what is sent, or undeclared fields that `toJSON` adds would leave.
  const json = serialized(value);
  if (Array.isArray(json)) return json.map((item) => pick(item, tree));
  if (!isObject(json)) return value;
  const picked: Record<string, unknown> = {};
  for (const [key, child] of tree) {
    const field = json[key];
    if (field !== undefined) picked[key] = child === undefined ? field : pick(field, child);
  }
  return picked;
}

/** A secret field reached through an accessor, whose value is stored elsewhere in the object. */
interface Hidden {
  readonly value: unknown;
}

/**
 * Copy of `value` without the field at `path` (arrays are transparent; `*`
 * takes every key of a dictionary or every item of an array). The same
 * reference when nothing is removed. It works on what is serialized (`toJSON`),
 * and an accessor (a document's getter over its row) only reads data the object
 * stores under some other name: with `hidden`, that data is looked for by name
 * and by value in every field below.
 */
function omitPath(value: unknown, path: readonly string[], at: number, hidden?: Hidden): unknown {
  const key = path[at];
  if (!isObject(value) || key === undefined) return value;
  const json = serialized(value);
  if (!isObject(json)) return value;
  const any = key === ANY_KEY;
  const last = at === path.length - 1;
  if (Array.isArray(json)) {
    const items = any && last ? [] : json.map((item) => omitPath(item, path, any ? at + 1 : at, hidden));
    return items.length === json.length && items.every((item, index) => item === json[index]) ? value : items;
  }
  if (!any && hidden === undefined) {
    const field = json[key];
    const next = last ? undefined : omitPath(field, path, at + 1);
    if (next === field) return value;
    if ('value' in (Object.getOwnPropertyDescriptor(json, key) ?? {})) {
      const copy = { ...json, [key]: next };
      if (last) delete copy[key];
      // A copied `toJSON` would bring the original back.
      if (typeof copy['toJSON'] === 'function') delete copy['toJSON'];
      return copy;
    }
    hidden = { value: field };
  }
  let changed = false;
  const copy: Record<string, unknown> = {};
  for (const name of Object.keys(json)) {
    const field = json[name];
    // Equal booleans, numbers or empty strings are a coincidence, not the same data.
    const found = any || name === key || (hidden?.value === field && (isObject(field) || (typeof field === 'string' && field !== '')));
    const next = !found ? omitPath(field, path, at, hidden) : last ? undefined : omitPath(field, path, at + 1);
    changed ||= next !== field;
    // Leaves out functions, `toJSON` among them.
    if (next !== undefined && typeof next !== 'function') copy[name] = next;
  }
  return changed ? copy : value;
}

function jsonSchemaOf(schema: StandardSchemaV1, converter: SchemaConverter | undefined): JsonSchemaObject | undefined {
  const own = (schema as { jsonSchema?: unknown }).jsonSchema;
  if (isNode(own)) return own;
  // Standard JSON Schema (`~standard.jsonSchema.output`), exposed by recent Zod/ArkType/Valibot.
  const standard = schema['~standard'] as { jsonSchema?: { output?: (options: { target: string }) => unknown } };
  const output = standard.jsonSchema?.output?.({ target: 'draft-2020-12' });
  if (isNode(output)) return output;
  return converter?.(schema);
}

interface ShapePlan {
  readonly tree: FieldTree | undefined;
  readonly validate: StandardSchemaV1 | undefined;
  readonly secrets: readonly (readonly string[])[];
}

export interface ShaperOptions {
  readonly mode: ResponseMode;
  readonly converter: SchemaConverter | undefined;
  readonly dev: boolean;
  /** `METHOD /path`, for messages. */
  readonly label: string;
  /** Called at compile time for each status whose schema exposes no field list in `'strip'` mode (nothing is cut there). */
  readonly onUnshaped?: (status: number) => void;
}

function issueText(issues: readonly StandardSchemaV1.Issue[]): string {
  return issues
    .map((issue) => '/' + (issue.path ?? []).map((part) => String(typeof part === 'object' ? part.key : part)).join('/') + ': ' + issue.message)
    .join('; ');
}

function planFor(schema: StandardSchemaV1, status: number, options: ShaperOptions): ShapePlan {
  const classification = registry.get(schema);
  let tree: FieldTree | undefined;
  if (options.mode !== 'off') {
    if (classification?.fields !== undefined) tree = treeFromPaths(classification.fields);
    else {
      let json: JsonSchemaObject | undefined;
      try {
        json = jsonSchemaOf(schema, options.converter);
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(
          `${options.label}: could not convert the ${status} response schema to JSON Schema (${reason}); ` +
            "fix schemaConverter, list the fields with classify(schema, classes, { fields }) or set createApp({ response: 'off' })",
        );
      }
      if (json !== undefined) tree = treeOf(json);
      else if (options.mode === 'strip') {
        options.onUnshaped?.(status);
        if (options.dev) {
          console.warn(
            `[tupik] ${options.label}: the ${status} response schema hides its fields, so undeclared fields are sent; ` +
              'set schemaConverter or list the fields with classify(schema, classes, { fields })',
          );
        }
      }
    }
  }
  return {
    tree,
    validate: options.mode === 'validate' ? schema : undefined,
    secrets: (schemaDataClasses(schema).secret ?? []).map((path) => path.split('.')),
  };
}

/**
 * Compiles the response shaping of one route (once, at registration). `undefined` when there is nothing to do.
 * A status with no response schema is not stripped, but the secret fields of every declared schema are removed.
 * Shaping runs through `ctx.json` and returned objects only: a hand-built `Response`, `ctx.text`, `ctx.html`,
 * `ctx.stream` and a returned string bypass it.
 */
export function compileResponseShaper(
  response: Readonly<Record<number, StandardSchemaV1>> | undefined,
  options: ShaperOptions,
): ResponseShaper | undefined {
  const plans = new Map<number, ShapePlan>();
  // A status without a schema (`ctx.status(201).json(user)` with only `200` declared) still loses
  // every secret field the route's schemas declare: shaping fails closed, not open.
  const secrets: (readonly string[])[] = [];
  for (const [status, schema] of Object.entries(response ?? {})) {
    const plan = planFor(schema, Number(status), options);
    secrets.push(...plan.secrets);
    if (plan.tree !== undefined || plan.validate !== undefined || plan.secrets.length > 0) plans.set(Number(status), plan);
  }
  if (plans.size === 0) return undefined;
  const { dev, label } = options;
  const fallback: ShapePlan = { tree: undefined, validate: undefined, secrets };

  return (data, status) => {
    const plan = plans.get(status) ?? fallback;
    if (dev && status < 400 && response?.[status] === undefined && !plans.has(status)) {
      // Remembered as the fallback, so it warns once.
      plans.set(status, fallback);
      console.warn(`[tupik] ${label}: the ${status} response has no schema, so undeclared fields are sent`);
    }
    let value = data;
    if (plan.validate !== undefined) {
      const result = plan.validate['~standard'].validate(value);
      if (result instanceof Promise) {
        throw new Error(`${label}: the ${status} response schema validates asynchronously; use a synchronous schema or createApp({ response: 'strip' })`);
      }
      if (result.issues !== undefined) {
        throw new Error(`${label}: the ${status} response does not match its schema (${issueText(result.issues)}); fix the handler or the schema`);
      }
      value = result.value;
    }
    if (plan.tree !== undefined) value = pick(value, plan.tree);
    for (const path of plan.secrets) {
      const next = omitPath(value, path, 0);
      if (next === value) continue;
      const field = path.join('.');
      if (dev) {
        throw new Error(`${label} returned the secret field "${field}" in the ${status} response: remove it from the handler result (secret fields are not sent)`);
      }
      console.warn(`[tupik] ${label}: removed secret field "${field}" from the ${status} response`);
      value = next;
    }
    return value;
  };
}
