import type { StandardSchemaV1 } from '@tupik/core';
import { jsonSchemaOf } from '@tupik/openapi';
import { fillPath, routeKey } from '../routes.js';
import type { InspectableRoute, PrincipalRequest, RouteFixture, TestPrincipals } from '../routes.js';
import type { InjectOptions } from '../types.js';
import {
  createRandom,
  EXTREME_NUMBERS,
  GIANT_ARRAY_LENGTH,
  hashString,
  HOSTILE_IDS,
  HOSTILE_STRINGS,
  NESTING_DEPTH,
  POLLUTION_KEY,
  sampleFromSchema,
  schemaType,
  shuffle,
  wrongTypes,
} from './values.js';
import type { FuzzInput } from './shrink.js';
import type { JsonSchemaObject, NamedValue } from './values.js';

export type FuzzPrincipal = 'anonymous' | 'owner' | 'other';

/** `default`: no 500, no leak. `foreign`: also must not succeed (the record belongs to someone else). */
export type FuzzExpectation = 'default' | 'foreign';

export interface FuzzCase {
  readonly name: string;
  readonly as: FuzzPrincipal;
  readonly expect: FuzzExpectation;
  readonly input: FuzzInput;
}

export interface CaseOptions {
  readonly random: ReturnType<typeof createRandom>;
  readonly runs: number;
  readonly principals: TestPrincipals;
  readonly fixture: RouteFixture | undefined;
  readonly foreignIds: readonly string[];
  readonly maxStringLength: number;
  readonly converter: ((schema: StandardSchemaV1) => JsonSchemaObject | undefined) | undefined;
}

const BODY_METHODS: ReadonlySet<string> = new Set(['POST', 'PUT', 'PATCH']);
const JSON_HEADERS = { 'content-type': 'application/json' };

