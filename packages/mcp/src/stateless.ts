import { isRecord, JSON_RPC_ERRORS, JsonRpcError, MCP_STATELESS_VERSIONS } from './protocol.js';
import type { JsonRpcRequest } from './protocol.js';
import type { HeaderParam } from './tools.js';

/**
 * The per-request protocol fields of the versions without a handshake
 * (2026-07-28): each request states its version and client capabilities in
 * `params._meta` and mirrors routing fields in HTTP headers, which must agree
 * with the body, because a gateway decides on the header and this server on the body.
 */
const META_PREFIX = 'io.modelcontextprotocol/';
const VERSION_KEY = `${META_PREFIX}protocolVersion`;
const CAPABILITIES_KEY = `${META_PREFIX}clientCapabilities`;
export const SERVER_INFO_KEY = `${META_PREFIX}serverInfo`;

export function metaOf(params: unknown): Record<string, unknown> {
  const meta = isRecord(params) ? params['_meta'] : undefined;
  return isRecord(meta) ? meta : {};
}

const isStatelessVersion = (version: unknown): boolean => (MCP_STATELESS_VERSIONS as readonly unknown[]).includes(version);

/** A request of a version without a handshake: `_meta` states a version, or the header names one of them. */
export function isStatelessRequest(headers: Headers, params: unknown): boolean {
  return metaOf(params)[VERSION_KEY] !== undefined || isStatelessVersion(headers.get('mcp-protocol-version'));
}

const BASE64_VALUE = /^=\?base64\?([A-Za-z0-9+/]*={0,2})\?=$/;
const UTF8 = new TextDecoder('utf-8', { fatal: true });

/** Header value as sent: plain, or UTF-8 in the `=?base64?...?=` form. `undefined` when it cannot be decoded. */
function decodeHeaderValue(value: string): string | undefined {
  if (!value.startsWith('=?base64?') || !value.endsWith('?=')) return /^[\t\x20-\x7e]*$/.test(value) ? value : undefined;
  const encoded = BASE64_VALUE.exec(value)?.[1];
  if (encoded === undefined) return undefined;
  try {
    return UTF8.decode(Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0)));
  } catch {
    return undefined;
  }
}

function mismatch(message: string): JsonRpcError {
  return new JsonRpcError(JSON_RPC_ERRORS.headerMismatch, `Header mismatch: ${message}`);
}

function requireHeader(headers: Headers, name: string, expected: unknown, decode = false): void {
  const raw = headers.get(name);
  if (raw === null) throw mismatch(`the ${name} header is required and must repeat the value in the body`);
  if ((decode ? decodeHeaderValue(raw) : raw) !== expected) throw mismatch(`the ${name} header does not match the body`);
}

/** Checks version, mirrored headers and required `_meta` fields; throws the JSON-RPC error of the first that fails. */
export function checkStatelessRequest(headers: Headers, message: JsonRpcRequest): void {
  const meta = metaOf(message.params);
  const version = meta[VERSION_KEY];
  if (typeof version !== 'string') throw new JsonRpcError(JSON_RPC_ERRORS.invalidParams, `params._meta['${VERSION_KEY}'] is required (string)`);
  requireHeader(headers, 'MCP-Protocol-Version', version);
  if (!isStatelessVersion(version)) throw unsupportedVersion(version);
  requireHeader(headers, 'Mcp-Method', message.method);
  if (message.method === 'tools/call') requireHeader(headers, 'Mcp-Name', isRecord(message.params) ? message.params['name'] : undefined, true);
  if (!isRecord(meta[CAPABILITIES_KEY])) throw new JsonRpcError(JSON_RPC_ERRORS.invalidParams, `params._meta['${CAPABILITIES_KEY}'] is required (object)`);
}

export function unsupportedVersion(requested: string): JsonRpcError {
  return new JsonRpcError(JSON_RPC_ERRORS.unsupportedProtocolVersion, 'Unsupported protocol version', { supported: [...MCP_STATELESS_VERSIONS], requested });
}

/** Checks the `Mcp-Param-*` headers of the arguments annotated with `x-mcp-header`. */
export function checkHeaderParams(headers: Headers, headerParams: readonly HeaderParam[], args: unknown): void {
  for (const { header, path } of headerParams) {
    const value = path.reduce<unknown>((node, key) => (isRecord(node) && Object.hasOwn(node, key) ? node[key] : undefined), args);
    const raw = headers.get(header);
    if (value === undefined || value === null) {
      if (raw !== null) throw mismatch(`${header} was sent, but the body has no ${path.join('.')}`);
      continue;
    }
    if (raw === null) throw mismatch(`the ${header} header is required, because the body has ${path.join('.')}`);
    const sent = decodeHeaderValue(raw);
    const same = typeof value === 'number' ? sent !== undefined && sent.trim() !== '' && Number(sent) === value : sent === String(value);
    if (!same) throw mismatch(`the ${header} header does not match ${path.join('.')} in the body`);
  }
}

const TRACEPARENT = /^[0-9a-f]{2}-[0-9a-f]{32}-[0-9a-f]{16}-[0-9a-f]{2}$/;
const TRACESTATE = /^[\x20-\x7e]{1,512}$/;

/** W3C trace context of `_meta`, as headers for the app call; malformed values are dropped. */
export function traceHeaders(params: unknown): [name: string, value: string][] {
  const { traceparent, tracestate } = metaOf(params);
  if (typeof traceparent !== 'string' || !TRACEPARENT.test(traceparent)) return [];
  return typeof tracestate === 'string' && TRACESTATE.test(tracestate)
    ? [['traceparent', traceparent], ['tracestate', tracestate]]
    : [['traceparent', traceparent]];
}
