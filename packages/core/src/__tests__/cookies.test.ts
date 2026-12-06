import { describe, expect, it } from 'vitest';
import { parseCookies, serializeCookie } from '../cookies.js';

// Moved from @tupik/middleware with the functions (the middleware re-exports them).

const EXPIRES = new Date('2015-10-21T07:28:00.000Z');
/** Opts out of the secure defaults to test one attribute at a time. */
const PLAIN = { secure: false, httpOnly: false, sameSite: false } as const;

describe('parseCookies', () => {
  it('returns an empty record for a missing or empty header', () => {
    expect(parseCookies(null)).toEqual({});
    expect(parseCookies('')).toEqual({});
    expect(parseCookies('   ')).toEqual({});
  });

  it('parses pairs, trims whitespace and decodes percent-encoding per value', () => {
    expect(parseCookies('a=1; b=hello%20world')).toEqual({ a: '1', b: 'hello world' });
    expect(parseCookies(' name = s%C3%A3o%20paulo ')).toEqual({ name: 'são paulo' });
  });

  it('keeps the last value when a name repeats', () => {
    expect(parseCookies('a=1; a=2; b=3')).toEqual({ a: '2', b: '3' });
  });

  it('returns the raw value when percent-encoding is malformed', () => {
    expect(() => parseCookies('a=%E0%A4%A')).not.toThrow();
    expect(parseCookies('a=%E0%A4%A')).toEqual({ a: '%E0%A4%A' });
  });

  it('splits on the first equals sign so values may contain equals', () => {
    expect(parseCookies('token=abc==; padded = ==')).toEqual({ token: 'abc==', padded: '==' });
  });

  it('accepts an empty value and ignores empty or missing-pair segments', () => {
    expect(parseCookies('a=; ;; b')).toEqual({ a: '' });
  });

  it('never lets a __proto__ name mutate the returned prototype', () => {
    const parsed = parseCookies('__proto__=polluted; constructor=also; a=1');
    expect(Object.getPrototypeOf(parsed)).toBeNull();
    expect(Object.prototype.hasOwnProperty.call(parsed, '__proto__')).toBe(true);
    expect(parsed['__proto__']).toBe('polluted');
    expect(parsed.constructor).toBe('also');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('answers undefined for names inherited from Object.prototype', () => {
    const parsed = parseCookies('a=1');
    for (const name of ['constructor', 'toString', 'hasOwnProperty', '__proto__']) expect(parsed[name]).toBeUndefined();
  });
});

describe('serializeCookie', () => {
  it('emits Secure, HttpOnly and SameSite=Lax by default', () => {
    expect(serializeCookie('session', 'abc123')).toBe('session=abc123; Secure; HttpOnly; SameSite=Lax');
  });

  it('serializes the bare pair only when every default is turned off explicitly', () => {
    expect(serializeCookie('session', 'abc123', PLAIN)).toBe('session=abc123');
  });

  it('rejects SameSite=None without Secure', () => {
    expect(() => serializeCookie('a', 'b', { sameSite: 'None', secure: false })).toThrow(/SameSite=None requires Secure/);
  });

  it('enforces the __Host- and __Secure- prefix rules', () => {
    expect(serializeCookie('__Host-sid', 'x', { path: '/' })).toBe('__Host-sid=x; Path=/; Secure; HttpOnly; SameSite=Lax');
    expect(() => serializeCookie('__Host-sid', 'x')).toThrow(/__Host-.*Path=\//);
    expect(() => serializeCookie('__Host-sid', 'x', { path: '/app' })).toThrow(/__Host-/);
    expect(() => serializeCookie('__Host-sid', 'x', { path: '/', domain: 'example.com' })).toThrow(/Domain/);
    expect(() => serializeCookie('__Host-sid', 'x', { path: '/', secure: false })).toThrow(/Secure/);
    expect(serializeCookie('__Secure-id', 'x', { httpOnly: false })).toBe('__Secure-id=x; Secure; SameSite=Lax');
    expect(() => serializeCookie('__Secure-id', 'x', { secure: false })).toThrow(/__Secure-.*Secure/);
  });

  it('percent-encodes the value', () => {
    expect(serializeCookie('name', 'hello world; são', PLAIN)).toBe('name=hello%20world%3B%20s%C3%A3o');
  });

  it('emits every attribute in the documented order', () => {
    expect(
      serializeCookie('sid', 'abc', {
        path: '/',
        domain: 'example.com',
        maxAge: 60,
        expires: EXPIRES,
        secure: true,
        httpOnly: true,
        sameSite: 'None',
        partitioned: true,
      }),
    ).toBe(
      'sid=abc; Path=/; Domain=example.com; Max-Age=60; Expires=Wed, 21 Oct 2015 07:28:00 GMT; Secure; HttpOnly; SameSite=None; Partitioned',
    );
  });

  it('skips boolean attributes that are false and accepts Max-Age zero', () => {
    expect(
      serializeCookie('a', 'b', { ...PLAIN, partitioned: false, maxAge: 0 }),
    ).toBe('a=b; Max-Age=0');
    expect(serializeCookie('a', 'b', { ...PLAIN, maxAge: -1 })).toBe('a=b; Max-Age=-1');
  });

  it('supports each SameSite value', () => {
    expect(serializeCookie('a', 'b', { ...PLAIN, sameSite: 'Strict' })).toBe('a=b; SameSite=Strict');
    expect(serializeCookie('a', 'b', { ...PLAIN, sameSite: 'Lax' })).toBe('a=b; SameSite=Lax');
    expect(serializeCookie('a', 'b', { ...PLAIN, sameSite: 'None', secure: true })).toBe('a=b; Secure; SameSite=None');
  });

  it('rejects names that are not an HTTP token', () => {
    for (const name of ['', 'bad name', 'bad;name', 'bad\nname', 'bad\rname', 'sessão']) {
      expect(() => serializeCookie(name, 'x')).toThrow(TypeError);
    }
  });

  it('rejects CR, LF and semicolons in path and domain', () => {
    for (const path of ['/bad;path', '/bad\npath', '/bad\rpath']) {
      expect(() => serializeCookie('a', 'b', { path })).toThrow(TypeError);
    }
    for (const domain of ['bad;domain', 'bad\ndomain', 'bad\rdomain']) {
      expect(() => serializeCookie('a', 'b', { domain })).toThrow(TypeError);
    }
    expect(serializeCookie('a', 'b', { ...PLAIN, path: '/ok', domain: '.example.com' })).toBe('a=b; Path=/ok; Domain=.example.com');
  });

  it('rejects maxAge values that are not safe integers', () => {
    for (const maxAge of [Number.NaN, 1.5, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(() => serializeCookie('a', 'b', { maxAge })).toThrow(TypeError);
    }
  });

  it('rejects maxAge values beyond Number.MAX_SAFE_INTEGER and accepts the boundary', () => {
    for (const maxAge of [1e21, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => serializeCookie('a', 'b', { maxAge })).toThrow(TypeError);
    }
    expect(serializeCookie('a', 'b', { ...PLAIN, maxAge: Number.MAX_SAFE_INTEGER })).toBe(
      'a=b; Max-Age=9007199254740991',
    );
    expect(serializeCookie('a', 'b', { ...PLAIN, maxAge: 60 })).toBe('a=b; Max-Age=60');
  });

  it('rejects an invalid expires date', () => {
    expect(() => serializeCookie('a', 'b', { expires: new Date('nope') })).toThrow(TypeError);
  });

  it('rejects an unknown SameSite value at runtime', () => {
    // @ts-expect-error sameSite is a closed union at the type level.
    expect(() => serializeCookie('a', 'b', { sameSite: 'Sometimes' })).toThrow(TypeError);
  });

  it('rejects non-string names and values at runtime', () => {
    // @ts-expect-error name must be a string.
    expect(() => serializeCookie(undefined, 'b')).toThrow(TypeError);
    // @ts-expect-error value must be a string.
    expect(() => serializeCookie('a', undefined)).toThrow(TypeError);
  });
});

