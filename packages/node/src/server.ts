import { createServer, ServerResponse } from 'node:http';
import type { IncomingMessage, OutgoingHttpHeader, OutgoingHttpHeaders, Server } from 'node:http';
import type { Socket } from 'node:net';
import type { Duplex } from 'node:stream';
import { Buffer } from 'node:buffer';
import { HttpError } from '@tupik/core';
import type { LightResponseData } from '@tupik/core';
import cluster from 'node:cluster';
import { joinCluster, reusePortSupported, serveCluster, workerCount, workerPort } from './cluster.js';
import type { ClusterOptions, ServeCluster } from './cluster.js';
import { byteLimit, countLimit } from './limits.js';
import { listenWhenStarted, stopApp } from './lifecycle.js';
import { drainOnSignals, shutdownTimeoutOf } from './shutdown.js';
import { BODYLESS_METHODS, ByteCollector, NodeRequest, requestUrl, toHeaders } from './fast-path.js';
import type { BodySource } from './fast-path.js';
import { openWebSocket, takeUpgrade, UPGRADE_STATUS } from './websocket.js';
import type { LiveWebSocket } from './websocket.js';

export { reusePortSupported } from './cluster.js';
export type { ClusterOptions, ServeCluster } from './cluster.js';

export { NodeRequest, requestUrl } from './fast-path.js';
export type { BodySource, SignalSource } from './fast-path.js';

export { upgradeWebSocket } from './websocket.js';
export type { ServerWebSocket, UpgradeWebSocketOptions, WebSocketHandlers, WebSocketReadyState } from './websocket.js';
/**
 * Driver hooks for other servers (`@tupik/uws`): after the app answered an upgrade request, `takeUpgrade(request)`
 * returns what `upgradeWebSocket` accepted for that request object, and the response carries `UPGRADE_STATUS`.
 */
export { takeUpgrade, UPGRADE_STATUS } from './websocket.js';
export type { AcceptedUpgrade } from './websocket.js';

/** Minimal universal surface consumed by the Node driver. */
export interface NodeApp {
  fetch(request: Request): Promise<Response>;
}

/** Response, or the promise of one (`app.handle` of `@tupik/core` answers synchronously when it can). */
type MaybeResponse = Response | Promise<Response>;

export interface ServeOptions extends ClusterOptions {
  /** Port to listen on; 0 picks an ephemeral port. Default 0. */
  port?: number;
  /** Bind address. Default '127.0.0.1'. */
  hostname?: string;
  /**
   * Maximum request body size in bytes; larger bodies get 413. Default 1 MiB.
   * Must be a number >= 0 (`Infinity` disables it): `NaN` or a negative value throws a `RangeError`.
   */
  bodyLimit?: number;
  /**
   * Called for unexpected driver/app failures. The client only ever receives a
   * generic 500, so this is where details should be logged. Default: `console.error`.
   */
  onError?: (error: unknown, req: IncomingMessage) => void;
  /** Time (ms) to receive the full request headers (`server.headersTimeout`). Node default. */
  headersTimeout?: number;
  /** Time (ms) to receive the whole request (`server.requestTimeout`). Node default. */
  requestTimeout?: number;
  /** Idle time (ms) before a keep-alive socket is closed (`server.keepAliveTimeout`). Node default. */
  keepAliveTimeout?: number;
  /**
   * Time (ms) without any traffic before a socket is destroyed (`server.timeout`), a request in flight included: keep
   * it above the slowest handler and the longest silence of a stream (SSE). While a keep-alive socket waits for its
   * next request, `keepAliveTimeout` applies instead, unless it is 0. An open WebSocket follows its own `idleTimeout`.
   * An integer >= 0; `0` disables it. Default 0, as in Node.
   */
  connectionTimeout?: number;
  /**
   * Requests served on one keep-alive socket (`server.maxRequestsPerSocket`). The last one is answered with
   * `Connection: close`, which tells the client to reconnect; Node answers a later request on the same socket with an
   * empty 503, and `keepAliveTimeout` closes a socket the client leaves open. Spreads long-lived clients over the
   * instances behind a load balancer. An integer >= 0; `0` means no limit. Default 0, as in Node.
   */
  maxRequestsPerSocket?: number;
  /**
   * While the server closes (a drain on a signal, or `server.close()`), answer a request that arrives on an open
   * connection with 503 instead of running the app, and send `Connection: close` with the
   * responses still in flight, so clients do not reuse a socket that is about to be closed. A request already waiting
   * behind one of them gets no answer. A `Connection` header set by the handler is sent as it is. Default false: such a
   * request still runs.
   */
  return503OnClosing?: boolean;
  /**
   * Handle `Upgrade` requests through the app, so routes can call
   * `upgradeWebSocket`. Default true. The driver steps aside when another
   * `'upgrade'` listener is attached to the server (e.g. the `ws` library).
   */
  webSocket?: boolean;
  /**
   * Drain on `SIGTERM`/`SIGINT`: stop accepting connections, let requests in
   * flight finish (up to `shutdownTimeout`, then drop them), close the server,
   * run the app's `onShutdown` hooks (up to `shutdownTimeout` again) and end the process with the same signal, unless the application has its
   * own listener for it. A second signal ends the process at once. The
   * listeners are removed when the server closes. Default true; with
   * `workers`, the primary process handles the signals instead.
   */
  gracefulShutdown?: boolean;
}

