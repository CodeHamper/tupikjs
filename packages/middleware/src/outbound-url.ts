import { inRange, type IpRange, parseIp, parseRange } from './ip.js';

export interface PublicHttpsUrlOptions {
  /**
   * Exact host names the URL may point at (no scheme, port, path or wildcard; an IPv6 address goes in
   * brackets). It narrows the check and never relaxes it: a listed `localhost` or private address is still refused, and an
   * empty list refuses every URL.
   */
  allowedHosts?: readonly string[];
}

function ranges(...entries: string[]): IpRange[] {
  return entries.map((entry) => parseRange(entry, 'isBlockedIpAddress'));
}

/** IPv4 is a block list: most of the space is public. */
const BLOCKED_IPV4 = /* @__PURE__ */ ranges(
  '0.0.0.0/8', // "this network"; 0.0.0.0 reaches the local host on Linux
  '10.0.0.0/8', // private
  '100.64.0.0/10', // carrier-grade NAT
  '127.0.0.0/8', // loopback
  '169.254.0.0/16', // link-local, cloud metadata
  '172.16.0.0/12', // private
  '192.0.0.0/24', // IETF protocol assignments
  '192.0.2.0/24', // documentation
  '192.88.99.0/24', // 6to4 relay, deprecated
  '192.168.0.0/16', // private
  '198.18.0.0/15', // benchmarking
  '198.51.100.0/24', // documentation
  '203.0.113.0/24', // documentation
  '224.0.0.0/3', // multicast, reserved and broadcast: 224.0.0.0 and above
);

/** IPv6 is an allow list: only this block is assigned as global unicast. */
const GLOBAL_IPV6 = /* @__PURE__ */ ranges('2000::/3');

/** The parts of `2000::/3` that are not public, or that carry an IPv4 the packet is delivered to. */
const BLOCKED_IPV6 = /* @__PURE__ */ ranges(
  '2001::/23', // IETF protocol assignments, Teredo (2001::/32) included
  '2001:db8::/32', // documentation
  '2002::/16', // 6to4
  '3fff::/20', // documentation
);

/** NAT64: the last 32 bits are the IPv4 the packet goes to. */
const NAT64 = /* @__PURE__ */ ranges('64:ff9b::/96');

function inAny(bytes: Uint8Array, list: readonly IpRange[]): boolean {
  return list.some((range) => inRange(bytes, range));
}

/**
 * `true` when `ip` is not an address an app should call on behalf of a client: loopback, private, link-local (cloud
 * metadata), carrier-grade NAT, documentation, multicast, reserved.
 *
 * IPv4: `0/8`, `10/8`, `100.64/10`, `127/8`, `169.254/16`, `172.16/12`, `192.0.0/24`, `192.0.2/24`, `192.88.99/24`,
 * `192.168/16`, `198.18/15`, `198.51.100/24`, `203.0.113/24` and `224.0.0.0` and above.
 *
 * IPv6: everything outside `2000::/3` (`::1`, `fc00::/7`, `fe80::/10`, `fec0::/10`, `ff00::/8`, `64:ff9b:1::/48`), and
 * inside it `2001::/23` (Teredo included), `2001:db8::/32`, `2002::/16` (6to4) and `3fff::/20`. Two forms are judged by
 * the IPv4 they carry: IPv4-mapped (`::ffff:127.0.0.1` in any spelling) and NAT64 (`64:ff9b::/96`).
 *
 * Takes a literal, with or without brackets, such as an address a DNS lookup returned. Anything that is not one (a
 * host name, an octet with a leading zero, which some parsers read as octal) is blocked: the check fails closed.
 */
export function isBlockedIpAddress(ip: string): boolean {
  if (typeof ip !== 'string') return true;
  if (ip.includes('.') && /(?:^|[.:])0\d+(?:\.|$)/.test(ip)) return true;
  const bytes = parseIp(ip.replace(/^\[(.*)\]$/, '$1'));
  if (bytes === undefined) return true;
  // parseIp already turned an IPv4-mapped address into its IPv4.
  const ipv4 = bytes.length === 4 ? bytes : inAny(bytes, NAT64) ? bytes.subarray(12) : undefined;
  if (ipv4 !== undefined) return inAny(ipv4, BLOCKED_IPV4);
  return !inAny(bytes, GLOBAL_IPV6) || inAny(bytes, BLOCKED_IPV6);
}

/** `localhost.` and `localhost` are the same name. */
function withoutRootDot(host: string): string {
  return host.replace(/\.+$/, '');
}

/** Allow-list entries go through the URL parser too, so case and international names compare equal. */
function allowedHost(entry: string): string {
  if (entry.includes(':') && parseIp(entry) !== undefined) {
    throw new TypeError(`allowedHosts takes an IPv6 address in brackets, like "[2606:4700::1]", got ${JSON.stringify(entry)}`);
  }
  let url: URL | undefined;
  try {
    url = new URL(`https://${entry}/`);
  } catch {
    // Reported below.
  }
  const host = withoutRootDot(url?.hostname ?? '');
  if (host === '' || /[/?#@\\\s*]/.test(entry) || /:\d*$/.test(entry.replace(/^\[.*\]/, ''))) {
    throw new TypeError(`allowedHosts takes host names only, got ${JSON.stringify(entry)}`);
  }
  return host;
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
  if (host === '') return 'the URL has no host'; // https://./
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
