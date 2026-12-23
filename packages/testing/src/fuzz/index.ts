import type { DataClass, StandardSchemaV1 } from '@tupik/core';
import { routeKey } from '../routes.js';
import type { InspectableApp, InspectableRoute, RouteFixtures, TestPrincipals } from '../routes.js';
import { createTestApp } from '../test-app.js';
import type { InjectResponse } from '../types.js';
import { buildRequest, routeCases, routeRandom } from './cases.js';
import type { FuzzCase, FuzzPrincipal } from './cases.js';
import { shrinkInput } from './shrink.js';
import { decodeToken, encodeToken } from './token.js';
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
  /**
   * Requests spent on reducing the input of each failure (`FuzzFailure.minimal`), sent after all the cases. Default
   * `200`; `0` reports the inputs as they were generated.
   */
  readonly shrinkRuns?: number;
  /**
   * Token of a failure (`FuzzFailure.replay`): sends only that request instead of generating cases. `seed`, `runs`,
   * `foreignIds` and `routes` are ignored; `principals` and `fixtures` are read again, because a token has no headers.
   */
  readonly replay?: string;
  readonly baseUrl?: string;
}

export type FuzzFailureReason = 'server-error' | 'threw' | 'leaked-field' | 'cross-access' | 'prototype-pollution';

export interface FuzzFailure {
  readonly route: string;
  readonly case: string;
  readonly reason: FuzzFailureReason;
  readonly detail: string;
  /** `METHOD /path?query` actually sent (the body is omitted: `minimal` has one that fails the same way). */
  readonly request: string;
  /** The smallest input found that still fails for the same reason. */
  readonly minimal: FuzzMinimalInput;
  /** Sends `minimal` again: `fuzz(app, { replay })` or `tupik fuzz <module> --replay <token>`. */
  readonly replay: string;
  /** Whether the request failed again when sent by itself. `false`: it depends on state left by earlier requests. */
  readonly reproducible: boolean;
}

/** A request without its headers and credentials. */
export interface FuzzMinimalInput {
  /** `METHOD /path?query`. */
  readonly request: string;
  /** Body text, when the request has a body. */
  readonly body?: string;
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
  for (const leak of leakedFields(route, response.body, fuzzCase.as)) failures.push(['leaked-field', `${leak} sent to ${WHO[fuzzCase.as]}`]);
  return failures;
}

interface Outcome {
  /** `undefined` when `app.fetch` threw. */
  readonly status: number | undefined;
  readonly failures: readonly (readonly [FuzzFailureReason, string])[];
}

/** A failure found by a case, before its input is reduced. */
interface Finding {
  readonly route: InspectableRoute;
  readonly fuzzCase: FuzzCase;
  readonly reason: FuzzFailureReason;
  readonly detail: string;
  readonly status: number | undefined;
}

/** Whether `outcome` is the failure of `finding`: same reason and, where it tells bugs apart, same status or field. */
function sameFailure(finding: Finding, outcome: Outcome): boolean {
  if (finding.reason === 'server-error' && finding.status !== outcome.status) return false;
  return outcome.failures.some(([reason, detail]) => reason === finding.reason && (reason !== 'leaked-field' || detail === finding.detail));
}

function requestCount(value: number | undefined, fallback: number, name: string): number {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value < 0) throw new RangeError(`fuzz: ${name} must be a non-negative integer, received ${value}`);
  return value;
}

/**
 * Sends hostile inputs derived from each route's contract (JSON Schema when
 * available, generic otherwise) through `app.fetch` and checks: no 5xx, no
 * secret (or, to anyone but the owner, health) field in a response, no access
 * to another principal's record, no prototype pollution. Deterministic for a
 * seed; never throws for a finding (read `report.failures`).
 *
 * Each failure comes with a reduced input and a token that sends it again
 * (`options.replay`). Rejects for a token that is malformed, names a route the
 * app no longer has, or needs principals or fixtures that were not given.
 */
