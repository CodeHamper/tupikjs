import type { AccessKind, AuthLevel } from '@tupik/core';
import type { ContractRoute, ContractSnapshot } from './contract.js';
import { classPath } from './field-paths.js';

/**
 * A second reading of two contract snapshots. `diffContracts` answers "does this break a client?", where opening
 * a route or dropping a data class is harmless. This one answers "does a protection the baseline had no longer hold?".
 */
export type ContractWeakeningKind =
  /** The access rule or the auth level went down: `owner` > `policy` > `authenticated` > `public`. */
  | 'access-weakened'
  /** A field that is still there lost its class or got a lower one: `secret` > `health` > `pii` > none. */
  | 'classification-weakened'
  /** `body`, `query`, `params` or `headers` had a schema and has none. */
  | 'validation-removed'
  /** The route declared the response of a success status and declares none. */
  | 'response-schema-removed'
  /** A status whose undeclared fields were cut is now sent as is (its schema hides its fields). */
  | 'response-unshaped'
  /** The route was behind a rate limit and is not. */
  | 'rate-limit-removed';

export interface ContractWeakening {
  readonly kind: ContractWeakeningKind;
  readonly method: string;
  readonly path: string;
  readonly detail?: string;
}

const ACCESS_RANK: Readonly<Record<AccessKind, number>> = { public: 0, authenticated: 1, policy: 2, owner: 3 };
const AUTH_RANK: Readonly<Record<AuthLevel, number>> = { none: 0, optional: 1, required: 2 };
const CLASS_NAMES = ['none', 'pii', 'health', 'secret'] as const;
const REQUEST_PARTS = ['body', 'query', 'params', 'headers'] as const;
const RESPONSE = 'response.';

type Report = (kind: ContractWeakeningKind, detail?: string) => void;

const keyOf = (route: ContractRoute): string => `${route.method} ${route.path}`;
/** `GET /notes/:id` and `GET /notes/:noteId` are the same route to a caller. */
const shapeOf = (route: ContractRoute): string => keyOf(route).replace(/([:*])[^/]*/g, '$1');

/** Pairs each baseline route with its current one, also when only a parameter was renamed. Removed routes have no pair. */
function pairRoutes(previous: ContractSnapshot, current: ContractSnapshot): (readonly [ContractRoute, ContractRoute])[] {
  const known = new Set(previous.routes.map(keyOf));
  const byKey = new Map(current.routes.map((route) => [keyOf(route), route]));
  const renamed = new Map(current.routes.filter((route) => !known.has(keyOf(route))).map((route) => [shapeOf(route), route]));
  return previous.routes.flatMap((before) => {
    const after = byKey.get(keyOf(before)) ?? renamed.get(shapeOf(before));
    return after === undefined ? [] : [[before, after] as const];
  });
}

function checkAccess(before: ContractRoute, after: ContractRoute, report: Report): void {
  if (before.access === undefined || before.auth === undefined || after.access === undefined || after.auth === undefined) return;
  // Anyone could already call a public route (`auth: 'optional'` included).
  if (before.access === 'public') return;
  if (ACCESS_RANK[after.access] < ACCESS_RANK[before.access] || AUTH_RANK[after.auth] < AUTH_RANK[before.auth]) {
    report('access-weakened', `${before.access}/${before.auth} -> ${after.access}/${after.auth}`);
  }
}

/** Highest class rank per field path of one slot. */
type SlotClasses = Map<string, number>;

/** `response.200.profile.diagnosis:health` entries, grouped by slot. */
function classesBySlot(entries: readonly string[]): Map<string, SlotClasses> {
  const slots = new Map<string, SlotClasses>();
  for (const entry of entries) {
    const match = /^(response\.\d+|body|query|params|headers)\.(.*):(\w+)$/s.exec(entry);
    if (match === null) continue;
    const [, slot = '', path = '', name = ''] = match;
    const rank = CLASS_NAMES.indexOf(name as (typeof CLASS_NAMES)[number]);
    const classes = slots.get(slot) ?? new Map<string, number>();
    slots.set(slot, classes.set(path, Math.max(rank, classes.get(path) ?? 0)));
  }
  return slots;
}

/** Class of `path`, its own or the one of an object that contains it. */
function rankAt(classes: SlotClasses | undefined, path: string): number {
  let rank = classes?.get('') ?? 0;
  const segments = path.split('.');
  segments.forEach((_, index) => {
    rank = Math.max(rank, classes?.get(segments.slice(0, index + 1).join('.')) ?? 0);
  });
  return rank;
}

