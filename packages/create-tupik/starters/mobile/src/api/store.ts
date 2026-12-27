import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Note } from './schema';

/**
 * In-memory data, so the project runs with nothing to install: it is gone when the API restarts. Put a database behind
 * the same functions before you ship.
 */
const ACCESS_SECONDS = 15 * 60;
const REFRESH_MS = 30 * 24 * 60 * 60 * 1000;

export interface Account {
  id: string;
  email: string;
  passwordHash: string;
}
interface SessionRecord {
  id: string;
  accountId: string;
  accessHash: string;
  accessExpiresAt: number;
  refreshHash: string;
  refreshExpiresAt: number;
}

/** Only the hash of a token is kept: reading this data does not give a session. */
const hash = (token: string): string => createHash('sha256').update(token).digest('hex');
const token = (): string => randomBytes(32).toString('base64url');

export function createStore() {
  const accounts = new Map<string, Account>();
  const sessions = new Map<string, SessionRecord>();
  const notes = new Map<string, Note & { ownerId: string }>();
  const listeners = new Map<string, Set<(note: Note) => void>>();

  /** New tokens for the session `id`; the ones it had stop working. */
  const issue = (id: string, accountId: string) => {
    const accessToken = token();
    const refreshToken = token();
    sessions.set(id, {
      id,
      accountId,
      accessHash: hash(accessToken),
      accessExpiresAt: Date.now() + ACCESS_SECONDS * 1000,
      refreshHash: hash(refreshToken),
      refreshExpiresAt: Date.now() + REFRESH_MS,
    });
    return { accessToken, refreshToken, expiresIn: ACCESS_SECONDS };
  };
  const findSession = (match: (record: SessionRecord) => boolean) => [...sessions.values()].find(match);

  return {
    findAccount: (email: string): Account | undefined => accounts.get(email.toLowerCase()),
    /** `undefined` when the e-mail is taken. */
    addAccount(email: string, passwordHash: string): Account | undefined {
      const key = email.toLowerCase();
      if (accounts.has(key)) return undefined;
      const account = { id: randomUUID(), email: key, passwordHash };
      accounts.set(key, account);
      return account;
    },
    startSession: (accountId: string) => issue(randomUUID(), accountId),
    /**
     * A refresh token works once. When the answer is lost on the way, the phone still has the old one and the user signs in
     * again. Accepting the old one for longer would also accept a stolen one: see "Your own backend" in the README.
     */
    refreshSession(refreshToken: string) {
      const refreshHash = hash(refreshToken);
      const found = findSession((record) => record.refreshHash === refreshHash && record.refreshExpiresAt > Date.now());
      return found && issue(found.id, found.accountId);
    },
    endSession: (id: string): void => void sessions.delete(id),
    findByAccessToken(accessToken: string) {
      const accessHash = hash(accessToken);
      return findSession((record) => record.accessHash === accessHash && record.accessExpiresAt > Date.now());
    },

    notesOf: (ownerId: string): Note[] => [...notes.values()].filter((note) => note.ownerId === ownerId).reverse(),
    findNote: (id: string) => notes.get(id),
    addNote(ownerId: string, text: string): Note {
      const note = { id: randomUUID(), text, createdAt: new Date().toISOString(), ownerId };
      notes.set(note.id, note);
      for (const listener of listeners.get(ownerId) ?? []) listener(note);
      return note;
    },
    /** Calls `listener` for each new note of the owner. Returns the function that stops it. */
    subscribe(ownerId: string, listener: (note: Note) => void): () => void {
      const own = listeners.get(ownerId) ?? new Set();
      listeners.set(ownerId, own.add(listener));
      return () => {
        own.delete(listener);
        if (own.size === 0) listeners.delete(ownerId);
      };
    },
  };
}
