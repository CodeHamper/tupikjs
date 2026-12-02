import type { RuntimeBindings } from '@tupik/core';

/**
 * Runs `task` without delaying the response: through `waitUntil` when the
 * runtime has it (Workers), otherwise detached. Failures are swallowed: the
 * callers (audit sink, error transport) must never break a request.
 */
export function inBackground(runtime: RuntimeBindings, task: () => Promise<unknown>): void {
  const promise = task().catch(() => undefined);
  runtime.executionCtx?.waitUntil(promise);
}
