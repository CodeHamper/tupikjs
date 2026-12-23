import { NodeRequest } from '@tupik/node';
import type { BodySource } from '@tupik/node';
import type { HttpRequest } from 'uWebSockets.js';

/**
 * Request side of the uWS driver, shared by plain HTTP requests (`uws.ts`) and WebSocket upgrades
 * (`websocket.ts`): both run the same request object through the same app.
 */

/** Minimal app surface: a `@tupik/core` app, or anything with a web `fetch`. */
export interface UwsApp {
  fetch(request: Request): Promise<Response>;
}

/** Response, or the promise of one (`app.handle` of `@tupik/core` answers synchronously when it can). */
export type MaybeResponse = Response | Promise<Response>;

/** `@tupik/core` apps: `fetch` accepts a `RequestLike` and `handle` may answer synchronously. */
interface RequestLikeApp {
  fetch(request: NodeRequest): Promise<Response>;
  handle?(request: NodeRequest): MaybeResponse;
}

const ACCEPTS_REQUEST_LIKE = Symbol.for('tupik.acceptsRequestLike');

export const defaultOnError = (error: unknown): void => {
  // The name only: messages can carry request data.
  console.error('[@tupik/uws] unhandled error: ' + (error instanceof Error ? error.name : typeof error));
};

/** Collects the request headers (uWS only exposes them during the synchronous handler call). */
export function readHeaders(req: HttpRequest): Record<string, string> {
  const headers: Record<string, string> = {};
  req.forEach((key, value) => {
    const previous = headers[key];
    headers[key] = previous === undefined ? value : key === 'cookie' ? previous + '; ' + value : previous + ', ' + value;
  });
  return headers;
}

/** Path and query of the request target (also only readable synchronously). */
export function readTarget(req: HttpRequest): string {
  const query = req.getQuery();
  return req.getUrl() + (query === undefined || query === '' ? '' : '?' + query);
}

function acceptsRequestLike(app: UwsApp): app is UwsApp & RequestLikeApp {
  return (app as UwsApp & { [ACCEPTS_REQUEST_LIKE]?: unknown })[ACCEPTS_REQUEST_LIKE] === true;
}

/** Builds the request object an app receives and runs it through the app. */
export interface AppDispatch {
  /** The app itself (its error format decides how the driver answers a failure). */
  readonly app: UwsApp;
  /**
   * Tupik apps get the lightweight `NodeRequest` of `@tupik/node` (headers copied only when read, abort signal
   * created only when read); other apps a native `Request`.
   */
  request(
    method: string,
    url: string,
    headers: Record<string, string>,
    body: BodySource | null,
    signal: () => AbortSignal,
  ): NodeRequest | Request;
  /** `app.handle` when the app has it (it may answer synchronously), else `app.fetch`. */
  call(request: NodeRequest | Request): MaybeResponse;
}

export function appDispatch(app: UwsApp): AppDispatch {
  if (acceptsRequestLike(app)) {
    return {
      app,
      request: (method, url, headers, body, signal) => new NodeRequest(method, url, headers, body, signal),
      call: (request) => {
        const nodeRequest = request as NodeRequest;
        return app.handle === undefined ? app.fetch(nodeRequest) : app.handle(nodeRequest);
      },
    };
  }
  return {
    app,
    request: (method, url, headers, body, signal) =>
      new Request(url, {
        method,
        headers,
        body: body === null ? null : body.open(),
        signal: signal(),
        ...(body === null ? {} : { duplex: 'half' }),
      } as RequestInit),
    call: (request) => app.fetch(request as Request),
  };
}
