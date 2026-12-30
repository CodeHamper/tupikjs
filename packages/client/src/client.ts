import type { HTTPMethod } from '@tupik/core';
import { holdRequest } from './hold-request.js';
import { encodeSegment } from './segment.js';

/** Retry policy for idempotent methods (GET, HEAD, PUT, DELETE, OPTIONS). Off unless set. */
export interface RetryOptions {
  /** Extra attempts after the first request. */
  attempts: number;
  /** First backoff delay; doubles on every retry. Default 100 ms. */
  baseDelayMs?: number;
  /** Backoff ceiling; a `Retry-After` longer than this ends the retries. Default 5000 ms. */
  maxDelayMs?: number;
  /** Statuses worth retrying. Default 408, 425, 429, 500, 502, 503, 504. */
  statuses?: readonly number[];
  /**
   * Called once each time a retry is scheduled, before the wait; never after the final attempt.
   * Observation only: an error it throws is ignored and does not change the request.
   */
  onRetry?: (info: RetryInfo) => void;
}

/** What `RetryOptions.onRetry` receives for a scheduled retry. */
export interface RetryInfo {
  /** The upcoming retry, 1-based: the first retry is 1. */
  readonly attempt: number;
  /** Milliseconds the client waits before that retry. */
  readonly delayMs: number;
  /** Status of the response being retried; absent when the attempt failed without a response. */
  readonly status?: number;
  /** The error that failed the attempt; present only when there was no response. */
  readonly error?: unknown;
}

/** Fetch controls set on the client (defaults) and per call (overrides; signals combine). */
export interface FetchControls {
  signal?: AbortSignal;
  /** Milliseconds for the whole call, retries included. */
  timeout?: number;
  credentials?: RequestCredentials;
  retry?: RetryOptions;
}

export interface ClientOptions extends FetchControls {
  baseUrl: string;
  headers?: Record<string, string> | (() => Record<string, string>);
  fetch?: typeof fetch;
}

/** Query value: arrays repeat the key (`?tag=a&tag=b`), `undefined` is omitted. */
export type QueryValue = string | number | boolean | undefined | readonly (string | number | boolean)[];

export interface RequestOptions extends FetchControls {
  params?: Record<string, string>;
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  body?: unknown;
}

/**
 * RFC 9457 problem details (`application/problem+json`), extension members
 * included. `code` is the Tupik error code: a code of `ctx.fail`, of an access
 * denial or of the engine (`VALIDATION_ERROR` for input a schema refused).
 */
export interface Problem<TCode extends string = string> {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  code?: TCode;
  [extension: string]: unknown;
}

/** Why a request produced no response. */
export type ClientFailureKind = 'network' | 'timeout' | 'abort';

/** Error carried by a result that has no response (network failure, timeout or abort). */
export class ClientRequestError extends Error {
  readonly kind: ClientFailureKind;

  constructor(kind: ClientFailureKind, cause: unknown) {
    super('Request failed: ' + kind, { cause });
    this.name = 'ClientRequestError';
    this.kind = kind;
  }
}

/**
 * Never rejects for HTTP, network, timeout or abort failures: branch on `ok`,
 * then `kind`. `TErrorCode` types `error.code` of a problem (the typed client
 * fills it from the route's `errors`).
 */
export type ClientResult<TData, TErrorCode extends string = string> =
  | { ok: true; data: TData; response: Response }
  | { ok: false; kind: 'problem'; error: Problem<TErrorCode>; response: Response }
  | { ok: false; kind: 'http'; error: unknown; response: Response }
  | { ok: false; kind: ClientFailureKind; error: ClientRequestError; response: undefined };

const CONTENT_TYPE = 'application/json; charset=utf-8';
const IDEMPOTENT: ReadonlySet<HTTPMethod> = new Set<HTTPMethod>(['GET', 'HEAD', 'PUT', 'DELETE', 'OPTIONS']);
const RETRY_STATUSES: readonly number[] = [408, 425, 429, 500, 502, 503, 504];

function joinUrl(baseUrl: string, path: string): string {
  if (baseUrl === '') return path;
  const trimmedBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  return trimmedBase + (path.startsWith('/') ? path : '/' + path);
}

/** One route placeholder per path segment, as the router reads them: `:name`, or `*name` (bare `*` is the key `*`). */
const PLACEHOLDER = /^([:*])([A-Za-z0-9_]*)$/;

/** Why a route param has no value to fill it with, or `undefined` when it has one. */
function missingReason(value: unknown): string | undefined {
  if (value === undefined) return 'it is undefined';
  if (value === null) return 'it is null';
  if (value === '') return 'it is an empty string';
  return undefined;
}

