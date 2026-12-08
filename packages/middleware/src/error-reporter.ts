import { isHttpError } from '@tupik/core';
import type { MiddlewareHandler, TupikContext } from '@tupik/core';
import { createRedactor } from '@tupik/infra';
import { inBackground } from './background.js';
import { isSensitiveHeader } from './header-redaction.js';

type ReporterContext<TDeps extends Record<string, unknown>> = TupikContext<TDeps, Record<string, unknown>>;
type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export interface ErrorReporterOptions<TDeps extends Record<string, unknown> = Record<string, unknown>> {
  /** Sentry-compatible DSN: `https://<public key>@<host>[/<path>]/<project id>`. */
  dsn: string;
  environment?: string;
  release?: string;
  /** Extra keys redacted, on top of `DEFAULT_REDACT_KEYS` from `@tupik/infra`. */
  redact?: readonly string[];
  /** `'name'` drops error messages (they may carry user data). Default `'message'`. */
  errorDetail?: 'name' | 'message';
  /** Fraction of errors sent, 0 to 1. Default 1. */
  sampleRate?: number;
  /** Which errors are sent. Default: everything except `HttpError`s below 500. */
  shouldReport?: (error: unknown, ctx: ReporterContext<TDeps>) => boolean;
  /** Injectable `fetch` (tests). Default `globalThis.fetch`. */
  fetch?: FetchLike;
}

interface Dsn {
  readonly endpoint: string;
  readonly publicKey: string;
}

function parseDsn(dsn: string): Dsn {
  let url: URL;
  try {
    url = new URL(dsn);
  } catch {
    throw new TypeError('errorReporter: dsn must be a URL like https://<key>@<host>/<project>');
  }
  const segments = url.pathname.split('/').filter((segment) => segment !== '');
  const project = segments.pop();
  if (url.username === '' || project === undefined || !/^\w+$/.test(project) || (url.protocol !== 'https:' && url.protocol !== 'http:')) {
    throw new TypeError('errorReporter: dsn must be a URL like https://<key>@<host>/<project>');
  }
  const prefix = segments.length === 0 ? '' : '/' + segments.join('/');
  return { endpoint: `${url.protocol}//${url.host}${prefix}/api/${project}/envelope/`, publicKey: url.username };
}

function defaultShouldReport(error: unknown): boolean {
  return !isHttpError(error) || error.status >= 500;
}

function headerRecord(headers: { forEach(callback: (value: string, key: string) => void): void }): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    // The shared redactor only knows exact names: credential-like ones are dropped here first.
    out[key] = isSensitiveHeader(key) ? '[redacted]' : value;
  });
  return out;
}

/**
 * Sends unexpected errors to a Sentry-compatible collector (Sentry, GlitchTip,
 * a self-hosted endpoint) as an envelope over `fetch`, after the response:
 * through `ctx.runtime.executionCtx.waitUntil` on Workers, detached
 * elsewhere. It never blocks or changes the response and rethrows the error
 * to the app's handling. The event is cleaned with the `@tupik/infra`
 * redaction (credentials, cookies, CPF... redacted at any depth, IPs masked);
 * the query string and bodies are never sent.
 */
export function errorReporter<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: ErrorReporterOptions<TDeps>,
): MiddlewareHandler<TDeps> {
  const { endpoint, publicKey } = parseDsn(options.dsn);
  const fetcher: FetchLike = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const clean = createRedactor({ ...(options.redact === undefined ? {} : { redact: options.redact }), errorDetail: options.errorDetail ?? 'message' });
  const sampleRate = options.sampleRate ?? 1;
  if (!(sampleRate >= 0 && sampleRate <= 1)) throw new TypeError('errorReporter: sampleRate must be between 0 and 1');
  const shouldReport = options.shouldReport ?? defaultShouldReport;
  const auth = `Sentry sentry_version=7, sentry_key=${publicKey}, sentry_client=tupik-middleware/1`;

  const send = async (error: unknown, ctx: ReporterContext<TDeps>): Promise<void> => {
    const eventId = crypto.randomUUID().replace(/-/g, '');
    const url = new URL(ctx.req.url);
    const failure = error instanceof Error ? error : new Error(String(error));
    const requestId = ctx.rawStore.get('requestId');
    const event = clean({
      event_id: eventId,
      timestamp: Date.now() / 1000,
      platform: 'javascript',
      level: 'error',
      logger: 'tupik',
      ...(options.environment === undefined ? {} : { environment: options.environment }),
      ...(options.release === undefined ? {} : { release: options.release }),
      exception: {
        values: [{ type: failure.name, ...(options.errorDetail === 'name' ? {} : { value: failure.message }) }],
      },
      request: { method: ctx.req.method, url: url.origin + url.pathname, headers: headerRecord(ctx.req.headers) },
      ...(typeof requestId === 'string' ? { tags: { request_id: requestId } } : {}),
    });
    const envelope = [
      JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString(), dsn: options.dsn }),
      JSON.stringify({ type: 'event' }),
      JSON.stringify(event),
    ].join('\n');
    await fetcher(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/x-sentry-envelope', 'x-sentry-auth': auth },
      body: envelope,
    });
  };

  return async (ctx, next) => {
    try {
      return await next();
    } catch (error) {
      try {
        if (shouldReport(error, ctx) && Math.random() < sampleRate) inBackground(ctx.runtime, () => send(error, ctx));
      } catch {
        // Reporting must never replace the original error.
      }
      throw error;
    }
  };
}
