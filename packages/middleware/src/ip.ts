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

function parseIpv6Groups(text: string): number[] | undefined {
  if (text === '') return [];
  const groups: number[] = [];
  const parts = text.split(':');
  for (const [index, part] of parts.entries()) {
    if (index === parts.length - 1 && part.includes('.')) {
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
  const left = parseIpv6Groups(halves[0] ?? '');
  const right = halves.length === 2 ? parseIpv6Groups(halves[1] ?? '') : [];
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

/** IPv4 → 4 bytes, IPv6 → 16 bytes; an IPv4-mapped IPv6 address becomes its IPv4. */
export function parseIp(text: string): Uint8Array | undefined {
  if (!text.includes(':')) return parseIpv4(text);
  const bytes = parseIpv6(text.replace(/%.*$/, ''));
  if (bytes === undefined) return undefined;
  return MAPPED_PREFIX.every((value, index) => bytes[index] === value) ? bytes.slice(12) : bytes;
}

/** `address:port`, as some proxies write it: an IPv4 with a port, or an IPv6 in brackets with an optional one. */
const WITH_PORT = /^(?:([\d.]+):\d{1,5}|\[([^\]]+)\](?::\d{1,5})?)$/;

/**
 * The IP address in one entry of a proxy header, or `undefined` when the entry is anything else (`unknown`, an obfuscated
 * name, a host name, free text). The port and the IPv6 zone (`%eth0`) are dropped, and an IPv4-mapped IPv6 address
 * becomes its IPv4, so one client does not get two rate limit keys.
 */
export function ipAddress(entry: string): string | undefined {
  const text = entry.trim();
  const match = WITH_PORT.exec(text);
  const address = match?.[1] ?? match?.[2] ?? text;
  const bytes = parseIp(address);
  if (bytes === undefined) return undefined;
  return bytes.length === 4 ? bytes.join('.') : address.replace(/%.*$/, '');
}
