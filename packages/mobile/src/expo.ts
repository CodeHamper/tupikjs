import type { TokenStore } from './token-store.js';

/** The part of `expo-secure-store` the adapter calls. The app passes the module, so this package never imports it. */
export interface SecureStoreModule<TOptions> {
  getItemAsync(key: string, options?: TOptions): Promise<string | null>;
  setItemAsync(key: string, value: string, options?: TOptions): Promise<void>;
  deleteItemAsync(key: string, options?: TOptions): Promise<void>;
}

const KEY = /^[A-Za-z0-9._-]+$/;

/**
 * A {@link TokenStore} over `expo-secure-store` (Keychain on iOS, Keystore on Android):
 *
 *     import * as SecureStore from 'expo-secure-store';
 *     const store = createSecureTokenStore(SecureStore, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY });
 *
 * `options` goes to every call. On iOS the Keychain outlives an uninstall, so a reinstalled app may find its old session.
 */
export function createSecureTokenStore<TOptions>(module: SecureStoreModule<TOptions>, options?: TOptions): TokenStore {
  const checked = (key: string): string => {
    if (!KEY.test(key)) throw new TypeError(`Invalid secure store key ${JSON.stringify(key)}: use letters, digits, ".", "-" and "_"`);
    return key;
  };
  return {
    get: async (key) => module.getItemAsync(checked(key), options),
    set: async (key, value) => module.setItemAsync(checked(key), value, options),
    delete: async (key) => module.deleteItemAsync(checked(key), options),
  };
}
