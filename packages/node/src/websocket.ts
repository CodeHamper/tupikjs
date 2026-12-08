import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import type { Duplex } from 'node:stream';
import { byteLimit } from './limits.js';
import { MessageBuffer } from './websocket-message.js';

/**
 * Native WebSocket server side for `@tupik/node` (RFC 6455): handshake and the
 * frame layer (text, binary, fragmentation, ping/pong, close), with no
 * dependency. Extensions (permessage-deflate) are not negotiated, so frames
 * never carry RSV bits.
 *
 * The upgrade runs through the app like any request: a route handler calls
 * `upgradeWebSocket(ctx, handlers)` after hooks, middleware and `access` ran,
 * and the driver only switches protocols when that call accepted the request.
 */

/** Connection state, same values as the browser `WebSocket.readyState`. */
export type WebSocketReadyState = 0 | 1 | 2 | 3;

/** Server side of one accepted WebSocket. */
export interface ServerWebSocket {
  /** Subprotocol picked from `protocols`, or `''`. */
  readonly protocol: string;
  /** 1 open, 2 closing, 3 closed. */
  readonly readyState: WebSocketReadyState;
  /** Bytes queued on the socket and not yet sent (backpressure signal). */
  readonly bufferedAmount: number;
  /** Sends a text (string) or binary message. Returns `false` when the socket is not open. */
  send(data: string | Uint8Array | ArrayBuffer): boolean;
  /** Sends a ping (at most 125 bytes); the client answers with a pong. */
  ping(data?: string | Uint8Array): void;
  /** Starts the closing handshake. `code` is a sendable code (1000-1003, 1007-1014, 3000-4999); `reason` at most 123 bytes. */
  close(code?: number, reason?: string): void;
}

export interface WebSocketHandlers {
  /** The connection is open (the 101 response is out). */
  open?(ws: ServerWebSocket): void;
  /** A complete message: `string` for text frames, `Uint8Array` for binary ones. */
  message?(ws: ServerWebSocket, data: string | Uint8Array): void | Promise<void>;
  /** Called once when the socket is gone. `code` is 1006 when no close frame arrived. */
  close?(ws: ServerWebSocket, code: number, reason: string): void;
  /** A handler threw (the connection closes with 1011). Default: the driver's `onError`. */
  error?(ws: ServerWebSocket, error: unknown): void;
}

export interface UpgradeWebSocketOptions {
  /**
   * Largest message (after joining fragments), in bytes; bigger ones close with 1009. Default 1 MiB.
   * Must be a number >= 0 (`Infinity` disables it): `NaN` or a negative value throws a `RangeError`.
   */
  maxPayload?: number;
  /** Closes (1001) a connection with no traffic in either direction for this long, in ms. Default 120000; 0 disables. */
  idleTimeout?: number;
  /** How long to wait for the client's close frame before dropping the socket, in ms. Default 5000. */
  closeTimeout?: number;
  /**
   * Allowed `Origin` values (exact match), or a predicate. A browser always
   * sends `Origin`; when set, other origins get 403 before the upgrade.
   * Default: no check (rely on `access`, cookies with `SameSite` or a token).
   */
  origin?: readonly string[] | ((origin: string | null) => boolean);
  /** Subprotocols the server speaks; the first one the client offers wins. */
  protocols?: readonly string[];
}

/** What `upgradeWebSocket` leaves for the driver. */
export interface AcceptedUpgrade {
  readonly key: string;
  readonly protocol: string;
  readonly handlers: WebSocketHandlers;
  readonly maxPayload: number;
  readonly idleTimeout: number;
  readonly closeTimeout: number;
}

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const KEY = /^[A-Za-z0-9+/]{21}[AQgw]==$/;
const DEFAULT_MAX_PAYLOAD = 1024 * 1024;
const DEFAULT_IDLE_TIMEOUT = 120_000;
const DEFAULT_CLOSE_TIMEOUT = 5000;
/** The status of the marker response: plain HTTP clients really are told to upgrade. */
export const UPGRADE_STATUS = 426;

/** Requests a handler accepted, keyed by the request object the driver built. */
const accepted = new WeakMap<object, AcceptedUpgrade>();

