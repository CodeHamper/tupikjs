import { describe, expect, it } from 'vitest';
import { readForm } from '../action.js';

/** A urlencoded body of `size` bytes sent as one-byte chunks, the shape a socket delivers when the client sends a byte at a time. */
function oneByteChunks(text: string): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text);
  let sent = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent === bytes.length) {
        controller.close();
        return;
      }
      controller.enqueue(bytes.slice(sent, sent + 1));
      sent += 1;
    },
  });
}

describe('readForm with one-byte transfer chunks', () => {
  it('keeps the memory of a form near its size, not one object per chunk', async () => {
    const text = 'name=' + 'x'.repeat(1024 * 1024 - 5);
    const request = new Request('http://localhost/form', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: oneByteChunks(text),
      duplex: 'half',
    } as RequestInit);
    const before = process.memoryUsage().heapUsed;
    const fields = await readForm(request, 2 * 1024 * 1024);
    const grown = process.memoryUsage().heapUsed - before;
    expect(fields['name']).toHaveLength(1024 * 1024 - 5);
    // Retaining each one-byte chunk costs about 250 bytes of heap: about 250 MiB here.
    expect(grown).toBeLessThan(64 * 1024 * 1024);
  }, 30_000);
});
