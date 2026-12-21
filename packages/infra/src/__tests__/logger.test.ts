import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_REDACT_KEYS, MAX_LOG_DEPTH, createLogger, maskIp, type LogRecord } from '../logger.js';

function capture(): { lines: string[]; records: () => LogRecord[]; sink: (line: string) => void } {
  const lines: string[] = [];
  return {
    lines,
    records: () => lines.map((line) => JSON.parse(line) as LogRecord),
    sink: (line) => {
      lines.push(line);
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createLogger', () => {
  it('writes one JSON object per call with level, time and msg', () => {
    const out = capture();
    const log = createLogger({ sink: out.sink, now: () => 42 });
    log.info('hello');
    log.warn('careful', { attempt: 2 });
    expect(out.lines).toHaveLength(2);
    expect(out.lines[0]).toBe('{"level":"info","time":42,"msg":"hello"}');
    expect(out.records()[1]).toEqual({ level: 'warn', time: 42, msg: 'careful', attempt: 2 });
  });

  it('defaults to level info and filters below the threshold', () => {
    const out = capture();
    const log = createLogger({ sink: out.sink });
    log.debug('hidden');
    log.info('shown');
    log.error('shown too');
    expect(out.records().map((record) => record.level)).toEqual(['info', 'error']);
  });

  it('respects every threshold', () => {
    const levels = ['debug', 'info', 'warn', 'error'] as const;
    for (const [index, threshold] of levels.entries()) {
      const out = capture();
      const log = createLogger({ level: threshold, sink: out.sink });
      for (const level of levels) log[level](level);
      expect(out.records().map((record) => record.msg)).toEqual(levels.slice(index));
    }
  });

  it('rejects an unknown level at creation', () => {
    // Runtime guard for untyped callers (e.g. a level read from an env var).
    expect(() => createLogger({ level: 'verbose' as 'info' })).toThrow(RangeError);
  });

  it('merges base, then child bindings, then per-call fields (per-call wins)', () => {
    const out = capture();
    const log = createLogger({ sink: out.sink, now: () => 1, base: { service: 'api', env: 'prod', who: 'base' } });
    const child = log.child({ requestId: 'r1', who: 'child' });
    const grandchild = child.child({ who: 'grandchild', span: 's1' });
    child.info('a');
    child.info('b', { who: 'call' });
    grandchild.info('c');
    log.info('d');
    expect(out.records()).toEqual([
      { level: 'info', time: 1, msg: 'a', service: 'api', env: 'prod', who: 'child', requestId: 'r1' },
      { level: 'info', time: 1, msg: 'b', service: 'api', env: 'prod', who: 'call', requestId: 'r1' },
      { level: 'info', time: 1, msg: 'c', service: 'api', env: 'prod', who: 'grandchild', requestId: 'r1', span: 's1' },
      { level: 'info', time: 1, msg: 'd', service: 'api', env: 'prod', who: 'base' },
    ]);
  });

  it('never lets fields override level, time or msg', () => {
    const out = capture();
    const log = createLogger({ sink: out.sink, now: () => 7, base: { level: 'x' } });
    log.child({ time: 0 }).error('real', { msg: 'fake', level: 'debug' });
    expect(out.records()[0]).toEqual({ level: 'error', time: 7, msg: 'real' });
  });

  it('child keeps the parent threshold', () => {
    const out = capture();
    const log = createLogger({ sink: out.sink, level: 'warn' }).child({ a: 1 });
    log.info('hidden');
    log.warn('shown');
    expect(out.records().map((record) => record.msg)).toEqual(['shown']);
  });

  it('redacts top-level, nested and array keys (case-insensitive), from every source', () => {
    const out = capture();
    const log = createLogger({
      sink: out.sink,
      now: () => 0,
      redact: ['password', 'authorization'],
      base: { password: 'base-secret' },
    });
    log.child({ headers: { Authorization: 'Bearer x', accept: 'json' } }).info('login', {
      user: { name: 'ana', password: 'p' },
      list: ['password'],
      deep: { inner: { password: 'kept-at-depth-2' } },
    });
    const record = out.records()[0];
    expect(record).toEqual({
      level: 'info',
      time: 0,
      msg: 'login',
      password: '[redacted]',
      headers: { Authorization: '[redacted]', accept: 'json' },
      user: { name: 'ana', password: '[redacted]' },
      list: ['password'],
      deep: { inner: { password: '[redacted]' } },
    });
    expect(out.lines[0]).not.toContain('base-secret');
    expect(out.lines[0]).not.toContain('Bearer x');
  });

  it('passes null and class instances through redaction untouched; recurses into arrays', () => {
    const out = capture();
    const log = createLogger({ sink: out.sink, now: () => 0, redact: ['secret'] });
    // Object.create returns any; narrow it to object for a null-prototype record.
    log.info('x', { nothing: null, list: [{ secret: 'in-array' }], when: new Date(0), bare: Object.assign(Object.create(null) as object, { secret: 's' }) });
    expect(out.records()[0]).toEqual({
      level: 'info',
      time: 0,
      msg: 'x',
      nothing: null,
      list: [{ secret: '[redacted]' }],
      when: '1970-01-01T00:00:00.000Z',
      bare: { secret: '[redacted]' },
    });
  });

  it('redacts recursively through nested plain objects and arrays, case-insensitive, bounded depth', () => {
    const out = capture();
    const log = createLogger({ sink: out.sink, now: () => 0, redact: ['Password', 'token'] });
    const nested = {
      user: { name: 'ana', PASSWORD: 'p1', profile: { token: 't', nickname: 'x', inner: { token: 't2' } } },
      list: [{ password: 'a' }, { ok: 1, deep: [{ Password: 'b' }] }, ['token', { token: 'c' }], null, 5, 'token'],
      nested: { a: { b: { c: { d: { e: { token: 'deep-kept-beyond-bound' } } } } } },
    };
    log.info('x', { nested });
    const nestedOut = out.records()[0]?.['nested'] as typeof nested;
    expect(nestedOut.user).toEqual({ name: 'ana', PASSWORD: '[redacted]', profile: { token: '[redacted]', nickname: 'x', inner: { token: '[redacted]' } } });
    expect(nestedOut.list).toEqual([{ password: '[redacted]' }, { ok: 1, deep: [{ Password: '[redacted]' }] }, ['token', { token: '[redacted]' }], null, 5, 'token']);
  });

  it('cuts values beyond the depth bound instead of writing them unredacted', () => {
    const out = capture();
    const log = createLogger({ sink: out.sink, now: () => 0, redact: ['custom'] });
    let shallow: Record<string, unknown> = { custom: 'S' };
    for (let i = 0; i < 3; i++) shallow = { a: shallow };
    let deep: Record<string, unknown> = { custom: 'S', other: 'S' };
    for (let i = 0; i < 20; i++) deep = { a: deep };
    log.info('x', { shallow, deep });
    const line = out.lines[0] ?? '';
    expect(line).not.toContain('"S"');
    expect(line).toContain('[truncated]');
    expect(line.split('{"a":').length - 1).toBeLessThanOrEqual(3 + MAX_LOG_DEPTH);
  });

  it('does not mutate nested inputs when redacting recursively', () => {
    const out = capture();
    const log = createLogger({ sink: out.sink, redact: ['secret'] });
    const input = { outer: { inner: [{ secret: 's' }], list: [{ secret: 's2' }] } };
    const snapshot = JSON.stringify(input);
    log.info('x', { input });
    expect(JSON.stringify(input)).toBe(snapshot);
    expect(input.outer.inner[0]?.secret).toBe('s');
  });

  it('does not mutate caller objects when redacting', () => {
    const out = capture();
    const log = createLogger({ sink: out.sink, redact: ['token'] });
    const user = { token: 't' };
    log.info('x', { user });
    expect(user.token).toBe('t');
  });

  it('serializes Error values (name and message, no stack by default) and bigint', () => {
    const out = capture();
    const log = createLogger({ sink: out.sink });
    const error = new TypeError('boom');
    log.error('failed', { err: error, big: 10n, nested: { list: [error] } });
    const record = out.records()[0] as LogRecord & { err: Record<string, unknown>; big: string };
    expect(record.err).toEqual({ name: 'TypeError', message: 'boom' });
    expect(record['nested']).toEqual({ list: [{ name: 'TypeError', message: 'boom' }] });
    expect(record.big).toBe('10');
  });

  it("errorDetail 'name' hides the message and 'stack' opts into stacks", () => {
    const out = capture();
    const error = new Error('cpf 123 not found');
    createLogger({ sink: out.sink, errorDetail: 'name' }).error('x', { err: error });
    createLogger({ sink: out.sink, errorDetail: 'stack' }).error('x', { err: error });
    const [hidden, full] = out.records() as Array<LogRecord & { err: Record<string, unknown> }>;
    expect(hidden?.err).toEqual({ name: 'Error' });
    expect(full?.err['message']).toBe('cpf 123 not found');
    expect(typeof full?.err['stack']).toBe('string');
  });

  it('replaces cycles with [circular] and keeps shared references', () => {
    const out = capture();
    const log = createLogger({ sink: out.sink, now: () => 3 });
    const circular: Record<string, unknown> = { name: 'loop' };
    circular['self'] = circular;
    const shared = { v: 1 };
    log.info('loop', { circular, pair: [shared, shared] });
    expect(out.records()[0]).toEqual({
      level: 'info',
      time: 3,
      msg: 'loop',
      circular: { name: 'loop', self: '[circular]' },
      pair: [{ v: 1 }, { v: 1 }],
    });
  });

  it('falls back to a minimal line when fields cannot be serialized', () => {
    const out = capture();
    const log = createLogger({ sink: out.sink, now: () => 3 });
    const broken = { toJSON: () => { throw new Error('no'); } };
    expect(() => log.info('bad', { broken })).not.toThrow();
    expect(out.records()[0]).toEqual({ level: 'info', time: 3, msg: 'bad', logError: 'unserializable fields' });
  });

  it('redacts the default sensitive keys at any depth without configuration', () => {
    const out = capture();
    const log = createLogger({ sink: out.sink, now: () => 0 });
    const fields: Record<string, unknown> = {};
    for (const key of DEFAULT_REDACT_KEYS) fields[key] = 'leak';
    log.info('x', { ...fields, req: { headers: { Authorization: 'leak', 'X-Api-Key': 'leak' } }, user: { Senha: 'leak', CPF: 'leak' }, items: [{ token: 'leak' }] });
    expect(out.lines[0]).not.toContain('leak');
    expect(DEFAULT_REDACT_KEYS).toEqual(expect.arrayContaining(['authorization', 'cookie', 'set-cookie', 'x-csrf-token', 'x-api-key', 'x-auth-token', 'proxy-authorization', 'password', 'senha', 'token', 'secret', 'cpf']));
  });

  it('masks IPs by default (at any depth) and keeps them with maskIp: false', () => {
    const out = capture();
    const ips = { ip: '203.0.113.42', headers: { 'X-Forwarded-For': '203.0.113.42, 2001:db8:abcd:12::1', 'cf-connecting-ip': 'nonsense' } };
    createLogger({ sink: out.sink }).info('x', ips);
    createLogger({ sink: out.sink, maskIp: false }).info('x', ips);
    const [masked, raw] = out.records();
    expect(masked?.['ip']).toBe('203.0.113.0');
    expect(masked?.['headers']).toEqual({ 'X-Forwarded-For': '203.0.113.0, 2001:db8:abcd::', 'cf-connecting-ip': '[redacted]' });
    expect(raw?.['ip']).toBe('203.0.113.42');
  });

  it('maskIp handles lists and non-IP values', () => {
    expect(maskIp('10.1.2.3')).toBe('10.1.2.0');
    expect(maskIp('::1')).toBe('0:0:0::');
    expect(maskIp('2001:db8::')).toBe('2001:db8:0::');
    expect(maskIp('1:2:3:4:5:6:7:8:9')).toBe('[redacted]');
    expect(maskIp('unknown')).toBe('[redacted]');
  });

  it('swallows a throwing sink and a throwing clock', () => {
    const throwingSink = createLogger({
      sink: () => {
        throw new Error('disk full');
      },
    });
    expect(() => throwingSink.error('x')).not.toThrow();
    const out = capture();
    const throwingClock = createLogger({
      sink: out.sink,
      now: () => {
        throw new Error('clock');
      },
    });
    expect(() => throwingClock.info('x')).not.toThrow();
  });

  it('uses console.log and Date.now by default', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const before = Date.now();
    createLogger().info('default sink');
    expect(spy).toHaveBeenCalledTimes(1);
    const record = JSON.parse(String(spy.mock.calls[0]?.[0])) as LogRecord;
    expect(record.msg).toBe('default sink');
    expect(record.time).toBeGreaterThanOrEqual(before);
  });
});

describe('the test value of a leak never reaches a log line', () => {
  const TOKEN = 'tok-9f3c2a7e-VALUE';

  it('hides it in fields, messages, errors (message, stack, cause) and nested objects', () => {
    const { lines, sink } = capture();
    const logger = createLogger({ sink, errorDetail: 'stack' });
    const cause = new Error(`cause ${TOKEN}`);
    const error = new Error(`failed on postgres://app:${TOKEN}@db/main`, { cause });
    logger.error(`connect postgres://app:${TOKEN}@db/main`, {
      pwd: TOKEN,
      user: { pin: TOKEN, otp_code: TOKEN, cvv: TOKEN, shipping: 'kept' },
      error,
      list: [`https://u:${TOKEN}@host/`],
    });
    expect(lines).toHaveLength(1);
    expect(lines.join('\n')).not.toContain(TOKEN);
    const record = JSON.parse(lines[0] ?? '{}') as LogRecord & { user: Record<string, unknown> };
    expect(record.user).toEqual({ pin: '[redacted]', otp_code: '[redacted]', cvv: '[redacted]', shipping: 'kept' });
    expect(record.msg).toBe('connect postgres://app:[redacted]@db/main');
  });
});
