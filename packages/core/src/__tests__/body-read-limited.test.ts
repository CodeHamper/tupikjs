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

describe('readLimitedBytes memory', () => {
  it('returns bytes that own exactly their buffer, however the body was split', async () => {
    const bytes = await readLimitedBytes(chunked(['a', 'bc', 'd', 'e', 'f']), 1024);
    expect(new TextDecoder().decode(bytes.buffer as ArrayBuffer)).toBe('abcdef');
  });

  it('keeps the memory of a body sent in one-byte chunks near its size, not one object per chunk', async () => {
    const size = 1024 * 1024;
    let sent = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent === size) {
          controller.close();
          return;
        }
        sent += 1;
        controller.enqueue(new Uint8Array(1));
      },
    });
    const before = process.memoryUsage().heapUsed;
    const bytes = await readLimitedBytes(stream, size);
    const grown = process.memoryUsage().heapUsed - before;
    expect(bytes.byteLength).toBe(size);
    // Retaining each one-byte chunk costs about 250 bytes of heap: about 250 MiB here.
    expect(grown).toBeLessThan(64 * 1024 * 1024);
  }, 30_000);
});
