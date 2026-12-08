import { Buffer } from 'node:buffer';

/**
 * Bytes of a fragmented WebSocket message, joined as they arrive into one
 * backing buffer that doubles when full. Memory stays proportional to the
 * message size (at most twice it), however many fragments carry it: a flood
 * of empty or one-byte continuation frames costs no object per frame.
 */
export class MessageBuffer {
  #bytes: Buffer = Buffer.alloc(0);
  #size = 0;

  /** Bytes appended since the last `take()`. */
  get size(): number {
    return this.#size;
  }

  /** Bytes currently allocated. */
  get capacity(): number {
    return this.#bytes.byteLength;
  }

  append(chunk: Uint8Array): void {
    const needed = this.#size + chunk.byteLength;
    if (needed > this.#bytes.byteLength) {
      const grown = Buffer.allocUnsafe(Math.max(needed, this.#bytes.byteLength * 2, 64));
      this.#bytes.copy(grown, 0, 0, this.#size);
      this.#bytes = grown;
    }
    this.#bytes.set(chunk, this.#size);
    this.#size = needed;
  }

  /** The joined message; the buffer starts empty again (the returned bytes are never reused). */
  take(): Buffer {
    const message = this.#bytes.subarray(0, this.#size);
    this.reset();
    return message;
  }

  reset(): void {
    this.#bytes = Buffer.alloc(0);
    this.#size = 0;
  }
}
