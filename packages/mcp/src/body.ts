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
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      reader.cancel().catch(() => undefined);
      return undefined;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return UTF8.decode(bytes);
}
