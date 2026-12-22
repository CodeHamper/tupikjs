import { assertReconnectNumber, clampDelay, STABLE_CONNECTION_MS } from './reconnect-delay.js';

export type WebSocketEventType = 'open' | 'message' | 'close' | 'error';
export type WebSocketListener = (event: unknown) => void;

export interface WebSocketLike {
  send(data: string): void;
  close(): void;
  readonly readyState: number;
  /** Required only with `reconnect` (the native `WebSocket` has it). */
  addEventListener?(type: WebSocketEventType, listener: WebSocketListener): void;
}

export type WebSocketConstructor = new (url: string, protocols?: string | string[]) => WebSocketLike;

/**
 * Reconnection policy: exponential backoff. The count starts over only after a
 * connection has stayed open for 5 s, so a server that accepts and closes at once
 * sees growing intervals.
 */
export interface WebSocketReconnectOptions {
  /** Consecutive reconnects that did not end in a connection that stayed open for 5 s, before giving up. Default unlimited. */
  maxAttempts?: number;
  /** First delay, doubled on each attempt. Default 500 ms. Floor 100 ms. */
  baseDelayMs?: number;
  /** Delay ceiling. Default 30000 ms. `Infinity` is clamped to the timer maximum. */
  maxDelayMs?: number;
}

export interface WebSocketOptions {
  protocols?: string | string[];
  WebSocket?: WebSocketConstructor;
  /** Off by default. When on, returns a {@link ReconnectingWebSocket}. */
  reconnect?: boolean | WebSocketReconnectOptions;
}

const EVENT_TYPES: readonly WebSocketEventType[] = ['open', 'message', 'close', 'error'];

/** Hands a listener's exception to the host without rethrowing it into the socket or the reconnect timer. */
function reportListenerError(error: unknown): void {
  const report = (globalThis as { reportError?: (error: unknown) => void }).reportError;
  if (report !== undefined) report(error);
  else console.error(error);
}

/**
 * Socket that reopens after an unexpected `close`. Listeners added here survive
 * reconnects (they see every `close`, including the ones that trigger a retry);
 * `close()` stops reconnecting for good. `send` goes to the current socket.
 * A listener that throws is reported and the others still run, so a reconnect
 * is never skipped.
 */
export class ReconnectingWebSocket implements WebSocketLike {
  readonly #open: () => WebSocketLike;
  readonly #options: WebSocketReconnectOptions;
  readonly #listeners = new Map<WebSocketEventType, Set<WebSocketListener>>();
  #socket: WebSocketLike;
  #attempts = 0;
  #closed = false;
  #timer: ReturnType<typeof setTimeout> | undefined;
  /** Runs while a socket is open: when it fires the connection counts as stable and the attempts start over. */
  #stableTimer: ReturnType<typeof setTimeout> | undefined;
  /** Incremented per opened socket: events from a replaced socket must not schedule another reconnect. */
  #generation = 0;

  constructor(open: () => WebSocketLike, options: WebSocketReconnectOptions = {}) {
    assertReconnectNumber('baseDelayMs', options.baseDelayMs);
    assertReconnectNumber('maxDelayMs', options.maxDelayMs);
    assertReconnectNumber('maxAttempts', options.maxAttempts);
    this.#open = open;
    this.#options = options;
    this.#socket = this.#connect();
  }

  get readyState(): number { return this.#socket.readyState; }

  send(data: string): void { this.#socket.send(data); }

  close(): void {
    this.#closed = true;
    clearTimeout(this.#timer);
    clearTimeout(this.#stableTimer);
    this.#socket.close();
  }

  addEventListener(type: WebSocketEventType, listener: WebSocketListener): void {
    const set = this.#listeners.get(type) ?? new Set<WebSocketListener>();
    set.add(listener);
    this.#listeners.set(type, set);
  }

  removeEventListener(type: WebSocketEventType, listener: WebSocketListener): void {
    this.#listeners.get(type)?.delete(listener);
  }

  #emit(type: WebSocketEventType, event: unknown): void {
    for (const listener of this.#listeners.get(type) ?? []) {
      try {
        listener(event);
      } catch (error) {
        reportListenerError(error);
      }
    }
  }

  #connect(): WebSocketLike {
    const generation = ++this.#generation;
    const socket = this.#open();
    if (socket.addEventListener === undefined) throw new TypeError('WebSocket reconnect needs addEventListener');
    for (const type of EVENT_TYPES) {
      socket.addEventListener(type, (event) => {
        const current = generation === this.#generation;
        if (type === 'open' && current) this.#waitForStable();
        this.#emit(type, event);
        if (type === 'close' && current) this.#schedule();
      });
    }
    return socket;
  }

  #waitForStable(): void {
    clearTimeout(this.#stableTimer);
    this.#stableTimer = setTimeout(() => {
      this.#attempts = 0;
    }, STABLE_CONNECTION_MS);
  }

  #schedule(): void {
    // A connection that closed did not stay up: it cannot reset the count.
    clearTimeout(this.#stableTimer);
    // One timer at most: a second scheduled reconnect must replace the first, or the first would reopen after close().
    clearTimeout(this.#timer);
    if (this.#closed || this.#attempts >= (this.#options.maxAttempts ?? Infinity)) return;
    const backoff = (this.#options.baseDelayMs ?? 500) * 2 ** this.#attempts;
    const delay = clampDelay(Math.min(backoff, this.#options.maxDelayMs ?? 30_000));
    this.#attempts += 1;
    this.#timer = setTimeout(() => this.#reconnect(), delay);
  }

  #reconnect(): void {
    if (this.#closed) return;
    // A throwing constructor (e.g. an invalid URL) must not escape the timer: report it and keep retrying.
    try {
      this.#socket = this.#connect();
    } catch (error) {
      this.#emit('error', error);
      this.#schedule();
    }
  }
}

export function createWebSocket(url: string, options: WebSocketOptions & { reconnect: true | WebSocketReconnectOptions }): ReconnectingWebSocket;
export function createWebSocket(url: string, options?: WebSocketOptions): WebSocketLike;
export function createWebSocket(url: string, options?: WebSocketOptions): WebSocketLike {
  const WS = options?.WebSocket ?? (globalThis as { WebSocket?: WebSocketConstructor }).WebSocket;
  if (WS === undefined) throw new Error('WebSocket is not available');
  const protocols = options?.protocols;
  const open = (): WebSocketLike => (protocols === undefined ? new WS(url) : new WS(url, protocols));
  const reconnect = options?.reconnect;
  if (reconnect === undefined || reconnect === false) return open();
  return new ReconnectingWebSocket(open, reconnect === true ? {} : reconnect);
}
