import type { LightResponseData } from '@tupik/core';
import { NodeRequest, requestUrl } from '@tupik/node';
import uWS from 'uWebSockets.js';
import type { HttpRequest, HttpResponse, TemplatedApp, us_listen_socket } from 'uWebSockets.js';

/** Minimal app surface: a `@tupik/core` app, or anything with a web `fetch`. */
export interface UwsApp {
  fetch(request: Request): Promise<Response>;
}

/** Response, or the promise of one (`app.handle` of `@tupik/core` answers synchronously when it can). */
type MaybeResponse = Response | Promise<Response>;

/** `@tupik/core` apps: `fetch` accepts a `RequestLike` and `handle` may answer synchronously. */
interface RequestLikeApp {
  fetch(request: NodeRequest): Promise<Response>;
  handle?(request: NodeRequest): MaybeResponse;
}

export interface UwsServeOptions {
  /** Port to listen on; 0 picks an ephemeral port (read it from `server.port`). Default 0. */
  readonly port?: number;
  /** Bind address. Default '127.0.0.1'. */
  readonly hostname?: string;
  /** Maximum request body size in bytes; larger bodies get 413. Default 1 MiB. */
  readonly bodyLimit?: number;
  /**
   * Called for unexpected app failures. The client only ever receives a generic 500, so this is where
   * details should be logged. Default: `console.error` with the error name only.
   */
  readonly onError?: (error: unknown) => void;
  /** An existing `uWS.App()` (or `SSLApp`) to register on, e.g. to add native WebSocket routes. */
  readonly app?: TemplatedApp;
}

export interface UwsServer {
  /** The `uWS` app the Tupik app is registered on. */
  readonly app: TemplatedApp;
  /** Port the server listens on (the one picked by the OS when `port` was 0). */
  readonly port: number;
  /** Stops accepting connections; open keep-alive connections finish their current request. */
  close(): void;
}

const DEFAULT_BODY_LIMIT = 1024 * 1024;
const ACCEPTS_REQUEST_LIKE = Symbol.for('tupik.acceptsRequestLike');
const LIGHT_RESPONSE = Symbol.for('tupik.lightResponse');
const NO_BODY_STATUS = new Set([204, 205, 304]);
/** Headers uWS writes itself (`end` sets the length, chunked writes set the encoding). */
const SKIPPED_HEADERS = new Set(['content-length', 'transfer-encoding', 'connection', 'date']);
const BAD_REQUEST = JSON.stringify({ code: 'BAD_REQUEST', message: 'Invalid Host header or request target' });
const TOO_LARGE = JSON.stringify({ code: 'PAYLOAD_TOO_LARGE', message: 'Payload Too Large' });
const INTERNAL = JSON.stringify({ code: 'INTERNAL_ERROR', message: 'Internal Server Error' });
const JSON_TYPE = 'application/json; charset=utf-8';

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

const defaultOnError = (error: unknown): void => {
  // The name only: messages can carry request data.
  console.error('[@tupik/uws] unhandled error: ' + (error instanceof Error ? error.name : typeof error));
};

/** Per-request state shared by the body reader, the abort handler and the response writer. */
class Exchange {
  aborted = false;
  /** Set once the response is fully written (or the connection closed by us). */
  done = false;
  #controller: AbortController | undefined;
  readonly #onAbort: (() => void)[] = [];
  /** Wakes a writer waiting for `onWritable` (also on abort), without piling up abort callbacks. */
  wake: (() => void) | undefined;

  constructor(readonly res: HttpResponse) {}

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

  /** `cork` batches the writes into one syscall; nothing may touch `res` after an abort. */
  write(callback: (res: HttpResponse) => void): void {
    if (this.aborted || this.done) return;
    this.res.cork(() => callback(this.res));
  }
}

class PayloadTooLarge extends Error {
  constructor() {
    super('Request body exceeds the limit');
    this.name = 'PayloadTooLargeError';
  }
}

interface Body {
  readonly stream: ReadableStream<Uint8Array>;
  overflowed: boolean;
}

/**
 * Request body as a web stream fed by `onData`. uWS reuses the chunk memory after the callback, so each
 * chunk is copied. Above `limit` the stream errors and the request is answered 413. When the app reads
 * slower than the client sends, the socket is paused until the stream is pulled again.
 */
