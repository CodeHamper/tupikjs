import { describe, expect, it } from 'vitest';
import { findings, route } from './helpers.js';

const RULE = 'tupik/no-disabled-tls-verify';

describe('tupik/no-disabled-tls-verify', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['rejectUnauthorized: false', `const agent = new https.Agent({ rejectUnauthorized: false });`, /any certificate/],
    ['a database connection without verification', `const pool = new Pool({ connectionString, ssl: { rejectUnauthorized: false } });`, /any certificate/],
    ['a fetch option', `await fetch(url, { tls: { rejectUnauthorized: false } });`, /any certificate/],
    ['the process-wide switch', `process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';`, /every connection/],
    ['the switch in an environment object', `spawn('node', ['job.js'], { env: { ...process.env, NODE_TLS_REJECT_UNAUTHORIZED: '0' } });`, /every connection/],
    ['an empty identity check', `tls.connect({ host, checkServerIdentity: () => {} });`, /any host/],
    ['an identity check that always passes', `tls.connect({ host, checkServerIdentity: () => undefined });`, /any host/],
  ];

  it.each(positives)('flags %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['verification left on', `const agent = new https.Agent({ rejectUnauthorized: true, ca });`],
    ['a value from configuration', `const pool = new Pool({ ssl: { rejectUnauthorized: config.verifyTls } });`],
    ['reading the switch', `const strict = process.env.NODE_TLS_REJECT_UNAUTHORIZED !== '0';`],
    ['turning the switch on', `process.env.NODE_TLS_REJECT_UNAUTHORIZED = '1';`],
    ['a real identity check', `tls.connect({ host, checkServerIdentity: (name, cert) => pinned(cert) ? undefined : new Error('pin') });`],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });

  it('reads the switch in its other spellings', () => {
    expect(findings(RULE, 'process.env.NODE_TLS_REJECT_UNAUTHORIZED = 0;')).toHaveLength(1);
    expect(findings(RULE, "process.env.NODE_TLS_REJECT_UNAUTHORIZED = 'false';")).toHaveLength(1);
    expect(findings(RULE, 'process.env.NODE_TLS_REJECT_UNAUTHORIZED = flag;')).toHaveLength(0);
    expect(findings(RULE, 'tls.connect({ host, checkServerIdentity: () => null });')).toHaveLength(1);
    expect(findings(RULE, 'tls.connect({ host, checkServerIdentity });')).toHaveLength(0);
  });
});
