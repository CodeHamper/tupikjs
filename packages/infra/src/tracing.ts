import { createRedactor, DEFAULT_REDACT_KEYS } from './redaction.js';
import type { RedactOptions } from './redaction.js';

/** W3C trace identity of a span (OpenTelemetry `SpanContext`). */
export interface SpanContextLike {
  readonly traceId: string;
  readonly spanId: string;
  readonly traceFlags: number;
  readonly isRemote?: boolean;
}

/** Structural subset of an OpenTelemetry `Span`; a real OTel span satisfies it. */
export interface SpanLike {
  setAttribute(key: string, value: unknown): void;
  setStatus?(status: { code: number; message?: string }): void;
  recordException?(error: unknown): void;
  /** Present on real OTel spans; used to propagate `traceparent` downstream. */
  spanContext?(): SpanContextLike;
  end(): void;
}

/** Options of one span (subset of OpenTelemetry `SpanOptions`). */
export interface SpanOptionsLike {
  attributes?: Record<string, unknown>;
  /** OpenTelemetry `SpanKind` (`1` = SERVER). */
  kind?: number;
  links?: readonly { readonly context: SpanContextLike }[];
}

/** Structural subset of an OpenTelemetry `Tracer` (e.g. `trace.getTracer('app')`). */
export interface TracerLike {
  /** `context` is the parent OTel `Context`, passed through untouched. */
  startSpan(name: string, options?: SpanOptionsLike, context?: unknown): SpanLike;
}

export interface TracingOptions {
  /** Without a tracer every span is a no-op and `enabled` is `false`. */
  tracer?: TracerLike;
  /** Attributes passed to every `startSpan` call. */
  attributes?: Record<string, unknown>;
  /**
   * What a failed span records. `'message'` (default) calls `recordException`
   * and puts the message in the status; `'name'` only sets `error.type`, so
   * messages that may carry personal data never reach the trace backend.
   */
  errorDetail?: 'name' | 'message';
}

/** Per-span options of `RuntimeTracer.span`. */
export interface SpanStartOptions extends SpanOptionsLike {
  /** Parent OTel `Context` (e.g. from `propagation.extract`). */
  context?: unknown;
}

export interface RuntimeTracer {
  /** Runs `fn` inside a span; the span always ends, errors propagate unchanged. */
  span<T>(name: string, fn: (span: SpanLike) => T | Promise<T>, options?: SpanStartOptions): Promise<T>;
  readonly enabled: boolean;
}

/** OpenTelemetry `SpanStatusCode.ERROR`. */
const STATUS_ERROR = 2;

const NOOP_SPAN: SpanLike = {
  setAttribute() {},
  setStatus() {},
  recordException() {},
  end() {},
};

/** Instrumentation must never break the traced code: failures inside span hooks are swallowed. */
function safely(action: () => void): void {
  try {
    action();
  } catch {
    // ignored on purpose
  }
}

function errorType(error: unknown): string {
  return error instanceof Error ? error.name : typeof error;
}

function describeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  try {
    return String(error);
  } catch {
    return 'unknown error';
  }
}

/** OpenTelemetry hooks without an SDK dependency: pass any tracer that matches `TracerLike`. */
export function createRuntimeTracer(options: TracingOptions = {}): RuntimeTracer {
  const tracer = options.tracer;
  const defaults = options.attributes;
  const errorDetail = options.errorDetail ?? 'message';

  if (tracer === undefined) {
    return {
      enabled: false,
      span: async (_name, fn) => fn(NOOP_SPAN),
    };
  }

  const active: TracerLike = tracer;
  function start(name: string, init: SpanStartOptions | undefined): SpanLike {
    const { context, ...rest } = init ?? {};
    const attributes = defaults === undefined && rest.attributes === undefined ? undefined : { ...defaults, ...rest.attributes };
    const spanOptions: SpanOptionsLike = attributes === undefined ? rest : { ...rest, attributes };
    try {
      if (context !== undefined) return active.startSpan(name, spanOptions, context);
      return Object.keys(spanOptions).length === 0 ? active.startSpan(name) : active.startSpan(name, spanOptions);
    } catch {
      return NOOP_SPAN;
    }
  }

  function fail(span: SpanLike, error: unknown): void {
    if (errorDetail === 'name') {
      safely(() => span.setAttribute('error.type', errorType(error)));
      safely(() => span.setStatus?.({ code: STATUS_ERROR }));
      return;
    }
    safely(() => span.recordException?.(error));
    safely(() => span.setStatus?.({ code: STATUS_ERROR, message: describeError(error) }));
  }

  return {
    enabled: true,
    async span(name, fn, init) {
      const span = start(name, init);
      try {
        return await fn(span);
      } catch (error) {
        fail(span, error);
        throw error;
      } finally {
        safely(() => span.end());
      }
    },
  };
}

