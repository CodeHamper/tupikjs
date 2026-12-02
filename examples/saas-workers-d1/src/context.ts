import { defineErrors } from '@tupik/core';
import type { MiddlewareHandler } from '@tupik/core';
import type { SessionMiddleware, TenantMiddleware } from '@tupik/middleware';
import type { D1 } from './db.js';

export interface User {
  id: string;
}

declare module '@tupik/core' {
  interface TupikRegister {
    principal: User;
  }
}

export interface SessionData {
  signedInAt: number;
}

export interface Workspace {
  id: string;
  name: string;
  role: 'owner' | 'member';
}

export const errors = defineErrors({
  EMAIL_TAKEN: { status: 409, title: 'Email already registered' },
  INVALID_CREDENTIALS: { status: 401, title: 'Invalid email or password' },
});

/** What the route modules share; built once per app in `createSaasApp`. */
export interface Services {
  db: D1;
  sessions: SessionMiddleware<SessionData>;
  tenants: TenantMiddleware<Workspace>;
  /** Tight per-IP limit for sign-up and sign-in (password guessing). */
  authLimit: MiddlewareHandler<Record<string, unknown>>;
}
