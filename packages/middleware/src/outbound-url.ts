import { parseIp } from './ip.js';

export interface PublicHttpsUrlOptions {
  /**
   * Exact host names the URL may point at (no scheme, port, path or wildcard). It narrows the check and never relaxes
   * it: a listed `localhost` or private address is still refused, and an empty list refuses every URL.
   */
  allowedHosts?: readonly string[];
}

/** Blocked IPv4 ranges as `[a, b, prefix]`, the first two octets being enough for every prefix used here. */
const BLOCKED_IPV4: readonly (readonly [number, number, number])[] = [
  [0, 0, 8], // "this network"; 0.0.0.0 reaches the local host on Linux
  [10, 0, 8], // private
  [100, 64, 10], // carrier-grade NAT
  [127, 0, 8], // loopback
  [169, 254, 16], // link-local, cloud metadata
  [172, 16, 12], // private
  [192, 0, 8], // private (192.168/16) and special-purpose ranges; the whole /8 is refused
  [198, 18, 15], // benchmarking
  [224, 0, 3], // multicast, reserved and broadcast: 224.0.0.0 and above
];

function blockedIpv4(bytes: Uint8Array): boolean {
  const head = ((bytes[0] ?? 0) << 8) | (bytes[1] ?? 0);
  return BLOCKED_IPV4.some(([a, b, prefix]) => head >> (16 - prefix) === ((a << 8) | b) >> (16 - prefix));
}

/** The 96 bits before an embedded IPv4: IPv4-compatible (`::/96`, which holds `::` and `::1`) and NAT64 (`64:ff9b::/96`). */
const EMBEDDED_IPV4: readonly (readonly number[])[] = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0x64, 0xff, 0x9b, 0, 0, 0, 0, 0, 0, 0, 0],
];

function blockedIpv6(bytes: Uint8Array): boolean {
  const first = bytes[0] ?? 0;
  const second = bytes[1] ?? 0;
  if ((first & 0xfe) === 0xfc) return true; // fc00::/7, unique local
  if (first === 0xfe && (second & 0xc0) === 0x80) return true; // fe80::/10, link-local
  if (first === 0xff) return true; // ff00::/8, multicast
  return EMBEDDED_IPV4.some((prefix) => prefix.every((value, index) => bytes[index] === value)) && blockedIpv4(bytes.subarray(12));
}

/**
 * `true` when `ip` is not an address an app should call on behalf of a client: loopback, private, link-local (cloud
 * metadata), carrier-grade NAT, multicast, reserved. IPv4: `0/8`, `10/8`, `100.64/10`, `127/8`, `169.254/16`,
 * `172.16/12`, `192/8` (the whole block, so a few public addresses too), `198.18/15` and `224.0.0.0` and above. IPv6:
 * `::`, `::1`, `fc00::/7`, `fe80::/10`, `ff00::/8`, and an address that carries an IPv4 (`::ffff:127.0.0.1` in any
 * spelling, `::/96`, NAT64 `64:ff9b::/96`) is judged by that IPv4.
 *
 * Takes a literal, with or without brackets, such as an address a DNS lookup returned. Anything that is not one (a
 * host name, an octet with a leading zero, which some parsers read as octal) is blocked: the check fails closed.
 */
export function isBlockedIpAddress(ip: string): boolean {
  if (typeof ip !== 'string') return true;
  if (ip.includes('.') && /(?:^|[.:])0\d+(?:\.|$)/.test(ip)) return true;
  const bytes = parseIp(ip.replace(/^\[(.*)\]$/, '$1'));
  if (bytes === undefined) return true;
  return bytes.length === 4 ? blockedIpv4(bytes) : blockedIpv6(bytes);
}

/** `localhost.` and `localhost` are the same name. */
function withoutRootDot(host: string): string {
  return host.replace(/\.+$/, '');
}

/** Allow-list entries go through the URL parser too, so case and international names compare equal. */
function allowedHost(entry: string): string {
  let url: URL | undefined;
  try {
    url = new URL(`https://${entry}/`);
  } catch {
    // Reported below.
  }
  if (url === undefined || /[/?#@\\\s*]/.test(entry) || /:\d*$/.test(entry.replace(/^\[.*\]/, ''))) {
    throw new TypeError(`allowedHosts takes host names only, got ${JSON.stringify(entry)}`);
  }
  return withoutRootDot(url.hostname);
}

/** The parsed URL, or the reason to refuse it. The reason never repeats the URL: it may carry credentials. */
function inspect(input: string | URL, options: PublicHttpsUrlOptions): URL | string {
  const allowed = options.allowedHosts?.map(allowedHost);
  let url: URL;
  try {
    // A copy: changing the caller's URL object later does not change the one that was checked.
    url = new URL(String(input));
  } catch {
    return 'not a valid absolute URL';
  }
  if (url.protocol !== 'https:') return 'only https: URLs are accepted';
  if (url.username !== '' || url.password !== '') return 'a user name or password in the URL is not accepted';
  // The WHATWG parser already turned 2130706433, 0x7f000001, 0177.0.0.1 and 127.1 into 127.0.0.1.
  const host = withoutRootDot(url.hostname);
  if (host === 'localhost' || host.endsWith('.localhost')) return 'the host is the local machine';
  if ((host.startsWith('[') || /^[\d.]+$/.test(host)) && isBlockedIpAddress(host)) {
    return 'the host is a private, local or reserved address';
  }
  if (allowed !== undefined && !allowed.includes(host)) return 'the host is not in allowedHosts';
  return url;
}

/**
 * Checks a URL the client chose (webhook, import, proxy) before the server calls it, against SSRF: `https:` only, no
 * user name or password, no `localhost` or `*.localhost`, no IP literal that `isBlockedIpAddress` refuses. Any port is
 * accepted. Returns the parsed URL to pass to `fetch`; throws `TypeError` when refused.
 *
 * It reads the text of the URL and does no DNS lookup, so on its own it does **not** cover:
 * - a public name that resolves to a private address, always or only at the second lookup (DNS rebinding), and internal
 *   names such as `metadata.google.internal`. Use `allowedHosts`, or resolve the name, check every address with
 *   `isBlockedIpAddress` and connect to the address you checked;
 * - redirects: a public host can answer `302` to an internal one. Call `fetch` with `redirect: 'manual'` and pass each
 *   `location` through this function before following it.
 *
 * @example
 * const target = assertPublicHttpsUrl(ctx.body.webhook);
 * const response = await fetch(target, { redirect: 'manual' });
 */
export function assertPublicHttpsUrl(input: string | URL, options: PublicHttpsUrlOptions = {}): URL {
  const result = inspect(input, options);
  if (typeof result === 'string') throw new TypeError(`assertPublicHttpsUrl: ${result}`);
  return result;
}

/** `assertPublicHttpsUrl` as a boolean, with the same limits: no DNS lookup, no redirect check. */
export function isPublicHttpsUrl(input: string | URL, options: PublicHttpsUrlOptions = {}): boolean {
  return typeof inspect(input, options) !== 'string';
}
