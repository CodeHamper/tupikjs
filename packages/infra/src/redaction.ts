/**
 * Single source of the redaction rules shared by `createLogger`, the
 * `@tupik/middleware` logger and its `errorReporter` (which inlines this
 * module at build time, so it keeps depending only on `@tupik/core`).
 */

/** How much of an `Error` reaches the log. */
export type ErrorDetail = 'name' | 'message' | 'stack';

/**
 * Keys always redacted: credentials, session data and personal identifiers.
 * Matching ignores case, `-` and `_` (`api_key` also hides `apiKey` and
 * `API-KEY`) and uses the last segment of a dotted key (`headers.cookie`).
 */
export const DEFAULT_REDACT_KEYS: readonly string[] = [
  'authorization',
  'proxy-authorization',
  'cookie',
  'set-cookie',
  'x-csrf-token',
  'x-api-key',
  'x-auth-token',
  'x-access-token',
  'password',
  'passwd',
  'senha',
  'token',
  'access_token',
  'refresh_token',
  'id_token',
  'secret',
  'client_secret',
  'api_key',
  'private_key',
  'cpf',
];

/**
 * Words that redact any key containing them (after the same normalization):
 * `sessionId`, `webhookSignature` or `csrfValue` are hidden without being listed.
 * Bare `auth` is left out on purpose: it would hide `author` and `authenticated`.
 */
const CREDENTIAL_KEY_WORDS: readonly string[] = ['authorization', 'token', 'secret', 'signature', 'passw', 'session', 'apikey', 'cookie', 'csrf', 'xsrf'];

/**
 * Words that redact a key when one of the key's words is one of them (`userPin`, `otp_code`, `cvv2`). They match
 * whole words only, so `shipping`, `pinned`, `spinner` and `opinion` stay visible.
 */
const CREDENTIAL_WORDS: ReadonlySet<string> = new Set(['pwd', 'pin', 'cvv', 'otp']);

/** Lowercase words of a key: its last dotted segment, split at separators and camelCase boundaries. */
function wordsOf(key: string): string[] {
  return key
    .slice(key.lastIndexOf('.') + 1)
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter((word) => word !== '')
    .map((word) => word.toLowerCase().replace(/\d+$/, ''));
}

/**
 * `scheme://user:password@host`: the user and the scheme stay, the password is replaced. It runs to the last `@` of
 * the authority (an unescaped `@` in a password). The scheme length is bounded, so long text costs linear time.
 */
const URL_PASSWORD = /(\b[a-z][a-z0-9+.-]{0,30}:\/\/)([^\s/?#@:]*):[^\s/?#]+@/gi;

/** Replaces the password of every `scheme://user:password@host` URL inside a text. */
export function maskUrlPasswords(text: string): string {
  return text.replace(URL_PASSWORD, '$1$2:[redacted]@');
}

/** Keys whose values are IP addresses, masked when `maskIp` is on (matched like `DEFAULT_REDACT_KEYS`). */
export const IP_LOG_KEYS: readonly string[] = ['cf-connecting-ip', 'true-client-ip', 'x-client-ip', 'x-forwarded-for', 'x-real-ip', 'ip'];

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
  /** Extra keys replaced by `'[redacted]'`, added to `DEFAULT_REDACT_KEYS` and matched the same way. */
  redact?: readonly string[];
  /**
   * Masks values under `IP_LOG_KEYS` (IPv4 → `/24`, IPv6 → `/48`; arrays per
   * item; other non-string values become `'[redacted]'`). Default `true`.
   */
  maskIp?: boolean;
  /** How much of an `Error` is kept. Default `'message'`. */
  errorDetail?: ErrorDetail;
}

const REDACTED = '[redacted]';

/** Comparable form of a key: last dotted segment, lowercase, without `-` and `_`. */
export function normalizeKey(key: string): string {
  return key.slice(key.lastIndexOf('.') + 1).toLowerCase().replace(/[-_]/g, '');
}

const IP_KEYS: ReadonlySet<string> = new Set(IP_LOG_KEYS.map(normalizeKey));

/** Masked copy of a value under an IP key: strings and string arrays are masked, anything else is redacted. */
function maskIpValue(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return maskIp(value);
  if (Array.isArray(value)) return value.map((item) => (typeof item === 'string' ? maskIp(item) : REDACTED));
  return REDACTED;
}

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

/** Redacted, IP-masked copy of one field, matched by its normalized name. */
function cleanField(key: string, value: unknown, config: RedactConfig, ancestors: Set<object>, depth: number): unknown {
  const name = normalizeKey(key);
  if (config.redact.has(name) || CREDENTIAL_KEY_WORDS.some((word) => name.includes(word)) || wordsOf(key).some((word) => CREDENTIAL_WORDS.has(word))) return REDACTED;
  if (config.maskIp && IP_KEYS.has(name)) return maskIpValue(value);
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
  if (typeof value === 'string') return maskUrlPasswords(value);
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
    // fromEntries defines own properties, so a `__proto__` key stays data instead of becoming the prototype.
    return Object.fromEntries(Object.entries(source).map(([key, inner]) => [key, cleanField(key, inner, config, ancestors, depth + 1)]));
  } finally {
    ancestors.delete(value);
  }
}

/**
 * Returns a function that copies a value with `DEFAULT_REDACT_KEYS` (plus
 * `redact`) replaced by `'[redacted]'` at any depth, passwords in URLs
 * masked, IP keys masked, errors
 * reduced per `errorDetail`, cycles as `'[circular]'` and values nested deeper
 * than `MAX_LOG_DEPTH` (counting the root's fields as level 0) as
 * `'[truncated]'`. Inputs are never mutated.
 */
export function createRedactor(options: RedactOptions = {}): (value: unknown) => unknown {
  const config: RedactConfig = {
    redact: new Set([...DEFAULT_REDACT_KEYS, ...(options.redact ?? [])].map(normalizeKey)),
    maskIp: options.maskIp !== false,
    errorDetail: options.errorDetail ?? 'message',
  };
  // Depth -1: the root's own fields sit at level 0, like the fields of a log record.
  return (value) => cleanValue(value, config, new Set<object>(), -1);
}
