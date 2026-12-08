import { describe, expect, it } from 'vitest';
import { readLimitedBytes } from '../body.js';
import { isHttpError } from '../errors.js';

const encoder = new TextEncoder();

function chunked(parts: string[], onCancel?: () => void): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const part of parts) controller.enqueue(encoder.encode(part));
      controller.close();
    },
    cancel() {
      onCancel?.();
    },
  });
}

describe('readLimitedBytes', () => {
  it('returns the bytes of a single-chunk stream as is', async () => {
    const bytes = await readLimitedBytes(chunked(['hello']), 10);
    expect(new TextDecoder().decode(bytes)).toBe('hello');
  });

  it('concatenates several chunks in order', async () => {
    const bytes = await readLimitedBytes(chunked(['ab', 'cd', 'e']), 10);
    expect(new TextDecoder().decode(bytes)).toBe('abcde');
  });

  it('returns an empty array for an empty stream', async () => {
    expect((await readLimitedBytes(chunked([]), 10))?.byteLength).toBe(0);
  });

  it('accepts exactly the limit', async () => {
    expect((await readLimitedBytes(chunked(['abcd']), 4))?.byteLength).toBe(4);
  });

  it('throws a 413 HttpError and cancels the stream above the limit', async () => {
    let cancelled = false;
    const failure = await readLimitedBytes(
      chunked(['abc', 'def', 'ghi'], () => {
        cancelled = true;
      }),
      4,
    ).catch((error: unknown) => error);
    expect(isHttpError(failure) && failure.status).toBe(413);
    expect(cancelled).toBe(true);
  });

  it('rejects with the stream error', async () => {
    const failing = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.error(new Error('broken'));
      },
    });
    await expect(readLimitedBytes(failing, 10)).rejects.toThrow('broken');
  });
});
