import { Buffer } from 'node:buffer';
import type { LightResponseData } from '@tupik/core';
import type { HttpResponse } from 'uWebSockets.js';

/**
 * Response side of the uWS driver, shared by plain HTTP requests (`uws.ts`) and refused WebSocket upgrades
 * (`websocket.ts`).
 */

const LIGHT_RESPONSE = Symbol.for('tupik.lightResponse');
const NO_BODY_STATUS = new Set([204, 205, 304]);
/** Headers uWS writes itself (`end` sets the length, chunked writes set the encoding). */
const SKIPPED_HEADERS = new Set(['content-length', 'transfer-encoding', 'connection', 'date']);
const JSON_TYPE = 'application/json; charset=utf-8';
const PROBLEM_TYPE = 'application/problem+json; charset=utf-8';
/** Set by `@tupik/core` on apps created with `errorFormat: 'problem'`. */
const PROBLEM_ERRORS = Symbol.for('tupik.problemErrors');

/** Reason phrases for the status line; an unknown status goes out with an empty one, which HTTP allows. */
const REASONS: Readonly<Record<number, string>> = {
  200: 'OK', 201: 'Created', 202: 'Accepted', 204: 'No Content', 206: 'Partial Content',
  301: 'Moved Permanently', 302: 'Found', 303: 'See Other', 304: 'Not Modified', 307: 'Temporary Redirect',
  308: 'Permanent Redirect', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found',
  405: 'Method Not Allowed', 406: 'Not Acceptable', 408: 'Request Timeout', 409: 'Conflict', 410: 'Gone',
  412: 'Precondition Failed', 413: 'Payload Too Large', 415: 'Unsupported Media Type', 422: 'Unprocessable Content',
  426: 'Upgrade Required', 428: 'Precondition Required', 429: 'Too Many Requests', 500: 'Internal Server Error',
  501: 'Not Implemented', 502: 'Bad Gateway', 503: 'Service Unavailable', 504: 'Gateway Timeout',
};

function statusLine(status: number, text: string): string {
  return status + ' ' + (text === '' ? (REASONS[status] ?? '') : text);
}

/** Per-request state shared by the body reader, the abort handler and the response writer. */
export class Exchange {
  aborted = false;
  /** Set once the response is fully written (or the connection closed by us). */
  done = false;
  /** Set once the status line is on the wire: a second response can no longer be sent. */
  headersSent = false;
  /**
   * Asked when the response ends: `true` closes the connection once it is out (the uWS counterpart of
   * `@tupik/node` destroying a socket whose request body was not fully read, or a server that is closing).
   */
  closeWhen: (() => boolean) | undefined;
  #controller: AbortController | undefined;
  readonly #onAbort: (() => void)[] = [];
  /** Wakes a writer waiting for `onWritable` (also on abort), without piling up abort callbacks. */
  wake: (() => void) | undefined;

  /** `forceClose` ends the connection once the response is out (refused upgrades). */
  constructor(
    readonly res: HttpResponse,
    private readonly forceClose = false,
  ) {}

  get closeConnection(): boolean {
    return this.forceClose || (this.closeWhen?.() ?? false);
  }

