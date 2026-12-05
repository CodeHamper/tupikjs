/** Structural subset of `@tupik/core` apps accepted by the Bun adapter. */
export interface BunApp {
  fetch(request: Request): Promise<Response>;
  /** `@tupik/core` apps: like `fetch`, but returns the `Response` itself when nothing had to wait. */
  handle?(request: Request): Response | Promise<Response>;
  /** Registered routes (`@tupik/core` apps); their paths become `Bun.serve` `routes`. */
  readonly routes?: readonly { readonly path: string }[];
}

export type BunHandler = (request: Request) => Promise<Response>;

/** Handler given to `Bun.serve` (`fetch` and every entry of `routes`). */
export type BunRouteHandler = (request: Request) => Response | Promise<Response>;

export interface BunServeOptions {
  readonly port?: number;
  readonly hostname?: string;
  /**
   * Every other `Bun.serve` option (`tls`, `idleTimeout`, `maxRequestBodySize`, `development`...) is forwarded
   * unchanged. `fetch` and `routes` belong to the adapter and are set after these.
   */
  readonly [option: string]: unknown;
}

/** Minimal structural shape of `Bun.serve`. */
export interface BunRuntime {
  serve(
    options: { fetch: BunRouteHandler; routes?: Record<string, BunRouteHandler> } & BunServeOptions,
  ): BunServer;
}

export interface BunServer {
  /** Port the server listens on (the one picked by the OS when `port` was 0); `undefined` on a unix socket. */
  readonly port?: number;
  stop(): void;
}
