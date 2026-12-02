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

/** Reconnection policy: exponential backoff, reset once a socket opens. */
export interface WebSocketReconnectOptions {
  /** Consecutive reconnects without an `open` before giving up. Default unlimited. */
  maxAttempts?: number;
  /** First delay, doubled on each attempt. Default 500 ms. */
  baseDelayMs?: number;
  /** Delay ceiling. Default 30000 ms. */
  maxDelayMs?: number;
}

export interface WebSocketOptions {
  protocols?: string | string[];
  WebSocket?: WebSocketConstructor;
  /** Off by default. When on, returns a {@link ReconnectingWebSocket}. */
  reconnect?: boolean | WebSocketReconnectOptions;
}

const EVENT_TYPES: readonly WebSocketEventType[] = ['open', 'message', 'close', 'error'];

/**
 * Socket that reopens after an unexpected `close`. Listeners added here survive
 * reconnects (they see every `close`, including the ones that trigger a retry);
 * `close()` stops reconnecting for good. `send` goes to the current socket.
 */
export class ReconnectingWebSocket implements WebSocketLike {
  readonly #open: () => WebSocketLike;
  readonly #options: WebSocketReconnectOptions;
  readonly #listeners = new Map<WebSocketEventType, Set<WebSocketListener>>();
  #socket: WebSocketLike;
  #attempts = 0;
  #closed = false;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(open: () => WebSocketLike, options: WebSocketReconnectOptions = {}) {
    this.#open = open;
    this.#options = options;
    this.#socket = this.#connect();
  }

  get readyState(): number { return this.#socket.readyState; }

  send(data: string): void { this.#socket.send(data); }

  close(): void {
    this.#closed = true;
    clearTimeout(this.#timer);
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

  #connect(): WebSocketLike {
    const socket = this.#open();
    if (socket.addEventListener === undefined) throw new TypeError('WebSocket reconnect needs addEventListener');
    for (const type of EVENT_TYPES) {
      socket.addEventListener(type, (event) => {
        if (type === 'open') this.#attempts = 0;
        for (const listener of this.#listeners.get(type) ?? []) listener(event);
        if (type === 'close') this.#schedule();
      });
    }
    return socket;
  }

  #schedule(): void {
    if (this.#closed || this.#attempts >= (this.#options.maxAttempts ?? Infinity)) return;
    const delay = Math.min((this.#options.baseDelayMs ?? 500) * 2 ** this.#attempts, this.#options.maxDelayMs ?? 30_000);
    this.#attempts += 1;
    this.#timer = setTimeout(() => { this.#socket = this.#connect(); }, delay);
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