/**
 * Fills `:name` and `*name` placeholders. A plain param is one encoded segment;
 * a wildcard takes the rest of the path, so its slashes stay and each
 * subsegment is encoded (`encodeSegment` refuses `.` and `..`). A placeholder
 * without a value throws, naming the param, the method and the path, so no
 * request goes out with a literal `:name` in it.
 */
function interpolate(method: HTTPMethod, path: string, params?: Record<string, string>): string {
  return path.split('/').map((segment) => {
    const match = PLACEHOLDER.exec(segment);
    if (match === null || (match[1] === ':' && match[2] === '')) return segment;
    const isWildcard = match[1] === '*';
    const name = match[2] === '' ? '*' : match[2] as string;
    // Own keys only: `params.toString` must not be read as a value.
    const value: unknown = params !== undefined && Object.hasOwn(params, name) ? params[name] : undefined;
    const reason = missingReason(value);
    if (reason !== undefined) {
      throw new Error(`Missing route param: ${name} (${method} ${path}): ${reason}. Pass a value for ${name} in the params option.`);
    }
    if (!isWildcard) return encodeSegment(String(value));
    return String(value).split('/').map(encodeSegment).join('/');
  }).join('/');
}

function applyQuery(url: string, query?: Record<string, QueryValue>): string {
  if (query === undefined) return url;
  const search = new URLSearchParams();
  for (const key of Object.keys(query)) {
    const value = query[key];
    if (value === undefined) continue;
    if (Array.isArray(value)) for (const item of value as readonly (string | number | boolean)[]) search.append(key, String(item));
    else search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs === '') return url;
  return url + (url.includes('?') ? '&' : '?') + qs;
}

function resolveHeaders(base: ClientOptions['headers']): Record<string, string> {
  if (base === undefined) return {};
  return typeof base === 'function' ? base() : base;
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text === '') return undefined;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('json')) {
    try { return JSON.parse(text); } catch { return text; }
  }
  return text;
}

async function toResult<TData>(response: Response): Promise<ClientResult<TData>> {
  const data = await parseBody(response);
  // `as TData`: the response body is trusted to match the route's declared output.
  if (response.ok) return { ok: true, data: data as TData, response };
  const isProblem = (response.headers.get('content-type') ?? '').includes('application/problem+json');
  if (isProblem && typeof data === 'object' && data !== null && !Array.isArray(data)) {
    return { ok: false, kind: 'problem', error: data as Problem, response };
  }
  return { ok: false, kind: 'http', error: data, response };
}

/** One signal for the whole call: caller/client signals plus the timeout. */
interface CallSignal { readonly signal: AbortSignal; timedOut: boolean; hold(request: Request): Request; dispose(): void; }

