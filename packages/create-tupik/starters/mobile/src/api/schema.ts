import * as s from '@tupik/schema/builders';

export const Tokens = s.object({
  accessToken: s.string(),
  refreshToken: s.string(),
  /** Seconds the access token lasts. */
  expiresIn: s.number({ int: true }),
});

export const Credentials = s.object({ email: s.string({ format: 'email', max: 120 }).pii(), password: s.string({ min: 10, max: 200 }).secret() });
export const Refresh = s.object({ refreshToken: s.string({ max: 100 }).secret() });

export const Note = s.object({ id: s.string(), text: s.string(), createdAt: s.string() });
export type Note = s.Infer<typeof Note>;
export const NewNote = s.object({ text: s.string({ min: 1, max: 500 }) });