export async function fuzz(app: InspectableApp, options: FuzzOptions = {}): Promise<FuzzReport> {
  const seed = options.seed ?? 1;
  // A token already holds a reduced input.
  const shrinkRuns = options.replay === undefined ? requestCount(options.shrinkRuns, 200, 'shrinkRuns') : 0;
  const principals = options.principals ?? {};
  const testApp = createTestApp(app, options.baseUrl === undefined ? {} : { baseUrl: options.baseUrl });
  const findings: Finding[] = [];
  const log: FuzzLogEntry[] = [];
  takePollution();

  const requestOf = (route: InspectableRoute, { as, input }: FuzzCase) => buildRequest(route, input, options.fixtures?.[routeKey(route)], principals[as]);
  const send = async (route: InspectableRoute, fuzzCase: FuzzCase): Promise<Outcome> => {
    const failures: [FuzzFailureReason, string][] = [];
    const request = requestOf(route, fuzzCase);
    let status: number | undefined;
    try {
      const response = await testApp.inject(request);
      status = response.status;
      failures.push(...checkResponse(route, fuzzCase, response));
    } catch (error) {
      failures.push(['threw', error instanceof Error ? error.message : String(error)]);
    }
    if (takePollution()) failures.push(['prototype-pollution', `the request planted Object.prototype.${POLLUTION_KEY}`]);
    return { status, failures };
  };
  const run = async (route: InspectableRoute, fuzzCase: FuzzCase): Promise<void> => {
    const { status, failures } = await send(route, fuzzCase);
    for (const [reason, detail] of failures) findings.push({ route, fuzzCase, reason, detail, status });
    log.push({ route: routeKey(route), case: fuzzCase.name, status });
  };

  const report = async (finding: Finding): Promise<FuzzFailure> => {
    const { route, fuzzCase, reason, detail } = finding;
    const stillFails = async (input: FuzzCase['input']): Promise<boolean> => sameFailure(finding, await send(route, { ...fuzzCase, input }));
    const reproducible = await stillFails(fuzzCase.input);
    const input = reproducible ? await shrinkInput(fuzzCase.input, fuzzCase.expect === 'foreign', shrinkRuns, stillFails) : fuzzCase.input;
    const describe = (each: FuzzCase): string => {
      const { method, path } = requestOf(route, each);
      return `${method ?? 'GET'} ${path}`;
    };
    const fixtureHeaders = options.fixtures?.[routeKey(route)]?.headers !== undefined;
    return {
      route: routeKey(route),
      case: fuzzCase.name,
      reason,
      detail,
      request: describe(fuzzCase),
      minimal: { request: describe({ ...fuzzCase, input }), ...(input.body === undefined ? {} : { body: input.body }) },
      replay: await encodeToken({ route: routeKey(route), name: fuzzCase.name, as: fuzzCase.as, expect: fuzzCase.expect, input, fixtureHeaders }),
      reproducible,
    };
  };

  let routes: readonly InspectableRoute[];
  if (options.replay !== undefined) {
    const { route: key, fixtureHeaders, ...fuzzCase } = await decodeToken(options.replay);
    const route = app.routes.find((each) => routeKey(each) === key);
    if (route === undefined) throw new Error(`fuzz: the replay token is for ${key}, which the app does not have`);
    // Without them the request would stop at a 401 and the replay would pass.
    if (fuzzCase.as !== 'anonymous' && principals[fuzzCase.as] === undefined) throw new Error(`fuzz: the replay token needs principals.${fuzzCase.as}`);
    if (fixtureHeaders && options.fixtures?.[key]?.headers === undefined) throw new Error(`fuzz: the replay token needs the headers of the fixture "${key}"`);
    routes = [route];
    await run(route, fuzzCase);
  } else {
    routes = app.routes.filter((route) => options.routes?.(route) ?? true);
    for (const route of routes) {
      const cases = routeCases(route, {
        random: routeRandom(seed, route),
        runs: options.runs ?? 30,
        principals,
        fixture: options.fixtures?.[routeKey(route)],
        foreignIds: options.foreignIds ?? [],
        maxStringLength: options.maxStringLength ?? 65_536,
        converter: options.schemaConverter,
      });
      for (const fuzzCase of cases) await run(route, fuzzCase);
    }
  }
  // After every case, so the extra requests cannot change what a seed finds.
  const failures: FuzzFailure[] = [];
  for (const finding of findings) failures.push(await report(finding));
  return { seed, routes: routes.length, cases: log.length, failures, log, ok: failures.length === 0 };
}

function clip(text: string): string {
  return text.length > 160 ? `${text.slice(0, 160)}...` : text;
}

/** `FAIL <reason> <route> | <case>` + request, detail, reduced input and replay token per failure, then a summary line. */
export function formatFuzzReport(report: FuzzReport): string {
  const lines = report.failures.flatMap((failure) => [
    `FAIL ${failure.reason} ${failure.route} | ${failure.case}`,
    `     ${clip(failure.request)}`,
    `     ${failure.detail}`,
    `     minimal: ${clip(failure.minimal.request)}${failure.minimal.body === undefined ? '' : ` body ${clip(failure.minimal.body)}`}`,
    `     replay: --replay ${failure.replay}${failure.reproducible ? '' : ' (did not fail again when sent by itself)'}`,
  ]);
  const count = report.failures.length;
  return [...lines, `${report.cases} cases on ${report.routes} routes (seed ${report.seed}): ${count} ${count === 1 ? 'failure' : 'failures'}`].join('\n');
}
