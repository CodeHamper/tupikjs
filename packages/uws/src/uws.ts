import { requestUrl } from '@tupik/node';
import uWS from 'uWebSockets.js';
import type { HttpRequest, HttpResponse, TemplatedApp, us_listen_socket } from 'uWebSockets.js';
import { appDispatch, defaultOnError, readHeaders, readTarget } from './request.js';
import type { MaybeResponse, UwsApp } from './request.js';
import { discard, Exchange, sendJson, writeResponse } from './response.js';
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
   * Stops accepting connections and starts a 1001 closing handshake on every open WebSocket; open keep-alive
   * connections finish their current request.
   */
  close(): void;
}

const DEFAULT_BODY_LIMIT = 1024 * 1024;
const BAD_REQUEST = JSON.stringify({ code: 'BAD_REQUEST', message: 'Invalid Host header or request target' });
const TOO_LARGE = JSON.stringify({ code: 'PAYLOAD_TOO_LARGE', message: 'Payload Too Large' });
const INTERNAL = JSON.stringify({ code: 'INTERNAL_ERROR', message: 'Internal Server Error' });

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

/**
 * Handler for `uWS.App().any('/*', handler)`: runs one request through the app and writes the response.
 * Tupik apps receive the same lightweight `NodeRequest` as on `@tupik/node` (no native `Request`, headers
 * copied only when read, abort signal created only when read) and a synchronous `app.handle` result is
 * written without an `await`. An unsafe `Host` header or request target gets a 400 before the app runs.
 */
export function createUwsHandler(app: UwsApp, options: Pick<UwsServeOptions, 'bodyLimit' | 'onError'> = {}): (res: HttpResponse, req: HttpRequest) => void {
  const limit = options.bodyLimit ?? DEFAULT_BODY_LIMIT;
  const onError = options.onError ?? defaultOnError;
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
      sendJson(exchange, 400, BAD_REQUEST, true);
      return;
    }
    const declaredLength = headers['content-length'];
    const hasBody =
      headers['transfer-encoding'] !== undefined || (declaredLength !== undefined && declaredLength !== '0');
    let body: Body | null = null;
    try {
      if (hasBody) body = readBody(exchange, limit, declaredLength === undefined ? undefined : Number(declaredLength));
      const result: MaybeResponse = dispatch.call(
        dispatch.request(method, url, headers, body?.stream ?? null, () => exchange.signal()),
      );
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
 * Serve a Tupik app on uWebSockets.js. Every method and path goes to the app (`any('/*')`, and `ws('/*')` for
 * WebSocket upgrades), so routing, hooks, `access`, validation and 404/405 behave exactly as on `@tupik/node`. On Linux uWS listens with
 * `SO_REUSEPORT`, so several processes (for example `node:cluster` workers) can each call `serveUws` on
 * the same port. Throws when the port cannot be bound.
 */
export function serveUws(app: UwsApp, options: UwsServeOptions = {}): UwsServer {
  const uwsApp = options.app ?? uWS.App();
  uwsApp.any('/*', createUwsHandler(app, options));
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
  return {
    app: uwsApp,
    port: uWS.us_socket_local_port(listening),
    close() {
      uWS.us_listen_socket_close(listening);
      route?.shutdown();
    },
  };
}
