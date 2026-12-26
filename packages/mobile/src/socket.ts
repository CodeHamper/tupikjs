import type { WebSocketLike } from '@tupik/client';
import { abortable } from './abort.js';
import { createBackoff } from './backoff.js';
import type { BackoffOptions } from './backoff.js';
import { startReconnecting } from './reconnect.js';
import type { AttemptResult, StreamCallbacks, StreamHandle, StreamTimeouts } from './reconnect.js';
import { safely } from './report.js';

/** What a socket is opened with. */
export interface SocketRequest {
  readonly url: string;
  readonly protocols: readonly string[];
  readonly headers: Readonly<Record<string, string>>;
}

export interface SocketOptions extends StreamCallbacks, StreamTimeouts {
  /** The `data` of each message: text, or an `ArrayBuffer` or `Blob` as the platform gives it. */
  onMessage: (data: unknown) => void;
  protocols?: readonly string[];
  /** Headers of the handshake, asked for at each attempt: `() => session.headers()`. A browser cannot send them. */
  headers?: () => Promise<Record<string, string>> | Record<string, string>;
  /** Opens the socket. Default: the global `WebSocket`, with the headers as its third argument, as React Native takes them. */
  createSocket?: (request: SocketRequest) => WebSocketLike;
  backoff?: BackoffOptions;
  /** Ends the socket, like `close()`. */
  signal?: AbortSignal;
}

export interface SocketHandle extends StreamHandle {
  /** Sends on the open connection. `false`, and nothing sent, when there is none: messages are not queued. */
  send(data: string): boolean;
}

/** Close codes a new attempt cannot fix: unsupported data, policy violation, message too big, missing extension. */
const FINAL_CODES: ReadonlySet<number> = new Set([1003, 1008, 1009, 1010]);

type NativeWebSocket = new (url: string, protocols?: string[], options?: { headers: Readonly<Record<string, string>> }) => WebSocketLike;

function openNative({ url, protocols, headers }: SocketRequest): WebSocketLike {
  const WS = (globalThis as { WebSocket?: NativeWebSocket }).WebSocket;
  if (WS === undefined) throw new Error('WebSocket is not available; pass createSocket');
  // An empty list, not undefined: both React Native and browsers take it as "no protocol".
  return new WS(url, [...protocols], { headers });
}

function closeResult(event: unknown): AttemptResult {
  const { code, reason } = event as { code?: number; reason?: string };
  if (code === 1000) return {};
  const error = new Error(`The socket closed${code === undefined ? '' : ` with code ${code}`}${reason ? `: ${reason}` : ''}`);
  return { error, final: code !== undefined && FINAL_CODES.has(code) };
}

/**
 * Opens a WebSocket and keeps it open: after a close it connects again under an exponential backoff with jitter.
 * Events of a socket that was replaced, paused or closed are ignored.
 */
export function openSocket(url: string, options: SocketOptions): SocketHandle {
  let live: WebSocketLike | undefined;

  const handle = startReconnecting(async (signal, opened, active) => {
    const headers = await abortable(Promise.resolve(options.headers?.() ?? {}), signal);
    // The abort may fall between the headers and this line, when nobody listens to it.
    if (signal.aborted) return {};
    const socket = (options.createSocket ?? openNative)({ url, protocols: options.protocols ?? [], headers });
    if (socket.addEventListener === undefined) throw new TypeError('The socket needs addEventListener');
    const add = socket.addEventListener.bind(socket);
    return new Promise<AttemptResult>((resolve) => {
      let over = false;
      const finish = (result: AttemptResult): void => {
        if (over) return;
        over = true;
        if (live === socket) live = undefined;
        signal.removeEventListener('abort', abort);
        resolve(result);
      };
      const abort = (): void => {
        finish({});
        safely(() => socket.close());
      };
      // `createSocket` is code of the app: it may have closed the stream.
      if (signal.aborted) return abort();
      signal.addEventListener('abort', abort, { once: true });
      add('open', () => {
        if (over) return;
        live = socket;
        opened();
      });
      add('message', (event) => {
        if (over) return;
        active();
        safely(() => options.onMessage((event as { data: unknown }).data));
      });
      // An `error` is followed by a `close`, which ends the attempt.
      add('close', (event) => finish(closeResult(event)));
    });
  }, createBackoff(options.backoff), options, options.signal);

  return {
    get status() { return handle.status; },
    pause: handle.pause,
    resume: handle.resume,
    close: handle.close,
    send(data) {
      if (live === undefined) return false;
      live.send(data);
      return true;
    },
  };
}
