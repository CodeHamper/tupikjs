import { describe, expect, it } from 'vitest';
import { assertPublicHttpsUrl, isBlockedIpAddress, isPublicHttpsUrl } from '../index.js';

describe('isBlockedIpAddress', () => {
  // [range, first address, last address, address just before, address just after]; undefined where the neighbour is blocked too.
  it.each([
    ['0.0.0.0/8', '0.0.0.0', '0.255.255.255', undefined, '1.0.0.0'],
    ['10.0.0.0/8', '10.0.0.0', '10.255.255.255', '9.255.255.255', '11.0.0.0'],
    ['100.64.0.0/10', '100.64.0.0', '100.127.255.255', '100.63.255.255', '100.128.0.0'],
    ['127.0.0.0/8', '127.0.0.0', '127.255.255.255', '126.255.255.255', '128.0.0.0'],
    ['169.254.0.0/16', '169.254.0.0', '169.254.255.255', '169.253.255.255', '169.255.0.0'],
    ['172.16.0.0/12', '172.16.0.0', '172.31.255.255', '172.15.255.255', '172.32.0.0'],
    ['192.0.0.0/24', '192.0.0.0', '192.0.0.255', '191.255.255.255', '192.0.1.0'],
    ['192.0.2.0/24', '192.0.2.0', '192.0.2.255', '192.0.1.255', '192.0.3.0'],
    ['192.88.99.0/24', '192.88.99.0', '192.88.99.255', '192.88.98.255', '192.88.100.0'],
    ['192.168.0.0/16', '192.168.0.0', '192.168.255.255', '192.167.255.255', '192.169.0.0'],
    ['198.18.0.0/15', '198.18.0.0', '198.19.255.255', '198.17.255.255', '198.20.0.0'],
    ['198.51.100.0/24', '198.51.100.0', '198.51.100.255', '198.51.99.255', '198.51.101.0'],
    ['203.0.113.0/24', '203.0.113.0', '203.0.113.255', '203.0.112.255', '203.0.114.0'],
    ['224.0.0.0 and above', '224.0.0.0', '255.255.255.255', '223.255.255.255', undefined],
    ['IPv6 below 2000::/3', '::', '1fff:ffff:ffff:ffff:ffff:ffff:ffff:ffff', undefined, '2000::'],
    ['2001::/23', '2001::', '2001:1ff:ffff:ffff:ffff:ffff:ffff:ffff', '2000:ffff:ffff:ffff:ffff:ffff:ffff:ffff', '2001:200::'],
    ['2001:db8::/32', '2001:db8::', '2001:db8:ffff:ffff:ffff:ffff:ffff:ffff', '2001:db7:ffff:ffff:ffff:ffff:ffff:ffff', '2001:db9::'],
    ['2002::/16', '2002::', '2002:ffff:ffff:ffff:ffff:ffff:ffff:ffff', '2001:ffff:ffff:ffff:ffff:ffff:ffff:ffff', '2003::'],
    ['3fff::/20', '3fff::', '3fff:fff:ffff:ffff:ffff:ffff:ffff:ffff', '3ffe:ffff:ffff:ffff:ffff:ffff:ffff:ffff', '3fff:1000::'],
    ['IPv6 above 2000::/3', '4000::', 'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff', '3fff:ffff:ffff:ffff:ffff:ffff:ffff:ffff', undefined],
  ])('blocks %s from its first to its last address, and nothing around it', (_range, first, last, before, after) => {
    expect(isBlockedIpAddress(first)).toBe(true);
    expect(isBlockedIpAddress(last)).toBe(true);
    if (before !== undefined) expect(isBlockedIpAddress(before)).toBe(false);
    if (after !== undefined) expect(isBlockedIpAddress(after)).toBe(false);
  });

  it.each(['::', '::1', '0:0:0:0:0:0:0:1', '[::1]', 'fe80::1%eth0', '169.254.169.254'])('blocks %s', (ip) => {
    expect(isBlockedIpAddress(ip)).toBe(true);
  });

  it.each([
    ['local NAT64, 64:ff9b:1::/48', '64:ff9b:1::a9fe:a9fe'],
    ['local NAT64 with a public IPv4', '64:ff9b:1::808:808'],
    ['next to the NAT64 prefix', '64:ff9b::1:808:808'],
    ['IPv4-translated, ::ffff:0:0:0/96', '::ffff:0:127.0.0.1'],
    ['IPv4-translated with a public IPv4', '::ffff:0:8.8.8.8'],
    ['IPv4-compatible with a public IPv4', '::8.8.8.8'],
    ['6to4 of 127.0.0.1', '2002:7f00:1::'],
    ['6to4 of 169.254.169.254', '2002:a9fe:a9fe::1'],
    ['Teredo', '2001:0:7f00:1::'],
    ['discard-only, 100::/64', '100::1'],
    ['segment routing, 5f00::/16', '5f00::1'],
    ['unique local, fc00::/7', 'fc00::1'],
    ['unique local, fd00::/8', 'fd00::1'],
    ['link-local, fe80::/10', 'febf::1'],
    ['site-local, fec0::/10', 'fec0::1'],
    ['multicast, ff00::/8', 'ff02::1'],
  ])('blocks IPv6 outside public global unicast: %s', (_name, ip) => {
    expect(isBlockedIpAddress(ip)).toBe(true);
  });

  it.each(['1.1.1.1', '8.8.8.8', '192.30.252.153', '2001:4860:4860::8888', '2a00:1450:4001::1', '2606:4700:4700::1111', '[2606:4700:4700::1111]', '2606:4700:4700::0012'])('lets %s through', (ip) => {
    expect(isBlockedIpAddress(ip)).toBe(false);
  });

  it.each([
    ['::ffff:127.0.0.1', true],
    ['::ffff:7f00:1', true],
    ['::FFFF:7F00:0001', true],
    ['0:0:0:0:0:ffff:7f00:1', true],
    ['0:0:0:0:0:ffff:127.0.0.1', true],
    ['::ffff:a9fe:a9fe', true],
    ['::ffff:10.1.2.3', true],
    ['::ffff:8.8.8.8', false],
    ['::ffff:808:808', false],
    ['::ffff:192.0.2.1', true],
    ['::ffff:192.30.252.153', false],
    ['64:ff9b::a9fe:a9fe', true],
    ['64:ff9b::7f00:1', true],
    ['64:ff9b::198.51.100.1', true],
    ['64:ff9b::192.30.252.153', false],
    ['64:ff9b::808:808', false],
  ])('judges %s by the IPv4 inside (blocked: %s)', (ip, blocked) => {
    expect(isBlockedIpAddress(ip)).toBe(blocked);
  });

  it.each(['', 'example.com', '1.2.3', '1.2.3.4.5', '256.1.1.1', '012.1.1.1', '8.8.8.010', '1::2::3', '8.8.8.8:443', '2130706433', '38.6.71.0::', '2606:4700:8.8.8.8::', '2606:4700:8.8.8.8::1'])(
    'fails closed on %j, which is not an IP literal',
    (text) => {
      expect(isBlockedIpAddress(text)).toBe(true);
    },
  );

  it.each(['2606:4700::8.8.8.8', '2606:4700:0:0:0:0:8.8.8.8'])('reads the IPv4 at the end of %s', (ip) => {
    expect(isBlockedIpAddress(ip)).toBe(false);
  });

  it('fails closed on a value that is not a string', () => {
    // @ts-expect-error a lookup without an answer, in JavaScript
    expect(isBlockedIpAddress(undefined)).toBe(true);
  });
});