export interface ToWebRequestOptions {
  /** Maximum request body size in bytes. Default 1 MiB. `NaN` or a negative value rejects with a `RangeError`. */
  bodyLimit?: number;
  /** Aborted when the client disconnects before the response is finished. */
  signal?: AbortSignal;
}

const DEFAULT_BODY_LIMIT = 1024 * 1024;

/** The `bodyLimit` option, validated (see `byteLimit`). */
function bodyLimitOf(options: { readonly bodyLimit?: number | undefined }): number {
  return byteLimit('bodyLimit', options.bodyLimit, DEFAULT_BODY_LIMIT);
}

/**
 * Thrown by `toWebRequest`, and by a read of the body, when the body exceeds `bodyLimit`. An `HttpError`: a Tupik app
 * answers 413 without logging it, since an oversized body is the client's failure.
 */
export class PayloadTooLargeError extends HttpError {
  override readonly status = 413;

  constructor(limit: number) {
    super('Request body exceeds ' + limit + ' bytes', { status: 413, code: 'PAYLOAD_TOO_LARGE' });
    this.name = 'PayloadTooLargeError';
  }
}

/**
 * What a read of the body fails with when the client leaves in the middle of the upload. An `HttpError`, like the 413: a
 * Tupik app does not log it nor call its `onError` hooks. Nobody receives the answer; 499 is what an access log or a
 * trace shows instead of a 500. `@tupik/uws` uses the same status and code.
 */
const clientDisconnected = (): HttpError => new HttpError('Client disconnected', { status: 499, code: 'CLIENT_DISCONNECTED' });

const defaultOnError = (error: unknown): void => {
  // The name only: messages and stacks can carry request data.
  console.error('[@tupik/node] unhandled error: ' + (error instanceof Error ? error.name : typeof error));
};

/**
 * Start a native Node HTTP server backed by `app.fetch`.
 *
 * The `onStartup` hooks of a `@tupik/core` app run first: the server listens
 * once they are done (at once when there are none), and a failing hook is
 * emitted as the server's `'error'`. Its `onShutdown` hooks run after the
 * drain on a signal; `server.close()` alone does not run them (call
 * `app.stop()`).
 *
 * With `workers`, the primary process forks that many `node:cluster` workers
 * and returns a `ServeCluster` handle; each worker re-runs the entry script,
 * where this same call just listens (with `SO_REUSEPORT` where supported, see
 * `ClusterOptions.reusePort`) and returns its `Server`.
 */
export function serve(app: NodeApp, options: ServeOptions & { workers: number | 'auto' }): Server | ServeCluster;
export function serve(app: NodeApp, options?: ServeOptions): Server;
export function serve(app: NodeApp, options: ServeOptions = {}): Server | ServeCluster {
  // Validated up front: a bad limit fails at startup instead of on every request (or not at all).
  bodyLimitOf(options);
  const connectionTimeout = countLimit('connectionTimeout', options.connectionTimeout);
  const maxRequestsPerSocket = countLimit('maxRequestsPerSocket', options.maxRequestsPerSocket);
  const shutdownTimeout = shutdownTimeoutOf(options.shutdownTimeout);
  const hostname = options.hostname ?? '127.0.0.1';
  const port = options.port ?? 0;
  const clustered = options.workers !== undefined;
  const reusePort = clustered && (options.reusePort ?? reusePortSupported());
  if (clustered && cluster.isPrimary) {
    const count = workerCount(options.workers ?? 1);
    return serveCluster(count, { port, hostname, reusePort, shutdownTimeout });
  }
  const server =
    options.return503OnClosing === true
      ? closingServer(app, options)
      : createServer((req, res) => {
          void handleRequest(app, req, res, options);
        });
  if (options.headersTimeout !== undefined) server.headersTimeout = options.headersTimeout;
  if (options.requestTimeout !== undefined) server.requestTimeout = options.requestTimeout;
  if (options.keepAliveTimeout !== undefined) server.keepAliveTimeout = options.keepAliveTimeout;
  if (connectionTimeout !== undefined) server.timeout = connectionTimeout;
  if (maxRequestsPerSocket !== undefined) server.maxRequestsPerSocket = maxRequestsPerSocket;
  if (options.webSocket !== false) acceptUpgrades(server, app, options);
  if (clustered) joinCluster(server, () => stopApp(app, Number.POSITIVE_INFINITY));
  else if (options.gracefulShutdown !== false) drainOnSignals(server, shutdownTimeout, () => stopApp(app, shutdownTimeout));
  // `exclusive`: each worker owns its SO_REUSEPORT socket instead of the primary's shared one.
  const address = { port: workerPort(port), host: hostname };
  listenWhenStarted(app, server, () => void server.listen(reusePort ? { ...address, reusePort, exclusive: true } : address));
  return server;
}

