import { describe, expect, it } from 'vitest';
import { findings, route } from './helpers.js';

const RULE = 'tupik/no-insecure-random';

describe('tupik/no-insecure-random', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['a token', `const token = Math.random().toString(36).slice(2);`, /"token"/],
    ['a session id', `const sessionId = \`\${Date.now()}-\${Math.random()}\`;`, /"sessionId"/],
    ['a property', `const user = { name, resetToken: Math.random().toString(16) };`, /"resetToken"/],
    ['a function that makes a secret', `function generateApiKey() { return Math.random().toString(36).slice(2); }`, /"generateApiKey"/],
    ['an arrow that makes a one-time code', `export const makeOtp = () => String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0');`, /"makeOtp"/],
    ['an assignment', `user.passwordSalt = Math.random().toString();`, /"passwordSalt"/],
    ['a verification code', `const verificationCode = Math.floor(100000 + Math.random() * 900000);`, /"verificationCode"/],
  ];

  it.each(positives)('flags %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['a retry delay', `const delay = base * (1 + Math.random());`],
    ['a sample for a rollout', `const inExperiment = Math.random() < 0.1;`],
    ['picking an item', `const color = COLORS[Math.floor(Math.random() * COLORS.length)];`],
    ['a list key in a view', `const key = Math.random();\nconst id = Math.random();`],
    ['a callback inside a larger expression', `const tokens = words.map((word) => ({ word, weight: Math.random() }));`],
    ['the platform generator', `const token = crypto.randomUUID();\nconst sessionId = crypto.getRandomValues(new Uint8Array(32));`],
    ['a status code', `const code = Math.random() > 0.5 ? 200 : 503;`],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });

  it('reads the name from class members and declarations', () => {
    expect(findings(RULE, 'class Issuer { nonce = Math.random(); }')).toHaveLength(1);
    expect(findings(RULE, 'class Issuer { createSessionId() { return Math.random().toString(36); } }')).toHaveLength(1);
    expect(findings(RULE, 'const issue = function makeCsrfToken() { return Math.random(); };')).toHaveLength(1);
    expect(findings(RULE, 'export default () => Math.random();')).toHaveLength(0);
    expect(findings(RULE, 'const [first] = [Math.random()];')).toHaveLength(0);
    expect(findings(RULE, 'function jitter() { return items.map(() => Math.random()); }')).toHaveLength(0);
    expect(findings(RULE, 'const reactKey = Math.random(); const apiKey = Math.random();')).toHaveLength(1);
  });
});
