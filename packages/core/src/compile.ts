import { guardHandler, planAccess } from './access.js';
import type { Access, AccessPlan, Authenticate } from './access.js';
import { checkedLimit } from './body.js';
import type { ErrorDefinition } from './catalog.js';
import { compileResponseShaper, routeDataClasses } from './data-classes.js';
import type { ResponseMode, ResponseShaper, SchemaConverter } from './data-classes.js';
import type { Lifecycle, RefusalHook } from './lifecycle.js';
import { collectTags } from './meta.js';
import type { DeclaredRouteMeta, RouteMeta } from './meta.js';
import { promised } from './internal.js';
import { createRunner } from './pipeline.js';
import type { CompiledRoute, MiddlewareHandler, RouteContract, RouteSchema, TupikContext } from './types.js';

/** Route runner: answers synchronously when nothing on the way awaited. */
export type RoutePipeline<TDeps extends Record<string, unknown>> = (
  ctx: TupikContext<TDeps, Record<string, unknown>>,
) => Response | Promise<Response>;

/** Router payload: the public compiled route plus what the engine needs per request. */
export interface RouteEntry<TDeps extends Record<string, unknown>> {
  readonly route: CompiledRoute<TDeps>;
  /** Hooks of the module that declared the route (live reference). */
  readonly scope: Lifecycle<TDeps>;
  /** Response shaping (strip/validate/secret removal); `undefined` when nothing to do. */
  readonly shaper: ResponseShaper | undefined;
  /** Largest JSON body, in bytes: the route's own limit or the app's. */
  readonly bodyLimit: number;
  /** The route's own runner (module middleware + guarded handler). */
  readonly run: RoutePipeline<TDeps>;
  /** `run` wrapped by the app-level middleware, cached per version. */
  pipeline: RoutePipeline<TDeps>;
  version: number;
}

/** App-wide settings a route is compiled with. */
export interface CompileSettings {
  readonly authenticate: Authenticate | undefined;
  readonly principalId: (principal: unknown) => unknown;
  readonly response: ResponseMode;
  readonly converter: SchemaConverter | undefined;
  readonly dev: boolean;
  readonly bodyLimit: number;
  readonly onRefusal: RefusalHook | undefined;
}

/** Facts known when a route is declared (`RouteContract.meta`). */
export function declareMeta(
  access: Access | undefined,
  schema: RouteSchema | undefined,
  errors: readonly ErrorDefinition[],
  tags: Set<string>,
  label: string,
): DeclaredRouteMeta {
  const plan: AccessPlan | undefined = access === undefined ? undefined : planAccess(access, label);
  return {
    access: plan?.kind,
    auth: plan?.auth,
    dataClasses: routeDataClasses({ schema }),
    errors,
    tags,
  };
}

/** Meta of routes the engine answers itself (404/405/OPTIONS). */
export const FALLBACK_META: RouteMeta = { access: 'public', auth: 'none', dataClasses: {}, errors: [], tags: new Set() };

/** Compiles one declared route: access guard, response shaper, pipeline and meta. */
export function compileRoute<TDeps extends Record<string, unknown>>(
  contract: RouteContract<TDeps>,
  scope: Lifecycle<TDeps>,
  settings: CompileSettings,
): RouteEntry<TDeps> {
  const { method, path, schema } = contract;
  const label = method + ' ' + path;
  const plan = planAccess(contract.access, label);
  const handler = guardHandler(contract.handler, { ...settings, plan, label });
  const run = createRunner<TDeps>(contract.middlewares, handler);
  const pipeline = promised(run);
  const unshaped: number[] = [];
  const shaper = compileResponseShaper(schema?.response, {
    ...settings,
    mode: settings.response,
    label,
    onUnshaped: (status) => void unshaped.push(status),
  });
  const meta: RouteMeta = { ...contract.meta, access: plan.kind, auth: plan.auth, ...(unshaped.length > 0 && { unshaped }) };
  const route: CompiledRoute<TDeps> = { method, path, pipeline, meta, ...(schema !== undefined && { schema }) };
  const bodyLimit = checkedLimit(contract.bodyLimit ?? settings.bodyLimit, label + ': ');
  return { route, scope, shaper, bodyLimit, run, pipeline: run, version: -1 };
}

/** `route` with the tags of the app-level middleware added to its meta. */
export function withAppTags<TDeps extends Record<string, unknown>>(
  route: CompiledRoute<TDeps>,
  middlewares: readonly MiddlewareHandler<TDeps>[],
): CompiledRoute<TDeps> {
  const tags = collectTags(middlewares, [...route.meta.tags]);
  return tags.size === route.meta.tags.size ? route : { ...route, meta: { ...route.meta, tags } };
}

