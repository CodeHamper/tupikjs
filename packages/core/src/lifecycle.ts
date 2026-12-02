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
 * Deterministic hook registry. Startup and request hooks run in registration
 * order; shutdown runs in reverse so resources unwind like a stack.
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

  async runStartup(deps: TDeps): Promise<void> {
    for (const hook of this.#startup) {
      await hook(deps);
    }
  }

  async runShutdown(deps: TDeps): Promise<void> {
    for (let index = this.#shutdown.length - 1; index >= 0; index -= 1) {
      const hook = this.#shutdown[index];
      if (hook) await hook(deps);
    }
  }

  /** Runs hooks in order; resolves with the first `Response` a hook returns. */
  async runRequest(ctx: TupikContext<TDeps, Record<string, unknown>>): Promise<Response | undefined> {
    for (const hook of this.#request) {
      const response = await hook(ctx);
      if (response instanceof Response) return response;
    }
    return undefined;
  }

  /** Runs hooks in order; resolves with the first `Response` a hook returns. */
  async runPreHandler(ctx: TupikContext<TDeps, Record<string, unknown>>): Promise<Response | undefined> {
    for (const hook of this.#preHandler) {
      const response = await hook(ctx);
      if (response instanceof Response) return response;
    }
    return undefined;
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