/**
 * The server of `return503OnClosing`. Separate from the default one, so that a server without the option pays for
 * nothing. `listening` turns false as soon as `close()` is called, whoever calls it.
 */
function closingServer(app: NodeApp, options: ServeOptions): Server {
  /** Every response written while the server closes ends its connection. */
  class ClosingResponse extends ServerResponse {
    override writeHead(status: number, reason?: string | OutgoingHttpHeaders | OutgoingHttpHeader[], headers?: OutgoingHttpHeaders | OutgoingHttpHeader[]): this {
      if (!server.listening) this.shouldKeepAlive = false;
      return typeof reason === 'string' ? super.writeHead(status, reason, headers) : super.writeHead(status, reason ?? headers);
    }
  }
  const server: Server = createServer({ ServerResponse: ClosingResponse }, (req, res) => {
    if (server.listening) void handleRequest(app, req, res, options);
    else writeError(app, res, 503, 'HTTP_ERROR', 'Service Unavailable');
  });
  return server;
}

function writeJson(res: ServerResponse, status: number, body: unknown, extra: OutgoingHttpHeaders = {}): void {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...extra });
  res.end(JSON.stringify(body));
}

/** Set by `@tupik/core` on apps created with `errorFormat: 'problem'`. */
const PROBLEM_ERRORS = Symbol.for('tupik.problemErrors');

/** Error answered by the driver itself, in the format of the app: `{ code, message }` or an RFC 9457 problem. */
function writeError(app: NodeApp, res: ServerResponse, status: number, code: string, message: string, extra: OutgoingHttpHeaders = {}): void {
  if ((app as NodeApp & { [PROBLEM_ERRORS]?: unknown })[PROBLEM_ERRORS] === true) {
    writeJson(res, status, { status, title: message, code }, { ...extra, 'content-type': 'application/problem+json; charset=utf-8' });
  } else writeJson(res, status, { code, message }, extra);
}

/** Apps whose `fetch` accepts a `RequestLike` (Tupik apps set this marker). */
interface RequestLikeApp {
  fetch(request: NodeRequest): Promise<Response>;
  /** `@tupik/core` apps: like `fetch`, but returns the `Response` itself when nothing had to wait. */
  handle?(request: NodeRequest): MaybeResponse;
}

/** Same registry key as `ACCEPTS_REQUEST_LIKE` in `@tupik/core`. */
const ACCEPTS_REQUEST_LIKE = Symbol.for('tupik.acceptsRequestLike');

function acceptsRequestLike(app: NodeApp): app is NodeApp & RequestLikeApp {
  return (app as NodeApp & { [ACCEPTS_REQUEST_LIKE]?: unknown })[ACCEPTS_REQUEST_LIKE] === true;
}

/** True once the client disconnected before the response finished (the source of the abort signal). */
function clientGone(res: ServerResponse): boolean {
  return res.destroyed && !res.writableFinished;
}

/**
 * Abort signal tied to the client connection. Created on demand (`NodeRequest`
 * calls it on the first `signal` read): requests that never read it pay for
 * no `AbortController` nor `close` listener. A late read after the client left
 * gets an already aborted signal.
 */
function watchClose(res: ServerResponse): AbortSignal {
  const controller = new AbortController();
  if (res.destroyed) {
    if (!res.writableFinished) controller.abort();
  } else {
    res.once('close', () => {
      if (clientGone(res)) controller.abort();
    });
  }
  return controller.signal;
}

/**
 * Adapt one Node request, run the app, and write the web `Response`.
 *
 * Fast path (apps exposing `ACCEPTS_REQUEST_LIKE`, i.e. Tupik apps): the app
 * receives a `NodeRequest` built straight from the `IncomingMessage`, so no
 * undici `Request` is constructed, headers are only copied into `Headers`
 * when read and the abort signal is only created when read. A synchronous
 * `app.handle` result is written without any `await`. Other apps receive a
 * native `Request` (with its signal wired up front). An unsafe `Host` header
 * or request target (see `requestUrl`) gets a 400 before the app runs, so the
 * host can never change the routed path.
 */
