import { describe, expect, it } from 'vitest';
import { createAttributeRedactor } from '../tracing.js';

describe('createAttributeRedactor', () => {
  it('keeps primitive attributes and arrays of primitives', () => {
    const clean = createAttributeRedactor();
    expect(clean({ 'app.items': 3, 'app.flag': true, 'app.name': 'orders', 'app.ids': [1, 2] })).toEqual({
      'app.items': 3,
      'app.flag': true,
      'app.name': 'orders',
      'app.ids': [1, 2],
    });
  });

  it('redacts the shared default keys (DEFAULT_REDACT_KEYS) at any depth and the extra ones', () => {
    const clean = createAttributeRedactor({ redact: ['api_secret'] });
    expect(clean({ authorization: 'Bearer x', 'app.token': 't', nested: { password: 'p', ok: 1 }, api_secret: 's' })).toEqual({
      authorization: '[redacted]',
      'app.token': '[redacted]',
      'nested.password': '[redacted]',
      'nested.ok': 1,
      api_secret: '[redacted]',
    });
  });

  it('redacts classified fields by full path or last segment, whatever the attribute prefix', () => {
    const clean = createAttributeRedactor({ sensitive: ['email', 'profile.diagnosis', 'apiKey'] });
    expect(
      clean({
        'user.email': 'maria@example.com',
        email: 'maria@example.com',
        profile: { diagnosis: 'flu', age: 30 },
        'app.diagnosis': 'flu',
        'app.apikey': 'k',
        'app.count': 2,
      }),
    ).toEqual({
      'user.email': '[redacted]',
      email: '[redacted]',
      'profile.diagnosis': '[redacted]',
      'profile.age': 30,
      'app.diagnosis': '[redacted]',
      'app.apikey': '[redacted]',
      'app.count': 2,
    });
  });

  it('masks IP attributes and drops values OTel cannot carry', () => {
    const clean = createAttributeRedactor();
    expect(clean({ ip: '203.0.113.9', missing: undefined, empty: null, fn: () => 1, big: 10n })).toEqual({
      ip: '203.0.113.9'.replace(/\.9$/, '.0'),
      big: '10',
    });
  });

  it('turns mixed or nested arrays into a JSON string after redaction', () => {
    const clean = createAttributeRedactor();
    expect(clean({ list: [{ token: 'x', id: 1 }] })).toEqual({ list: '[{"token":"[redacted]","id":1}]' });
  });
});

describe('createAttributeRedactor IP attributes (security)', () => {
  it('masks IPs under flat OpenTelemetry header attribute keys', () => {
    const clean = createAttributeRedactor();
    expect(clean({ 'http.request.header.x-forwarded-for': ['203.0.113.9'], 'client.x-real-ip': '198.51.100.7' })).toEqual({
      'http.request.header.x-forwarded-for': ['203.0.113.0'],
      'client.x-real-ip': '198.51.100.0',
    });
  });
});
