import { JSON_RPC_ERRORS, JsonRpcError } from './protocol.js';

/** Opaque cursor for the page starting at `start`: the index in base64url, nothing else. */
export function encodeCursor(start: number): string {
  return btoa(String(start)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function decodeCursor(cursor: string): number | undefined {
  if (!/^[A-Za-z0-9_-]{1,24}$/.test(cursor)) return undefined;
  let text: string;
  try {
    text = atob(cursor.replaceAll('-', '+').replaceAll('_', '/'));
  } catch {
    return undefined;
  }
  if (!/^[1-9][0-9]{0,15}$/.test(text)) return undefined;
  const start = Number(text);
  // Only the exact string this server hands out is accepted.
  return Number.isSafeInteger(start) && encodeCursor(start) === cursor ? start : undefined;
}

/**
 * One page of `items` for the `cursor` in `params` (absent: the first page). `nextCursor` is set only when more
 * items remain. A cursor this server did not hand out, or one past the end, is an `invalidParams` error.
 */
export function pageOf<T>(items: readonly T[], pageSize: number, params: unknown): { readonly items: readonly T[]; readonly nextCursor?: string } {
  const cursor = (params as { cursor?: unknown } | null | undefined)?.cursor;
  let start = 0;
  if (cursor !== undefined) {
    const decoded = typeof cursor === 'string' ? decodeCursor(cursor) : undefined;
    if (decoded === undefined || decoded >= items.length) {
      throw new JsonRpcError(JSON_RPC_ERRORS.invalidParams, 'Invalid cursor: pass the nextCursor of the previous tools/list result, or omit it for the first page');
    }
    start = decoded;
  }
  const end = start + pageSize;
  const page = items.slice(start, end);
  return end < items.length ? { items: page, nextCursor: encodeCursor(end) } : { items: page };
}
