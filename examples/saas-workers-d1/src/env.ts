import { binding, defineEnv, secret, url } from '@tupik/env';
import type { InferEnv } from '@tupik/env';
import type { DurableObjectNamespaceLike } from '@tupik/middleware';
import type { D1 } from './db.js';

/** Checked on the first request: a missing secret or binding answers 500 and logs the names, never the values. */
export const env = defineEnv({
  SESSION_SECRET: secret({ minLength: 32 }),
  APP_ORIGIN: url(),
  DB: binding.d1<D1>(),
  RATE_LIMITER: binding.durableObject<DurableObjectNamespaceLike>(),
});

export type AppEnv = InferEnv<typeof env>;
