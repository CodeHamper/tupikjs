// A complete local environment: tests use it, and `tupik audit` / `tupik fuzz` load it (see package.json).
import { createSaasApp } from '../../src/app.js';
import { env } from '../../src/env.js';
import { createD1 } from './d1.js';
import { rateLimiterNamespace } from './durable-object.js';

export const APP_ORIGIN = 'https://app.example.com';

export function createTestEnv() {
  return env.parse({ SESSION_SECRET: 'test-only-session-secret-'.padEnd(40, '0'), APP_ORIGIN, DB: createD1(), RATE_LIMITER: rateLimiterNamespace() });
}

export function createLocalApp() {
  const vars = createTestEnv();
  return { app: createSaasApp(vars), db: vars.DB };
}

export const { app } = createLocalApp();
export default app;