function readBody(exchange: Exchange, limit: number, declared: number | undefined): Body {
  let received = 0;
  let paused = false;
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body: Body = {
    overflowed: false,
    stream: new ReadableStream<Uint8Array>(
      {
        start(c) {
          controller = c;
        },
        pull() {
          if (paused && !exchange.aborted && !exchange.done) {
            paused = false;
            exchange.res.resume();
          }
        },
        cancel() {
          // The app stopped reading; the rest of the body is ignored (and still counted against the limit).
        },
      },
      { highWaterMark: 4 },
    ),
  };
  if (declared !== undefined && declared > limit) {
    body.overflowed = true;
    controller.error(new PayloadTooLarge());
    return body;
  }
  exchange.res.onData((chunk, isLast) => {
    if (body.overflowed) return;
    received += chunk.byteLength;
    if (received > limit) {
      body.overflowed = true;
      try {
        controller.error(new PayloadTooLarge());
      } catch {
        // Already closed or errored.
      }
      return;
    }
    try {
      controller.enqueue(new Uint8Array(chunk.slice(0)));
      if (isLast) controller.close();
      else if ((controller.desiredSize ?? 1) <= 0 && !paused) {
        paused = true;
        exchange.res.pause();
      }
    } catch {
      // The app cancelled the stream: drop the chunk.
    }
  });
  exchange.onAbort(() => {
    try {
      controller.error(new Error('Client disconnected'));
    } catch {
      // Already closed.
    }
  });
  return body;
}

function lightData(response: Response): LightResponseData | undefined {
  return (response as Response & { [LIGHT_RESPONSE]?: LightResponseData })[LIGHT_RESPONSE];
}

function discard(response: Response): void {
  if (lightData(response) !== undefined) return;
  response.body?.cancel().catch(() => undefined);
}

function writeHeaders(res: HttpResponse, response: Response): void {
  res.writeStatus(statusLine(response.status, response.statusText));
  for (const [key, value] of response.headers) {
    if (key === 'set-cookie' || SKIPPED_HEADERS.has(key)) continue;
    res.writeHeader(key, value);
  }
  for (const cookie of response.headers.getSetCookie()) res.writeHeader('set-cookie', cookie);
}

function sendJson(exchange: Exchange, status: number, body: string, close = false): void {
  exchange.write((res) => {
    res.writeStatus(statusLine(status, '')).writeHeader('content-type', JSON_TYPE).end(body, close);
  });
  exchange.done = true;
}

/** Writes a response whose body is fully known, or streams it chunk by chunk with backpressure. */
async function writeResponse(exchange: Exchange, response: Response, head: boolean): Promise<void> {
  const light = lightData(response);
  if (light !== undefined) {
    exchange.write((res) => {
      res.writeStatus(statusLine(light.status, '')).writeHeader('content-type', light.contentType);
      if (head) res.endWithoutBody(Buffer.byteLength(light.body));
      else res.end(light.body);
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
      writeHeaders(res, response);
      if (head && declared !== null) res.endWithoutBody(Number(declared));
      else if (head || NO_BODY_STATUS.has(response.status)) res.endWithoutBody(0);
      else res.end();
    });
    exchange.done = true;
    return;
  }

  const reader = (response.body as ReadableStream<Uint8Array>).getReader();
  exchange.onAbort(() => {
    reader.cancel().catch(() => undefined);
  });
  try {
    const first = await reader.read();
    if (first.done) {
      exchange.write((res) => {
        writeHeaders(res, response);
        res.end();
      });
      exchange.done = true;
      return;
    }
    let pending = reader.read();
    const second = await Promise.race([pending, Promise.resolve(undefined)]);
    if (second !== undefined && second.done) {
      // Whole body in one chunk: one `end` with an exact content-length.
      exchange.write((res) => {
        writeHeaders(res, response);
        res.end(first.value);
      });
      exchange.done = true;
      return;
    }
    let writable = true;
    exchange.write((res) => {
      writeHeaders(res, response);
      writable = res.write(first.value);
    });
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
      res.end();
    });
    exchange.done = true;
  } catch (error) {
    reader.cancel(error).catch(() => undefined);
    throw error;
  }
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

function fail(exchange: Exchange, error: unknown, body: Body | null, onError: (error: unknown) => void): void {
  if (exchange.aborted) return;
  if (error instanceof PayloadTooLarge || body?.overflowed === true) {
    if (exchange.done) return;
    sendJson(exchange, 413, TOO_LARGE, true);
    return;
  }
  try {
    onError(error);
  } catch {
    // A failing reporter must not prevent the 500 below.
  }
  if (exchange.done) return;
  sendJson(exchange, 500, INTERNAL);
}

