import type { InjectResponse } from './types.js';

const UTF8 = new TextDecoder();

/** Reads the whole `Response` and wraps it in an `InjectResponse`. */
export async function readResponse<T>(response: Response): Promise<InjectResponse<T>> {
  const bytes = response.body === null ? new Uint8Array(0) : new Uint8Array(await response.arrayBuffer());
  const text = UTF8.decode(bytes);
  const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
  const headers = response.headers;

  return {
    status: response.status,
    ok: response.ok,
    headers,
    // `body` is typed by the caller (`inject<T>`), like `Response.json()`; the
    // runtime value is whatever the server sent, decoded by content-type.
    body: decodeBody(bytes, text, contentType) as T,
    text,
    json<U = T>(): U {
      return JSON.parse(text) as U;
    },
    header(name: string): string | null {
      return headers.get(name);
    },
  };
}

function decodeBody(bytes: Uint8Array, text: string, contentType: string): unknown {
  if (bytes.byteLength === 0) return undefined;
  if (isJson(contentType)) return text.trim() === '' ? undefined : (JSON.parse(text) as unknown);
  if (isTextual(contentType)) return text;
  return bytes;
}

function isJson(contentType: string): boolean {
  const essence = mediaType(contentType);
  return essence === 'application/json' || essence.endsWith('+json');
}

/** Missing content-type is treated as text (the common case for bare `Response`s). */
function isTextual(contentType: string): boolean {
  const essence = mediaType(contentType);
  return (
    essence === '' ||
    essence.startsWith('text/') ||
    essence.endsWith('+xml') ||
    essence === 'application/xml' ||
    essence === 'application/javascript' ||
    essence === 'application/x-www-form-urlencoded'
  );
}

function mediaType(contentType: string): string {
  const semicolon = contentType.indexOf(';');
  return (semicolon === -1 ? contentType : contentType.slice(0, semicolon)).trim();
}
