import type { BunApp, BunHandler, BunRouteHandler, BunRuntime, BunServeOptions, BunServer } from './types.js';

/** `Bun.serve`-compatible `fetch` handler: no conversion, straight to the app. */
export function createBunHandler(app: BunApp): BunHandler {
  return (request) => app.fetch(request);
}

/** Route path Bun's router understands with the same meaning (`:name`, trailing `*`); else `undefined`. */
const BUN_PATH = /^\/[A-Za-z0-9\-._~/:*]*$/;

export function toBunPath(path: string): string | undefined {
  if (!BUN_PATH.test(path)) return undefined;
  // Tupik names its wildcard (`*rest`); Bun's is anonymous.
  return path.replace(/\/\*[A-Za-z0-9_]*$/, '/*');
}

/**
 * `Bun.serve` `routes` for the app's registered paths, all pointing at the
 * same handler. Bun's native router picks the entry and the app's pipeline
 * (hooks, access, middleware, params decoding, 405/OPTIONS) still answers, so
 * behavior is identical to `fetch`; paths Bun cannot express go to `fetch`.
 */
export function createBunRoutes(app: BunApp, handler: BunRouteHandler): Record<string, BunRouteHandler> {
  const routes: Record<string, BunRouteHandler> = {};
  for (const route of app.routes ?? []) {
    const path = toBunPath(route.path);
    if (path !== undefined) routes[path] = handler;
  }
  return routes;
}

/**
 * Serve a Tupik app with `Bun.serve`: registered routes go through Bun's
 * native router (`routes`), anything else through `fetch`. Uses `app.handle`
 * (synchronous when it can) when the app has it. Every other `Bun.serve`
 * option is forwarded as given. Runtime injectable for tests (`bun`).
 *
 * It does not run the app's lifecycle hooks nor listen for signals: call
 * `await app.start()` before it, and `app.stop()` after `server.stop()`.
 */
export function serveBun(
  app: BunApp,
  options: BunServeOptions & { readonly bun?: BunRuntime } = {},
): BunServer {
  const { bun: injected, ...serveOptions } = options;
  const bun = injected ?? (globalThis as { Bun?: BunRuntime }).Bun;
  if (bun === undefined) {
    throw new Error('Bun runtime not found');
  }
  const handler: BunRouteHandler = app.handle === undefined ? createBunHandler(app) : app.handle.bind(app);
  const routes = createBunRoutes(app, handler);
  return bun.serve({
    ...serveOptions,
    fetch: handler,
    ...(Object.keys(routes).length > 0 ? { routes } : {}),
  });
}