export function dispatch(
  app: NodeApp,
  req: IncomingMessage,
  res: ServerResponse,
  options: Pick<ServeOptions, 'bodyLimit' | 'onError'> = {},
): Promise<void> {
  return Promise.resolve(handleRequest(app, req, res, options));
}

/** `dispatch` without the promise: synchronous when the app answered synchronously. Never throws. */
function handleRequest(
  app: NodeApp,
  req: IncomingMessage,
  res: ServerResponse,
  options: Pick<ServeOptions, 'bodyLimit' | 'onError'>,
): void | Promise<void> {
  let url: string;
  try {
    url = requestUrl(req.headers.host ?? 'localhost', req.url ?? '/');
  } catch {
    writeError(app, res, 400, 'BAD_REQUEST', 'Invalid Host header or request target', { connection: 'close' });
    return;
  }
  let body: RequestBody | null = null;
  try {
    // llhttp only accepts registered methods, always uppercase.
    const method = req.method ?? 'GET';
    if (requestHasBody(method, req.headers)) {
      const limit = bodyLimitOf(options);
      checkDeclaredLength(req, limit);
      body = new RequestBody(req, limit);
      // Overflow after the status line is out (a handler that streams its
      // response while reading the body): the only option left is to abort.
      body.onOverflow = () => {
        if (res.headersSent) res.destroy();
      };
      // Whatever happens, an unfinished upload is released once the response
      // is done, so a stalled or endless client cannot pin the socket.
      const pending = body;
      res.once('finish', () => {
        if (!req.complete) pending.cancelSource();
      });
    }

    let result: MaybeResponse;
    if (acceptsRequestLike(app)) {
      const request = new NodeRequest(method, url, req.headers, body, () => watchClose(res));
      result = app.handle === undefined ? app.fetch(request) : app.handle(request);
    } else {
      result = app.fetch(nativeRequest(method, url, req.headers, body, watchClose(res)));
    }
    if (body === null && result instanceof Response) {
      const sent = finish(res, result);
      return sent === undefined ? undefined : sent.catch((error: unknown) => fail(app, error, null, req, res, options));
    }
    return settle(app, result, body, req, res, options);
  } catch (error) {
    fail(app, error, body, req, res, options);
  }
}

/**
 * Routes the server's upgrades through the app and ties open WebSockets to the
 * server lifecycle: `server.close()` (which calls `closeIdleConnections`)
 * starts a 1001 closing handshake on each, `closeAllConnections()` drops them.
 */
function acceptUpgrades(server: Server, app: NodeApp, options: Pick<ServeOptions, 'onError' | 'return503OnClosing'>): void {
  const live = new Set<LiveWebSocket>();
  server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    // Someone else handles upgrades on this server: leave the socket to them.
    if (server.listenerCount('upgrade') > 1) return;
    if (options.return503OnClosing === true && !server.listening) {
      socket.on('error', () => socket.destroy());
      refuseUpgrade(app, req, socket, 503, 'HTTP_ERROR', 'Service Unavailable');
      return;
    }
    void upgradeRequest(app, req, socket, head, options, live);
  });
  const closeIdle = server.closeIdleConnections.bind(server);
  server.closeIdleConnections = () => {
    closeIdle();
    for (const ws of live) ws.shutdown();
  };
  const closeAll = server.closeAllConnections.bind(server);
  server.closeAllConnections = () => {
    closeAll();
    for (const ws of live) ws.terminate();
  };
}

/** Signal aborted when an upgrade socket closes before the app answered. */
function socketSignal(socket: Duplex): AbortSignal {
  const controller = new AbortController();
  if (socket.destroyed) controller.abort();
  else socket.once('close', () => controller.abort());
  return controller.signal;
}

/**
 * Handle one HTTP `Upgrade` request (the server's `'upgrade'` event) through
 * the app. The request runs the whole pipeline (hooks, middleware, `access`,
 * validation); when the route handler accepted it with `upgradeWebSocket`, the
 * socket switches to WebSocket. Any other response (401, 404, 426...) is
 * written as plain HTTP and the connection is closed. `serve` wires this up;
 * call it yourself from the `'upgrade'` event of your own server.
 */
export function dispatchUpgrade(
  app: NodeApp,
  req: IncomingMessage,
  socket: Duplex,
  head: Buffer,
  options: Pick<ServeOptions, 'onError'> = {},
): Promise<void> {
  return upgradeRequest(app, req, socket, head, options, undefined);
}

