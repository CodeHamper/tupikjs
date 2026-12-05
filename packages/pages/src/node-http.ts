import type { IncomingMessage, OutgoingHttpHeaders, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';

/**
 * Converts a Node request into a web `Request`. The URL is built from the `host` header and the request
 * target, headers are copied, and for every method except GET/HEAD the (unread) Node stream becomes the
 * body stream. The request signal aborts when the connection closes before the request is complete.
 */
export function toWebRequest(req: IncomingMessage): Request {
  const method = (req.method ?? 'GET').toUpperCase();
  // Connect (Vite dev) may rewrite `url` for mounted middleware; `originalUrl` keeps the request target.
  const target = (req as IncomingMessage & { originalUrl?: string }).originalUrl ?? req.url ?? '/';
  const url = new URL(target, `http://${req.headers.host ?? 'localhost'}`).href;
  const controller = new AbortController();
  req.once('close', () => {
    if (!req.complete) controller.abort();
  });
  // `duplex` is required by fetch for stream bodies but missing from the DOM lib.
  const init: RequestInit & { duplex?: 'half' } = { method, headers: toHeaders(req.headers), signal: controller.signal };
  if (method !== 'GET' && method !== 'HEAD') {
    init.body = Readable.toWeb(req) as ReadableStream<Uint8Array>;
    init.duplex = 'half';
  }
  return new Request(url, init);
}

/** Copies Node's raw header record into a web `Headers` (repeated values appended). */
function toHeaders(raw: IncomingMessage['headers']): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(raw)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) headers.append(key, item);
    } else {
      headers.set(key, value);
    }
  }
  return headers;
}

/**
 * Writes a web `Response` to a Node response: status, headers (every `set-cookie` value separately,
 * since joining them would corrupt `Expires` commas) and the body streamed chunk by chunk, honouring
 * backpressure. A HEAD response sends headers only.
 */
export async function writeWebResponse(res: ServerResponse, response: Response): Promise<void> {
  const headers: OutgoingHttpHeaders = {};
  response.headers.forEach((value, key) => {
    if (key !== 'set-cookie') headers[key] = value;
  });
  const cookies = response.headers.getSetCookie();
  if (cookies.length > 0) headers['set-cookie'] = cookies;
  res.writeHead(response.status, headers);
  if (response.body === null) {
    res.end();
    return;
  }
  const reader = response.body.getReader();
  // A client that leaves while the stream is idle must still release the source.
  const cancel = (): void => {
    reader.cancel().catch(() => undefined);
  };
  res.once('close', cancel);
  try {
    if (res.req?.method === 'HEAD') {
      await reader.cancel().catch(() => undefined);
      res.end();
      return;
    }
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (res.destroyed || res.writableEnded) {
        await reader.cancel().catch(() => undefined);
        break;
      }
      if (value.byteLength === 0) continue;
      if (!res.write(value)) await waitForDrain(res);
    }
    if (!res.destroyed && !res.writableEnded) res.end();
  } catch (error) {
    res.destroy(error instanceof Error ? error : new Error(String(error)));
    throw error;
  } finally {
    res.off('close', cancel);
    reader.releaseLock();
  }
}

/** Resolves when the response drains or closes; a closed response resolves too so the writer stops. */
function waitForDrain(res: ServerResponse): Promise<void> {
  if (res.writableEnded || res.destroyed) return Promise.resolve();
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
