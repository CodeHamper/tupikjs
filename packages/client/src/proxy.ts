import type { HTTPMethod } from '@tupik/core';
import type { RequestOptions, ClientResult, TupikClient } from './client.js';
import { encodeSegment } from './segment.js';

/**
 * Properties probed by `await`, `Promise.resolve`, `JSON.stringify` and
 * debuggers. They must not turn into sub-routes, otherwise awaiting the proxy
 * (or returning it from an `async` function) fires an HTTP request.
 */
const NON_ROUTE_PROPS = new Set(['then', 'catch', 'finally', 'toJSON', 'constructor']);

/** Native function members kept so `String(proxy)` and coercion stay safe. */
const PASSTHROUGH_PROPS = new Set(['toString', 'valueOf', 'call', 'apply', 'bind']);

/**
 * CLNT-01 RPC proxy: `rpc.module.method(args)` → `client.request(method, path, args)`.
 * `withMethod` switches the HTTP verb for a branch. Each property is one
 * URL-encoded path segment; `.`/`..` throw a `TypeError`.
 */
export function createRpcProxy(client: TupikClient, prefix = '', method: HTTPMethod = 'POST'): unknown {
  const make = (path: string, m: HTTPMethod): unknown => {
    const fn = (args?: RequestOptions): Promise<ClientResult<unknown>> => client.request(m, path, args);
    return new Proxy(fn, {
      get(target, prop): unknown {
        if (prop === 'withMethod') return (m2: HTTPMethod): unknown => make(path, m2);
        if (typeof prop !== 'string') return Reflect.get(target, prop);
        if (NON_ROUTE_PROPS.has(prop)) return undefined;
        if (PASSTHROUGH_PROPS.has(prop)) return Reflect.get(target, prop);
        return make(path + '/' + encodeSegment(prop), m);
      },
      // No `apply` trap: calling the proxy invokes `fn` directly.
    });
  };
  return make(prefix, method);
}
