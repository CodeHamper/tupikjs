import { HttpError } from './errors.js';
import type { RequestLike } from './types.js';

function payloadTooLarge(): HttpError {
  return new HttpError('Payload Too Large', { status: 413, code: 'PAYLOAD_TOO_LARGE' });
}

export function isJsonContentType(contentType: string): boolean {
  return contentType.includes('application/json') || contentType.includes('+json');
}

async function readLimitedBytes(stream: ReadableStream<Uint8Array>, limit: number): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) throw payloadTooLarge();
      chunks.push(value);
    }
  } catch (error) {
    // Not awaited: cancelling one branch of a cloned (tee'd) body only
    // settles once the other branch is cancelled too.
    reader.cancel().catch(() => undefined);
    throw error;
  }

  if (chunks.length === 1 && chunks[0] !== undefined) return chunks[0];
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/** Stateless (no `stream: true`), so one instance serves every request. */
const UTF8 = new TextDecoder();

/** Cancels `request.body` without awaiting (it settles with the tee). */
function cancelBody(request: Request | RequestLike): void {
  const body = request.body;
  if (body === null || body.locked) return;
  body.cancel().catch(() => undefined);
}

/**
 * Reads the raw bytes of a JSON request body without consuming `request`: the
 * engine reads a clone, so `ctx.req.text()`/`arrayBuffer()` keep working (e.g.
 * to verify a webhook signature over the raw bytes). `branch` is a clone taken
 * before the `onRequest` hooks, so a hook may consume `ctx.req` first; it is
 * always settled here (read, or cancelled when unused). Bodies above `limit`
 * answer 413 (both tee branches are cancelled so the source is released); a
 * route with `schema.body` answers 415 for a non-JSON body. Non-JSON bodies on
 * schema-less routes are never touched. Returns `undefined` when there is no
 * JSON body to parse.
 */
export async function readJsonBody(
  request: Request | RequestLike,
  branch: Request | RequestLike | undefined,
  requireJson: boolean,
  limit: number,
): Promise<Uint8Array | undefined> {
  try {
    return await readJsonBranch(request, branch, requireJson, limit);
  } finally {
    // No-op once read (the reader keeps it locked); releases an unused tee branch.
    if (branch !== undefined) cancelBody(branch);
  }
}

async function readJsonBranch(
  request: Request | RequestLike,
  branch: Request | RequestLike | undefined,
  requireJson: boolean,
  limit: number,
): Promise<Uint8Array | undefined> {
  if (request.body === null) return undefined;

  const declared = request.headers.get('content-length');
  if (declared === '0') return undefined;

  const contentType = request.headers.get('content-type') ?? '';
  if (!isJsonContentType(contentType)) {
    if (requireJson) {
      throw new HttpError('Unsupported Media Type: expected application/json', {
        status: 415,
        code: 'UNSUPPORTED_MEDIA_TYPE',
      });
    }
    return undefined;
  }

  if (declared !== null && Number(declared) > limit) {
    cancelBody(request);
    throw payloadTooLarge();
  }

  const clone = branch ?? request.clone();
  if (clone.body === null) return undefined;
  try {
    return await readLimitedBytes(clone.body, limit);
  } catch (error) {
    // The clone is already cancelled; cancel the original branch too so the
    // underlying source stream is released (a tee only cancels its source
    // once both branches are cancelled). On success the original stays intact.
    cancelBody(request);
    throw error;
  }
}

/** Decode + JSON parse of a body read by `readJsonBody`; blank bodies are `undefined`. */
export function parseJsonBytes(bytes: Uint8Array): unknown {
  const text = UTF8.decode(bytes);
  if (text.trim() === '') return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw HttpError.badRequest('Invalid JSON body', 'INVALID_BODY');
  }
}

