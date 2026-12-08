import { isHttpError, readLimitedBytes } from '@tupik/core';

/** Default cap on a JSON-RPC request body, as `@tupik/core` uses for route bodies. */
export const DEFAULT_MAX_BODY_BYTES = 1024 * 1024;

const UTF8 = new TextDecoder();

/**
 * Reads the request body as text, or `undefined` when it is above `limit`
 * bytes: a declared `Content-Length` is refused before reading, and the stream
 * is cut (and cancelled) as soon as it passes the cap.
 */
export async function readBodyText(request: Request, limit: number): Promise<string | undefined> {
  const declared = request.headers.get('content-length');
  if (declared !== null && /^\d+$/.test(declared) && Number(declared) > limit) {
    request.body?.cancel().catch(() => undefined);
    return undefined;
  }
  if (request.body === null) return '';
  try {
    return UTF8.decode(await readLimitedBytes(request.body, limit));
  } catch (error) {
    if (isHttpError(error) && error.status === 413) return undefined;
    throw error;
  }
}
