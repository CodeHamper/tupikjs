import { describe, expect, it } from 'vitest';
import { createRuntimeTracer, type SpanLike, type TracerLike } from '../tracing.js';

interface RecordedSpan extends SpanLike {
  name: string;
  options: { attributes?: Record<string, unknown> } | undefined;
  attributes: Record<string, unknown>;
  status: { code: number; message?: string } | undefined;
  exceptions: unknown[];
  ended: number;
}

function recordingTracer(): { tracer: TracerLike; spans: RecordedSpan[] } {
  const spans: RecordedSpan[] = [];
  const tracer: TracerLike = {
    startSpan(name, options) {
      const span: RecordedSpan = {
        name,
        options,
        attributes: {},
        status: undefined,
        exceptions: [],
        ended: 0,
        setAttribute(key, value) {
          span.attributes[key] = value;
        },
        setStatus(status) {
          span.status = status;
        },
        recordException(error) {
          span.exceptions.push(error);
        },
        end() {
          span.ended += 1;
        },
      };
      spans.push(span);
      return span;
    },
  };
  return { tracer, spans };
}

describe('createRuntimeTracer without a tracer', () => {
  it('is disabled, runs the function with a no-op span and returns its value', async () => {
    const tracing = createRuntimeTracer();
    expect(tracing.enabled).toBe(false);
    const result = await tracing.span('work', (span) => {
      span.setAttribute('k', 'v');
      span.setStatus?.({ code: 2 });
      span.recordException?.(new Error('ignored'));
      span.end();
      return 41 + 1;
    });
    expect(result).toBe(42);
  });

  it('propagates errors unchanged', async () => {
    const tracing = createRuntimeTracer({ attributes: { a: 1 } });
    const error = new Error('boom');
    await expect(
      tracing.span('work', () => {
        throw error;
      }),
    ).rejects.toBe(error);
  });
});

describe('createRuntimeTracer with a tracer', () => {
  it('is enabled, passes the span and default attributes, ends on success', async () => {
    const { tracer, spans } = recordingTracer();
    const tracing = createRuntimeTracer({ tracer, attributes: { 'service.name': 'api' } });
    expect(tracing.enabled).toBe(true);
    const result = await tracing.span('db.query', async (span) => {
      span.setAttribute('db.rows', 3);
      return 'rows';
    });
    expect(result).toBe('rows');
    expect(spans).toHaveLength(1);
    const span = spans[0];
    expect(span?.name).toBe('db.query');
    expect(span?.options).toEqual({ attributes: { 'service.name': 'api' } });
    expect(span?.attributes).toEqual({ 'db.rows': 3 });
    expect(span?.status).toBeUndefined();
    expect(span?.exceptions).toEqual([]);
    expect(span?.ended).toBe(1);
  });

  it('omits options when no default attributes are configured', async () => {
    const { tracer, spans } = recordingTracer();
    await createRuntimeTracer({ tracer }).span('x', () => undefined);
    expect(spans[0]?.options).toBeUndefined();
  });

  it('copies default attributes so a tracer cannot mutate the shared object', async () => {
    const attributes = { a: 1 };
    const { tracer, spans } = recordingTracer();
    const tracing = createRuntimeTracer({ tracer, attributes });
    await tracing.span('x', () => undefined);
    const passed = spans[0]?.options?.attributes;
    expect(passed).toEqual({ a: 1 });
    expect(passed).not.toBe(attributes);
  });

  it('on an async rejection: records the exception, sets ERROR status, ends and rethrows the same error', async () => {
    const { tracer, spans } = recordingTracer();
    const error = new Error('db down');
    await expect(
      createRuntimeTracer({ tracer }).span('db.query', async () => {
        throw error;
      }),
    ).rejects.toBe(error);
    const span = spans[0];
    expect(span?.exceptions).toEqual([error]);
    expect(span?.status).toEqual({ code: 2, message: 'db down' });
    expect(span?.ended).toBe(1);
  });

  it('on a synchronous throw of a non-Error: still ends the span and rethrows the value', async () => {
    const { tracer, spans } = recordingTracer();
    await expect(
      createRuntimeTracer({ tracer }).span('x', () => {
        throw 'plain string';
      }),
    ).rejects.toBe('plain string');
    expect(spans[0]?.status).toEqual({ code: 2, message: 'plain string' });
    expect(spans[0]?.ended).toBe(1);
  });

  it('describes a thrown value whose toString() throws as "unknown error"', async () => {
    const { tracer, spans } = recordingTracer();
    const hostile = {
      toString(): string {
        throw new Error('no string for you');
      },
    };
    await expect(
      createRuntimeTracer({ tracer }).span('x', () => {
        throw hostile;
      }),
    ).rejects.toBe(hostile);
    expect(spans[0]?.status).toEqual({ code: 2, message: 'unknown error' });
    expect(spans[0]?.ended).toBe(1);
  });

  it('works with a minimal span that has no setStatus or recordException', async () => {
    let ended = 0;
    const tracer: TracerLike = {
      startSpan: () => ({
        setAttribute: () => undefined,
        end: () => {
          ended += 1;
        },
      }),
    };
    const error = new Error('x');
    await expect(
      createRuntimeTracer({ tracer }).span('x', () => {
        throw error;
      }),
    ).rejects.toBe(error);
    expect(ended).toBe(1);
  });

  it('instrumentation failures never break the traced function', async () => {
    const throwingStart: TracerLike = {
      startSpan: () => {
        throw new Error('tracer broken');
      },
    };
    expect(await createRuntimeTracer({ tracer: throwingStart }).span('x', () => 'ok')).toBe('ok');

    const throwingSpan: TracerLike = {
      startSpan: () => ({
        setAttribute: () => undefined,
        setStatus: () => {
          throw new Error('status broken');
        },
        recordException: () => {
          throw new Error('record broken');
        },
        end: () => {
          throw new Error('end broken');
        },
      }),
    };
    const tracing = createRuntimeTracer({ tracer: throwingSpan });
    expect(await tracing.span('x', () => 'ok')).toBe('ok');
    const error = new Error('original');
    await expect(
      tracing.span('x', () => {
        throw error;
      }),
    ).rejects.toBe(error);
  });
});
