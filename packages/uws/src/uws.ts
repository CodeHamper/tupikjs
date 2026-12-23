import { HttpError } from '@tupik/core';
import { PayloadTooLargeError, requestHasBody, requestUrl } from '@tupik/node';
import type { BodySource } from '@tupik/node';
import uWS from 'uWebSockets.js';
import type { HttpRequest, HttpResponse, TemplatedApp, us_listen_socket } from 'uWebSockets.js';
import { appDispatch, defaultOnError, readHeaders, readTarget } from './request.js';
import type { MaybeResponse, UwsApp } from './request.js';
import { discard, Exchange, sendError, writeResponse } from './response.js';
import { createWebSocketRoute } from './websocket.js';
import type { UwsWebSocketOptions } from './websocket.js';

export type { UwsApp } from './request.js';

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
  /**
   * Handle WebSocket upgrades through the app (`ws('/*')`), so routes can call `upgradeWebSocket` from
   * `@tupik/node`. Default true; an object sets the route-wide uWS limits. `false` leaves upgrades to the `ws`
   * routes you register on `app` yourself.
   */
  readonly webSocket?: boolean | UwsWebSocketOptions;
}

export interface UwsServer {
  /** The `uWS` app the Tupik app is registered on. */
  readonly app: TemplatedApp;
  /** Port the server listens on (the one picked by the OS when `port` was 0). */
  readonly port: number;
  /**
   * Stops accepting connections and starts a 1001 closing handshake on every open WebSocket. In-flight HTTP
   * responses finish and end their connection; idle keep-alive connections are dropped right away (or once
   * the last in-flight response is out).
   */
  close(): void;
}

const DEFAULT_BODY_LIMIT = 1024 * 1024;

/**
 * Open HTTP exchanges of one server, so `close()` can tell when the connections are idle. While closing, every
 * response ends its connection, and the idle keep-alive sockets are dropped once the last exchange is out.
 */
export class HttpConnections {
  #active = 0;
  #closing = false;
  #dropIdle: (() => void) | undefined;

  get closing(): boolean {
    return this.#closing;
  }

  enter(): void {
    this.#active += 1;
  }

  /** Called once per exchange (on its end or its abort). */
  leave(): void {
    this.#active -= 1;
    if (this.#active === 0 && this.#dropIdle !== undefined) {
      const drop = this.#dropIdle;
      this.#dropIdle = undefined;
      drop();
    }
  }

  /** Starts the shutdown: `dropIdle` runs right away when nothing is in flight, else after the last exchange. */
  close(dropIdle: () => void): void {
    this.#closing = true;
    if (this.#active === 0) dropIdle();
    else this.#dropIdle = dropIdle;
  }
}

/** Who gets the chunks of a body: the stream or the reader an app asked for. */
interface Sink {
  /** `chunk` is only valid during the call unless `owned`. */
  data(chunk: Uint8Array, owned: boolean): void;
  end(): void;
  fail(error: unknown): void;
}

const NO_BYTES = new Uint8Array(0);

/** Chunks kept for an app that has not asked for its body yet, or reads it slowly, before the socket is paused. */
const MAX_WAITING = 4;

/**
 * Request body fed by `onData`, as one web stream (`open`) or whole, without any stream (`read`): most bodies are read
 * once, by the engine. uWS reuses the chunk memory after the callback, so whatever is kept is copied. Above `limit`
 * the read fails and the request is answered 413. When the app reads slower than the client sends, the socket is
 * paused until it asks for more.
 */
class Body implements BodySource {
  overflowed = false;
  /** Every byte arrived (the last chunk was seen), whether or not the app read them. */
  complete = false;
  readonly #exchange: Exchange;
  #sink: Sink | undefined = undefined;
  /** Chunks that arrived before anyone asked for the body. */
  #waiting: Uint8Array[] = [];
  #failure: { readonly error: unknown } | undefined = undefined;
  #paused = false;
  #stream: ReadableStream<Uint8Array> | undefined = undefined;
  #read: 'no' | 'pending' | 'done' = 'no';

