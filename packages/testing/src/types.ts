import type { HTTPMethod, RouteSchema } from '@tupik/core';

/** Query values accepted by `inject`; `undefined` entries are dropped. */
export type InjectQueryValue = string | number | boolean | undefined;

export interface InjectOptions {
  /** HTTP method, case-insensitive. Default `'GET'`. */
  method?: string;
  /** Path plus optional querystring, e.g. `'/users/42?x=1'`. */
  path: string;
  headers?: Record<string, string> | Headers;
  /**
   * Request body. Plain values → JSON; `string` → raw text;
   * `Uint8Array`/`ArrayBuffer`/other views → binary; `Blob`, `FormData` and
   * `URLSearchParams` are passed through. Ignored for GET/HEAD.
   */
  body?: unknown;
  /** Merged into the path's querystring (overrides keys with the same name). */
  query?: Record<string, InjectQueryValue>;
  /** Serialized as `cookie: k=v; ...` (values URI-encoded; appended to an explicit cookie header). */
  cookies?: Record<string, string>;
}

/** Options of the verb helpers that take the body as a separate argument. */
export type InjectBodyOptions = Omit<InjectOptions, 'method' | 'path' | 'body'>;
/** Options of the verb helpers without a body argument. */
export type InjectRequestOptions = Omit<InjectOptions, 'method' | 'path'>;

export interface InjectResponse<T = unknown> {
  status: number;
  ok: boolean;
  headers: Headers;
  /**
   * JSON value for `application/json` / `+json` responses, text for textual
   * types, `Uint8Array` for anything else; `undefined` when the body is empty.
   */
  body: T;
  /** The raw body decoded as UTF-8 (`''` when empty). */
  text: string;
  /** Parses `text` as JSON; throws when it is not valid JSON. */
  json<U = T>(): U;
  header(name: string): string | null;
}

/** Minimal shape of an app `createTestApp` can drive (a `TupikApp` fits). */
export interface InjectableApp {
  fetch(request: Request): Promise<Response>;
  stop?(): Promise<void>;
}

export interface TestApp<TApp extends InjectableApp = InjectableApp> {
  readonly app: TApp;
  /** Origin used to build each `Request.url`. Default `'http://test.local'`. */
  readonly baseUrl: string;
  inject<T = unknown>(options: InjectOptions): Promise<InjectResponse<T>>;
  get<T = unknown>(path: string, options?: InjectRequestOptions): Promise<InjectResponse<T>>;
  post<T = unknown>(path: string, body?: unknown, options?: InjectBodyOptions): Promise<InjectResponse<T>>;
  put<T = unknown>(path: string, body?: unknown, options?: InjectBodyOptions): Promise<InjectResponse<T>>;
  patch<T = unknown>(path: string, body?: unknown, options?: InjectBodyOptions): Promise<InjectResponse<T>>;
  delete<T = unknown>(path: string, options?: InjectRequestOptions): Promise<InjectResponse<T>>;
  head(path: string, options?: InjectRequestOptions): Promise<InjectResponse>;
  /** Calls `app.stop()` once (if present); later calls reuse the first result. */
  close(): Promise<void>;
}

export interface CreateTestAppOptions {
  baseUrl?: string;
}

/**
 * RFC 9457 Problem Details document (structurally identical to
 * `@tupik/schema`'s `ProblemDetails`; redeclared to keep this package
 * dependent on `@tupik/core` only). Extension members are preserved.
 */
export interface ProblemDetails {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail?: string;
  readonly instance?: string;
  readonly errors?: readonly { readonly message: string; readonly path?: readonly PropertyKey[] | undefined }[];
  readonly [extension: string]: unknown;
}

export interface ExpectProblemOptions {
  /** Expected HTTP status (also checked against the response status). */
  status?: number;
  /** Expected problem `type` URI. */
  type?: string;
}

/** Route metadata `expectContract` reads from `app.routes` (a `CompiledRoute` fits). */
export interface ContractRoute {
  readonly method: string;
  readonly path: string;
  readonly schema?: RouteSchema;
}

/** An injectable app that exposes its compiled routes (a `TupikApp` fits). */
export interface ContractApp extends InjectableApp {
  readonly routes: readonly ContractRoute[];
}

export interface ContractRequest {
  headers?: Record<string, string>;
  body?: unknown;
  query?: Record<string, string>;
}

export interface Contract {
  method: HTTPMethod;
  /** Route pattern (`/users/:id`) or concrete path (`/users/7`). */
  path: string;
  request?: ContractRequest;
  expect?: { status?: number };
}

export interface ContractResult {
  /** The original response; its body is still unread. */
  response: Response;
  /** Decoded body (JSON / text / bytes), `undefined` when empty. */
  body: unknown;
}