/** Removes and returns the upgrade `upgradeWebSocket` registered for `request`. */
export function takeUpgrade(request: object): AcceptedUpgrade | undefined {
  const upgrade = accepted.get(request);
  if (upgrade !== undefined) accepted.delete(request);
  return upgrade;
}

function problem(status: number, code: string, message: string, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ code, message }), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  });
}

function hasToken(value: string | null, token: string): boolean {
  if (value === null) return false;
  return value.split(',').some((part) => part.trim().toLowerCase() === token);
}

function originAllowed(rule: UpgradeWebSocketOptions['origin'], origin: string | null): boolean {
  if (rule === undefined) return true;
  if (typeof rule === 'function') return rule(origin);
  return origin !== null && rule.includes(origin);
}

function pickProtocol(offered: string | null, supported: readonly string[] | undefined): string {
  if (offered === null || supported === undefined) return '';
  for (const name of offered.split(',')) {
    const trimmed = name.trim();
    if (supported.includes(trimmed)) return trimmed;
  }
  return '';
}

/**
 * Accepts a WebSocket upgrade from inside a route handler, so the request has
 * already gone through hooks, middleware and `access` (a missing principal got
 * its 401 before this runs). On `@tupik/node` the driver then answers 101 and
 * calls `handlers`; anywhere else (or for a plain HTTP request) the client gets
 * this function's 426 Upgrade Required. A malformed handshake gets 400 and a
 * refused `Origin` gets 403.
 *
 * @example
 * createModule('', { access: 'authenticated' }).get('/ws', {
 *   handler: (ctx) => upgradeWebSocket(ctx, {
 *     message: (ws, data) => ws.send(`${ctx.principal.id}: ${String(data)}`),
 *   }),
 * });
 */
export function upgradeWebSocket(
  ctx: { readonly req: Request },
  handlers: WebSocketHandlers,
  options: UpgradeWebSocketOptions = {},
): Response {
  const request = ctx.req;
  const headers = request.headers;
  const required = { upgrade: 'websocket', connection: 'Upgrade', 'sec-websocket-version': '13' };
  if (request.method !== 'GET' || !hasToken(headers.get('upgrade'), 'websocket') || headers.get('sec-websocket-version') !== '13') {
    return problem(UPGRADE_STATUS, 'UPGRADE_REQUIRED', 'This route only accepts WebSocket connections', required);
  }
  const key = headers.get('sec-websocket-key')?.trim() ?? '';
  if (!KEY.test(key)) return problem(400, 'BAD_REQUEST', 'Invalid Sec-WebSocket-Key');
  if (!originAllowed(options.origin, headers.get('origin'))) return problem(403, 'FORBIDDEN', 'Origin not allowed');
  accepted.set(request, {
    key,
    protocol: pickProtocol(headers.get('sec-websocket-protocol'), options.protocols),
    handlers,
    maxPayload: byteLimit('maxPayload', options.maxPayload, DEFAULT_MAX_PAYLOAD),
    idleTimeout: options.idleTimeout ?? DEFAULT_IDLE_TIMEOUT,
    closeTimeout: options.closeTimeout ?? DEFAULT_CLOSE_TIMEOUT,
  });
  return problem(UPGRADE_STATUS, 'UPGRADE_REQUIRED', 'This route only accepts WebSocket connections', required);
}

/** `Sec-WebSocket-Accept` for a client key. */
export function acceptKey(key: string): string {
  return createHash('sha1').update(key + GUID).digest('base64');
}

/** Response headers a gate added (cookies, request id...) that may ride on the 101. */
const NOT_FORWARDED = new Set(['content-type', 'content-length', 'transfer-encoding', 'connection', 'upgrade', 'keep-alive']);

/** Driver-side handle of an open socket, for server shutdown. */
export interface LiveWebSocket extends ServerWebSocket {
  /** Closing handshake with 1001 (server going away). */
  shutdown(): void;
  /** Drops the TCP connection now. */
  terminate(): void;
}