  constructor(exchange: Exchange, limit: number) {
    this.#exchange = exchange;
    let received = 0;
    exchange.res.onData((chunk, isLast) => {
      if (this.overflowed) return;
      if (isLast) this.complete = true;
      received += chunk.byteLength;
      if (received > limit) {
        this.overflowed = true;
        this.#fail(new PayloadTooLargeError(limit));
        return;
      }
      const bytes = new Uint8Array(chunk);
      if (this.#sink !== undefined) this.#sink.data(bytes, false);
      else {
        this.#waiting.push(bytes.slice());
        if (!isLast && this.#waiting.length >= MAX_WAITING) this.#pause();
      }
      if (isLast) this.#sink?.end();
    });
    // The same error as on `@tupik/node`: an `HttpError`, so a Tupik app does not log it as a failure of the handler.
    exchange.onAbort(() => {
      if (!this.complete) this.#fail(new HttpError('Client disconnected', { status: 499, code: 'CLIENT_DISCONNECTED' }));
    });
  }

  /** Somebody is reading the body or has read it, so what is left of it is theirs. */
  get taken(): boolean {
    return this.#read !== 'no' || this.#stream?.locked === true;
  }

  open(): ReadableStream<Uint8Array> {
    return (this.#stream ??= this.#read === 'no' ? this.#openSource() : this.#afterRead());
  }

  #openSource(): ReadableStream<Uint8Array> {
    let cancelled = false;
    return new ReadableStream<Uint8Array>(
      {
        start: (controller) => {
          this.#attach({
            data: (chunk, owned) => {
              // Cancelled: the rest of the body is ignored (and still counted against the limit).
              if (cancelled) return;
              controller.enqueue(owned ? chunk : chunk.slice());
              if (!this.complete && (controller.desiredSize ?? 1) <= 0) this.#pause();
            },
            end: () => {
              if (!cancelled) controller.close();
            },
            fail: (error) => controller.error(error),
          });
        },
        pull: () => this.#resume(),
        cancel() {
          cancelled = true;
        },
      },
      { highWaterMark: MAX_WAITING },
    );
  }