/** Fields of a slot, or `undefined` when its schema does not expose them. */
function fieldsOf(route: ContractRoute, slot: string): Set<string> | undefined {
  const facts = route.schemas?.[slot];
  const extra = route.fields?.[slot];
  if (facts === undefined && extra === undefined) return undefined;
  return new Set([...(facts?.fields ?? []).map(classPath), ...(extra ?? [])]);
}

function hasSlot(route: ContractRoute, slot: string): boolean {
  if (slot.startsWith(RESPONSE)) return route.responses.includes(Number(slot.slice(RESPONSE.length)));
  return route.request[slot as (typeof REQUEST_PARTS)[number]];
}

/** Where the fields of a baseline slot are now: the same slot, or the statuses that replaced a removed one. */
function currentSlots(before: ContractRoute, after: ContractRoute, slot: string): string[] {
  if (hasSlot(after, slot)) return [slot];
  if (!slot.startsWith(RESPONSE)) return [];
  return after.responses.filter((status) => !before.responses.includes(status)).map((status) => `${RESPONSE}${status}`);
}

/** The fields at or below `path` that are still sent or received; `[]` when the field is gone. */
function remaining(fields: ReadonlySet<string>, path: string): string[] {
  if (path !== '' && !fields.has(path)) return [];
  const prefix = path === '' ? '' : `${path}.`;
  const below = [...fields].filter((field) => field.startsWith(prefix));
  const leaves = below.filter((field) => !below.some((other) => other.startsWith(`${field}.`)));
  return leaves.length === 0 ? [path] : leaves;
}

function checkClasses(before: ContractRoute, after: ContractRoute, report: Report): void {
  if (before.dataClasses === undefined || after.dataClasses === undefined) return;
  const now = classesBySlot(after.dataClasses);
  for (const [slot, classes] of classesBySlot(before.dataClasses)) {
    for (const target of currentSlots(before, after, slot)) {
      const current = now.get(target);
      const fields = fieldsOf(after, target);
      for (const [path, rank] of classes) {
        // A schema that hides its fields cannot show that the field was removed: report it, never drop it silently.
        for (const field of fields === undefined ? [path] : remaining(fields, path)) {
          const left = rankAt(current, field);
          if (left >= rank) continue;
          const name = field === '' ? target : `${target}.${field}`;
          const hidden = fields === undefined ? '; the schema hides its fields, so this may be a removed field' : '';
          report('classification-weakened', `${name}: ${CLASS_NAMES[rank]} -> ${CLASS_NAMES[left]}${hidden}`);
        }
      }
    }
  }
}

function checkSchemas(before: ContractRoute, after: ContractRoute, report: Report): void {
  for (const part of REQUEST_PARTS) if (before.request[part] && !after.request[part]) report('validation-removed', part);
  const success = (route: ContractRoute): number[] => route.responses.filter((status) => status < 400);
  if (success(before).length > 0 && success(after).length === 0) report('response-schema-removed', success(before).join(', '));
  if (before.unshaped === undefined) return;
  for (const status of after.unshaped ?? []) {
    if (before.responses.includes(status) && !before.unshaped.includes(status)) report('response-unshaped', String(status));
  }
}

/**
 * Protections `previous` had that `current` lost, sorted by route. Only routes in both snapshots are compared: a
 * removed route, a removed field and a stricter rule are not weakenings. A fact the baseline does not record (an
 * older snapshot) is not compared either.
 */
export function detectWeakenings(previous: ContractSnapshot, current: ContractSnapshot): ContractWeakening[] {
  const found = new Map<string, ContractWeakening>();
  for (const [before, after] of pairRoutes(previous, current)) {
    const { method, path } = after;
    const report: Report = (kind, detail) => {
      found.set(`${method} ${path} ${kind} ${detail ?? ''}`, { kind, method, path, ...(detail === undefined ? {} : { detail }) });
    };
    checkAccess(before, after, report);
    checkClasses(before, after, report);
    checkSchemas(before, after, report);
    if (before.rateLimited === true && after.rateLimited === false) report('rate-limit-removed');
  }
  const order = (item: ContractWeakening): string => `${item.path}\u0000${item.method}\u0000${item.kind}\u0000${item.detail ?? ''}`;
  return [...found.values()].sort((a, b) => (order(a) < order(b) ? -1 : 1));
}

/** `WEAKENED access-weakened GET /notes/:id (owner/required -> public/none)`, one line each. */
export function formatWeakenings(weakenings: readonly ContractWeakening[]): string {
  return weakenings
    .map(({ kind, method, path, detail }) => `WEAKENED ${kind} ${method} ${path}${detail === undefined ? '' : ` (${detail})`}`)
    .join('\n');
}
