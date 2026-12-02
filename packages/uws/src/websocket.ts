import { Buffer } from 'node:buffer';
import { requestUrl, takeUpgrade, UPGRADE_STATUS } from '@tupik/node';
import type { AcceptedUpgrade, ServerWebSocket, WebSocketReadyState } from '@tupik/node';
import type { HttpRequest, HttpResponse, us_socket_context_t, WebSocket, WebSocketBehavior } from 'uWebSockets.js';
import { appDispatch, readHeaders, readTarget } from './request.js';
import type { UwsApp } from './request.js';
import { discard, Exchange, sendJson, writeResponse } from './response.js';

/**
 * `upgradeWebSocket` (from `@tupik/node`) on uWebSockets.js. uWS routes upgrade requests to `ws` routes, so
 * `serveUws` registers `ws('/*')` next to `any('/*')`: the upgrade request runs through the app exactly like an
 * HTTP request (hooks, middleware, `access`, validation) and only a route handler that returned
 * `upgradeWebSocket(ctx, handlers, options)` gets the 101. Anything else (401, 403, 404, 426...) is written as
 * plain HTTP and the connection is closed.
 */

export interface UwsWebSocketOptions {
  /**
   * Largest message uWS accepts on the shared `ws('/*')` route, in bytes; uWS closes the connection above it.
   * Each socket's `maxPayload` (from `upgradeWebSocket`, default 1 MiB) is enforced below this ceiling with a
   * 1009 close. Default 16 MiB.
   */
  readonly maxPayloadLength?: number;
}

/** What `serveUws` registers and how it closes the sockets on `server.close()`. */
export interface WebSocketRoute {
  readonly behavior: WebSocketBehavior<SocketData>;
  /** Starts a 1001 closing handshake on every open socket. */
  shutdown(): void;
}

/** uWS user data of one socket. */
interface SocketData {
  readonly socket: UwsSocket;
}

const DEFAULT_MAX_PAYLOAD_LENGTH = 16 * 1024 * 1024;
const BAD_REQUEST = JSON.stringify({ code: 'BAD_REQUEST', message: 'Invalid Host header or request target' });
const INTERNAL = JSON.stringify({ code: 'INTERNAL_ERROR', message: 'Internal Server Error' });
/** Response headers that never ride on the 101 (uWS writes the handshake ones itself). */
const NOT_FORWARDED = new Set(['content-type', 'content-length', 'transfer-encoding', 'connection', 'upgrade', 'keep-alive', 'date']);

const utf8 = new TextDecoder('utf-8', { fatal: true });

/** Close codes an endpoint may send (RFC 6455 §7.4), same check as `@tupik/node`. */
function validCloseCode(code: number): boolean {
  return (code >= 1000 && code <= 1003) || (code >= 1007 && code <= 1014) || (code >= 3000 && code <= 4999);
}

