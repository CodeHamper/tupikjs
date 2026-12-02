import type { DataClass, StandardSchemaV1 } from '@tupik/core';
import { routeKey } from '../routes.js';
import type { InspectableApp, InspectableRoute, RouteFixtures, TestPrincipals } from '../routes.js';
import { createTestApp } from '../test-app.js';
import type { InjectResponse } from '../types.js';
import { routeCases, routeRandom } from './cases.js';
import type { FuzzCase, FuzzPrincipal } from './cases.js';
import { POLLUTION_KEY } from './values.js';
import type { JsonSchemaObject } from './values.js';

export interface FuzzOptions {
  /** Same seed, same inputs. Default `1`. */
  readonly seed?: number;
  /** Hostile variations per route (sampled from the full list). Default `30`. */
  readonly runs?: number;
  /** `owner` reaches the handlers of routes that need a principal; `other` is used for cross-access cases; `anonymous` goes with every other case. */
  readonly principals?: TestPrincipals;
  /** Valid requests per `'METHOD /path'`; params name records owned by `principals.owner`. */
  readonly fixtures?: RouteFixtures;
  /** Ids of records owned by someone else: tried as path params with `principals.owner` (must not succeed). */
  readonly foreignIds?: readonly string[];
  /** Standard Schema → JSON Schema, for schemas that carry none. */
  readonly schemaConverter?: (schema: StandardSchemaV1) => JsonSchemaObject | undefined;
  /** Which routes to fuzz. Default: all. */
  readonly routes?: (route: InspectableRoute) => boolean;
  /** Length of the "huge string" inputs. Default 65 536. */
  readonly maxStringLength?: number;
  readonly baseUrl?: string;
}

export type FuzzFailureReason = 'server-error' | 'threw' | 'leaked-field' | 'cross-access' | 'prototype-pollution';

export interface FuzzFailure {
  readonly route: string;
  readonly case: string;
  readonly reason: FuzzFailureReason;
  readonly detail: string;
  /** `METHOD /path?query` actually sent (body omitted: rebuild it from `case` and the seed). */
  readonly request: string;
}

export interface FuzzLogEntry {
  readonly route: string;
  readonly case: string;
  /** `undefined` when `app.fetch` threw. */
  readonly status: number | undefined;
}

export interface FuzzReport {
  readonly seed: number;
  readonly routes: number;
  readonly cases: number;
  readonly failures: readonly FuzzFailure[];
  readonly log: readonly FuzzLogEntry[];
  readonly ok: boolean;
}

const WHO: Readonly<Record<FuzzPrincipal, string>> = { anonymous: 'an anonymous request', owner: 'principals.owner', other: 'principals.other' };

/** Classes a response must never carry to `as`: secrets to anyone, health data to anyone but the owner. */
function forbiddenClasses(as: FuzzPrincipal): readonly DataClass[] {
  return as === 'owner' ? ['secret'] : ['secret', 'health'];
}

function present(value: unknown, path: readonly string[]): boolean {
  if (Array.isArray(value)) return value.some((item) => present(item, path));
  const [head, ...rest] = path;
  if (head === undefined) return value !== undefined;
  if (typeof value !== 'object' || value === null || !Object.hasOwn(value, head)) return false;
  return present((value as Record<string, unknown>)[head], rest);
}

function leakedFields(route: InspectableRoute, body: unknown, as: FuzzPrincipal): string[] {
  const responses = Object.values(route.meta?.dataClasses.response ?? {});
  const leaks = new Set<string>();
  for (const dataClass of forbiddenClasses(as)) {
    for (const paths of responses) {
      for (const path of paths[dataClass] ?? []) if (present(body, path.split('.'))) leaks.add(`${path} (${dataClass})`);
    }
  }
  return [...leaks];
}

/** Takes (and removes) a value a request planted on `Object.prototype`. */
function takePollution(): boolean {
  if (!Object.hasOwn(Object.prototype, POLLUTION_KEY)) return false;
  delete (Object.prototype as Record<string, unknown>)[POLLUTION_KEY];
  return true;
}

function checkResponse(route: InspectableRoute, fuzzCase: FuzzCase, response: InjectResponse): [FuzzFailureReason, string][] {
  const failures: [FuzzFailureReason, string][] = [];
  if (response.status >= 500) failures.push(['server-error', `${response.status} ${response.text.slice(0, 200)}`]);
  if (fuzzCase.expect === 'foreign' && response.status < 400) {
    failures.push(['cross-access', `${WHO[fuzzCase.as]} got ${response.status} for a record it does not own (expected 403 or 404)`]);
  }
  if (response.status < 400) {
    for (const leak of leakedFields(route, response.body, fuzzCase.as)) failures.push(['leaked-field', `${leak} sent to ${WHO[fuzzCase.as]}`]);
  }
  return failures;
}

/**
 * Sends hostile inputs derived from each route's contract (JSON Schema when
 * available, generic otherwise) through `app.fetch` and checks: no 5xx, no
 * secret (or, to anyone but the owner, health) field in a response, no access
 * to another principal's record, no prototype pollution. Deterministic for a
 * seed; never throws for a finding (read `report.failures`).
 */
export async function fuzz(app: InspectableApp, options: FuzzOptions = {}): Promise<FuzzReport> {
  const seed = options.seed ?? 1;
  const testApp = createTestApp(app, options.baseUrl === undefined ? {} : { baseUrl: options.baseUrl });
  const routes = app.routes.filter((route) => options.routes?.(route) ?? true);
  const failures: FuzzFailure[] = [];
  const log: FuzzLogEntry[] = [];
  takePollution();

  for (const route of routes) {
    const key = routeKey(route);
    const cases = routeCases(route, {
      random: routeRandom(seed, route),
      runs: options.runs ?? 30,
      principals: options.principals ?? {},
      fixture: options.fixtures?.[key],
      foreignIds: options.foreignIds ?? [],
      maxStringLength: options.maxStringLength ?? 65_536,
      converter: options.schemaConverter,
    });
    for (const fuzzCase of cases) {
      const request = `${fuzzCase.request.method ?? 'GET'} ${fuzzCase.request.path}`;
      const fail = (reason: FuzzFailureReason, detail: string): void => {
        failures.push({ route: key, case: fuzzCase.name, reason, detail, request });
      };
      let status: number | undefined;
      try {
        const response = await testApp.inject(fuzzCase.request);
        status = response.status;
        for (const [reason, detail] of checkResponse(route, fuzzCase, response)) fail(reason, detail);
      } catch (error) {
        fail('threw', error instanceof Error ? error.message : String(error));
      }
      if (takePollution()) fail('prototype-pollution', `the request planted Object.prototype.${POLLUTION_KEY}`);
      log.push({ route: key, case: fuzzCase.name, status });
    }
  }
  return { seed, routes: routes.length, cases: log.length, failures, log, ok: failures.length === 0 };
}

/** `FAIL <reason> <route> | <case>` + indented detail per failure, then a summary line. */
export function formatFuzzReport(report: FuzzReport): string {
  const lines = report.failures.flatMap((failure) => [
    `FAIL ${failure.reason} ${failure.route} | ${failure.case}`,
    `     ${failure.request.length > 160 ? `${failure.request.slice(0, 160)}...` : failure.request}`,
    `     ${failure.detail}`,
  ]);
  const count = report.failures.length;
  return [...lines, `${report.cases} cases on ${report.routes} routes (seed ${report.seed}): ${count} ${count === 1 ? 'failure' : 'failures'}`].join('\n');
}
