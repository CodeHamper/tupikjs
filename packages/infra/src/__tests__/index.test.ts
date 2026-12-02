import { describe, expect, it } from 'vitest';
import * as infra from '../index.js';

describe('@tupik/infra public surface', () => {
  it('exports the four runtime factories plus the log redaction helpers', () => {
    expect(Object.keys(infra).sort()).toEqual([
      'DEFAULT_REDACT_KEYS',
      'IP_LOG_KEYS',
      'createAttributeRedactor',
      'createLogger',
      'createMemoryStorage',
      'createRedactor',
      'createRuntimeTracer',
      'formatTraceparent',
      'maskIp',
      'namespaced',
      'parseTraceparent',
    ]);
  });
});
