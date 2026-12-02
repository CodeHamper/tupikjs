/**
 * Type-performance fixture generator (Phase O).
 *
 * Pure string generation: no fs, no `node:*`, safe to import from a test.
 * The generated source accumulates `routes` distinct routes in a `TupikApp`
 * type and instantiates `createTypedClient<typeof app>` so the client's route
 * union is resolved. `shape` (Phase Q) selects how routes reach the app:
 *
 * - `'modules'` (default): one `createModule()` per route, N chained `.register(...)`.
 * - `'single-module'`: one `createModule()` with N chained verbs, one `.register(...)`.
 * - `'variadic'`: N single-verb modules passed to ONE `.register(a, b, ...)`.
 */

export type FixtureShape = 'modules' | 'single-module' | 'variadic';

export interface FixtureOptions {
  shape?: FixtureShape;
  /** Phase R: `false` omits `createTypedClient` so app-only cost can be measured (default `true`). */
  client?: boolean;
  /**
   * Phase T: how each handler produces its response (default `'json'`):
   * - `'json'`: `(ctx) => ctx.json({ route: i })` (returns `Response`).
   * - `'object'`: `() => ({ route: i })` (plain object literal, serialized by the engine).
   */
  handler?: FixtureHandler;
}

export type FixtureHandler = 'json' | 'object';

export const FIXTURE_HANDLERS: readonly FixtureHandler[] = ['json', 'object'];

export const FIXTURE_SHAPES: readonly FixtureShape[] = ['modules', 'single-module', 'variadic'];

/**
 * Phase S attribution variants. Each one rewrites the single `WithRoute` member
 * of `@tupik/core`'s built d.ts (a temp copy) so the same fixture is checked
 * with exactly one route-type ingredient removed:
 *
 * - `'baseline'`: unchanged d.ts.
 * - `'no-output'`: `output: unknown` instead of `InferRouteOutput<TSchema, TResult>`.
 * - `'no-join'`: raw `TPath` instead of `JoinPath<TPrefix, TPath>`.
 */
export type TypeVariant = 'baseline' | 'no-output' | 'no-join';

export const TYPE_VARIANTS: readonly TypeVariant[] = ['baseline', 'no-output', 'no-join'];

const ROUTE_MEMBER = 'RouteTypeInfo<TMethod, JoinPath<TPrefix, TPath>, TSchema, InferRouteOutput<TSchema, TResult>, TErrors>';

const VARIANT_MEMBER: Record<TypeVariant, string> = {
  baseline: ROUTE_MEMBER,
  'no-output': 'RouteTypeInfo<TMethod, JoinPath<TPrefix, TPath>, TSchema, unknown, TErrors>',
  'no-join': 'RouteTypeInfo<TMethod, TPath, TSchema, InferRouteOutput<TSchema, TResult>, TErrors>',
};

/**
 * Returns `coreDts` with the `WithRoute` route member replaced for `variant`.
 * Throws if the member is not found exactly once, so a refactor of `WithRoute`
 * cannot silently turn a variant into the baseline.
 */
export function applyTypeVariant(coreDts: string, variant: TypeVariant): string {
  if (!TYPE_VARIANTS.includes(variant)) {
    throw new RangeError(`unknown type variant ${String(variant)}`);
  }
  const occurrences = coreDts.split(ROUTE_MEMBER).length - 1;
  if (occurrences !== 1) {
    throw new Error(`expected exactly one WithRoute route member in core d.ts, found ${occurrences}`);
  }
  return coreDts.replace(ROUTE_MEMBER, VARIANT_MEMBER[variant]);
}

function routeFor(index: number, total: number): { method: 'get' | 'post'; path: string } {
  const method = index % 2 === 0 ? 'get' : 'post';
  // Exactly one param route: the last one.
  const path = index === total - 1 ? `/r/${index}/:id` : `/r/${index}`;
  return { method, path };
}

function verb(index: number, total: number, handler: FixtureHandler): string {
  const { method, path } = routeFor(index, total);
  const body = handler === 'object' ? `() => ({ route: ${index} })` : `(ctx) => ctx.json({ route: ${index} })`;
  return `${method}('${path}', { access: 'public', handler: ${body} })`;
}

export function generateFixture(routes: number, options: FixtureOptions = {}): string {
  if (!Number.isInteger(routes) || routes < 1) {
    throw new RangeError(`routes must be a positive integer, got ${String(routes)}`);
  }
  const shape = options.shape ?? 'modules';
  if (!FIXTURE_SHAPES.includes(shape)) {
    throw new RangeError(`unknown fixture shape ${String(shape)}`);
  }

  const handler = options.handler ?? 'json';
  if (!FIXTURE_HANDLERS.includes(handler)) {
    throw new RangeError(`unknown fixture handler ${String(handler)}`);
  }

  const withClient = options.client ?? true;

  const lines: string[] = [
    "import { createApp, createModule } from '@tupik/core';",
    ...(withClient ? ["import { createTypedClient } from '@tupik/client';"] : []),
    '',
    'export const app = createApp()',
  ];

  if (shape === 'modules') {
    for (let i = 0; i < routes; i += 1) lines.push(`  .register(createModule().${verb(i, routes, handler)})`);
  } else if (shape === 'single-module') {
    lines.push('  .register(', '    createModule()');
    for (let i = 0; i < routes; i += 1) lines.push(`      .${verb(i, routes, handler)}`);
    lines.push('  )');
  } else {
    lines.push('  .register(');
    for (let i = 0; i < routes; i += 1) lines.push(`    createModule().${verb(i, routes, handler)},`);
    lines.push('  )');
  }
  lines[lines.length - 1] += ';';

  if (!withClient) {
    lines.push('');
    return lines.join('\n');
  }

  const last = routeFor(routes - 1, routes);
  lines.push(
    '',
    "const client = createTypedClient<typeof app>({ baseUrl: 'http://localhost' });",
    '',
    'export async function probe(): Promise<unknown> {',
    `  const result = await client.${last.method}('${last.path}', { params: { id: '42' } });`,
    '  return result.ok ? result.data : result.error;',
    '}',
    '',
  );

  return lines.join('\n');
}