/** One input variation: a name and how it changes the base request parts. */
interface Variation {
  readonly name: string;
  /** Structural attacks (body shape, prototype pollution) always run; the rest is sampled. */
  readonly always?: boolean;
  readonly body?: { readonly value: unknown } | { readonly raw: string };
  readonly query?: Record<string, string | readonly string[]>;
  readonly params?: Record<string, string>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function propertiesOf(json: JsonSchemaObject | undefined): Record<string, JsonSchemaObject> {
  const properties = json?.['properties'];
  if (!isRecord(properties)) return {};
  return Object.fromEntries(Object.entries(properties).map(([key, value]) => [key, isRecord(value) ? value : {}]));
}

function slotJson(route: InspectableRoute, slot: 'body' | 'query', converter: CaseOptions['converter']): JsonSchemaObject | undefined {
  const schema = route.schema?.[slot];
  if (schema === undefined) return undefined;
  try {
    return converter === undefined ? jsonSchemaOf(schema, 'input', undefined) : converter(schema);
  } catch {
    return undefined;
  }
}

/** Raw JSON object text with `prefix` members first (keeps `__proto__` as an own key). */
function rawObject(prefix: string, base: unknown): string {
  const rest = isRecord(base) ? JSON.stringify(base).slice(1, -1) : '';
  return `{${prefix}${rest === '' ? '' : `,${rest}`}}`;
}

function fieldValues(type: string | undefined, maxStringLength: number): NamedValue[] {
  return [
    ...wrongTypes(type).map((v) => ({ name: `wrong type (${v.name})`, value: v.value })),
    { name: 'huge string', value: 'A'.repeat(maxStringLength) },
    ...EXTREME_NUMBERS,
    ...HOSTILE_STRINGS,
    { name: 'operator injection', value: { $gt: '' } },
    { name: 'giant array', value: Array.from({ length: GIANT_ARRAY_LENGTH }, () => 'x') },
  ];
}

function bodyVariations(base: unknown, json: JsonSchemaObject | undefined, maxStringLength: number): Variation[] {
  const pollution = `"__proto__":{"${POLLUTION_KEY}":true}`;
  const whole: Variation[] = [
    { name: 'body: null', always: true, body: { raw: 'null' } },
    { name: 'body: array instead of object', always: true, body: { value: [] } },
    { name: 'body: string instead of object', always: true, body: { raw: '"text"' } },
    { name: 'body: invalid JSON', always: true, body: { raw: '{"a":' } },
    { name: 'body: __proto__ pollution', always: true, body: { raw: rawObject(pollution, base) } },
    { name: 'body: constructor.prototype pollution', always: true, body: { raw: rawObject(`"constructor":{"prototype":{"${POLLUTION_KEY}":true}}`, base) } },
    { name: 'body: extra fields', always: true, body: { value: { ...(isRecord(base) ? base : {}), isAdmin: true, role: 'admin', ownerId: 'someone-else', __v: 0 } } },
    { name: 'body: deeply nested', always: true, body: { raw: '['.repeat(NESTING_DEPTH) + ']'.repeat(NESTING_DEPTH) } },
    { name: 'body: giant array', always: true, body: { value: Array.from({ length: GIANT_ARRAY_LENGTH }, () => base ?? 0) } },
  ];
  const properties = propertiesOf(json);
  const fields = Object.keys(properties).length > 0 ? Object.keys(properties) : isRecord(base) && Object.keys(base).length > 0 ? Object.keys(base) : ['value'];
  const perField = fields.flatMap((field) =>
    fieldValues(schemaType(properties[field]), maxStringLength).map((variant): Variation => ({
      name: `body.${field}: ${variant.name}`,
      body: { value: { ...(isRecord(base) ? base : {}), [field]: variant.value } },
    })),
  );
  return [...whole, ...perField];
}

function queryVariations(json: JsonSchemaObject | undefined, maxStringLength: number): Variation[] {
  const fields = Object.keys(propertiesOf(json));
  const perField = (fields.length > 0 ? fields : ['q']).flatMap((field): Variation[] => [
    { name: `query.${field}: repeated key`, query: { [field]: ['a', 'b'] } },
    { name: `query.${field}: huge string`, query: { [field]: 'A'.repeat(Math.min(maxStringLength, 8192)) } },
    ...HOSTILE_STRINGS.map((variant) => ({ name: `query.${field}: ${variant.name}`, query: { [field]: String(variant.value) } })),
  ]);
  return [
    ...perField,
    { name: 'query: __proto__ key', always: true, query: { [`__proto__[${POLLUTION_KEY}]`]: 'true' } },
    { name: 'query: constructor.prototype key', always: true, query: { [`constructor[prototype][${POLLUTION_KEY}]`]: 'true' } },
  ];
}

/** Names of the captures a route path declares: `:id` and `*rest` (an unnamed `*` is `'*'`, the key `fillPath` reads). */
function pathParams(path: string): string[] {
  return path
    .split('/')
    .filter((segment) => segment.startsWith(':') || segment.startsWith('*'))
    .map((segment) => (segment.startsWith('*') ? segment.slice(1) || '*' : segment.slice(1)));
}

function paramVariations(params: readonly string[]): Variation[] {
  return params.flatMap((param) => HOSTILE_IDS.map((variant) => ({ name: `params.${param}: ${variant.name}`, params: { [param]: String(variant.value) } })));
}

/** Principal that reaches the handler: the owner when the route needs (or accepts) one and it is configured. */
function defaultPrincipal(route: InspectableRoute, options: CaseOptions): FuzzPrincipal {
  return route.meta?.auth !== 'none' && options.principals.owner !== undefined ? 'owner' : 'anonymous';
}

/** The parts of the request `variation` makes out of the fixture. */
function caseInput(path: string, base: RouteFixture, variation: Variation): FuzzInput {
  const given = { ...base.params, ...variation.params };
  const params = Object.fromEntries(pathParams(path).flatMap((name) => (given[name] === undefined ? [] : [[name, given[name]]])));
  // Pairs, not a map: a key may repeat.
  const query = Object.entries({ ...base.query, ...variation.query }).flatMap(([key, value]) =>
    (Array.isArray(value) ? value : [value]).flatMap((item): [string, string][] => (item === undefined ? [] : [[key, String(item)]])),
  );
  const body = variation.body ?? (base.body === undefined ? undefined : { value: base.body });
  return { params, query, ...(body === undefined ? {} : { body: 'raw' in body ? body.raw : JSON.stringify(body.value) }) };
}

/** The request of `input` on `route`, with the headers of the fixture and the credentials of the principal. */
export function buildRequest(route: InspectableRoute, input: FuzzInput, fixture: RouteFixture | undefined, principal: PrincipalRequest | undefined): InjectOptions {
  const headers: Record<string, string> = { ...fixture?.headers, ...principal?.headers, ...(input.body === undefined ? {} : JSON_HEADERS) };
  const search = new URLSearchParams(input.query.map(([key, value]) => [key, value])).toString();
  return {
    method: route.method,
    path: fillPath(route.path, input.params) + (search === '' ? '' : `?${search}`),
    headers,
    ...(principal?.cookies === undefined ? {} : { cookies: principal.cookies }),
    ...(input.body === undefined ? {} : { body: input.body }),
  };
}

/**
 * Cases for one route: the structural attacks (body shape, prototype
 * pollution), a seeded sample of `runs` field variations (body fields, query,
 * path params), the foreign-id cases and the cross access case
 * (`principals.other` with the owner's fixture).
 */
export function routeCases(route: InspectableRoute, options: CaseOptions): FuzzCase[] {
  const bodyJson = slotJson(route, 'body', options.converter);
  const base: RouteFixture = options.fixture ?? (bodyJson === undefined ? {} : { body: sampleFromSchema(bodyJson) });
  const takesBody = BODY_METHODS.has(route.method) || route.schema?.body !== undefined;
  const params = pathParams(route.path);
  const variations = [
    ...(takesBody ? bodyVariations(base.body, bodyJson, options.maxStringLength) : []),
    ...queryVariations(slotJson(route, 'query', options.converter), options.maxStringLength),
    ...paramVariations(params),
  ];
  const as = defaultPrincipal(route, options);
  const input = (variation: Variation): FuzzInput => caseInput(route.path, base, variation);
  const chosen = [
    ...variations.filter((variation) => variation.always === true),
    ...shuffle(options.random, variations.filter((variation) => variation.always !== true)).slice(0, options.runs),
  ];
  const cases: FuzzCase[] = chosen.map((variation) => ({ name: variation.name, as, expect: 'default', input: input(variation) }));

  const needsPrincipal = route.meta !== undefined && route.meta.auth !== 'none';
  if (needsPrincipal && options.principals.owner !== undefined) {
    for (const id of options.foreignIds) {
      for (const param of params) {
        cases.push({ name: `params.${param}: foreign id ${id}`, as: 'owner', expect: 'foreign', input: input({ name: id, params: { [param]: id } }) });
      }
    }
  }
  if (needsPrincipal && params.length > 0 && options.fixture?.params !== undefined && options.principals.other !== undefined) {
    cases.push({ name: "cross access: principals.other with the owner's fixture", as: 'other', expect: 'foreign', input: input({ name: 'cross' }) });
  }
  return cases;
}

/** Stream of the route: same seed and route, same cases. */
export function routeRandom(seed: number, route: InspectableRoute): ReturnType<typeof createRandom> {
  return createRandom(seed ^ hashString(routeKey(route)));
}