  abort(): void {
    this.aborted = true;
    this.#controller?.abort();
    for (const callback of this.#onAbort.splice(0)) callback();
    this.wake?.();
  }

  /** Abort signal created on first read (`NodeRequest` calls it lazily). */
  signal(): AbortSignal {
    this.#controller ??= new AbortController();
    if (this.aborted) this.#controller.abort();
    return this.#controller.signal;
  }

  /** Runs `callback` once if the client leaves (right away if it already left). */
  onAbort(callback: () => void): void {
    if (this.aborted) callback();
    else this.#onAbort.push(callback);
  }

  /** Forcefully closes the connection (the client sees a truncated response, as with `@tupik/node`'s `destroy`). */
  close(): void {
    if (this.aborted || this.done) return;
    this.done = true;
    this.res.close();
  }

  /** `cork` batches the writes into one syscall; nothing may touch `res` after an abort. */
  write(callback: (res: HttpResponse) => void): void {
    if (this.aborted || this.done) return;
    this.res.cork(() => callback(this.res));
  }
}

function lightData(response: Response): LightResponseData | undefined {
  return (response as Response & { [LIGHT_RESPONSE]?: LightResponseData })[LIGHT_RESPONSE];
}

export function discard(response: Response): void {
  if (lightData(response) !== undefined) return;
  response.body?.cancel().catch(() => undefined);
}

/** Writes the status line and the headers of `response`; from here on the status is on the wire. */
function writeHeaders(exchange: Exchange, response: Response): void {
  const res = exchange.res;
  exchange.headersSent = true;
  res.writeStatus(statusLine(response.status, response.statusText));
  for (const [key, value] of response.headers) {
    if (key === 'set-cookie' || SKIPPED_HEADERS.has(key)) continue;
    res.writeHeader(key, value);
  }
  for (const cookie of response.headers.getSetCookie()) res.writeHeader('set-cookie', cookie);
}

/** Error answered by the driver itself, in the format of the app: `{ code, message }` or an RFC 9457 problem. */
export function sendError(app: object, exchange: Exchange, status: number, code: string, message: string, close = exchange.closeConnection): void {
  const problem = (app as { readonly [PROBLEM_ERRORS]?: unknown })[PROBLEM_ERRORS] === true;
  const body = JSON.stringify(problem ? { status, title: message, code } : { code, message });
  exchange.write((res) => {
    exchange.headersSent = true;
    res.writeStatus(statusLine(status, '')).writeHeader('content-type', problem ? PROBLEM_TYPE : JSON_TYPE).end(body, close);
  });
  exchange.done = true;
}

/** Marks a read that has not settled yet (`Promise.race` against it). */
const PENDING = undefined;

/**
 * Writes a response whose body is fully known, or streams it chunk by chunk with backpressure. A body that
 * is done (or ends after one chunk) gets an exact content-length; a stream that has nothing yet (an idle SSE
 * stream) gets its headers out at once, so the client sees the response before the first chunk.
 */
export async function writeResponse(exchange: Exchange, response: Response, head: boolean): Promise<void> {
  const light = lightData(response);
  if (light !== undefined) {
    exchange.write((res) => {
      exchange.headersSent = true;
      res.writeStatus(statusLine(light.status, '')).writeHeader('content-type', light.contentType);
      if (head) res.endWithoutBody(Buffer.byteLength(light.body), exchange.closeConnection);
      else res.end(light.body, exchange.closeConnection);
    });
    exchange.done = true;
    return;
  }
  if (exchange.aborted) {
    discard(response);
    return;
  }
  const noBody = head || NO_BODY_STATUS.has(response.status) || response.body === null;
  if (noBody) {
    const declared = response.headers.get('content-length');
    discard(response);
    exchange.write((res) => {
      writeHeaders(exchange, response);
      if (head && declared !== null) res.endWithoutBody(Number(declared), exchange.closeConnection);
      else if (head || NO_BODY_STATUS.has(response.status)) res.endWithoutBody(0, exchange.closeConnection);
      else res.end(undefined, exchange.closeConnection);
    });
    exchange.done = true;
    return;
  }

  const reader = (response.body as ReadableStream<Uint8Array>).getReader();
  exchange.onAbort(() => {
    reader.cancel().catch(() => undefined);
  });
  try {
    let pending = reader.read();
    const first = await Promise.race([pending, Promise.resolve(PENDING)]);
    if (first !== PENDING && first.done) {
      endWith(exchange, response, undefined);
      return;
    }
    let writable = true;
    if (first !== PENDING) {
      // A body that ends after one more read still goes out with an exact content-length.
      pending = reader.read();
      const second = await Promise.race([pending, Promise.resolve(PENDING)]);
      if (second !== PENDING && second.done) {
        endWith(exchange, response, first.value);
        return;
      }
      writable = writeChunk(exchange, response, first.value);
    } else {
      // Nothing yet: the headers go out now, the first chunk follows whenever it is produced.
      writable = writeChunk(exchange, response, undefined);
    }
    for (;;) {
      if (exchange.aborted) return;
      if (!writable) await drained(exchange);
      if (exchange.aborted) return;
      const { done, value } = await pending;
      if (exchange.aborted) return;
      if (done) break;
      exchange.write((res) => {
        writable = res.write(value);
      });
      pending = reader.read();
    }
    exchange.write((res) => {
      res.end(undefined, exchange.closeConnection);
    });
    exchange.done = true;
  } catch (error) {
    reader.cancel(error).catch(() => undefined);
    throw error;
  }
}

/** Sends the whole response in one `end`; `value` is its only chunk (absent for an empty body). */
function endWith(exchange: Exchange, response: Response, value: Uint8Array | undefined): void {
  exchange.write((res) => {
    writeHeaders(exchange, response);
    res.end(value, exchange.closeConnection);
  });
  exchange.done = true;
}

/**
 * Starts a chunked response: the headers, then `chunk` when there is one. Without a chunk, `beginWrite` puts
 * the headers on the wire now (an empty write would not: the header block stays unfinished). Returns whether
 * uWS can take more data right away.
 */
function writeChunk(exchange: Exchange, response: Response, chunk: Uint8Array | undefined): boolean {
  let writable = true;
  exchange.write((res) => {
    writeHeaders(exchange, response);
    if (chunk === undefined) res.beginWrite();
    else writable = res.write(chunk);
  });
  return writable;
}

/** Resolves when uWS can take more data (or the client left). */
function drained(exchange: Exchange): Promise<void> {
  return new Promise((resolve) => {
    exchange.wake = () => {
      exchange.wake = undefined;
      resolve();
    };
    exchange.res.onWritable(() => {
      exchange.wake?.();
      return true;
    });
  });
}