/**
 * Single source of the redaction rules shared by `createLogger`, the
 * `@tupik/middleware` logger and its `errorReporter` (which inlines this
 * module at build time, so it keeps depending only on `@tupik/core`).
 */

/** How much of an `Error` reaches the log. */
export type ErrorDetail = 'name' | 'message' | 'stack';

/** Keys always redacted (case-insensitive): credentials, session data and personal identifiers. */
export const DEFAULT_REDACT_KEYS: readonly string[] = [
  'authorization',
  'proxy-authorization',
  'cookie',
  'set-cookie',
  'x-csrf-token',
  'x-api-key',
  'x-auth-token',
  'password',
  'senha',
  'token',
  'secret',
  'cpf',
];

/** Keys whose values are IP addresses, masked when `maskIp` is on. */
export const IP_LOG_KEYS: readonly string[] = ['cf-connecting-ip', 'x-forwarded-for', 'x-real-ip', 'ip'];

/** Maximum nesting written to the log; deeper values become `'[truncated]'`. */
export const MAX_LOG_DEPTH = 8;

/** First three groups of a valid IPv6 address (`/48`), or `undefined`. */
function maskIpv6(ip: string): string | undefined {
  const halves = ip.split('::');
  if (halves.length > 2) return undefined;
  const left = halves[0] === undefined || halves[0] === '' ? [] : halves[0].split(':');
  const right = halves[1] === undefined || halves[1] === '' ? [] : halves[1].split(':');
  const groups = halves.length === 2 ? [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right] : left;
  if (groups.length !== 8 || groups.some((group) => !/^[0-9a-f]{1,4}$/i.test(group))) return undefined;
  return groups.slice(0, 3).join(':') + '::';
}

/**
 * Masks one IP (IPv4 keeps the first three octets, IPv6 the first three
 * groups) or every entry of a comma-separated list such as
 * `x-forwarded-for`. Anything that is not an IP becomes `'[redacted]'`.
 */
export function maskIp(value: string): string {
  return value
    .split(',')
    .map((part) => {
      const ip = part.trim();
      if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(ip)) return ip.slice(0, ip.lastIndexOf('.')) + '.0';
      return maskIpv6(ip) ?? '[redacted]';
    })
    .join(', ');
}


export interface RedactOptions {
  /** Extra keys (case-insensitive) replaced by `'[redacted]'`, added to `DEFAULT_REDACT_KEYS`. */
  redact?: readonly string[];
  /** Masks values under `IP_LOG_KEYS` (IPv4 → `/24`, IPv6 → `/48`). Default `true`. */
  maskIp?: boolean;
  /** How much of an `Error` is kept. Default `'message'`. */
  errorDetail?: ErrorDetail;
}

const REDACTED = '[redacted]';
const IP_KEYS: ReadonlySet<string> = new Set(IP_LOG_KEYS);

interface RedactConfig {
  readonly redact: ReadonlySet<string>;
  readonly maskIp: boolean;
  readonly errorDetail: ErrorDetail;
}

function errorFields(error: Error, detail: ErrorDetail): Record<string, unknown> {
  const out: Record<string, unknown> = { name: error.name };
  if (detail !== 'name') out['message'] = error.message;
  if (detail === 'stack' && error.stack !== undefined) out['stack'] = error.stack;
  return out;
}

/** Redacted, IP-masked copy of one field, keyed by its (lowercase) name. */
function cleanField(key: string, value: unknown, config: RedactConfig, ancestors: Set<object>, depth: number): unknown {
  const lower = key.toLowerCase();
  if (config.redact.has(lower)) return REDACTED;
  if (config.maskIp && IP_KEYS.has(lower) && typeof value === 'string') return maskIp(value);
  return cleanValue(value, config, ancestors, depth);
}

/**
 * Copies `value`: redacts and masks keys at any depth, writes Errors per
 * `errorDetail`, turns bigint into a string, cuts at `MAX_LOG_DEPTH` and
 * replaces cycles. Objects with `toJSON` (Date, URL) are replaced by what
 * `toJSON` returns, which is then cleaned like any other value.
 */
function cleanValue(value: unknown, config: RedactConfig, ancestors: Set<object>, depth: number): unknown {
  if (typeof value === 'bigint') return value.toString();
  if (value === null || typeof value !== 'object') return value;
  if (depth >= MAX_LOG_DEPTH) return '[truncated]';
  if (ancestors.has(value)) return '[circular]';
  const source: object = value instanceof Error ? errorFields(value, config.errorDetail) : value;
  ancestors.add(value);
  try {
    if (!Array.isArray(source) && typeof (source as { toJSON?: unknown }).toJSON === 'function') {
      // One level per hop: a toJSON that returns a new object with another toJSON must hit the depth cap, not the stack.
      return cleanValue((source as { toJSON: () => unknown }).toJSON(), config, ancestors, depth + 1);
    }
    if (Array.isArray(source)) return source.map((inner) => cleanValue(inner, config, ancestors, depth + 1));
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(source)) out[key] = cleanField(key, inner, config, ancestors, depth + 1);
    return out;
  } finally {
    ancestors.delete(value);
  }
}

/**
 * Returns a function that copies a value with `DEFAULT_REDACT_KEYS` (plus
 * `redact`) replaced by `'[redacted]'` at any depth, IP keys masked, errors
 * reduced per `errorDetail`, cycles as `'[circular]'` and values nested deeper
 * than `MAX_LOG_DEPTH` (counting the root's fields as level 0) as
 * `'[truncated]'`. Inputs are never mutated.
 */
export function createRedactor(options: RedactOptions = {}): (value: unknown) => unknown {
  const config: RedactConfig = {
    redact: new Set([...DEFAULT_REDACT_KEYS, ...(options.redact ?? [])].map((key) => key.toLowerCase())),
    maskIp: options.maskIp !== false,
    errorDetail: options.errorDetail ?? 'message',
  };
  // Depth -1: the root's own fields sit at level 0, like the fields of a log record.
  return (value) => cleanValue(value, config, new Set<object>(), -1);
}
