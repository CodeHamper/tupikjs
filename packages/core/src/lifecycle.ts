import type { HttpError } from './errors.js';
import type { TupikContext } from './types.js';

export type StartupHook<TDeps extends Record<string, unknown>> = (deps: TDeps) => void | Promise<void>;

export type ShutdownHook<TDeps extends Record<string, unknown>> = (deps: TDeps) => void | Promise<void>;

/**
 * `onRequest`/`preHandler` hook. Returning a `Response` short-circuits the
 * request: later hooks, body parsing/validation and the handler are skipped.
 */
export type RequestHook<TDeps extends Record<string, unknown>> = (
  ctx: TupikContext<TDeps, Record<string, unknown>>,
) => Response | void | Promise<Response | void>;

export type SendHook<TDeps extends Record<string, unknown>> = (
  ctx: TupikContext<TDeps, Record<string, unknown>>,
  response: Response,
) => Response | void | Promise<Response | void>;

export type ErrorHook<TDeps extends Record<string, unknown>> = (
  error: unknown,
  ctx: TupikContext<TDeps, Record<string, unknown>>,
) => Response | void | Promise<Response | void>;

/**
 * `createApp({ onRefusal })`: answers a request that validation or `access` refused, in the app's own format.
 * `error` has the `status`, `code` and `message` of the standard answer, and the validation issues in `details`.
 * Returning nothing keeps the standard `application/problem+json`.
 */
export type RefusalHook<TDeps extends Record<string, unknown> = Record<string, unknown>> = (
  error: HttpError,
  ctx: TupikContext<TDeps, Record<string, unknown>>,
) => Response | void | Promise<Response | void>;

async function firstResponse<TDeps extends Record<string, unknown>>(
  hooks: readonly RequestHook<TDeps>[],
  ctx: TupikContext<TDeps, Record<string, unknown>>,
): Promise<Response | undefined> {
  for (const hook of hooks) {
    const response = await hook(ctx);
    if (response instanceof Response) return response;
  }
  return undefined;
}

/** Runs every task in order. One failure rejects as it is; several reject with one flat `AggregateError`. */
export async function runAll(tasks: readonly (() => void | Promise<void>)[]): Promise<void> {
  const errors: unknown[] = [];
  for (const task of tasks) {
    try {
      await task();
    } catch (error) {
      errors.push(...(error instanceof AggregateError ? (error.errors as unknown[]) : [error]));
    }
  }
  if (errors.length > 0) throw errors.length > 1 ? new AggregateError(errors, 'shutdown hooks failed') : errors[0];
}

/**
 * Deterministic hook registry. Startup and request hooks run in registration
 * order; shutdown runs in reverse so resources unwind like a stack, and a
 * failing shutdown hook does not keep the others from running.
 */
export class Lifecycle<TDeps extends Record<string, unknown> = Record<string, unknown>> {
  readonly #startup: StartupHook<TDeps>[] = [];
  readonly #shutdown: ShutdownHook<TDeps>[] = [];
  readonly #request: RequestHook<TDeps>[] = [];
  readonly #preHandler: RequestHook<TDeps>[] = [];
  readonly #send: SendHook<TDeps>[] = [];
  readonly #error: ErrorHook<TDeps>[] = [];

  onStartup(hook: StartupHook<TDeps>): this {
    this.#startup.push(hook);
    return this;
  }

  onShutdown(hook: ShutdownHook<TDeps>): this {
    this.#shutdown.push(hook);
    return this;
  }

  onRequest(hook: RequestHook<TDeps>): this {
    this.#request.push(hook);
    return this;
  }

  preHandler(hook: RequestHook<TDeps>): this {
    this.#preHandler.push(hook);
    return this;
  }

  onSend(hook: SendHook<TDeps>): this {
    this.#send.push(hook);
    return this;
  }

  onError(hook: ErrorHook<TDeps>): this {
    this.#error.push(hook);
    return this;
  }

  /** True when at least one `onRequest` hook is registered (lets the engine skip the call). */
  get hasRequest(): boolean {
    return this.#request.length > 0;
  }

  /** True when at least one `preHandler` hook is registered. */
  get hasPreHandler(): boolean {
    return this.#preHandler.length > 0;
  }

  /** True when at least one `onSend` hook is registered. */
  get hasSend(): boolean {
    return this.#send.length > 0;
  }

  /** True when at least one `onError` hook is registered. */
  get hasError(): boolean {
    return this.#error.length > 0;
  }

  /** Appends every hook from another registry, preserving its registration order. */
  merge(other: Lifecycle<TDeps>): this {
    this.#startup.push(...other.#startup);
    this.#shutdown.push(...other.#shutdown);
    this.#request.push(...other.#request);
    this.#preHandler.push(...other.#preHandler);
    this.#send.push(...other.#send);
    this.#error.push(...other.#error);
    return this;
  }

  /** True when at least one `onStartup` hook is registered (a driver without one listens at once). */
  get hasStartup(): boolean {
    return this.#startup.length > 0;
  }

  async runStartup(deps: TDeps): Promise<void> {
    for (const hook of this.#startup) {
      await hook(deps);
    }
  }

  /** Runs every hook, even after one fails, then rejects with what failed (see `runAll`). */
  runShutdown(deps: TDeps): Promise<void> {
    return runAll(this.#shutdown.map((hook) => () => hook(deps)).reverse());
  }

  /** Runs hooks in order; resolves with the first `Response` a hook returns. */
  runRequest(ctx: TupikContext<TDeps, Record<string, unknown>>): Promise<Response | undefined> {
    return firstResponse(this.#request, ctx);
  }

  /** Runs hooks in order; resolves with the first `Response` a hook returns. */
  runPreHandler(ctx: TupikContext<TDeps, Record<string, unknown>>): Promise<Response | undefined> {
    return firstResponse(this.#preHandler, ctx);
  }

  async runSend(
    ctx: TupikContext<TDeps, Record<string, unknown>>,
    response: Response,
  ): Promise<Response> {
    let current = response;

    for (const hook of this.#send) {
      const next = await hook(ctx, current);
      if (next !== undefined) current = next;
    }

    return current;
  }

  async runError(
    error: unknown,
    ctx: TupikContext<TDeps, Record<string, unknown>>,
  ): Promise<Response | undefined> {
    for (const hook of this.#error) {
      const response = await hook(error, ctx);
      if (response !== undefined) return response;
    }

    return undefined;
  }
}
