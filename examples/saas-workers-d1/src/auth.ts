import { classify, createModule } from '@tupik/core';
import { acceptAudit } from '@tupik/openapi';
import { hashPassword, needsRehash, verifyPassword } from '@tupik/password';
import { z } from 'zod';
import { errors } from './context.js';
import type { Services } from './context.js';

// Zod for both schemas: `SignUp` trims `name` and `workspace` (the builders never transform) and extends `Credentials`.
const Credentials = classify(z.object({ email: z.email().max(254), password: z.string().min(12).max(1024) }), { email: 'pii', password: 'secret' });
// `extend` keeps the classes of `email` and `password` (they live on the field schemas).
const SignUp = classify(Credentials.extend({ name: z.string().trim().min(1).max(100), workspace: z.string().trim().min(1).max(100) }), { name: 'pii' });

/** Sign-up and sign-in must be public and receive the e-mail: accepted in `tupik audit`, with the reason. */
const ACCEPT_CREDENTIALS = acceptAudit('public-sensitive-data', 'sign-up and sign-in must be public and receive the e-mail; rate limited per IP, password hashed with Argon2id');

/** Current session: who is signed in (also hands out the CSRF cookie a browser needs before its first POST) and sign-out. */
export function sessionModule({ sessions }: Services) {
  return createModule('/auth')
    .get('/me', { access: { auth: 'optional' }, handler: (ctx) => ({ userId: ctx.principal?.id ?? null }) })
    .post('/logout', {
      access: 'authenticated',
      handler: async (ctx) => {
        await sessions.get(ctx).destroy();
        return new Response(null, { status: 204 });
      },
    });
}

/** Sign-up and sign-in: public, behind a tight per-IP limit against password guessing. */
export function signInModule({ db, sessions, authLimit }: Services) {
  return createModule('/auth', { access: 'public' })
    .use(authLimit)
    .post('/signup', {
      tags: [ACCEPT_CREDENTIALS],
      schema: { body: SignUp },
      errors: [errors.EMAIL_TAKEN],
      handler: async (ctx) => {
        const { email, password, name, workspace } = ctx.body;
        const taken = await db.prepare('SELECT 1 FROM users WHERE email = ?1').bind(email).first();
        if (taken !== null) return ctx.fail('EMAIL_TAKEN');
        const userId = crypto.randomUUID();
        const workspaceId = crypto.randomUUID();
        await db.batch([
          db.prepare('INSERT INTO users (id, email, name, password_hash) VALUES (?1, ?2, ?3, ?4)').bind(userId, email, name, await hashPassword(password)),
          db.prepare('INSERT INTO workspaces (id, name) VALUES (?1, ?2)').bind(workspaceId, workspace),
          db.prepare("INSERT INTO memberships (workspace_id, user_id, role) VALUES (?1, ?2, 'owner')").bind(workspaceId, userId),
        ]);
        await sessions.get(ctx).create({ signedInAt: Date.now() }, { userId });
        return ctx.status(201).json({ userId, workspaceId });
      },
    })
    .post('/login', {
      tags: [ACCEPT_CREDENTIALS],
      schema: { body: Credentials },
      errors: [errors.INVALID_CREDENTIALS],
      handler: async (ctx) => {
        const { email, password } = ctx.body;
        const user = await db.prepare('SELECT id, password_hash FROM users WHERE email = ?1').bind(email).first<{ id: string; password_hash: string }>();
        if (user === null) {
          await hashPassword(password); // same cost as a wrong password: the timing does not reveal who has an account
          return ctx.fail('INVALID_CREDENTIALS');
        }
        if (!(await verifyPassword(user.password_hash, password))) return ctx.fail('INVALID_CREDENTIALS');
        if (needsRehash(user.password_hash)) {
          await db.prepare('UPDATE users SET password_hash = ?1 WHERE id = ?2').bind(await hashPassword(password), user.id).run();
        }
        await sessions.get(ctx).create({ signedInAt: Date.now() }, { userId: user.id });
        return { userId: user.id };
      },
    });
}
