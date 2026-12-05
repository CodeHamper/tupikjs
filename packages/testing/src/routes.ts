import type { RouteMeta, RouteSchema } from '@tupik/core';
import type { InjectableApp, InjectOptions, InjectQueryValue } from './types.js';

/** A route as `app.routes` exposes it (a `CompiledRoute` fits). */
export interface InspectableRoute {
  readonly method: string;
  readonly path: string;
  readonly schema?: RouteSchema | undefined;
  readonly meta?: RouteMeta | undefined;
}

/** An app that can be driven in-process and lists its routes with their meta (a `TupikApp` fits). */
export interface InspectableApp extends InjectableApp {
  readonly routes: readonly InspectableRoute[];
}

/** How a test authenticates: the headers/cookies `createApp({ authenticate })` reads. */
export interface PrincipalRequest {
  readonly headers?: Record<string, string>;
  readonly cookies?: Record<string, string>;
}

/**
 * Who generated requests act as. `owner` owns the fixture records, `other` is
 * any other signed-in principal, and `anonymous` is what a request without a
 * principal still carries (e.g. an anonymous CSRF cookie and header, so it
 * reaches `access` and gets its 401). The principal's values win over a fixture's.
 */
export interface TestPrincipals {
  readonly owner?: PrincipalRequest;
  readonly other?: PrincipalRequest;
  readonly anonymous?: PrincipalRequest;
}

/** A valid request for one route, keyed by `'METHOD /path'` in `fixtures`. */
export interface RouteFixture {
  readonly params?: Record<string, string>;
  readonly query?: Record<string, InjectQueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

export type RouteFixtures = Readonly<Record<string, RouteFixture>>;

export function routeKey(route: { readonly method: string; readonly path: string }): string {
  return `${route.method} ${route.path}`;
}

/** `/notes/:id` + `{ id: 'n1' }` → `/notes/n1`; missing params become `test-<name>`. */
export function fillPath(path: string, params: Readonly<Record<string, string>> = {}): string {
  return path
    .split('/')
    .map((segment) => {
      if (segment.startsWith(':')) return encodeURIComponent(params[segment.slice(1)] ?? `test-${segment.slice(1)}`);
      // A wildcard keeps its slashes: each part is encoded, as a client would send it.
      if (segment.startsWith('*')) return (params[segment.slice(1) || '*'] ?? 'test-wildcard').split('/').map((part) => encodeURIComponent(part)).join('/');
      return segment;
    })
    .join('/');
}

/** Whether the route validates any part of the request (so a placeholder request may fail with 400). */
export function validatesInput(route: InspectableRoute): boolean {
  const schema = route.schema;
  return schema?.body !== undefined || schema?.query !== undefined || schema?.params !== undefined || schema?.headers !== undefined;
}

/** `inject` options for a fixture sent as `principal` (or anonymously). */
export function fixtureRequest(route: InspectableRoute, fixture: RouteFixture, principal?: PrincipalRequest): InjectOptions {
  const headers = { ...fixture.headers, ...principal?.headers };
  return {
    method: route.method,
    path: fillPath(route.path, fixture.params),
    headers,
    ...(fixture.query === undefined ? {} : { query: fixture.query }),
    ...(fixture.body === undefined ? {} : { body: fixture.body }),
    ...(principal?.cookies === undefined ? {} : { cookies: principal.cookies }),
  };
}
