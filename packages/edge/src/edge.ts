import type { RuntimeBindings } from '@tupik/core';
import type { EdgeApp, EdgeHandler, EdgeWorker, EdgeWorkerHandlers, QueueBatchHandler, QueueConsumer, QueueFailure } from './types.js';

/** Zero-conversion Fetch adapter for Edge runtimes (Cloudflare Workers, Deno and Fastly Compute verified). */
export function toEdgeHandler<TEnv = unknown>(app: EdgeApp): EdgeHandler<TEnv> {
  return (request, env, executionCtx) => app.fetch(request, env, executionCtx);
}

/**
 * Worker-style module export: `export default createEdgeWorker<Env>(app, { scheduled, queue, email });`.
 * Cloudflare calls `fetch(request, env, ctx)`; both reach handlers as `ctx.runtime`. Only the handlers
 * you pass are exported, so Cloudflare never sees a `queue` or `scheduled` the Worker does not have.
 */
export function createEdgeWorker<TEnv = unknown>(app: EdgeApp, handlers: EdgeWorkerHandlers<TEnv> = {}): EdgeWorker<TEnv> {
  const { scheduled, queue, email } = handlers;
  return {
    fetch: toEdgeHandler<TEnv>(app),
    ...(scheduled === undefined ? {} : { scheduled }),
    ...(queue === undefined ? {} : { queue: typeof queue === 'function' ? queue : consumeEachMessage(queue) }),
    ...(email === undefined ? {} : { email }),
  };
}

/** Turns a per-message consumer into a batch handler that acks or retries each message on its own. */
function consumeEachMessage<TEnv>(consumer: QueueConsumer<TEnv>): QueueBatchHandler<TEnv> {
  const retryOptions = consumer.retryDelaySeconds === undefined ? undefined : { delaySeconds: consumer.retryDelaySeconds };
  return async (batch, env, ctx) => {
    for (const message of batch.messages) {
      try {
        await consumer.message(message.body, message, env, ctx);
        message.ack();
      } catch (error) {
        message.retry(retryOptions);
        const failure = { queue: batch.queue, messageId: message.id, attempts: message.attempts };
        reportFailure(consumer, error, failure);
      }
    }
  };
}

/**
 * Reports a failed message without ever throwing: a throwing `onError` must not abort the batch (the message
 * is already retried). The fallback log carries the error name only: messages and bodies can carry personal
 * data or tokens.
 */
function reportFailure<TEnv>(consumer: QueueConsumer<TEnv>, error: unknown, failure: QueueFailure): void {
  try {
    if (consumer.onError !== undefined) consumer.onError(error, failure);
    else console.error(`[tupik] queue ${failure.queue} message ${failure.messageId} failed (attempt ${failure.attempts}): ${errorName(error)}`);
  } catch (reporterError) {
    console.error(`[tupik] queue ${failure.queue} message ${failure.messageId} reporter failed: ${errorName(reporterError)}`);
  }
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : typeof error;
}

/**
 * Typed access to Worker bindings from a handler: `getEnv<Env>(ctx).MY_KV`.
 * Throws when the runtime did not provide an `env` (Fastly Compute, tests): on Fastly read configuration
 * with `env()` from `fastly:env` or a Config Store. On Deno, `Deno.serve` passes its
 * `ServeHandlerInfo` (`remoteAddr`, `completed`) in that position, so `env` is that object.
 */
export function getEnv<TEnv>(ctx: { readonly runtime: RuntimeBindings }): TEnv {
  const env = ctx.runtime.env;
  if (env === undefined) {
    throw new Error('No platform env available: the runtime did not pass bindings to fetch()');
  }
  // `env` is the opaque bindings object the platform passed to `fetch`; its
  // shape is declared by the application (wrangler bindings), not by Tupik.
  return env as TEnv;
}
