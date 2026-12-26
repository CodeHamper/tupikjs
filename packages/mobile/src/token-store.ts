/**
 * Where the session is kept on the device. Implement it over the secure storage of the platform (Keychain, Keystore);
 * `@tupik/mobile/expo` has one over `expo-secure-store`. Plain key-value storage is readable on a rooted device or in
 * a backup: do not put a token there.
 */
export interface TokenStore {
  /** The stored value, or `null` when there is none. */
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  /** Deleting a key that does not exist is not an error. */
  delete(key: string): Promise<void>;
}

/** Keeps values in memory only: for tests, and for a session that must end with the process. */
export function createMemoryTokenStore(): TokenStore {
  const values = new Map<string, string>();
  return {
    get: async (key) => values.get(key) ?? null,
    set: async (key, value) => void values.set(key, value),
    delete: async (key) => void values.delete(key),
  };
}
