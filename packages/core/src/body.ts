import { HttpError } from './errors.js';
import type { RequestLike } from './types.js';

function payloadTooLarge(): HttpError {
  return new HttpError('Payload Too Large', { status: 413, code: 'PAYLOAD_TOO_LARGE' });
}

/** `limit` when it is a number of bytes a body can be held to; `label` names the route of a wrong one. */
export function checkedLimit(limit: number, label = ''): number {
  if (!Number.isFinite(limit) || limit < 0) throw new RangeError(label + 'bodyLimit must be a non-negative number');
  return limit;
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
  // Each chunk is copied into one buffer that grows up to `limit`: keeping the chunks themselves costs an object per
  // transfer chunk, which is far more memory than the body for one-byte chunks.
  let bytes = new Uint8Array(0);
  let total = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > limit) throw payloadTooLarge();
      if (total > bytes.length) {
        const grown = new Uint8Array(Math.min(limit, bytes.length * 2 + value.length));
        grown.set(bytes);
        bytes = grown;
      }
      bytes.set(value, total - value.length);
    }
  } catch (error) {
    // Not awaited: cancelling one branch of a cloned (tee'd) body only
    // settles once the other branch is cancelled too.
    reader.cancel().catch(() => undefined);
    throw error;
  }

  // Exact, because a caller may take `.buffer`.
  return bytes.length > total ? bytes.slice(0, total) : bytes;
}

/** Stateless (no `stream: true`), so one instance serves every request. */
const UTF8 = new TextDecoder();

/** Cancels `request.body` without awaiting (it settles with the tee). */
export function cancelBody(request: Request | RequestLike | undefined): void {
  const body = request?.body;
  if (body && !body.locked) body.cancel().catch(() => undefined);
}

/**
 * Registry key a driver's `RequestLike` implements to describe its body without building a stream nor a `Headers`:
 * `null` without a body, the raw (lowercase) header record with one, `undefined` when only `body` and `headers` know
 * (a hook may have changed them).
 */
const BODY_HEADERS: unique symbol = Symbol.for('tupik.bodyHeaders');

type BodyHeader = 'content-length' | 'content-type';

function bodyHeaders(request: Request | RequestLike): { readonly [name in BodyHeader]?: string } | null | undefined {
  return (request as { [BODY_HEADERS]?: { readonly [name in BodyHeader]?: string } | null })[BODY_HEADERS];
}

/** `request.body !== null`, without creating the stream of a driver request. */
export function hasBody(request: Request | RequestLike): boolean {
  const headers = bodyHeaders(request);
  return headers === undefined ? request.body !== null : headers !== null;
}

const bodyHeader = (request: Request | RequestLike, name: BodyHeader): string | null =>
  bodyHeaders(request)?.[name] ?? request.headers.get(name);

/**
 * Reads the raw bytes of a JSON request body without consuming `request`: the
 * engine reads a clone, so `ctx.req.text()`/`arrayBuffer()` keep working (e.g.
 * to verify a webhook signature over the raw bytes). `branch` is a clone taken
 * before the `onRequest` hooks, so a hook may consume `ctx.req` first; the
 * caller cancels it once this settles (a no-op when it was read). Bodies above `limit`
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
  if (!hasBody(request)) return undefined;

  const header = bodyHeader(request, 'content-length');
  if (header === '0') return undefined;
  // A non-integer length (hand-built requests, lenient runtimes) is treated as absent: the streaming cap applies.
  const declared = header !== null && /^\d+$/.test(header) ? header : null;

  const contentType = bodyHeader(request, 'content-type') ?? '';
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
  // The caller already returned for a `null` body.
  return request instanceof Request;
}

/**
 * Makes `request`'s body readable again from `bytes`: `text`, `json`, `arrayBuffer`, `bytes`, `blob`, `body`
 * and `clone` become own properties of this one object, answered by a native `Response` over the same bytes
 * (created on first use: most handlers read `ctx.body` only), so the one-read rule is the native one.
 * Headers, URL, method and signal are untouched.
 */
function replayBody(request: Request, bytes: Uint8Array): void {
  let native: Response | undefined;
  const source = (): Response =>
    (native ??= new Response(bytes as Uint8Array<ArrayBuffer>, { headers: { 'content-type': request.headers.get('content-type') ?? '' } }));
  // The methods are plain writable properties of Request.prototype, so an assignment shadows them cheaply;
  // only the two accessors need `defineProperty`.
  Object.assign(request, {
    arrayBuffer: () => source().arrayBuffer(),
    bytes: async () => new Uint8Array(await source().arrayBuffer()),
    text: () => source().text(),
    json: () => source().json(),
    blob: () => source().blob(),
    clone: () => {
      if (request.bodyUsed || native?.body?.locked) throw new TypeError('Body has already been used');
      return new Request(request.url, { method: request.method, headers: request.headers, body: bytes.slice(), signal: request.signal });
    },
  });
  Object.defineProperty(request, 'bodyUsed', { configurable: true, get: () => native?.bodyUsed ?? false });
  Object.defineProperty(request, 'body', { configurable: true, get: () => source().body });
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