describe('assertPublicHttpsUrl / isPublicHttpsUrl', () => {
  function refused(input: string | URL, reason: RegExp): void {
    expect(isPublicHttpsUrl(input)).toBe(false);
    expect(() => assertPublicHttpsUrl(input)).toThrow(TypeError);
    expect(() => assertPublicHttpsUrl(input)).toThrow(reason);
  }

  it.each([
    'https://example.com/path',
    'https://example.com:8443/hook?x=1#y',
    'https://1.1.1.1/',
    'https://192.30.252.153/',
    'https://[2606:4700:4700::1111]/',
    'https://[2001:4860:4860::8888]/',
    'https://[::ffff:808:808]/',
    'https://[64:ff9b::808:808]/',
    'https://localhost.example.com/',
    'https://notlocalhost/',
    'https://10.example.com/',
  ])('accepts %s and returns it parsed', (input) => {
    expect(isPublicHttpsUrl(input)).toBe(true);
    expect(assertPublicHttpsUrl(input).href).toBe(input);
  });

  it('takes a URL object and returns a copy', () => {
    const input = new URL('https://example.com/a');
    const checked = assertPublicHttpsUrl(input);
    input.hostname = 'localhost';
    expect(checked.href).toBe('https://example.com/a');
    refused(input, /local machine/);
  });

  it.each(['http://example.com/', 'ftp://example.com/', 'file:///etc/passwd', 'data:text/plain,x', 'javascript:alert(1)', 'wss://example.com/'])(
    'refuses the scheme of %s',
    (input) => refused(input, /only https:/),
  );

  it.each(['', 'example.com', '/path', '//example.com/', 'https://', 'https://[fe80::1%25eth0]/'])('refuses %j, not a valid URL', (input) =>
    refused(input, /not a valid absolute URL/),
  );

  it.each(['https://user@example.com/', 'https://user:pass@example.com/', 'https://:pass@example.com/', 'https://example.com@127.0.0.1/'])(
    'refuses the user name or password of %s',
    (input) => refused(input, /user name or password/),
  );

  it.each(['https://localhost/', 'https://LOCALHOST:8443/', 'https://localhost./', 'https://localhost../', 'https://api.localhost/', 'https://api.localhost./'])(
    'refuses %s',
    (input) => refused(input, /local machine/),
  );

  it.each([
    ['decimal', 'https://2130706433/'],
    ['hexadecimal', 'https://0x7f000001/'],
    ['octal', 'https://0177.0.0.1/'],
    ['short', 'https://127.1/'],
    ['full-width digits', 'https://１２７.0.0.1/'],
    ['a root dot', 'https://127.0.0.1./'],
  ])('refuses 127.0.0.1 written as %s', (_name, input) => {
    expect(new URL(input).hostname).toBe('127.0.0.1');
    refused(input, /private, local or reserved/);
  });

  it.each(['https://[::ffff:127.0.0.1]/', 'https://[0:0:0:0:0:ffff:7f00:1]/', 'https://[::ffff:7f00:1]/'])(
    'refuses the IPv4-mapped %s, which the parser writes in hexadecimal',
    (input) => {
      expect(new URL(input).hostname).toBe('[::ffff:7f00:1]');
      refused(input, /private, local or reserved/);
    },
  );

  it.each(['https://169.254.169.254/latest/meta-data/', 'https://10.0.0.5:8443/', 'https://0/', 'https://[::1]/', 'https://[::]/', 'https://[fd00::1]/', 'https://[fe80::1]/'])(
    'refuses %s',
    (input) => refused(input, /private, local or reserved/),
  );

  it.each([
    'https://192.0.0.1/',
    'https://203.0.113.1/',
    'https://[64:ff9b:1::a9fe:a9fe]/',
    'https://[64:ff9b::7f00:1]/',
    'https://[::ffff:0:127.0.0.1]/',
    'https://[2002:7f00:1::]/',
    'https://[2002:a9fe:a9fe::1]:8443/',
    'https://[2001:0:7f00:1::]/',
    'https://[fec0::1]/',
  ])('refuses the reserved or IPv4-carrying %s', (input) => refused(input, /private, local or reserved/));

  it.each(['https://./', 'https://../', 'https://%2e/', 'https://.:8443/'])('refuses %s, which has no host', (input) => refused(input, /no host/));

  it('does not repeat the URL in the message: it may carry credentials', () => {
    expect(() => assertPublicHttpsUrl('https://user:hunter2@example.com/')).toThrow(/^(?!.*hunter2).*$/);
  });

  it('allowedHosts narrows the check: exact names, compared as the URL parser writes them', () => {
    const options = { allowedHosts: ['Hooks.Example.com', 'bücher.example'] };
    expect(isPublicHttpsUrl('https://hooks.example.com/x', options)).toBe(true);
    expect(isPublicHttpsUrl('https://hooks.example.com./x', options)).toBe(true);
    expect(isPublicHttpsUrl('https://xn--bcher-kva.example/', options)).toBe(true);
    expect(() => assertPublicHttpsUrl('https://evil.hooks.example.com/', options)).toThrow(/not in allowedHosts/);
    expect(isPublicHttpsUrl('https://example.com/', { allowedHosts: [] })).toBe(false);
  });

  it('allowedHosts never lets a local or private host through', () => {
    expect(isPublicHttpsUrl('https://localhost/', { allowedHosts: ['localhost'] })).toBe(false);
    expect(isPublicHttpsUrl('https://10.0.0.1/', { allowedHosts: ['10.0.0.1'] })).toBe(false);
    expect(isPublicHttpsUrl('https://[::1]/', { allowedHosts: ['[::1]'] })).toBe(false);
  });

  it('allowedHosts takes an IPv6 address in brackets, in any spelling', () => {
    const options = { allowedHosts: ['[2606:4700:0::1]'] };
    expect(isPublicHttpsUrl('https://[2606:4700::1]/', options)).toBe(true);
    expect(isPublicHttpsUrl('https://[2606:4700::2]/', options)).toBe(false);
  });

  it.each(['2606:4700::1', '::1', '1:2:3:4:5:6:7:8'])('asks for brackets around the allowedHosts entry %j', (entry) => {
    expect(() => isPublicHttpsUrl('https://example.com/', { allowedHosts: [entry] })).toThrow(/IPv6 address in brackets/);
  });

  it.each(['', '.', '*.example.com', 'https://example.com', 'example.com:443', 'example.com/path', 'user@example.com', 'a b'])(
    'throws on the allowedHosts entry %j instead of ignoring it',
    (entry) => {
      expect(() => isPublicHttpsUrl('https://example.com/', { allowedHosts: [entry] })).toThrow(/host names only/);
    },
  );
});
