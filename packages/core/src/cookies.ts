/**
 * Cookie parsing and secure serialization (pure functions, no I/O). Used by
 * `ctx.cookie`/`ctx.setCookie`; `@tupik/middleware` re-exports them.
 */
export interface CookieOptions {
  /** Cookie scope. Rejects CR, LF and `;` when present. */
  path?: string;
  /** Host scope, for example `.example.com`. Rejects CR, LF and `;` when present. */
  domain?: string;
  /** Lifetime in seconds. Must be a safe integer; `0` or a negative value deletes the cookie. */
  maxAge?: number;
  /** Absolute expiry. Must be a valid `Date`. */
  expires?: Date;
  /** Emits `Secure`. Default `true`; pass `false` explicitly (for example plain-HTTP dev). */
  secure?: boolean;
  /** Emits `HttpOnly`. Default `true`; pass `false` for cookies the page script must read. */
  httpOnly?: boolean;
  /** `SameSite` value. Default `'Lax'`; `false` omits it. `'None'` requires `secure`. */
  sameSite?: 'Strict' | 'Lax' | 'None' | false;
  /** Emits `Partitioned` when true (CHIPS). */
  partitioned?: boolean;
}

/** RFC 9110 token: every valid HTTP field name, with no whitespace or separators. */
const TOKEN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
/** Characters that would end an attribute or break the header. */
const UNSAFE_ATTRIBUTE = /[\r\n;]/;
const SAME_SITE: ReadonlySet<string> = new Set(['Strict', 'Lax', 'None']);

function decodeValue(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    // A malformed escape is returned as-is instead of failing the whole request.
    return value;
  }
}

/**
 * Parses a `cookie` request header into a record without prototype. Percent-encoding is
 * decoded per value (a malformed escape keeps the raw value), duplicate names
 * keep the last value, and pairs split on the first `=` so values may contain
 * `=`. Empty segments and segments without `=` are ignored. The record has no
 * prototype: `__proto__` is an ordinary own name, and a lookup such as
 * `cookies.constructor` is `undefined` instead of an inherited function.
 */
export function parseCookies(header: string | null): Record<string, string> {
  const parsed = Object.create(null) as Record<string, string>;
  if (header === null) return parsed;

  for (const segment of header.split(';')) {
    const pair = segment.trim();
    if (pair === '') continue;
    const separator = pair.indexOf('=');
    if (separator < 0) continue;
    const name = pair.slice(0, separator).trim();
    if (name === '') continue;
    const value = decodeValue(pair.slice(separator + 1).trim());
    parsed[name] = value;
  }
  return parsed;
}

function requireString(label: string, value: unknown): string {
  if (typeof value !== 'string') throw new TypeError(`serializeCookie: ${label} must be a string`);
  return value;
}

function requireSafeAttribute(label: string, value: string): string {
  if (UNSAFE_ATTRIBUTE.test(value)) {
    throw new TypeError(`serializeCookie: ${label} must not contain CR, LF or ";"`);
  }
  return value;
}

function readFlag(key: 'secure' | 'httpOnly', value: unknown): boolean {
  if (value === undefined) return true;
  if (typeof value !== 'boolean') throw new TypeError(`serializeCookie: ${key} must be a boolean`);
  return value;
}

/** Browser rules (RFC 6265bis §4.1.3) checked up front so a cookie is never silently dropped. */
function checkPrefixRules(name: string, options: CookieOptions, secure: boolean): void {
  // Browsers match the prefixes case-insensitively (`__host-` is a `__Host-` cookie).
  const lower = name.toLowerCase();
  if (lower.startsWith('__host-')) {
    if (!secure || options.path !== '/' || options.domain !== undefined) {
      throw new TypeError('serializeCookie: a __Host- cookie requires Secure, Path=/ and no Domain');
    }
  } else if (lower.startsWith('__secure-') && !secure) {
    throw new TypeError('serializeCookie: a __Secure- cookie requires Secure');
  }
}

/**
 * Serializes one `Set-Cookie` value. Secure by default: `Secure`, `HttpOnly`
 * and `SameSite=Lax` unless turned off explicitly. The value is
 * percent-encoded with `encodeURIComponent`; the name must be an HTTP token
 * and attribute values may not contain CR, LF or `;`. Throws on
 * `SameSite=None` or `Partitioned` without `Secure` (`Partitioned` also needs
 * `SameSite=None` and `Path=/`), and on `__Host-`/`__Secure-` prefix violations. Attributes are emitted as `Path`, `Domain`, `Max-Age`,
 * `Expires`, `Secure`, `HttpOnly`, `SameSite`, `Partitioned`.
 */
export function serializeCookie(name: string, value: string, options: CookieOptions = {}): string {
  if (typeof name !== 'string' || !TOKEN.test(name)) {
    throw new TypeError('serializeCookie: name must be a valid HTTP token');
  }
  if (typeof value !== 'string') {
    throw new TypeError('serializeCookie: value must be a string');
  }

  const secure = readFlag('secure', options.secure);
  const httpOnly = readFlag('httpOnly', options.httpOnly);
  const sameSite = options.sameSite ?? 'Lax';
  if (sameSite !== false && !SAME_SITE.has(sameSite)) {
    throw new TypeError("serializeCookie: sameSite must be 'Strict', 'Lax', 'None' or false");
  }
  if (sameSite === 'None' && !secure) throw new TypeError('serializeCookie: SameSite=None requires Secure');
  if (options.partitioned === true) {
    // CHIPS: browsers drop a partitioned cookie that is not Secure, SameSite=None and Path=/.
    if (!secure) throw new TypeError('serializeCookie: Partitioned requires Secure');
    if (sameSite !== 'None') throw new TypeError("serializeCookie: Partitioned requires SameSite=None");
    if (options.path !== '/') throw new TypeError("serializeCookie: Partitioned requires Path=/");
  }
  checkPrefixRules(name, options, secure);

  let serialized = name + '=' + encodeURIComponent(value);

  if (options.path !== undefined) {
    serialized += '; Path=' + requireSafeAttribute('path', requireString('path', options.path));
  }
  if (options.domain !== undefined) {
    serialized += '; Domain=' + requireSafeAttribute('domain', requireString('domain', options.domain));
  }
  if (options.maxAge !== undefined) {
    if (typeof options.maxAge !== 'number' || !Number.isSafeInteger(options.maxAge)) {
      throw new TypeError('serializeCookie: maxAge must be a safe integer');
    }
    serialized += '; Max-Age=' + options.maxAge;
  }
  if (options.expires !== undefined) {
    if (!(options.expires instanceof Date) || Number.isNaN(options.expires.getTime())) {
      throw new TypeError('serializeCookie: expires must be a valid Date');
    }
    serialized += '; Expires=' + options.expires.toUTCString();
  }
  if (secure) serialized += '; Secure';
  if (httpOnly) serialized += '; HttpOnly';
  if (sameSite !== false) serialized += '; SameSite=' + sameSite;
  if (options.partitioned !== undefined) {
    if (typeof options.partitioned !== 'boolean') {
      throw new TypeError('serializeCookie: partitioned must be a boolean');
    }
    if (options.partitioned) serialized += '; Partitioned';
  }

  return serialized;
}