function linkSignals(signals: readonly (AbortSignal | undefined)[], timeout: number | undefined): CallSignal {
  const controller = new AbortController();
  const cleanups: (() => void)[] = [];
  const call: CallSignal = {
    signal: controller.signal,
    timedOut: false,
    // Until the end of the call: the signal also ends the read of the response body.
    hold: (request) => { cleanups.push(holdRequest(controller.signal, request)); return request; },
    dispose: () => { for (const cleanup of cleanups) cleanup(); },
  };
  for (const signal of signals) {
    if (signal === undefined) continue;
    if (signal.aborted) { controller.abort(signal.reason); continue; }
    const onAbort = (): void => controller.abort(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
    cleanups.push(() => signal.removeEventListener('abort', onAbort));
  }
  if (timeout !== undefined && !controller.signal.aborted) {
    const timer = setTimeout(() => {
      call.timedOut = true;
      controller.abort(new DOMException('The operation timed out.', 'TimeoutError'));
    }, timeout);
    cleanups.push(() => clearTimeout(timer));
  }
  return call;
}

function failure<TData>(call: CallSignal, cause: unknown): ClientResult<TData> {
  const kind: ClientFailureKind = call.timedOut ? 'timeout' : call.signal.aborted ? 'abort' : 'network';
  return { ok: false, kind, error: new ClientRequestError(kind, cause), response: undefined };
}

function retryAfterMs(value: string | null): number | undefined {
  if (value === null || value.trim() === '') return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

/** Delay before the next attempt, or `undefined` when this outcome is final. */
function retryDelay(retry: RetryOptions, attempt: number, response: Response | undefined): number | undefined {
  const maxDelay = retry.maxDelayMs ?? 5000;
  const backoff = Math.min((retry.baseDelayMs ?? 100) * 2 ** attempt, maxDelay);
  if (response === undefined) return backoff;
  if (!(retry.statuses ?? RETRY_STATUSES).includes(response.status)) return undefined;
  const after = retryAfterMs(response.headers.get('retry-after'));
  if (after === undefined) return backoff;
  return after > maxDelay ? undefined : after;
}

function notifyRetry(
  onRetry: (info: RetryInfo) => void,
  attempt: number,
  delayMs: number,
  response: Response | undefined,
  error: unknown,
): void {
  const info: RetryInfo = response === undefined ? { attempt, delayMs, error } : { attempt, delayMs, status: response.status };
  // Observation must never change control flow: a throwing observer is ignored, and so is a rejected promise an async
  // observer returns (the type accepts one), which would otherwise surface as an unhandled rejection.
  try {
    const result: unknown = onRetry(info);
    if (typeof (result as { then?: unknown } | null)?.then === 'function') {
      Promise.resolve(result).catch(() => undefined);
    }
  } catch { /* ignored */ }
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(signal.reason); return; }
    const onAbort = (): void => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener('abort', onAbort); resolve(); }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export class TupikClient {
  readonly #options: ClientOptions;
  readonly #fetch: typeof fetch;

  constructor(options: ClientOptions) {
    this.#options = options;
    this.#fetch = options.fetch ?? globalThis.fetch;
  }

  async request<TData = unknown>(method: HTTPMethod, path: string, options?: RequestOptions): Promise<ClientResult<TData>> {
    // A body cannot travel with GET or HEAD (fetch has no such request); refuse it rather than drop it.
    if (options?.body !== undefined && (method === 'GET' || method === 'HEAD')) {
      throw new TypeError(method + ' requests cannot carry a body; send the data in query or params');
    }
    // Interpolate before joining: a baseUrl port (`:3000`) must not be read as a route param.
    const url = applyQuery(joinUrl(this.#options.baseUrl, interpolate(method, path, options?.params)), options?.query);
    const headers = new Headers(resolveHeaders(this.#options.headers));
    if (options?.headers !== undefined) {
      for (const key of Object.keys(options.headers)) headers.set(key, options.headers[key] as string);
    }
    const call = linkSignals([this.#options.signal, options?.signal], options?.timeout ?? this.#options.timeout);
    const init: RequestInit = { method, headers, signal: call.signal };
    if (options?.body !== undefined) {
      init.body = JSON.stringify(options.body);
      if (!headers.has('content-type')) headers.set('content-type', CONTENT_TYPE);
    }
    const credentials = options?.credentials ?? this.#options.credentials;
    if (credentials !== undefined) init.credentials = credentials;
    const retry = IDEMPOTENT.has(method) ? options?.retry ?? this.#options.retry : undefined;

    try {
      for (let attempt = 0; ; attempt += 1) {
        let response: Response | undefined;
        let error: unknown;
        try { response = await this.#fetch(call.hold(new Request(url, init))); } catch (caught) { error = caught; }
        const delay = retry !== undefined && attempt < retry.attempts && !call.signal.aborted
          ? retryDelay(retry, attempt, response)
          : undefined;
        if (delay === undefined) return response === undefined ? failure(call, error) : await toResult<TData>(response);
        // The body is discarded before the retry; a body that already failed must not abort the retry.
        await response?.body?.cancel().catch(() => undefined);
        if (retry?.onRetry !== undefined) notifyRetry(retry.onRetry, attempt + 1, delay, response, error);
        await sleep(delay, call.signal);
      }
    } catch (error) {
      return failure(call, error);
    } finally {
      call.dispose();
    }
  }

  get<TData = unknown>(path: string, options?: RequestOptions): Promise<ClientResult<TData>> { return this.request<TData>('GET', path, options); }
  post<TData = unknown>(path: string, options?: RequestOptions): Promise<ClientResult<TData>> { return this.request<TData>('POST', path, options); }
  put<TData = unknown>(path: string, options?: RequestOptions): Promise<ClientResult<TData>> { return this.request<TData>('PUT', path, options); }
  patch<TData = unknown>(path: string, options?: RequestOptions): Promise<ClientResult<TData>> { return this.request<TData>('PATCH', path, options); }
  delete<TData = unknown>(path: string, options?: RequestOptions): Promise<ClientResult<TData>> { return this.request<TData>('DELETE', path, options); }
  head<TData = unknown>(path: string, options?: RequestOptions): Promise<ClientResult<TData>> { return this.request<TData>('HEAD', path, options); }
  options<TData = unknown>(path: string, options?: RequestOptions): Promise<ClientResult<TData>> { return this.request<TData>('OPTIONS', path, options); }
}

export function createClient(options: ClientOptions): TupikClient { return new TupikClient(options); }
