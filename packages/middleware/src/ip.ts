function parseIpv4(text: string): Uint8Array | undefined {
  const parts = text.split('.');
  if (parts.length !== 4) return undefined;
  const out = new Uint8Array(4);
  for (const [index, part] of parts.entries()) {
    if (!/^\d{1,3}$/.test(part) || Number(part) > 255) return undefined;
    out[index] = Number(part);
  }
  return out;
}

/** The groups on one side of `::`. Only the end of the whole address (`last`) may be an IPv4: `::1.2.3.4`, not `1.2.3.4::`. */
function parseIpv6Groups(text: string, last: boolean): number[] | undefined {
  if (text === '') return [];
  const groups: number[] = [];
  const parts = text.split(':');
  for (const [index, part] of parts.entries()) {
    if (last && index === parts.length - 1 && part.includes('.')) {
      const v4 = parseIpv4(part);
      if (v4 === undefined) return undefined;
      groups.push(((v4[0] ?? 0) << 8) | (v4[1] ?? 0), ((v4[2] ?? 0) << 8) | (v4[3] ?? 0));
    } else if (/^[0-9a-f]{1,4}$/i.test(part)) {
      groups.push(parseInt(part, 16));
    } else {
      return undefined;
    }
  }
  return groups;
}

function parseIpv6(text: string): Uint8Array | undefined {
  const halves = text.split('::');
  if (halves.length > 2) return undefined;
  const left = parseIpv6Groups(halves[0] ?? '', halves.length === 1);
  const right = halves.length === 2 ? parseIpv6Groups(halves[1] ?? '', true) : [];
  if (left === undefined || right === undefined) return undefined;
  const missing = 8 - left.length - right.length;
  if (halves.length === 2 ? missing < 1 : missing !== 0) return undefined;
  const groups = [...left, ...Array<number>(missing).fill(0), ...right];
  const out = new Uint8Array(16);
  for (const [index, group] of groups.entries()) {
    out[index * 2] = group >> 8;
    out[index * 2 + 1] = group & 0xff;
  }
  return out;
}

const MAPPED_PREFIX = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xff, 0xff];

/** IPv4 → 4 bytes, IPv6 → 16 bytes; an IPv4-mapped IPv6 address becomes its IPv4. A zone is everything from the first `%` to the end, including line breaks. */
export function parseIp(text: string): Uint8Array | undefined {
  if (!text.includes(':')) return parseIpv4(text);
  const zone = text.indexOf('%');
  const bytes = parseIpv6(zone === -1 ? text : text.slice(0, zone));
  if (bytes === undefined) return undefined;
  return MAPPED_PREFIX.every((value, index) => bytes[index] === value) ? bytes.slice(12) : bytes;
}

export interface IpRange {
  readonly bytes: Uint8Array;
  readonly prefix: number;
}

/** An address or a CIDR range (`10.0.0.0/8`, `2001:db8::/32`, `::1`). Throws `TypeError`, starting with `label`, for anything else. */
export function parseRange(entry: string, label: string): IpRange {
  const [address = '', prefixText, extra] = entry.trim().split('/');
  const bytes = parseIp(address);
  const max = bytes === undefined ? 0 : bytes.length * 8;
  const prefix = prefixText === undefined ? max : /^\d{1,3}$/.test(prefixText) ? Number(prefixText) : -1;
  if (bytes === undefined || extra !== undefined || prefix < 0 || prefix > max) {
    throw new TypeError(`${label}: invalid address or CIDR range ${JSON.stringify(entry)}`);
  }
  return { bytes, prefix };
}

/** Whether an address from `parseIp` is in the range. An IPv4 is never in an IPv6 range, nor the reverse. */
export function inRange(ip: Uint8Array, range: IpRange): boolean {
  if (ip.length !== range.bytes.length) return false;
  const full = range.prefix >> 3;
  for (let index = 0; index < full; index += 1) if (ip[index] !== range.bytes[index]) return false;
  const rest = range.prefix & 7;
  if (rest === 0) return true;
  const mask = (0xff << (8 - rest)) & 0xff;
  return ((ip[full] ?? 0) & mask) === ((range.bytes[full] ?? 0) & mask);
}

/** `address:port`, as some proxies write it: an IPv4 with a port, or an IPv6 in brackets with an optional one. */
const WITH_PORT = /^(?:([\d.]+):\d{1,5}|\[([^\]]+)\](?::\d{1,5})?)$/;

/**
 * The IP address in one entry of a proxy header, or `undefined` when the entry is anything else (`unknown`, an obfuscated
 * name, a host name, free text). The port and the IPv6 zone (`%eth0`, or everything from the first `%` to the end, even
 * across line breaks) are dropped, and an IPv4-mapped IPv6 address becomes its IPv4, so one client does not get two rate
 * limit keys.
 */
export function ipAddress(entry: string): string | undefined {
  const text = entry.trim();
  const match = WITH_PORT.exec(text);
  const address = match?.[1] ?? match?.[2] ?? text;
  const bytes = parseIp(address);
  if (bytes === undefined) return undefined;
  if (bytes.length === 4) return bytes.join('.');
  const zone = address.indexOf('%');
  return zone === -1 ? address : address.slice(0, zone);
}
