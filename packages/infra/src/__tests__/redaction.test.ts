import { describe, expect, it } from 'vitest';
import { createRedactor, DEFAULT_REDACT_KEYS, IP_LOG_KEYS, maskIp } from '../redaction.js';

describe('createRedactor', () => {
  it('redacts default and extra keys at any depth without mutating the input', () => {
    const input = { user: { password: 'x', name: 'ana', cards: [{ CPF: '1' }] }, apiKey: 'k' };
    const clean = createRedactor({ redact: ['apiKey'] });
    expect(clean(input)).toEqual({ user: { password: '[redacted]', name: 'ana', cards: [{ CPF: '[redacted]' }] }, apiKey: '[redacted]' });
    expect(input.user.password).toBe('x');
  });

  it('masks IP keys unless maskIp is false', () => {
    expect(createRedactor()({ ip: '203.0.113.9', 'x-forwarded-for': '2001:db8:1:2::1' })).toEqual({
      ip: '203.0.113.0',
      'x-forwarded-for': '2001:db8:1::',
    });
    expect(createRedactor({ maskIp: false })({ ip: '203.0.113.9' })).toEqual({ ip: '203.0.113.9' });
  });

  it('writes errors per errorDetail, cuts cycles and deep values', () => {
    const error = new TypeError('boom');
    expect(createRedactor({ errorDetail: 'name' })({ error })).toEqual({ error: { name: 'TypeError' } });
    const cyclic: Record<string, unknown> = { a: 1 };
    cyclic['self'] = cyclic;
    expect(createRedactor()(cyclic)).toEqual({ a: 1, self: '[circular]' });
    let deep: Record<string, unknown> = { leaf: true };
    for (let level = 0; level < 10; level += 1) deep = { deep };
    expect(JSON.stringify(createRedactor()(deep))).toContain('[truncated]');
  });

  it('redacts, masks and bounds what a toJSON method returns', () => {
    const leaky = { toJSON: () => ({ password: 'x', ip: '203.0.113.9', nested: { token: 't' } }) };
    expect(createRedactor()({ leaky })).toEqual({ leaky: { password: '[redacted]', ip: '203.0.113.0', nested: { token: '[redacted]' } } });
    const loop: { toJSON: () => unknown } = { toJSON: () => loop };
    expect(createRedactor()({ loop })).toEqual({ loop: '[circular]' });
  });

  it('bounds a toJSON chain of new objects instead of overflowing the stack', () => {
    const endless = (): { toJSON: () => unknown } => ({ toJSON: () => endless() });
    let result: unknown;
    expect(() => {
      result = createRedactor()({ chain: endless() });
    }).not.toThrow();
    expect(JSON.stringify(result)).toContain('[truncated]');
  });

  it('passes primitives through and stringifies bigint', () => {
    const clean = createRedactor();
    expect(clean('text')).toBe('text');
    expect(clean(10n)).toBe('10');
    expect(clean(null)).toBe(null);
  });

  it('exposes the shared lists and maskIp', () => {
    expect(DEFAULT_REDACT_KEYS).toContain('authorization');
    expect(IP_LOG_KEYS).toContain('cf-connecting-ip');
    expect(maskIp('198.51.100.7, bad')).toBe('198.51.100.0, [redacted]');
  });
});
