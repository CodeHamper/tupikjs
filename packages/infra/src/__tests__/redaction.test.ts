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

describe('createRedactor key matching (security)', () => {
  it('masks IP keys whose value is an array and redacts other non-string IP values', () => {
    expect(createRedactor()({ 'x-forwarded-for': ['203.0.113.9', '198.51.100.7'], ip: { v4: '203.0.113.9' } })).toEqual({
      'x-forwarded-for': ['203.0.113.0', '198.51.100.0'],
      ip: '[redacted]',
    });
  });

  it('keeps a missing IP value, redacts non-string array items and honours maskIp: false', () => {
    expect(createRedactor()({ ip: null, 'x-real-ip': undefined, 'x-forwarded-for': ['203.0.113.9', 7, null] })).toEqual({
      ip: null,
      'x-real-ip': undefined,
      'x-forwarded-for': ['203.0.113.0', '[redacted]', '[redacted]'],
    });
    expect(createRedactor({ maskIp: false })({ 'X_Forwarded_For': ['203.0.113.9'] })).toEqual({ X_Forwarded_For: ['203.0.113.9'] });
  });

  it('masks IPv6 addresses that start or end with "::"', () => {
    expect(maskIp('::1')).toBe('0:0:0::');
    expect(maskIp('2001:db8::')).toBe('2001:db8:0::');
    expect(maskIp('1::2::3')).toBe('[redacted]');
  });

  it('matches the last segment of dotted keys', () => {
    expect(createRedactor()({ 'headers.authorization': 'Bearer x', 'http.request.header.x-forwarded-for': ['203.0.113.9'] })).toEqual({
      'headers.authorization': '[redacted]',
      'http.request.header.x-forwarded-for': ['203.0.113.0'],
    });
  });

  it('redacts common credential spellings (camelCase, snake_case, kebab-case)', () => {
    const input = { accessToken: 'a', refresh_token: 'r', apiKey: 'k', 'client-secret': 's', X_Api_Key: 'h', author: 'ana' };
    expect(createRedactor()(input)).toEqual({
      accessToken: '[redacted]',
      refresh_token: '[redacted]',
      apiKey: '[redacted]',
      'client-secret': '[redacted]',
      X_Api_Key: '[redacted]',
      author: 'ana',
    });
  });

  it('redacts keys that contain a credential word', () => {
    const input = { sessionId: 's', csrfValue: 'c', 'x-xsrf': 'x', webhookSignature: 'g', myPassword2: 'p', githubTokenRaw: 't', sessionCookieName: 'n', clientSecretHash: 'h', author: 'ana', authenticated: true };
    expect(createRedactor()(input)).toEqual({
      sessionId: '[redacted]',
      csrfValue: '[redacted]',
      'x-xsrf': '[redacted]',
      webhookSignature: '[redacted]',
      myPassword2: '[redacted]',
      githubTokenRaw: '[redacted]',
      sessionCookieName: '[redacted]',
      clientSecretHash: '[redacted]',
      author: 'ana',
      authenticated: true,
    });
  });

  it('keeps a "__proto__" key as data instead of turning it into the prototype', () => {
    const out = createRedactor()(JSON.parse('{"__proto__":{"password":"x","role":"admin"}}')) as Record<string, unknown>;
    expect(Object.getPrototypeOf(out)).toBe(Object.prototype);
    expect(Object.hasOwn(out, '__proto__')).toBe(true);
    expect(JSON.stringify(out)).toBe('{"__proto__":{"password":"[redacted]","role":"admin"}}');
  });
});

describe('whole-word credential names and URL passwords', () => {
  it('redacts pwd, pin, cvv and otp as words of a key, in any spelling', () => {
    const names = ['pwd', 'userPwd', 'user_pin', 'PIN', 'pinCode', 'cardCvv', 'cvv2', 'otp', 'otp_code', 'OTP-Value', 'OTPValue', 'otpSent', 'x.pwd'];
    const clean = createRedactor();
    for (const name of names) expect(clean({ [name]: 'v' })).toEqual({ [name]: '[redacted]' });
  });

  it('keeps keys that only contain those letters', () => {
    const names = ['shipping', 'pinned', 'spinner', 'opinion', 'pinterest', 'option', 'cvvs', 'pwdless', 'otpish'];
    const clean = createRedactor();
    for (const name of names) expect(clean({ [name]: 'v' })).toEqual({ [name]: 'v' });
  });

  it('masks the whole password when it holds an unescaped @, and reads long text in linear time', () => {
    const clean = createRedactor();
    expect(clean({ url: 'amqp://app:p@ss@broker/vhost?x=a@b' })).toEqual({ url: 'amqp://app:[redacted]@broker/vhost?x=a@b' });
    const long = 'a-'.repeat(200_000);
    const started = performance.now();
    expect(clean({ long })).toEqual({ long });
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  it('masks the password of scheme://user:password@host inside any string', () => {
    const clean = createRedactor();
    expect(clean({ url: 'postgres://app:s3cr3t-PW@db.internal:5432/main' })).toEqual({ url: 'postgres://app:[redacted]@db.internal:5432/main' });
    expect(clean({ list: ['redis://:tok-9f@cache:6379', 'https://api.example/x?y=a@b'] })).toEqual({
      list: ['redis://:[redacted]@cache:6379', 'https://api.example/x?y=a@b'],
    });
    expect(clean({ text: 'connect failed for mysql://root:hunter2@10.0.0.4 after 3 tries' })).toEqual({
      text: 'connect failed for mysql://root:[redacted]@10.0.0.4 after 3 tries',
    });
  });

  it('masks URL passwords in the messages and stacks of errors', () => {
    const error = new Error('cannot reach postgres://app:s3cr3t-PW@db/main');
    const clean = createRedactor({ errorDetail: 'stack' });
    const written = JSON.stringify(clean({ error }));
    expect(written).not.toContain('s3cr3t-PW');
    expect(written).toContain('postgres://app:[redacted]@db/main');
  });
});