  /** What `body` shows once the bytes went to `read`: locked during it, then closed or failed. */
  #afterRead(): ReadableStream<Uint8Array> {
    const stream = new ReadableStream<Uint8Array>({
      start: (controller) => {
        if (this.#failure !== undefined) controller.error(this.#failure.error);
        else if (this.#read === 'done') controller.close();
      },
    });
    if (this.#read === 'pending') stream.getReader();
    return stream;
  }

  read(limit: number): Promise<Uint8Array | null> {
    this.#read = 'pending';
    return new Promise((resolve, reject) => {
      let bytes = NO_BYTES;
      let total = 0;
      const settle = (result: Uint8Array | null): void => {
        this.#read = 'done';
        resolve(result);
      };
      this.#attach({
        data: (chunk) => {
          if (this.#read === 'done') return;
          const start = total;
          total += chunk.length;
          if (total > limit) {
            settle(null);
            return;
          }
          // One buffer that grows up to `limit`: keeping each chunk costs an object per transfer chunk.
          if (total > bytes.length) {
            const grown = new Uint8Array(Math.min(limit, bytes.length * 2 + chunk.length));
            grown.set(bytes);
            bytes = grown;
          }
          bytes.set(chunk, start);
        },
        end: () => {
          if (this.#read !== 'done') settle(total === bytes.length ? bytes : bytes.subarray(0, total));
        },
        fail: (error) => {
          this.#read = 'done';
          reject(error);
        },
      });
      this.#resume();
    });
  }

  /** Hands over what already arrived, then every new chunk as it comes. */
  #attach(sink: Sink): void {
    this.#sink = sink;
    for (const chunk of this.#waiting) sink.data(chunk, true);
    this.#waiting = [];
    if (this.#failure !== undefined) sink.fail(this.#failure.error);
    else if (this.complete) sink.end();
  }

  #fail(error: unknown): void {
    if (this.#failure !== undefined) return;
    this.#failure = { error };
    this.#waiting = [];
    this.#sink?.fail(error);
  }

  #pause(): void {
    if (this.#paused) return;
    this.#paused = true;
    this.#exchange.res.pause();
  }

  #resume(): void {
    if (!this.#paused || this.#exchange.aborted || this.#exchange.done) return;
    this.#paused = false;
    this.#exchange.res.resume();
  }
}

/** Answers with an error in the app's format, or closes the connection when the response already started (`@tupik/node` destroys the socket then). */
function answer(app: UwsApp, exchange: Exchange, status: number, code: string, message: string, close?: boolean): void {
  if (exchange.done) return;
  if (exchange.headersSent) exchange.close();
  else sendError(app, exchange, status, code, message, close);
}

/** Reads and discards a stream; an overflow or an aborted client ends the read (the body state tells which). */
async function drain(stream: ReadableStream<Uint8Array>): Promise<void> {
  const reader = stream.getReader();
  try {
    for (;;) {
      const { done } = await reader.read();
      if (done) return;
    }
  } catch {
    // Overflow is flagged on the body state; an aborted client is handled by the abort callback.
  } finally {
    reader.releaseLock();
  }
}

function fail(app: UwsApp, exchange: Exchange, error: unknown, body: Body | null, onError: (error: unknown) => void): void {
  if (exchange.aborted) return;
  if (error instanceof PayloadTooLargeError || body?.overflowed === true) {
    answer(app, exchange, 413, 'PAYLOAD_TOO_LARGE', 'Payload Too Large', true);
    return;
  }
  try {
    onError(error);
  } catch {
    // A failing reporter must not prevent the 500 below.
  }
  answer(app, exchange, 500, 'INTERNAL_ERROR', 'Internal Server Error');
}

/**
 * Handler for `uWS.App().any('/*', handler)`: runs one request through the app and writes the response.
 * Tupik apps receive the same lightweight `NodeRequest` as on `@tupik/node` (no native `Request`, headers
 * copied only when read, abort signal created only when read) and a synchronous `app.handle` result is
 * written without an `await`. An unsafe `Host` header or request target gets a 400 before the app runs.
 */
export function createUwsHandler(
  app: UwsApp,
  options: Pick<UwsServeOptions, 'bodyLimit' | 'onError'> & { readonly connections?: HttpConnections } = {},
): (res: HttpResponse, req: HttpRequest) => void {
  const limit = options.bodyLimit ?? DEFAULT_BODY_LIMIT;
  const onError = options.onError ?? defaultOnError;
  const connections = options.connections ?? new HttpConnections();
  const dispatch = appDispatch(app);
  return (res, req) => {
    const exchange = new Exchange(res);
    res.onAborted(() => exchange.abort());
    const method = req.getCaseSensitiveMethod().toUpperCase();
    const headers = readHeaders(req);
    let url: string;
    try {
      url = requestUrl(headers.host ?? 'localhost', readTarget(req));
    } catch {
      sendError(app, exchange, 400, 'BAD_REQUEST', 'Invalid Host header or request target', true);
      return;
    }
    const declaredLength = headers['content-length'];
    let body: Body | null = null;
    // The connection closes after this response when the server is closing, or when the body was not read
    // to its end (the app stopped reading it): `@tupik/node` destroys such a socket once the response is out.
    exchange.closeWhen = () => connections.closing || (body !== null && !body.complete);
    connections.enter();
    let left = false;
    const leave = (): void => {
      if (left) return;
      left = true;
      connections.leave();
    };
    exchange.onAbort(leave);
    try {
      if (requestHasBody(method, headers)) {
        // As on `@tupik/node`: a declared length above the limit is refused before the app runs.
        if (declaredLength !== undefined && Number(declaredLength) > limit) throw new PayloadTooLargeError(limit);
        body = new Body(exchange, limit);
      }
      const result: MaybeResponse = dispatch.call(
        dispatch.request(method, url, headers, body, () => exchange.signal()),
      );
      const head = method === 'HEAD';
      if (result instanceof Response && body === null) {
        writeResponse(exchange, result, head)
          .catch((error: unknown) => fail(app, exchange, error, body, onError))
          .finally(leave);
        return;
      }
      Promise.resolve(result)
        .then(async (response) => {
          // The app never touched the body: drain (and discard) it here so the limit is still enforced and
          // keep-alive stays usable. Nothing is buffered.
          if (body !== null && !body.taken && !body.overflowed) await drain(body.open());
          if (body?.overflowed === true) {
            discard(response);
            throw new PayloadTooLargeError(limit);
          }
          return writeResponse(exchange, response, head);
        })
        .catch((error: unknown) => fail(app, exchange, error, body, onError))
        .finally(leave);
    } catch (error) {
      fail(app, exchange, error, body, onError);
      leave();
    }
  };
}

/**
 * Serve a Tupik app on uWebSockets.js. Every method and path goes to the app (`any('/*')`, and `ws('/*')` for
 * WebSocket upgrades), so routing, hooks, `access`, validation and 404/405 behave exactly as on `@tupik/node`. On Linux uWS listens with
 * `SO_REUSEPORT`, so several processes (for example `node:cluster` workers) can each call `serveUws` on
 * the same port. Throws when the port cannot be bound.
 *
 * It does not run the app's lifecycle hooks nor listen for signals: call `await app.start()` before it, and
 * `app.stop()` after `close()`.
 */
export function serveUws(app: UwsApp, options: UwsServeOptions = {}): UwsServer {
  const uwsApp = options.app ?? uWS.App();
  const connections = new HttpConnections();
  uwsApp.any('/*', createUwsHandler(app, { ...options, connections }));
  const webSocket = options.webSocket ?? true;
  const route =
    webSocket === false ? undefined : createWebSocketRoute(app, options.onError ?? defaultOnError, webSocket === true ? {} : webSocket);
  if (route !== undefined) uwsApp.ws('/*', route.behavior);
  const hostname = options.hostname ?? '127.0.0.1';
  let token: us_listen_socket | false = false;
  uwsApp.listen(hostname, options.port ?? 0, (socket) => {
    token = socket;
  });
  if (token === false) {
    throw new Error('@tupik/uws: could not listen on ' + hostname + ':' + String(options.port ?? 0));
  }
  const listening: us_listen_socket = token;
  let closed = false;
  return {
    app: uwsApp,
    port: uWS.us_socket_local_port(listening),
    close() {
      if (closed) return;
      closed = true;
      uWS.us_listen_socket_close(listening);
      route?.shutdown();
      // uWS has no handle on an idle keep-alive socket, so the app drops them all (the listen socket is
      // already closed). In-flight responses end their connection, so they are dropped once they are out.
      connections.close(() => uwsApp.close());
    },
  };
}