async function upgradeRequest(
  app: NodeApp,
  req: IncomingMessage,
  socket: Duplex,
  head: Buffer,
  options: Pick<ServeOptions, 'onError'>,
  live: Set<LiveWebSocket> | undefined,
): Promise<void> {
  socket.on('error', () => socket.destroy());
  const report = (error: unknown): void => {
    try {
      (options.onError ?? defaultOnError)(error, req);
    } catch {
      // A failing reporter must not take the connection down with it.
    }
  };
  let url: string;
  try {
    url = requestUrl(req.headers.host ?? 'localhost', req.url ?? '/');
  } catch {
    return refuseUpgrade(app, req, socket, 400, 'BAD_REQUEST', 'Invalid Host header or request target');
  }
  const method = req.method ?? 'GET';
  // The upgrade request's body (if any) would be on the raw socket: refuse it.
  if (requestHasBody(method, req.headers)) return refuseUpgrade(app, req, socket, 400, 'BAD_REQUEST', 'Upgrade requests cannot carry a body');
  let started = false;
  try {
    let request: NodeRequest | Request;
    let result: MaybeResponse;
    if (acceptsRequestLike(app)) {
      const nodeRequest = new NodeRequest(method, url, req.headers, null, () => socketSignal(socket));
      request = nodeRequest;
      result = app.handle === undefined ? app.fetch(nodeRequest) : app.handle(nodeRequest);
    } else {
      request = nativeRequest(method, url, req.headers, null, socketSignal(socket));
      result = app.fetch(request);
    }
    const response = await result;
    const upgrade = takeUpgrade(request);
    if (socket.destroyed) {
      discard(response);
      return;
    }
    if (upgrade !== undefined && response.status === UPGRADE_STATUS) {
      discard(response);
      openWebSocket(socket, head, upgrade, response.headers, report, live);
      return;
    }
    started = true;
    await writeResponse(socketResponse(req, socket), response);
  } catch (error) {
    report(error);
    if (started) socket.destroy();
    else refuseUpgrade(app, req, socket, 500, 'INTERNAL_ERROR', 'Internal Server Error');
  }
}

/** A `ServerResponse` over a raw upgrade socket; the connection closes once it is sent. */
function socketResponse(req: IncomingMessage, socket: Duplex): ServerResponse {
  const res = new ServerResponse(req);
  res.shouldKeepAlive = false;
  res.assignSocket(socket as Socket);
  res.once('finish', () => {
    res.detachSocket(socket as Socket);
    socket.end();
  });
  return res;
}

function refuseUpgrade(app: NodeApp, req: IncomingMessage, socket: Duplex, status: number, code: string, message: string): void {
  if (socket.destroyed) return;
  writeError(app, socketResponse(req, socket), status, code, message, { connection: 'close' });
}

/** Awaits the app, enforces the body limit on what it left unread, then writes the response. */
async function settle(
  app: NodeApp,
  result: MaybeResponse,
  body: RequestBody | null,
  req: IncomingMessage,
  res: ServerResponse,
  options: Pick<ServeOptions, 'bodyLimit' | 'onError'>,
): Promise<void> {
  try {
    const response = await result;
    // The app never touched the body: drain (and discard) it here so the
    // limit is still enforced and keep-alive stays usable. Nothing is buffered.
    if (body !== null && !body.taken && !body.overflowed) await drain(body.open());
    if (body?.overflowed === true) {
      // The app saw a failing body read; its response is moot.
      discard(response);
      throw new PayloadTooLargeError(body.limit);
    }
    await finish(res, response);
  } catch (error) {
    fail(app, error, body, req, res, options);
  }
}

/** Writes `response`, or releases it when the client already left. */
function finish(res: ServerResponse, response: Response): void | Promise<void> {
  if (clientGone(res)) {
    // The client left while the app was pending: nobody will read the body,
    // so release it now (an SSE stream would otherwise stay open).
    discard(response);
    return;
  }
  return writeResponse(res, response);
}

/** Maps a failure to 413, a reported 500, or an aborted socket once headers are out. */
function fail(
  app: NodeApp,
  error: unknown,
  body: RequestBody | null,
  req: IncomingMessage,
  res: ServerResponse,
  options: Pick<ServeOptions, 'bodyLimit' | 'onError'>,
): void {
  if (error instanceof PayloadTooLargeError || body?.overflowed === true) {
    if (!res.headersSent) {
      // Close the connection: the rest of the oversized body is not read;
      // the origin stream is cancelled once the 413 is flushed.
      writeError(app, res, 413, 'PAYLOAD_TOO_LARGE', 'Payload Too Large', { connection: 'close' });
    } else {
      res.destroy();
    }
    return;
  }

  if (clientGone(res)) return;

  try {
    (options.onError ?? defaultOnError)(error, req);
  } catch {
    // A failing reporter must not prevent the 500 below.
  }

  if (res.headersSent) {
    // Mid-stream failure: the status is already on the wire, so abort.
    res.destroy();
    return;
  }
  writeError(app, res, 500, 'INTERNAL_ERROR', 'Internal Server Error');
}

