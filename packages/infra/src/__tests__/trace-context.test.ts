import { describe, expect, it } from 'vitest';
import { createRuntimeTracer, formatTraceparent, parseTraceparent, type SpanLike, type TracerLike } from '../tracing.js';

const TRACE_ID = '4bf92f3577b34da6a3ce929d0e0e4736';
const SPAN_ID = '00f067aa0ba902b7';

describe('parseTraceparent (W3C Trace Context)', () => {
  it('reads version 00 with the sampled flag', () => {
    expect(parseTraceparent(`00-${TRACE_ID}-${SPAN_ID}-01`)).toEqual({ traceId: TRACE_ID, spanId: SPAN_ID, traceFlags: 1, isRemote: true });
  });

  it('accepts surrounding spaces and a future version with extra fields', () => {
    expect(parseTraceparent(`  01-${TRACE_ID}-${SPAN_ID}-00-extra  `)?.traceFlags).toBe(0);
  });

  it.each([
    ['missing header', null],
    ['empty', ''],
    ['uppercase hex', `00-${TRACE_ID.toUpperCase()}-${SPAN_ID}-01`],
    ['all-zero trace id', `00-${'0'.repeat(32)}-${SPAN_ID}-01`],
    ['all-zero span id', `00-${TRACE_ID}-${'0'.repeat(16)}-01`],
    ['forbidden version ff', `ff-${TRACE_ID}-${SPAN_ID}-01`],
    ['version 00 with extra fields', `00-${TRACE_ID}-${SPAN_ID}-01-x`],
    ['short trace id', `00-${TRACE_ID.slice(1)}-${SPAN_ID}-01`],
    ['bad flags', `00-${TRACE_ID}-${SPAN_ID}-zz`],
  ])('ignores %s', (_label, header) => {
    expect(parseTraceparent(header)).toBeUndefined();
  });
});

describe('formatTraceparent', () => {
  it('round-trips a span context', () => {
    expect(formatTraceparent({ traceId: TRACE_ID, spanId: SPAN_ID, traceFlags: 1 })).toBe(`00-${TRACE_ID}-${SPAN_ID}-01`);
    expect(formatTraceparent({ traceId: TRACE_ID, spanId: SPAN_ID, traceFlags: 0 })).toBe(`00-${TRACE_ID}-${SPAN_ID}-00`);
  });

  it('returns undefined for an invalid context (e.g. a no-op span)', () => {
    expect(formatTraceparent({ traceId: '0'.repeat(32), spanId: SPAN_ID, traceFlags: 1 })).toBeUndefined();
  });
});

interface Started {
  name: string;
  options: unknown;
  context: unknown;
  span: SpanLike & { attributes: Record<string, unknown>; status: unknown; exceptions: unknown[] };
}

function recorder(): { tracer: TracerLike; started: Started[] } {
  const started: Started[] = [];
  const tracer: TracerLike = {
    startSpan(name, options, context) {
      const span: Started['span'] = {
        attributes: {},
        status: undefined,
        exceptions: [],
        setAttribute(key, value) {
          span.attributes[key] = value;
        },
        setStatus(status) {
          span.status = status;
        },
        recordException(error) {
          span.exceptions.push(error);
        },
        end() {},
      };
      started.push({ name, options, context, span });
      return span;
    },
  };
  return { tracer, started };
}

describe('createRuntimeTracer span options', () => {
  it('merges per-span attributes over the defaults and forwards kind, links and the parent context', async () => {
    const { tracer, started } = recorder();
    const parent = { otel: 'context' };
    const link = { context: { traceId: TRACE_ID, spanId: SPAN_ID, traceFlags: 1 } };
    await createRuntimeTracer({ tracer, attributes: { a: 1, b: 1 } }).span('x', () => undefined, {
      attributes: { b: 2 },
      kind: 1,
      links: [link],
      context: parent,
    });
    expect(started[0]?.options).toEqual({ attributes: { a: 1, b: 2 }, kind: 1, links: [link] });
    expect(started[0]?.context).toBe(parent);
  });

  it("errorDetail: 'name' keeps the error message and stack out of the span", async () => {
    const { tracer, started } = recorder();
    class LeakyError extends Error {
      override name = 'LeakyError';
    }
    await expect(
      createRuntimeTracer({ tracer, errorDetail: 'name' }).span('x', () => {
        throw new LeakyError('user maria@example.com not found');
      }),
    ).rejects.toThrow(LeakyError);
    const span = started[0]?.span;
    expect(span?.exceptions).toEqual([]);
    expect(span?.status).toEqual({ code: 2 });
    expect(span?.attributes).toEqual({ 'error.type': 'LeakyError' });
  });
});
