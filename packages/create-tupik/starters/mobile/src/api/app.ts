import { createApp, createModule, defineErrors } from '@tupik/core';
import { rateLimit } from '@tupik/middleware';
import { hashPassword, verifyPassword } from '@tupik/password';
import * as s from '@tupik/schema/builders';
import { Credentials, NewNote, Note, Refresh, Tokens } from './schema';
import { createStore } from './store';

export interface User {
  id: string;
  sessionId: string;
}

declare module '@tupik/core' {
  interface TupikRegister {
    principal: User;
  }
}

const errors = defineErrors({
  EMAIL_TAKEN: { status: 409, title: 'There is already an account with this e-mail' },
  INVALID_CREDENTIALS: { status: 401, title: 'Wrong e-mail or password' },
  SESSION_EXPIRED: { status: 401, title: 'The session is over' },
});

const store = createStore();
/** Checked when the e-mail is unknown, so the time of the answer does not tell which e-mails have an account. */
const NO_ACCOUNT = hashPassword(crypto.randomUUID());

// Counts by client address, as your proxy reports it; without a proxy in front, as in development, nothing is counted.
const limited = rateLimit({ windowMs: 60_000, limit: 10, trust: 'proxy' });
/**
 * A count of its own: the phones of a mobile operator share a few addresses, and their renewals must not use up the
 * sign-ins of each other. It can be higher, because nobody guesses a random refresh token.
 */
const refreshLimited = rateLimit({ windowMs: 60_000, limit: 300, trust: 'proxy' });

const accounts = createModule('/accounts', { access: 'public' })
  .use(limited)
  .post('/', {
    schema: { body: Credentials, response: { 200: Tokens } },
    errors: [errors.EMAIL_TAKEN],
    handler: async (ctx) => {
      const account = store.addAccount(ctx.body.email, await hashPassword(ctx.body.password));
      return account === undefined ? ctx.fail('EMAIL_TAKEN') : store.startSession(account.id);
    },
  });

const sessions = createModule('/sessions')
  .use(limited)
  .post('/', {
    access: 'public',
    schema: { body: Credentials, response: { 200: Tokens } },
    errors: [errors.INVALID_CREDENTIALS],
    handler: async (ctx) => {
      const account = store.findAccount(ctx.body.email);
      const valid = await verifyPassword(account?.passwordHash ?? (await NO_ACCOUNT), ctx.body.password);
      return account === undefined || !valid ? ctx.fail('INVALID_CREDENTIALS') : store.startSession(account.id);
    },
  })
  .delete('/', {
    access: 'authenticated',
    handler: (ctx) => {
      store.endSession(ctx.principal.sessionId);
      return { ended: true };
    },
  });

const refreshes = createModule('/sessions/refresh', { access: 'public' })
  .use(refreshLimited)
  .post('/', {
    schema: { body: Refresh, response: { 200: Tokens } },
    errors: [errors.SESSION_EXPIRED],
    handler: (ctx) => store.refreshSession(ctx.body.refreshToken) ?? ctx.fail('SESSION_EXPIRED'),
  });

const NoteParams = s.object({ id: s.string({ max: 64 }) });

const notes = createModule('/notes', { access: 'authenticated' })
  .get('/', { schema: { response: { 200: s.array(Note) } }, handler: (ctx) => store.notesOf(ctx.principal.id) })
  .post('/', { schema: { body: NewNote, response: { 200: Note } }, handler: (ctx) => store.addNote(ctx.principal.id, ctx.body.text) })
  .get('/:id', {
    // The note of another user answers 404, as if it did not exist.
    access: { owner: (ctx: { params: { id: string } }) => store.findNote(ctx.params.id)?.ownerId },
    schema: { params: NoteParams, response: { 200: Note } },
    handler: (ctx) => store.findNote(ctx.params.id),
  });

const encoder = new TextEncoder();

/** Tells the app that there is a new note. The app then reads the list, so an event lost on the way costs nothing. */
const events = createModule('/events', { access: 'authenticated' }).get('/', {
  handler: (ctx) => {
    let stop = (): void => {};
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const unsubscribe = store.subscribe(ctx.principal.id, (note) => controller.enqueue(encoder.encode(`id: ${note.id}\nevent: note\ndata: ${note.id}\n\n`)));
        // A comment from time to time, so proxies do not close a quiet connection.
        const heartbeat = setInterval(() => controller.enqueue(encoder.encode(': ping\n\n')), 25_000);
        controller.enqueue(encoder.encode(': connected\n\n'));
        stop = () => {
          clearInterval(heartbeat);
          unsubscribe();
        };
      },
      cancel: () => stop(),
    });
    return ctx.header('content-type', 'text/event-stream').header('cache-control', 'no-store').stream(stream);
  },
});

export const app = createApp({
  authenticate: (ctx): User | null => {
    const token = /^Bearer (.+)$/.exec(ctx.req.headers.get('authorization') ?? '')?.[1];
    const found = token === undefined ? undefined : store.findByAccessToken(token);
    return found === undefined ? null : { id: found.accountId, sessionId: found.id };
  },
}).register(accounts, sessions, refreshes, notes, events);

export type Api = typeof app;