/**
 * Convert a Node `IncomingMessage` into a web-standard `Request`. The body is
 * not buffered: it is the request stream itself (`Readable.toWeb`) behind a
 * byte counter that errors with `PayloadTooLargeError` above `bodyLimit`.
 * A declared `content-length` above the limit rejects before reading anything,
 * and an unsafe `Host` header or request target rejects with a `TypeError`.
 */
export async function toWebRequest(req: IncomingMessage, options: ToWebRequestOptions = {}): Promise<Request> {
  return adaptRequest(req, bodyLimitOf(options), options.signal).request;
}

/**
 * Whether a request carries a body the server must read (the rule behind `serve`, `toWebRequest` and the
 * uWS driver). Bodyless methods never do, whatever their headers say.
 */
export function requestHasBody(method: string, headers: { readonly 'content-length'?: string | undefined; readonly 'transfer-encoding'?: string | undefined }): boolean {
  if (BODYLESS_METHODS.has(method)) return false;
  const length = headers['content-length'];
  if (length !== undefined) return length !== '0';
  // Without content-length, only a transfer-encoding announces a body (RFC 9112 §6.3).
  return headers['transfer-encoding'] !== undefined;
}

/** Rejects (413) a declared `content-length` above the limit before reading. */
function checkDeclaredLength(req: IncomingMessage, limit: number): void {
  const declared = Number(req.headers['content-length']);
  if (Number.isFinite(declared) && declared > limit) throw new PayloadTooLargeError(limit);
}

function nativeRequest(
  method: string,
  url: string,
  raw: IncomingMessage['headers'],
  body: RequestBody | null,
  signal: AbortSignal | undefined,
): Request {
  // `duplex` is required by fetch for stream bodies but missing from the DOM lib.
  const init: RequestInit & { duplex?: 'half' } = { method, headers: toHeaders(raw) };
  if (signal !== undefined) init.signal = signal;
  if (body !== null) {
    init.body = body.open();
    init.duplex = 'half';
  }
  return new Request(url, init);
}

function adaptRequest(
  req: IncomingMessage,
  limit: number,
  signal: AbortSignal | undefined,
): { request: Request; body: RequestBody | null } {
  const method = (req.method ?? 'GET').toUpperCase();
  // Throws a `TypeError` for an unsafe Host header or request target.
  const url = requestUrl(req.headers.host ?? 'localhost', req.url ?? '/');
  let body: RequestBody | null = null;
  if (requestHasBody(method, req.headers)) {
    checkDeclaredLength(req, limit);
    body = new RequestBody(req, limit);
  }
  return { request: nativeRequest(method, url, req.headers, body, signal), body };
}

/**
 * The body of one request, read straight from its `data` events: as one web stream (`open`) or whole, without any
 * stream (`read`). Nothing is read before one of them is called. Bytes are counted as they arrive and the read fails
 * with `PayloadTooLargeError` above `limit`. A consumer cancel or an overflow only stops listening (the socket must
 * survive until the 413 is written); `cancelSource` destroys the request once the response is done.
 */
class RequestBody implements BodySource {
  readonly limit: number;
  overflowed = false;
  onOverflow: (() => void) | undefined = undefined;
  readonly #req: IncomingMessage;
  #stream: ReadableStream<Uint8Array> | undefined = undefined;
  /** A `read` was called, and how it ended. */
  #read: 'no' | 'pending' | 'done' | 'failed' = 'no';
  #failure: unknown = undefined;

  constructor(req: IncomingMessage, limit: number) {
    this.#req = req;
    this.limit = limit;
  }

  /** Somebody is reading the body or has read it, so what is left of it is theirs. */
  get taken(): boolean {
    return this.#read !== 'no' || this.#stream?.locked === true;
  }

  /** Cancels the origin stream (destroys the Node request). */
  cancelSource(): void {
    if (!this.#req.destroyed) this.#req.destroy();
  }

  open(): ReadableStream<Uint8Array> {
    return (this.#stream ??= this.#read === 'no' ? this.#openSource() : this.#afterRead());
  }

  /** Backpressure pauses the socket. */
  #openSource(): ReadableStream<Uint8Array> {
    const req = this.#req;
    let stop: () => void;
    return new ReadableStream<Uint8Array>({
      start: (controller) => {
        stop = this.#listen(
          (chunk) => {
            controller.enqueue(chunk);
            if ((controller.desiredSize ?? 1) <= 0) req.pause();
          },
          () => controller.close(),
          (error) => controller.error(error),
        );
      },
      pull() {
        req.resume();
      },
      cancel() {
        stop();
        req.pause();
      },
    });
  }

