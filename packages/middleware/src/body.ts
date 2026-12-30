import type { StoreHolder } from './headers.js';

/** Key of the raw request bytes in `ctx.rawStore`, filled by `bodyLimit`, `webhookSignature` and `idempotency`. */
const RAW_BODY = 'rawBody';

interface BodyContext extends StoreHolder {
  readonly req: Request;
}

/** Reads `body` until it ends or passes `maxBytes`: `undefined` means it passed, and the reader is cancelled there. */
export async function readLimited(body: ReadableStream<Uint8Array>, maxBytes: number): Promise<Uint8Array<ArrayBuffer> | undefined> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      // Not awaited: a tee branch's cancel settles only once both branches cancel.
      reader.cancel().catch(() => undefined);
      return undefined;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/**
 * Reads the request bytes from a clone (the handler can still read
 * `ctx.req`), at most `maxBytes`: `undefined` means the body is larger. The
 * bytes are cached for the rest of the request (`getRawBody`).
 */
export async function readRawBody(ctx: BodyContext, maxBytes: number): Promise<Uint8Array<ArrayBuffer> | undefined> {
  const cached = getRawBody(ctx);
  if (cached !== undefined) return cached.byteLength > maxBytes ? undefined : cached;
  const declared = ctx.req.headers.get('content-length');
  if (declared !== null && /^\d+$/.test(declared) && Number(declared) > maxBytes) return undefined;
  const source = ctx.req.body;
  const body = source === null ? null : ctx.req.clone().body;
  const bytes = body === null ? new Uint8Array(0) : await readLimited(body, maxBytes);
  if (bytes !== undefined) ctx.rawStore.set(RAW_BODY, bytes);
  // Oversized: every caller rejects the request, so release the original branch too.
  else if (source !== null && !source.locked) source.cancel().catch(() => undefined);
  return bytes;
}

/** Raw request bytes read by `bodyLimit`, `webhookSignature` or `idempotency`; `undefined` before. */
export function getRawBody(ctx: StoreHolder): Uint8Array<ArrayBuffer> | undefined {
  const value = ctx.rawStore.get(RAW_BODY);
  return value instanceof Uint8Array ? (value as Uint8Array<ArrayBuffer>) : undefined;
}
