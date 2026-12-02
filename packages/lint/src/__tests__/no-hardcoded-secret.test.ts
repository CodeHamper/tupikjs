import { describe, expect, it } from 'vitest';
import { entropy } from '../rules/no-hardcoded-secret.js';
import { findings } from './helpers.js';

const RULE = 'tupik/no-hardcoded-secret';

// Fake credentials assembled at runtime so this file itself does not trip secret scanners.
const fake = (...parts: string[]): string => parts.join('');

describe('tupik/no-hardcoded-secret', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['Stripe secret key anywhere', `charge(${JSON.stringify(fake('sk_', 'live_', '4eC39HqLyjWDarjtT1zdp7dc'))});`, /Stripe secret key/],
    ['GitHub token', `const t = ${JSON.stringify(fake('ghp_', 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8'))};`, /GitHub token/],
    ['AWS access key id', `const config = { id: ${JSON.stringify(fake('AKIA', 'IOSFODNN7EXAMPLE'))} };`, /AWS access key id/],
    ['JWT', `const sample = ${JSON.stringify(fake('eyJhbGciOiJIUzI1NiJ9', '.', 'eyJzdWIiOiIxMjM0NSJ9', '.', 'dBjftJeZ4CVPmB92K27uhbUJU1p1r'))};`, /JSON Web Token/],
    ['private key block', 'const pem = `' + fake('-----BEGIN ', 'PRIVATE KEY-----') + '\\nMIIEv...`;', /private key/],
    ['random value in jwtSecret', `const jwtSecret = 'q8Zr2LmX9vKp4TnW7sYb';`, /"jwtSecret"/],
    ['property apiKey', `createClient({ apiKey: 'Jx92kLq0Pz7Yt4Wm1Rb8' });`, /"apiKey"/],
    ['assignment to env.TOKEN', `env.TOKEN = 'f3A9kQ2zL8xW1pV7mN4c';`, /"TOKEN"/],
    ['default parameter', `function connect(password = 'Zq7Lw2Kx9Pm4Tn8Rv1Ys') {}`, /"password"/],
    ['class field', `class Api { secret = 'aB3dE6gH9jK2mN5pQ8sT'; }`, /"secret"/],
  ];

  it.each(positives)('flags %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
    expect(result[0]?.message).toMatch(/environment|secret binding/);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['env lookup', `const jwtSecret = env.JWT_SECRET;`],
    ['env var name as value', `const secretName = 'JWT_SECRET'; const tokenVar = 'API_TOKEN_VALUE';`],
    ['URL for a token endpoint', `const tokenUrl = 'https://auth.example.com/oauth/token';`],
    ['placeholder', `const apiKey = 'your-api-key-here'; const password = 'changeme'; const secret = 'xxxxxxxxxxxxxxxxxxxx';`],
    ['short value', `const token = 'abc123';`],
    ['low-entropy value', `const password = 'aaaaaaaaaaaaaaaabbbb';`],
    ['header name', `const authHeader = 'Authorization'; const apiKeyHeader = 'x-api-key';`],
    ['random string under a neutral name', `const requestId = 'q8Zr2LmX9vKp4TnW7sYb';`],
    ['sentence', `const passwordHint = 'Use at least twelve characters please';`],
    ['CSS custom property under a token name', `const bot = { corToken: '--bot-qualificador', tokenVar: '--color-primary-strong' };`],
    ['test publishable key', `const pk = ${JSON.stringify(fake('pk_', 'test_', '51H8aB2cD3eF4gH5iJ6kL7'))};`],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });

  it('measures entropy in bits per character', () => {
    expect(entropy('aaaa')).toBe(0);
    expect(entropy('abcd')).toBe(2);
  });
});
