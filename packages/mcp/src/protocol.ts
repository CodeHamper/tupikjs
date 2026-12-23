/**
 * The JSON-RPC 2.0 slice MCP's Streamable HTTP transport needs: one request
 * per POST (batches were removed in 2025-06-18), notifications answered with
 * 202, plain `application/json` responses (no SSE stream).
 */

/** Versions with the `initialize` handshake, newest first; it echoes the client's version when listed, else offers the first. */
export const MCP_PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'] as const;

/** Versions without a handshake, newest first: every request states its version and client capabilities in `params._meta`. */
export const MCP_STATELESS_VERSIONS = ['2026-07-28'] as const;

export const JSON_RPC_ERRORS = {
  parse: -32700,
  invalidRequest: -32600,
  methodNotFound: -32601,
  invalidParams: -32602,
  internal: -32603,
  headerMismatch: -32020,
  unsupportedProtocolVersion: -32022,
} as const;

export type JsonRpcId = string | number | null;

export interface JsonRpcRequest {
  readonly jsonrpc: '2.0';
  readonly id?: JsonRpcId;
  readonly method: string;
  readonly params?: unknown;
}

/** Raised by a method handler; becomes a JSON-RPC error response. */
export class JsonRpcError extends Error {
  readonly code: number;
  /** `error.data` of the response; absent when `undefined`. */
  readonly data: unknown;

  constructor(code: number, message: string, data?: unknown) {
    super(message);
    this.name = 'JsonRpcError';
    this.code = code;
    this.data = data;
  }
}

const JSON_HEADERS = { 'content-type': 'application/json' };

export function jsonRpcResult(id: JsonRpcId, result: unknown): Response {
  return new Response(JSON.stringify({ jsonrpc: '2.0', id, result }), { status: 200, headers: JSON_HEADERS });
}

export function jsonRpcError(id: JsonRpcId, code: number, message: string, status = 200, data?: unknown): Response {
  // `data: undefined` is dropped by JSON.stringify.
  return new Response(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message, data } }), { status, headers: JSON_HEADERS });
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export type ParsedMessage =
  | { readonly kind: 'request'; readonly request: JsonRpcRequest & { readonly id: string | number } }
  | { readonly kind: 'notification' }
  | { readonly kind: 'invalid'; readonly response: Response };

/** Classifies a POST body: a request to answer, a notification/response to acknowledge, or an error. */
export function parseMessage(text: string): ParsedMessage {
  let message: unknown;
  try {
    message = JSON.parse(text);
  } catch {
    return { kind: 'invalid', response: jsonRpcError(null, JSON_RPC_ERRORS.parse, 'Parse error: the body is not JSON', 400) };
  }
  if (Array.isArray(message)) {
    return { kind: 'invalid', response: jsonRpcError(null, JSON_RPC_ERRORS.invalidRequest, 'Batches are not supported: send one JSON-RPC message per request', 400) };
  }
  if (!isRecord(message) || message['jsonrpc'] !== '2.0') {
    return { kind: 'invalid', response: jsonRpcError(null, JSON_RPC_ERRORS.invalidRequest, 'Invalid request: expected a JSON-RPC 2.0 object', 400) };
  }
  const id = message['id'];
  if (typeof message['method'] !== 'string' || id === undefined || id === null) return { kind: 'notification' };
  if (typeof id !== 'string' && typeof id !== 'number') {
    return { kind: 'invalid', response: jsonRpcError(null, JSON_RPC_ERRORS.invalidRequest, 'Invalid request: id must be a string or a number', 400) };
  }
  return { kind: 'request', request: { jsonrpc: '2.0', id, method: message['method'], params: message['params'] } };
}
