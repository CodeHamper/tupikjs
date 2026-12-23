import type { MiddlewareHandler } from '@tupik/core';
import { problem } from './headers.js';
import type { StoreHolder } from './headers.js';

export interface TimeoutOptions {
  /** Time budget of the downstream pipeline, in milliseconds. */
  ms: number;
  /** `503 TIMEOUT` (default: the server gave up) or `408 REQUEST_TIMEOUT`. */
  status?: 408 | 503;
}

const SIGNAL = 'signal';
const EXPIRED: unique symbol = Symbol('expired');

const STATUS = {
  408: { code: 'REQUEST_TIMEOUT', title: 'Request timed out' },
  503: { code: 'TIMEOUT', title: 'The server did not answer in time' },
} as const satisfies Record<408 | 503, { code: string; title: string }>;

/**
 * Answers `503 TIMEOUT` (or `408`) as RFC 9457 when the downstream pipeline
 * takes longer than `ms`, and aborts the `AbortSignal` from `getSignal(ctx)`
 * with a `TimeoutError`: pass it to `fetch`, database calls and streams so the
 * abandoned work stops. Uses only `setTimeout` and `AbortController`, so it
 * behaves the same on Node, Bun and Workers. A late result or error from the
 * handler is ignored.
 */
export function timeout<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: TimeoutOptions,
): MiddlewareHandler<TDeps> {
  const ms = options?.ms;
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) throw new TypeError('timeout: ms must be a number > 0');
  const status = options.status ?? 503;
  if (status !== 408 && status !== 503) throw new TypeError('timeout: status must be 408 or 503');
  const { code, title } = STATUS[status];

  return async (ctx, next) => {
    const controller = new AbortController();
    ctx.rawStore.set(SIGNAL, controller.signal);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const expired = new Promise<typeof EXPIRED>((resolve) => {
      timer = setTimeout(() => resolve(EXPIRED), ms);
    });
    const work = next();
    // A failure after the deadline has nobody left to receive it.
    work.catch(() => undefined);
    try {
      const result = await Promise.race([work, expired]);
      if (result !== EXPIRED) return result;
      controller.abort(new DOMException('Request timed out after ' + ms + ' ms', 'TimeoutError'));
      // The answer that comes later has no one to receive it: its body is released, not left open.
      work.then((late) => void late?.body?.cancel().catch(() => undefined), () => undefined);
      return problem(status, code, title);
    } finally {
      clearTimeout(timer);
    }
  };
}

/** The `AbortSignal` of `timeout()` for this request, or `undefined` without it. */
export function getSignal(ctx: StoreHolder): AbortSignal | undefined {
  const value = ctx.rawStore.get(SIGNAL);
  return value instanceof AbortSignal ? value : undefined;
}