/** Collects the request headers (uWS only exposes them during the synchronous handler call). */
function readHeaders(req: HttpRequest): Record<string, string> {
  const headers: Record<string, string> = {};
  req.forEach((key, value) => {
    const previous = headers[key];
    headers[key] = previous === undefined ? value : key === 'cookie' ? previous + '; ' + value : previous + ', ' + value;
  });
  return headers;
}

function acceptsRequestLike(app: UwsApp): app is UwsApp & RequestLikeApp {
  return (app as UwsApp & { [ACCEPTS_REQUEST_LIKE]?: unknown })[ACCEPTS_REQUEST_LIKE] === true;
}

/**
 * Handler for `uWS.App().any('/*', handler)`: runs one request through the app and writes the response.
 * Tupik apps receive the same lightweight `NodeRequest` as on `@tupik/node` (no native `Request`, headers
 * copied only when read, abort signal created only when read) and a synchronous `app.handle` result is
 * written without an `await`. An unsafe `Host` header or request target gets a 400 before the app runs.
 */
export function createUwsHandler(app: UwsApp, options: Pick<UwsServeOptions, 'bodyLimit' | 'onError'> = {}): (res: HttpResponse, req: HttpRequest) => void {
  const limit = options.bodyLimit ?? DEFAULT_BODY_LIMIT;
  const onError = options.onError ?? defaultOnError;
  const requestLike = acceptsRequestLike(app);
  return (res, req) => {
    const exchange = new Exchange(res);
    res.onAborted(() => exchange.abort());
    const method = req.getCaseSensitiveMethod().toUpperCase();
    const query = req.getQuery();
    const headers = readHeaders(req);
    let url: string;
    try {
      url = requestUrl(headers.host ?? 'localhost', req.getUrl() + (query === undefined || query === '' ? '' : '?' + query));
    } catch {
      sendJson(exchange, 400, BAD_REQUEST, true);
      return;
    }
    const declaredLength = headers['content-length'];
    const hasBody =
      headers['transfer-encoding'] !== undefined || (declaredLength !== undefined && declaredLength !== '0');
    let body: Body | null = null;
    try {
      if (hasBody) body = readBody(exchange, limit, declaredLength === undefined ? undefined : Number(declaredLength));
      let result: MaybeResponse;
      if (requestLike) {
        const request = new NodeRequest(method, url, headers, body?.stream ?? null, () => exchange.signal());
        result = app.handle === undefined ? app.fetch(request) : app.handle(request);
      } else {
        result = app.fetch(
          new Request(url, {
            method,
            headers,
            body: body?.stream ?? null,
            signal: exchange.signal(),
            ...(body === null ? {} : { duplex: 'half' }),
          } as RequestInit),
        );
      }
      const head = method === 'HEAD';
      if (result instanceof Response && body === null) {
        writeResponse(exchange, result, head).catch((error: unknown) => fail(exchange, error, body, onError));
        return;
      }
      Promise.resolve(result)
        .then((response) => {
          if (body?.overflowed === true) {
            discard(response);
            throw new PayloadTooLarge();
          }
          return writeResponse(exchange, response, head);
        })
        .catch((error: unknown) => fail(exchange, error, body, onError));
    } catch (error) {
      fail(exchange, error, body, onError);
    }
  };
}

/**
 * Serve a Tupik app on uWebSockets.js. Every method and path goes to the app (`any('/*')`), so routing,
 * hooks, `access`, validation and 404/405 behave exactly as on `@tupik/node`. On Linux uWS listens with
 * `SO_REUSEPORT`, so several processes (for example `node:cluster` workers) can each call `serveUws` on
 * the same port. Throws when the port cannot be bound.
 */
export function serveUws(app: UwsApp, options: UwsServeOptions = {}): UwsServer {
  const uwsApp = options.app ?? uWS.App();
  uwsApp.any('/*', createUwsHandler(app, options));
  const hostname = options.hostname ?? '127.0.0.1';
  let token: us_listen_socket | false = false;
  uwsApp.listen(hostname, options.port ?? 0, (socket) => {
    token = socket;
  });
  if (token === false) {
    throw new Error('@tupik/uws: could not listen on ' + hostname + ':' + String(options.port ?? 0));
  }
  const listening: us_listen_socket = token;
  return {
    app: uwsApp,
    port: uWS.us_socket_local_port(listening),
    close() {
      uWS.us_listen_socket_close(listening);
    },
  };
}