  /** What `body` shows once the bytes went to `read`: locked during it, then closed or failed. */
  #afterRead(): ReadableStream<Uint8Array> {
    const stream = new ReadableStream<Uint8Array>({
      start: (controller) => {
        if (this.#read === 'done') controller.close();
        else if (this.#read === 'failed') controller.error(this.#failure);
      },
    });
    if (this.#read === 'pending') stream.getReader();
    return stream;
  }

  read(limit: number): Promise<Uint8Array | null> {
    this.#read = 'pending';
    return new Promise((resolve, reject) => {
      const collected = new ByteCollector(limit);
      const stop = this.#listen(
        (chunk) => {
          if (collected.add(chunk)) return;
          stop();
          this.#req.pause();
          this.#read = 'done';
          resolve(null);
        },
        () => {
          this.#read = 'done';
          resolve(collected.bytes());
        },
        (error) => {
          this.#read = 'failed';
          this.#failure = error;
          reject(error);
        },
      );
    });
  }

  /**
   * Reads the request until it ends, fails, overflows or the returned function is called. Exactly one of `end` and
   * `fail` is called, at most once, and no `data` after it.
   */
  #listen(data: (chunk: Buffer) => void, end: () => void, fail: (error: unknown) => void): () => void {
    const req = this.#req;
    let total = 0;
    let settled = false;
    const stop = (): void => {
      settled = true;
      req.off('data', onData);
      req.off('end', onEnd);
      req.off('close', onClose);
      req.off('error', onError);
    };
    const failed = (error: unknown): void => {
      if (settled) return;
      stop();
      fail(error);
    };
    const onData = (chunk: Buffer): void => {
      total += chunk.byteLength;
      if (total > this.limit) {
        this.overflowed = true;
        req.pause();
        failed(new PayloadTooLargeError(this.limit));
        this.onOverflow?.();
        return;
      }
      data(chunk);
    };
    const onEnd = (): void => {
      // Nothing else arrives, so the listeners can stay: removing them costs more than leaving them to the request.
      settled = true;
      end();
    };
    // 'close' before 'end': the client went away mid-upload. Every request closes after its 'end' too, and an error (with
    // its stack) must not be built for those.
    const onClose = (): void => {
      if (!settled) failed(clientDisconnected());
    };
    // Node reports the same departure first as an `ECONNRESET`; any other error is a real failure and goes out as it is.
    const onError = (error: NodeJS.ErrnoException): void => failed(error.code === 'ECONNRESET' ? clientDisconnected() : error);
    req.on('data', onData);
    req.on('end', onEnd);
    req.on('close', onClose);
    req.on('error', onError);
    // The client left before anyone asked for the body: 'close' was already emitted.
    if (req.destroyed) onClose();
    return stop;
  }
}

/** Reads and discards a stream; errors (overflow, abort) are reported via state. */
async function drain(stream: ReadableStream<Uint8Array>): Promise<void> {
  const reader = stream.getReader();
  try {
    for (;;) {
      const { done } = await reader.read();
      if (done) return;
    }
  } catch {
    // Overflow is flagged on the body state; an aborted client is handled by
    // the close listener.
  } finally {
    reader.releaseLock();
  }
}

function collectHeaders(response: Response): OutgoingHttpHeaders {
  const headers: OutgoingHttpHeaders = {};
  response.headers.forEach((value, key) => {
    if (key !== 'set-cookie') headers[key] = value;
  });
  // `forEach` joins Set-Cookie values with ", ", which corrupts cookies whose
  // attributes contain commas (Expires). Send each one as its own header.
  const cookies = response.headers.getSetCookie();
  if (cookies.length > 0) headers['set-cookie'] = cookies;
  return headers;
}

function waitForDrain(res: ServerResponse): Promise<void> {
  return new Promise<void>((resolve) => {
    const done = (): void => {
      res.off('drain', done);
      res.off('close', done);
      resolve();
    };
    res.once('drain', done);
    res.once('close', done);
  });
}

const NOT_READY: unique symbol = Symbol('not-ready');
const notReady: Promise<typeof NOT_READY> = Promise.resolve(NOT_READY);
type ReadResult = ReadableStreamReadResult<Uint8Array>;

/**
 * Settles with the read result if it is already available, else `NOT_READY`.
 * `Promise.race` subscribes in order, so an already-fulfilled read wins.
 */