/** Writes the 101 response and starts the frame layer on `socket`. `live` tracks it until it closes. */
export function openWebSocket(
  socket: Duplex,
  head: Buffer,
  upgrade: AcceptedUpgrade,
  gate: Headers,
  report: (error: unknown) => void,
  live?: Set<LiveWebSocket>,
): LiveWebSocket {
  let lines = 'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n';
  lines += 'Sec-WebSocket-Accept: ' + acceptKey(upgrade.key) + '\r\n';
  if (upgrade.protocol !== '') lines += 'Sec-WebSocket-Protocol: ' + upgrade.protocol + '\r\n';
  gate.forEach((value, name) => {
    if (!NOT_FORWARDED.has(name) && !name.startsWith('sec-websocket-') && name !== 'set-cookie') lines += name + ': ' + value + '\r\n';
  });
  for (const cookie of gate.getSetCookie()) lines += 'set-cookie: ' + cookie + '\r\n';
  socket.write(lines + '\r\n');
  return new Connection(socket, head, upgrade, report, live);
}

const OP_CONTINUATION = 0x0;
const OP_TEXT = 0x1;
const OP_BINARY = 0x2;
const OP_CLOSE = 0x8;
const OP_PING = 0x9;
const OP_PONG = 0xa;

const utf8 = new TextDecoder('utf-8', { fatal: true });

/** Close codes a peer may send (RFC 6455 §7.4, IANA registry). */
function validCloseCode(code: number): boolean {
  return (code >= 1000 && code <= 1003) || (code >= 1007 && code <= 1014) || (code >= 3000 && code <= 4999);
}

