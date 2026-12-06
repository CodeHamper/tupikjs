import { binding, defineEnv, number, oneOf, secret, url, type InferEnv } from '@tupik/env';

export const env = defineEnv({
  JWT_SECRET: secret({ minLength: 32 }),
  DB: binding.d1<D1Database>(),
  CACHE: binding.kv<KVNamespace>(),
  PUBLIC_URL: url(),
  MODE: oneOf(['development', 'production']),
  PORT: number({ integer: true, default: 3000 }),
});

export type Vars = InferEnv<typeof env>;
