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
    ['192.0.0.0/8', '192.0.0.0', '192.255.255.255', '191.255.255.255', '193.0.0.0'],
    ['192.168.0.0/16', '192.168.0.0', '192.168.255.255', undefined, undefined],
    ['198.18.0.0/15', '198.18.0.0', '198.19.255.255', '198.17.255.255', '198.20.0.0'],
    ['224.0.0.0 and above', '224.0.0.0', '255.255.255.255', '223.255.255.255', undefined],
    ['fc00::/7', 'fc00::', 'fdff:ffff:ffff:ffff:ffff:ffff:ffff:ffff', 'fbff:ffff::', 'fe00::'],
    ['fe80::/10', 'fe80::', 'febf:ffff:ffff:ffff:ffff:ffff:ffff:ffff', 'fe7f:ffff::', 'fec0::'],
    ['ff00::/8', 'ff00::', 'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff', 'feff:ffff::', undefined],
  ])('blocks %s from its first to its last address, and nothing around it', (_range, first, last, before, after) => {
    expect(isBlockedIpAddress(first)).toBe(true);
    expect(isBlockedIpAddress(last)).toBe(true);
    if (before !== undefined) expect(isBlockedIpAddress(before)).toBe(false);
    if (after !== undefined) expect(isBlockedIpAddress(after)).toBe(false);
  });

  it.each(['::', '::1', '0:0:0:0:0:0:0:1', '[::1]', 'fe80::1%eth0', '169.254.169.254'])('blocks %s', (ip) => {
    expect(isBlockedIpAddress(ip)).toBe(true);
  });

  it.each(['1.1.1.1', '8.8.8.8', '2606:4700:4700::1111', '[2606:4700:4700::1111]', '2606:4700:4700::0012'])('lets %s through', (ip) => {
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
    ['::127.0.0.1', true],
    ['64:ff9b::a9fe:a9fe', true],
    ['64:ff9b::808:808', false],
  ])('judges %s by the IPv4 inside (blocked: %s)', (ip, blocked) => {
    expect(isBlockedIpAddress(ip)).toBe(blocked);
  });

  it.each(['', 'example.com', '1.2.3', '1.2.3.4.5', '256.1.1.1', '012.1.1.1', '8.8.8.010', '1::2::3', '8.8.8.8:443', '2130706433'])(
    'fails closed on %j, which is not an IP literal',
    (text) => {
      expect(isBlockedIpAddress(text)).toBe(true);
    },
  );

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
    'https://[2606:4700:4700::1111]/',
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

  it.each(['', '*.example.com', 'https://example.com', 'example.com:443', 'example.com/path', 'user@example.com', 'a b'])(
    'throws on the allowedHosts entry %j instead of ignoring it',
    (entry) => {
      expect(() => isPublicHttpsUrl('https://example.com/', { allowedHosts: [entry] })).toThrow(/host names only/);
    },
  );
});