// ---------------------------------------------------------------------------
// W3C Trace Context
// ---------------------------------------------------------------------------

const TRACEPARENT = /^([0-9a-f]{2})-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})(-.*)?$/;
const ZERO_TRACE = '0'.repeat(32);
const ZERO_SPAN = '0'.repeat(16);

/** Parses a W3C `traceparent` header; `undefined` when absent or invalid (then a new trace starts). */
export function parseTraceparent(header: string | null | undefined): SpanContextLike | undefined {
  const match = TRACEPARENT.exec((header ?? '').trim());
  if (match === null) return undefined;
  const [, version, traceId, spanId, flags, extra] = match;
  if (version === undefined || traceId === undefined || spanId === undefined || flags === undefined) return undefined;
  if (version === 'ff' || (version === '00' && extra !== undefined)) return undefined;
  if (traceId === ZERO_TRACE || spanId === ZERO_SPAN) return undefined;
  return { traceId, spanId, traceFlags: parseInt(flags, 16), isRemote: true };
}

/** `traceparent` value for an outgoing request; `undefined` for an invalid (e.g. no-op) span context. */
export function formatTraceparent(context: SpanContextLike): string | undefined {
  const header = `00-${context.traceId}-${context.spanId}-${(context.traceFlags & 0xff).toString(16).padStart(2, '0')}`;
  return parseTraceparent(header) === undefined ? undefined : header;
}

// ---------------------------------------------------------------------------
// Attribute redaction
// ---------------------------------------------------------------------------

/** Value an OpenTelemetry attribute may hold. */
export type AttributeValue = string | number | boolean | readonly (string | number | boolean)[];

export interface AttributeRedactorOptions extends Omit<RedactOptions, 'errorDetail'> {
  /**
   * Field paths whose values never reach a span (e.g. the `pii`/`health`/
   * `secret` paths of a route). An attribute matches by full path or by its
   * last segment, case-insensitive: `'profile.email'` hides `user.email` too.
   */
  sensitive?: readonly string[];
}

const REDACTED = '[redacted]';

function isPrimitive(value: unknown): value is string | number | boolean {
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';
}

function lastSegment(path: string): string {
  return path.slice(path.lastIndexOf('.') + 1);
}

/**
 * Returns a function that turns free-form attributes into flat OpenTelemetry
 * attributes: `createRedactor` rules first (default keys, IP masking), then
 * every `sensitive` field becomes `'[redacted]'`. Nested objects flatten to
 * dotted keys; arrays of objects become JSON; `null`, `undefined` and
 * functions are dropped.
 */
export function createAttributeRedactor(
  options: AttributeRedactorOptions = {},
): (attributes: Record<string, unknown>) => Record<string, AttributeValue> {
  const redact = createRedactor({ ...options, errorDetail: 'name' });
  const paths = new Set((options.sensitive ?? []).map((path) => path.toLowerCase()));
  // Dotted attribute keys (`app.token`) are matched by their last segment too.
  const names = new Set([...paths].map(lastSegment).concat([...DEFAULT_REDACT_KEYS, ...(options.redact ?? [])].map((key) => key.toLowerCase())));

  function hidden(key: string): boolean {
    const lower = key.toLowerCase();
    if (names.has(lastSegment(lower))) return true;
    for (const path of paths) if (lower === path || lower.endsWith('.' + path)) return true;
    return false;
  }

  /** Deep copy with sensitive keys replaced, for values serialized as JSON. */
  function scrub(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(scrub);
    if (typeof value !== 'object' || value === null) return value;
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) out[key] = hidden(key) ? REDACTED : scrub(inner);
    return out;
  }

  function flatten(prefix: string, value: unknown, out: Record<string, AttributeValue>): void {
    for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
      const name = prefix === '' ? key : prefix + '.' + key;
      if (hidden(name)) out[name] = REDACTED;
      else if (isPrimitive(inner)) out[name] = inner;
      else if (Array.isArray(inner)) out[name] = inner.every(isPrimitive) ? inner : JSON.stringify(scrub(inner));
      else if (typeof inner === 'object' && inner !== null) flatten(name, inner, out);
    }
  }

  return (attributes) => {
    const out: Record<string, AttributeValue> = {};
    flatten('', redact(attributes), out);
    return out;
  };
}
