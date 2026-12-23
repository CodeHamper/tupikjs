import { describe, expect, it } from 'vitest';
import { NodeRequest } from '../index.js';

/** A body of `size` one-byte chunks, the shape a socket delivers when the client sends a byte at a time. */
function oneByteChunks(size: number): ReadableStream<Uint8Array> {
  let sent = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent === size) {
        controller.close();
        return;
      }
      sent += 1;
      controller.enqueue(new Uint8Array(1));
    },
  });
}

describe('a request body read by the Node driver', () => {
  it('keeps the memory of a body sent in one-byte chunks near its size, not one object per chunk', async () => {
    const size = 1024 * 1024;
    const request = new NodeRequest('POST', 'http://localhost/upload', { 'content-length': String(size) }, oneByteChunks(size));
    const before = process.memoryUsage().heapUsed;
    const bytes = await request.bytes();
    const grown = process.memoryUsage().heapUsed - before;
    expect(bytes.byteLength).toBe(size);
    // Retaining each one-byte chunk costs about 250 bytes of heap: about 250 MiB here.
    expect(grown).toBeLessThan(64 * 1024 * 1024);
  }, 30_000);
});