function readyOrNot(read: Promise<ReadResult>): Promise<ReadResult | typeof NOT_READY> {
  return Promise.race([read, notReady]);
}

const NO_BODY_STATUS = new Set([204, 205, 304]);

/** Same registry key as `LIGHT_RESPONSE` in `@tupik/core`. */
const LIGHT_RESPONSE = Symbol.for('tupik.lightResponse');

/**
 * Data of a light response from `@tupik/core` that nothing materialized yet
 * (headers/body untouched), else `undefined`. The cast only probes the key.
 */
function lightData(response: Response): LightResponseData | undefined {
  return (response as Response & { [LIGHT_RESPONSE]?: LightResponseData })[LIGHT_RESPONSE];
}

/** Releases the body of a response nobody will send (a light one has no stream). */
function discard(response: Response): void {
  if (lightData(response) !== undefined) return;
  response.body?.cancel().catch(() => undefined);
}

function writeHead(res: ServerResponse, response: Response, headers: OutgoingHttpHeaders): void {
  if (response.statusText === '') {
    res.writeHead(response.status, headers);
  } else {
    res.writeHead(response.status, response.statusText, headers);
  }
}

/**
 * Write a web-standard `Response` onto a Node `ServerResponse` without ever
 * buffering it (`arrayBuffer()` is never called).
 *
 * Fast path: when the whole body is already available (string, JSON or byte
 * responses), headers and body leave in a single `end()` with an exact
 * `content-length`. Otherwise the body is streamed chunk by chunk with
 * backpressure (`drain`), so SSE and large or infinite streams work; headers
 * are flushed right away if no chunk is ready yet, and the source stream is
 * cancelled if the client leaves.
 */
export async function sendResponse(res: ServerResponse, response: Response): Promise<void> {
  await writeResponse(res, response);
}

/** `sendResponse`, synchronous for a light response (no promise, no `await`). */
function writeResponse(res: ServerResponse, response: Response): void | Promise<void> {
  const light = lightData(response);
  if (light !== undefined) {
    // Status, content type and string body are all known: one `end()` writes
    // head and body together, no native Response, Headers or stream involved.
    if (res.destroyed) return;
    res.writeHead(light.status, {
      'content-type': light.contentType,
      'content-length': Buffer.byteLength(light.body),
    });
    res.end(light.body);
    return;
  }
  return streamResponse(res, response);
}

async function streamResponse(res: ServerResponse, response: Response): Promise<void> {
  // A HEAD answer sends headers only: its body is released unread, or a stream would keep its handler running.
  const head = res.req?.method === 'HEAD';
  if (head) discard(response);
  const body = head ? null : response.body;
  if (res.destroyed) {
    // 'close' may already have fired, so no listener would ever see it.
    body?.cancel().catch(() => undefined);
    return;
  }

  const headers = collectHeaders(response);
  if (body === null) {
    writeHead(res, response, headers);
    res.end();
    return;
  }

  const reader = body.getReader();
  let closed = false;
  const onClose = (): void => {
    if (res.writableFinished) return;
    closed = true;
    reader.cancel().catch(() => undefined);
  };
  // Registered before any write so a disconnect is always observed.
  res.once('close', onClose);

  try {
    let pending = reader.read();
    let head = await readyOrNot(pending);
    if (head !== NOT_READY) {
      if (head.done) {
        writeHead(res, response, headers);
        res.end();
        return;
      }
      pending = reader.read();
      const tail = await readyOrNot(pending);
      if (tail !== NOT_READY && tail.done) {
        const sized =
          headers['content-length'] === undefined &&
          headers['transfer-encoding'] === undefined &&
          !NO_BODY_STATUS.has(response.status);
        if (sized) headers['content-length'] = head.value.byteLength;
        writeHead(res, response, headers);
        res.end(head.value);
        return;
      }
    }

    writeHead(res, response, headers);
    if (head === NOT_READY) {
      // Nothing to send yet (e.g. an idle SSE stream): get the headers out now.
      res.flushHeaders();
    } else if (!res.write(head.value)) {
      await waitForDrain(res);
    }
    head = NOT_READY;

    while (!closed && !res.destroyed) {
      const { done, value } = await pending;
      if (done || closed) break;
      if (!res.write(value)) await waitForDrain(res);
      pending = reader.read();
    }
    if (closed || res.destroyed) {
      closed = true;
      reader.cancel().catch(() => undefined);
    } else {
      res.end();
    }
  } catch (error) {
    reader.cancel(error).catch(() => undefined);
    throw error;
  } finally {
    res.off('close', onClose);
    reader.releaseLock();
  }
}