/** The `ServerWebSocket` handlers receive: the same surface as on `@tupik/node`, over a uWS socket. */
class UwsSocket implements ServerWebSocket {
  readonly protocol: string;
  #ws: WebSocket<SocketData> | undefined;
  #state: WebSocketReadyState = 0;
  #upgrade: AcceptedUpgrade;
  #report: (error: unknown) => void;
  #live: Set<UwsSocket>;
  #lastActivity = 0;
  #idleTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(upgrade: AcceptedUpgrade, report: (error: unknown) => void, live: Set<UwsSocket>) {
    this.protocol = upgrade.protocol;
    this.#upgrade = upgrade;
    this.#report = report;
    this.#live = live;
  }

  get readyState(): WebSocketReadyState {
    return this.#state;
  }

  get bufferedAmount(): number {
    return this.#state === 1 && this.#ws !== undefined ? this.#ws.getBufferedAmount() : 0;
  }

  send(data: string | Uint8Array | ArrayBuffer): boolean {
    if (this.#state !== 1 || this.#ws === undefined) return false;
    this.#touch();
    // uWS answers 2 when it dropped the message (backpressure limit; `maxBackpressure: 0` disables it).
    return this.#ws.send(data, typeof data !== 'string') !== 2;
  }

  ping(data: string | Uint8Array = ''): void {
    if (this.#state !== 1 || this.#ws === undefined) return;
    const size = typeof data === 'string' ? Buffer.byteLength(data) : data.byteLength;
    if (size > 125) throw new RangeError('Ping payload exceeds 125 bytes');
    this.#touch();
    this.#ws.ping(data);
  }

  close(code = 1000, reason = ''): void {
    if (!validCloseCode(code)) throw new RangeError('Invalid close code ' + code);
    if (Buffer.byteLength(reason) > 123) throw new RangeError('Close reason exceeds 123 bytes');
    this.#end(code, reason);
  }

  /** Closing handshake with 1001 (server going away). */
  shutdown(): void {
    this.#end(1001, 'Server shutting down');
  }

  /** uWS `open`: the 101 is out. */
  opened(ws: WebSocket<SocketData>): void {
    this.#ws = ws;
    this.#state = 1;
    this.#live.add(this);
    if (this.#upgrade.idleTimeout > 0) {
      this.#lastActivity = Date.now();
      this.#armIdle(this.#upgrade.idleTimeout);
    }
    this.#call(() => this.#upgrade.handlers.open?.(this));
  }

  /** uWS `message`: `message` is only valid during this call, so binary data is copied. */
  received(message: ArrayBuffer, isBinary: boolean): void {
    this.#touch();
    // A message that arrives after we started closing is dropped (RFC 6455 §5.5.1).
    if (this.#state !== 1) return;
    if (message.byteLength > this.#upgrade.maxPayload) return this.#end(1009, 'Message too big');
    let data: string | Uint8Array;
    if (isBinary) {
      data = new Uint8Array(message.slice(0));
    } else {
      try {
        data = utf8.decode(message);
      } catch {
        return this.#end(1007, 'Invalid UTF-8');
      }
    }
    this.#call(() => this.#upgrade.handlers.message?.(this, data));
  }

  /** uWS `ping`/`pong`: control frames count as traffic for the idle timeout. */
  touched(): void {
    this.#touch();
  }

  /** uWS `close`: called once, also right after our own `end`. The socket must not be used afterwards. */
  closed(code: number, message: ArrayBuffer): void {
    if (this.#idleTimer !== undefined) clearTimeout(this.#idleTimer);
    this.#live.delete(this);
    this.#ws = undefined;
    if (this.#state === 3) return;
    this.#state = 3;
    let reason = '';
    try {
      reason = utf8.decode(message);
    } catch {
      // A reason that is not UTF-8 is reported as empty.
    }
    this.#call(() => this.#upgrade.handlers.close?.(this, code, reason));
  }

  #touch(): void {
    if (this.#idleTimer !== undefined) this.#lastActivity = Date.now();
  }

  /** One timer per socket, re-armed only when it fires: traffic just records a timestamp. */
  #armIdle(delay: number): void {
    this.#idleTimer = setTimeout(() => {
      const quiet = Date.now() - this.#lastActivity;
      const idle = this.#upgrade.idleTimeout;
      if (quiet >= idle) {
        this.#idleTimer = undefined;
        this.#end(1001, 'Idle timeout');
      } else {
        this.#armIdle(idle - quiet);
      }
    }, delay);
    this.#idleTimer.unref?.();
  }

  /** uWS sends the close frame and calls `closed` synchronously; it drops a peer that never answers. */
  #end(code: number, reason: string): void {
    if (this.#state !== 1 || this.#ws === undefined) return;
    this.#state = 2;
    this.#ws.end(code, reason);
  }

  /** Runs a handler; a throw (or rejected promise) is reported and closes with 1011. */
  #call(run: () => unknown): void {
    const onError = (error: unknown): void => {
      try {
        if (this.#upgrade.handlers.error === undefined) this.#report(error);
        else this.#upgrade.handlers.error(this, error);
      } catch (inner) {
        this.#report(inner);
      }
      this.#end(1011, 'Internal error');
    };
    try {
      const result = run();
      if (result instanceof Promise) result.catch(onError);
    } catch (error) {
      onError(error);
    }
  }
}

/** Writes the 101 (with the headers the app's gates set, such as cookies) and hands the socket to uWS. */
function accept(res: HttpResponse, upgrade: AcceptedUpgrade, gate: Headers, socket: UwsSocket, context: us_socket_context_t): void {
  res.cork(() => {
    // uWS skips its own status line when one was written, so headers can go before `upgrade`.
    res.writeStatus('101 Switching Protocols');
    gate.forEach((value, name) => {
      if (!NOT_FORWARDED.has(name) && !name.startsWith('sec-websocket-') && name !== 'set-cookie') res.writeHeader(name, value);
    });
    for (const cookie of gate.getSetCookie()) res.writeHeader('set-cookie', cookie);
    // Extensions (permessage-deflate) are not negotiated, as on `@tupik/node`.
    res.upgrade<SocketData>({ socket }, upgrade.key, upgrade.protocol, '', context);
  });
}

/** Runs one upgrade request through the app, then upgrades or answers it as plain HTTP. */
async function upgradeRequest(
  app: ReturnType<typeof appDispatch>,
  res: HttpResponse,
  req: HttpRequest,
  context: us_socket_context_t,
  report: (error: unknown) => void,
  live: Set<UwsSocket>,
): Promise<void> {
  const exchange = new Exchange(res, true);
  res.onAborted(() => exchange.abort());
  const method = req.getCaseSensitiveMethod().toUpperCase();
  const headers = readHeaders(req);
  let url: string;
  try {
    url = requestUrl(headers.host ?? 'localhost', readTarget(req));
  } catch {
    sendJson(exchange, 400, BAD_REQUEST);
    return;
  }
  let request: object;
  let response: Response;
  try {
    const built = app.request(method, url, headers, null, () => exchange.signal());
    request = built;
    response = await app.call(built);
  } catch (error) {
    report(error);
    sendJson(exchange, 500, INTERNAL);
    return;
  }
  const upgrade = takeUpgrade(request);
  if (exchange.aborted) {
    discard(response);
    return;
  }
  if (upgrade !== undefined && response.status === UPGRADE_STATUS) {
    discard(response);
    exchange.done = true;
    accept(res, upgrade, response.headers, new UwsSocket(upgrade, report, live), context);
    return;
  }
  try {
    await writeResponse(exchange, response, false);
  } catch (error) {
    // The response body failed while streaming: part of it may be out, so the connection is dropped.
    report(error);
    if (!exchange.aborted && !exchange.done) res.close();
  }
}

/**
 * The `ws('/*')` behavior `serveUws` registers. uWS only sends requests carrying a `Sec-WebSocket-Key` here;
 * the others fall through to `any('/*')`.
 */
export function createWebSocketRoute(
  app: UwsApp,
  onError: (error: unknown) => void,
  options: UwsWebSocketOptions = {},
): WebSocketRoute {
  const dispatch = appDispatch(app);
  const live = new Set<UwsSocket>();
  const report = (error: unknown): void => {
    try {
      onError(error);
    } catch {
      // A failing reporter must not take the connection down with it.
    }
  };
  return {
    behavior: {
      maxPayloadLength: options.maxPayloadLength ?? DEFAULT_MAX_PAYLOAD_LENGTH,
      // Per-socket timers (each upgrade has its own `idleTimeout`) replace uWS's route-wide one.
      idleTimeout: 0,
      sendPingsAutomatically: false,
      // No cap: like `@tupik/node`, sends queue and `bufferedAmount` is the backpressure signal.
      maxBackpressure: 0,
      upgrade: (res, req, context) => {
        void upgradeRequest(dispatch, res, req, context, report, live);
      },
      open: (ws) => ws.getUserData().socket.opened(ws),
      message: (ws, message, isBinary) => ws.getUserData().socket.received(message, isBinary),
      ping: (ws) => ws.getUserData().socket.touched(),
      pong: (ws) => ws.getUserData().socket.touched(),
      close: (ws, code, message) => ws.getUserData().socket.closed(code, message),
    },
    shutdown() {
      for (const socket of [...live]) socket.shutdown();
    },
  };
}
