import { HttpError } from './errors.js';
import type { RequestLike } from './types.js';

function payloadTooLarge(): HttpError {
  return new HttpError('Payload Too Large', { status: 413, code: 'PAYLOAD_TOO_LARGE' });
}

/** Matches the media type only (parameters such as `note=application/json` do not count), case-insensitively. */
export function isJsonContentType(contentType: string): boolean {
  const mediaType = (contentType.split(';', 1)[0] ?? '').trim().toLowerCase();
  return mediaType === 'application/json' || mediaType.endsWith('+json');
}

/**
 * Reads a body stream to its end and returns its bytes. Above `limit` bytes it
 * cancels the stream and throws `HttpError` 413; a stream error cancels the
 * stream and rejects with that error.
 */
export async function readLimitedBytes(stream: ReadableStream<Uint8Array>, limit: number): Promise<Uint8Array> {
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
export function cancelBody(request: Request | RequestLike): void {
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

  const header = request.headers.get('content-length');
  if (header === '0') return undefined;
  // A non-integer length (hand-built requests, lenient runtimes) is treated as absent: the streaming cap applies.
  const declared = header !== null && /^\d+$/.test(header) ? header : null;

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

  if (branch === undefined && isNativeRequest(request)) {
    // No hook could have read it: read the body itself (a tee costs more than the read) and serve later
    // reads of `ctx.req` from the same bytes, so a handler can still check a signature over the raw body.
    // With a declared length (checked against the limit above) HTTP framing bounds the body, so the
    // runtime's own reader is used: on Workers it costs half of a JavaScript stream loop. A chunked body
    // is counted chunk by chunk.
    const bytes = declared === null ? await readLimitedBytes(request.body, limit) : new Uint8Array(await request.arrayBuffer());
    if (bytes.byteLength > limit) throw payloadTooLarge();
    replayBody(request, bytes);
    return bytes;
  }
  if (branch === undefined && readsBodyOnce(request)) {
    // Driver requests (`NodeRequest`) do the same on their own: read once, then serve later reads from the bytes.
    const bytes = await request[READ_BODY_ONCE](limit);
    if (bytes === null) throw payloadTooLarge();
    return bytes;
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

/**
 * Registry key a driver's `RequestLike` implements to let the engine read its body once without a tee:
 * `[READ_BODY_ONCE](limit)` resolves with the bytes (and keeps them for later `text()`, `json()`, `body`,
 * `clone()`...) or with `null` when the body is larger than `limit`.
 */
const READ_BODY_ONCE: unique symbol = Symbol.for('tupik.readBodyOnce');

interface ReadsBodyOnce {
  [READ_BODY_ONCE](limit: number): Promise<Uint8Array | null>;
}

function readsBodyOnce(request: Request | RequestLike): request is RequestLike & ReadsBodyOnce {
  return typeof (request as Partial<ReadsBodyOnce>)[READ_BODY_ONCE] === 'function';
}

function isNativeRequest(request: Request | RequestLike): request is Request & { body: ReadableStream<Uint8Array> } {
  return typeof Request !== 'undefined' && request instanceof Request && request.body !== null;
}

/**
 * Makes `request`'s body readable again from `bytes`: `text`, `json`, `arrayBuffer`, `bytes`, `blob`, `body`
 * and `clone` become own properties of this one object, with the same one-read rule as a native body
 * (`bodyUsed`, then a `TypeError`). Headers, URL, method and signal are untouched.
 */
function replayBody(request: Request, bytes: Uint8Array): void {
  let used = false;
  let stream: ReadableStream<Uint8Array> | undefined;
  const consumed = (): boolean => used || stream?.locked === true;
  const take = (): Promise<Uint8Array> => {
    if (consumed()) return Promise.reject(new TypeError('Body has already been used'));
    used = true;
    // A stream taken from `body` but not read is spent too: it must not serve the bytes a second time.
    if (stream !== undefined && !stream.locked) stream.cancel().catch(() => undefined);
    return Promise.resolve(bytes);
  };
  const copy = (data: Uint8Array): ArrayBuffer => data.slice().buffer as ArrayBuffer;
  // The methods are plain writable properties of Request.prototype, so an assignment shadows them cheaply;
  // only the two accessors need `defineProperty`.
  const target = request as unknown as Record<string, unknown>;
  target['arrayBuffer'] = () => take().then(copy);
  target['bytes'] = () => take().then((data) => data.slice());
  target['text'] = () => take().then((data) => UTF8.decode(data));
  target['json'] = () => take().then((data) => JSON.parse(UTF8.decode(data)) as unknown);
  target['blob'] = () => take().then((data) => new Blob([copy(data)], { type: request.headers.get('content-type') ?? '' }));
  target['clone'] = () => {
    if (consumed()) throw new TypeError('Body has already been used');
    return new Request(request.url, { method: request.method, headers: request.headers, body: bytes.slice(), signal: request.signal });
  };
  Object.defineProperty(request, 'bodyUsed', { configurable: true, get: consumed });
  Object.defineProperty(request, 'body', {
    configurable: true,
    get: () => {
      if (used) {
        // Read already (`text()`, `json()`...): like a native body, `body` is then a stream that fails when read.
        return new ReadableStream<Uint8Array>({
          start(controller) {
            controller.error(new TypeError('Body has already been used'));
          },
        });
      }
      stream ??= new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(bytes.slice());
          controller.close();
        },
      });
      return stream;
    },
  });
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