function frame(opcode: number, payload: Buffer): Buffer {
  const length = payload.byteLength;
  let header: Buffer;
  if (length < 126) {
    header = Buffer.allocUnsafe(2);
    header[1] = length;
  } else if (length < 0x10000) {
    header = Buffer.allocUnsafe(4);
    header[1] = 126;
    header.writeUInt16BE(length, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[1] = 127;
    header.writeUInt32BE(Math.floor(length / 0x100000000), 2);
    header.writeUInt32BE(length >>> 0, 6);
  }
  header[0] = 0x80 | opcode;
  return Buffer.concat([header, payload]);
}

function closePayload(code: number | undefined, reason: string): Buffer {
  if (code === undefined) return Buffer.alloc(0);
  const text = Buffer.from(reason, 'utf8');
  const payload = Buffer.allocUnsafe(2 + text.byteLength);
  payload.writeUInt16BE(code, 0);
  text.copy(payload, 2);
  return payload;
}

class Connection implements LiveWebSocket {
  readonly protocol: string;
  #socket: Duplex;
  #upgrade: AcceptedUpgrade;
  #report: (error: unknown) => void;
  #state: WebSocketReadyState = 1;
  #buffer: Buffer = Buffer.alloc(0);
  /** Reads that arrived after `#buffer`, joined into it only once the frame in progress can be parsed. */
  #pending: Buffer[] = [];
  #pendingBytes = 0;
  /** Bytes (from the start of `#buffer`) the frame in progress needs before parsing again. */
  #need = 0;
  /** Fragments of the message in progress, joined as they arrive. */
  #fragments = new MessageBuffer();
  /** True between a non-final first frame and its final continuation. */
  #fragmenting = false;
  #fragmentOpcode = 0;
  #receivedCode = 1006;
  #receivedReason = '';
  #closeSent = false;
  #closeTimer: ReturnType<typeof setTimeout> | undefined;
  #reading = true;
  #live: Set<LiveWebSocket> | undefined;

  constructor(socket: Duplex, head: Buffer, upgrade: AcceptedUpgrade, report: (error: unknown) => void, live?: Set<LiveWebSocket>) {
    this.protocol = upgrade.protocol;
    this.#socket = socket;
    this.#upgrade = upgrade;
    this.#report = report;
    this.#live = live;
    live?.add(this);
    const net = socket as Duplex & { setNoDelay?(noDelay: boolean): void; setTimeout?(ms: number, cb?: () => void): void };
    net.setNoDelay?.(true);
    if (upgrade.idleTimeout > 0) net.setTimeout?.(upgrade.idleTimeout, () => this.#onIdle());
    else net.setTimeout?.(0);
    socket.on('data', (chunk: Buffer) => this.#onData(chunk));
    socket.once('close', () => this.#onClose());
    socket.on('error', () => socket.destroy());
    this.#call(() => upgrade.handlers.open?.(this));
    if (head.byteLength > 0) this.#onData(head);
  }

  get readyState(): WebSocketReadyState {
    return this.#state;
  }

  get bufferedAmount(): number {
    return this.#socket.writableLength;
  }

  send(data: string | Uint8Array | ArrayBuffer): boolean {
    if (this.#state !== 1) return false;
    if (typeof data === 'string') return this.#write(OP_TEXT, Buffer.from(data, 'utf8'));
    const bytes = data instanceof ArrayBuffer ? Buffer.from(data) : Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    return this.#write(OP_BINARY, bytes);
  }

  ping(data: string | Uint8Array = ''): void {
    if (this.#state !== 1) return;
    const payload = typeof data === 'string' ? Buffer.from(data, 'utf8') : Buffer.from(data);
    if (payload.byteLength > 125) throw new RangeError('Ping payload exceeds 125 bytes');
    this.#write(OP_PING, payload);
  }

  close(code = 1000, reason = ''): void {
    if (!validCloseCode(code)) throw new RangeError('Invalid close code ' + code);
    if (Buffer.byteLength(reason) > 123) throw new RangeError('Close reason exceeds 123 bytes');
    this.#startClose(code, reason);
  }

  shutdown(): void {
    if (this.#state === 1) this.#startClose(1001, 'Server shutting down');
  }

  terminate(): void {
    this.#socket.destroy();
  }

  #write(opcode: number, payload: Buffer): boolean {
    if (this.#socket.destroyed) return false;
    this.#socket.write(frame(opcode, payload));
    return true;
  }

  /** Sends our close frame once and arms the timer that drops a silent peer. */
  #startClose(code: number | undefined, reason: string): void {
    if (this.#state === 3) return;
    if (!this.#closeSent) {
      this.#closeSent = true;
      this.#write(OP_CLOSE, closePayload(code, reason));
    }
    if (this.#state === 1) this.#state = 2;
    if (this.#closeTimer === undefined) {
      this.#closeTimer = setTimeout(() => this.#socket.destroy(), this.#upgrade.closeTimeout);
      this.#closeTimer.unref?.();
    }
  }

  /** Protocol violation or oversized message: close with `code` and stop reading. */
  #fail(code: number, reason: string): void {
    this.#reading = false;
    this.#buffer = Buffer.alloc(0);
    this.#fragments.reset();
    this.#fragmenting = false;
    this.#startClose(code, reason);
    // Nothing more will be read: half-close so the client sees the end right away.
    this.#socket.end();
  }

  #onIdle(): void {
    if (this.#state === 1) this.#startClose(1001, 'Idle timeout');
    else this.#socket.destroy();
  }

  #onClose(): void {
    if (this.#closeTimer !== undefined) clearTimeout(this.#closeTimer);
    this.#live?.delete(this);
    if (this.#state === 3) return;
    this.#state = 3;
    this.#call(() => this.#upgrade.handlers.close?.(this, this.#receivedCode, this.#receivedReason));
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
      if (this.#state === 1) this.#startClose(1011, 'Internal error');
    };
    try {
      const result = run();
      if (result instanceof Promise) result.catch(onError);
    } catch (error) {
      onError(error);
    }
  }

  #onData(chunk: Buffer): void {
    if (!this.#reading) return;
    this.#pending.push(chunk);
    this.#pendingBytes += chunk.byteLength;
    // Joining on every read copies a large frame once per read (quadratic); wait until the frame is complete.
    if (this.#buffer.byteLength + this.#pendingBytes < this.#need) return;
    const first = this.#buffer.byteLength === 0 && this.#pending.length === 1 ? this.#pending[0] : undefined;
    this.#buffer = first ?? Buffer.concat([this.#buffer, ...this.#pending]);
    this.#pending = [];
    this.#pendingBytes = 0;
    while (this.#reading && this.#parseFrame());
  }

  /** Parses one frame from the buffer; `false` when more bytes are needed (or reading stopped). */
  #parseFrame(): boolean {
    const buffer = this.#buffer;
    this.#need = 2;
    if (buffer.byteLength < 2) return false;
    const first = buffer[0] ?? 0;
    const second = buffer[1] ?? 0;
    const fin = (first & 0x80) !== 0;
    const opcode = first & 0x0f;
    if ((first & 0x70) !== 0) return this.#stop(1002, 'Reserved bits set');
    if ((second & 0x80) === 0) return this.#stop(1002, 'Client frames must be masked');
    const control = opcode >= 0x8;
    if (![OP_CONTINUATION, OP_TEXT, OP_BINARY, OP_CLOSE, OP_PING, OP_PONG].includes(opcode)) return this.#stop(1002, 'Unknown opcode');

    let length = second & 0x7f;
    let offset = 2;
    if (length === 126) {
      this.#need = 4;
      if (buffer.byteLength < 4) return false;
      length = buffer.readUInt16BE(2);
      offset = 4;
    } else if (length === 127) {
      this.#need = 10;
      if (buffer.byteLength < 10) return false;
      const high = buffer.readUInt32BE(2);
      // Anything at or above 2^32 is far past any sane `maxPayload`.
      length = high === 0 ? buffer.readUInt32BE(6) : Number.MAX_SAFE_INTEGER;
      offset = 10;
    }

    if (control && (!fin || length > 125)) return this.#stop(1002, 'Invalid control frame');
    if (!control) {
      if (opcode === OP_CONTINUATION && !this.#fragmenting) return this.#stop(1002, 'Unexpected continuation');
      if (opcode !== OP_CONTINUATION && this.#fragmenting) return this.#stop(1002, 'Expected continuation');
      // Checked before buffering the payload, so an oversized frame is never held in memory.
      const total = this.#fragments.size + length;
      if (total > this.#upgrade.maxPayload) return this.#stop(1009, 'Message too big');
    }

    const end = offset + 4 + length;
    this.#need = end;
    if (buffer.byteLength < end) return false;
    const mask = buffer.subarray(offset, offset + 4);
    const payload = Buffer.from(buffer.subarray(offset + 4, end));
    for (let i = 0; i < payload.byteLength; i++) payload[i] = (payload[i] ?? 0) ^ (mask[i & 3] ?? 0);
    this.#buffer = buffer.subarray(end);

    if (control) return this.#control(opcode, payload);
    // An unfragmented message (the common case) skips the join buffer.
    if (fin && !this.#fragmenting) return this.#deliver(opcode, payload);
    if (opcode !== OP_CONTINUATION) this.#fragmentOpcode = opcode;
    this.#fragments.append(payload);
    this.#fragmenting = !fin;
    if (!fin) return true;
    return this.#deliver(this.#fragmentOpcode, this.#fragments.take());
  }

  #stop(code: number, reason: string): false {
    this.#fail(code, reason);
    return false;
  }

  #deliver(opcode: number, message: Buffer): boolean {
    // A message that arrives after we started closing is dropped (RFC 6455 §5.5.1).
    if (this.#state !== 1) return true;
    let data: string | Uint8Array;
    if (opcode === OP_TEXT) {
      try {
        data = utf8.decode(message);
      } catch {
        return this.#stop(1007, 'Invalid UTF-8');
      }
    } else {
      data = new Uint8Array(message.buffer, message.byteOffset, message.byteLength);
    }
    this.#call(() => this.#upgrade.handlers.message?.(this, data));
    return this.#reading;
  }

  #control(opcode: number, payload: Buffer): boolean {
    if (opcode === OP_PING) {
      if (this.#state === 1) this.#write(OP_PONG, payload);
      return true;
    }
    if (opcode === OP_PONG) return true;
    // Close frame.
    let code: number | undefined;
    let reason = '';
    if (payload.byteLength === 1) return this.#stop(1002, 'Invalid close frame');
    if (payload.byteLength >= 2) {
      code = payload.readUInt16BE(0);
      if (!validCloseCode(code)) return this.#stop(1002, 'Invalid close code');
      try {
        reason = utf8.decode(payload.subarray(2));
      } catch {
        return this.#stop(1007, 'Invalid UTF-8');
      }
    }
    this.#receivedCode = code ?? 1005;
    this.#receivedReason = reason;
    this.#reading = false;
    // Echo the code when we did not start the close, then end the TCP connection.
    this.#startClose(code, '');
    this.#socket.end();
    return false;
  }
}
