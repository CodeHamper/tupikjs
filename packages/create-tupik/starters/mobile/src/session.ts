import * as SecureStore from 'expo-secure-store';
import { createTypedClient } from '@tupik/client';
import { createSession, createSessionClient } from '@tupik/mobile';
import type { SessionTokens } from '@tupik/mobile';
import { createSecureTokenStore } from '@tupik/mobile/expo';
// Only the type: the code of the API never enters the bundle of the app.
import type { Api } from './api/app';
import { API_URL } from './config';

interface TokenAnswer {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

/** The server says how long the token lasts, not until when: the clock of the phone may be wrong. */
export const toTokens = ({ accessToken, refreshToken, expiresIn }: TokenAnswer): SessionTokens => ({
  accessToken,
  refreshToken,
  expiresAt: Date.now() + expiresIn * 1000,
});

/** Calls that need no session: sign-in, a new account and the refresh itself. */
export const publicApi = createTypedClient<Api>({ baseUrl: API_URL, timeout: 15_000 });

export const session = createSession({
  baseUrl: API_URL,
  // Keychain or Keystore of this phone, never in a backup nor on another device.
  store: createSecureTokenStore(SecureStore, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY }),
  refresh: async ({ refreshToken }, signal) => {
    if (refreshToken === undefined) return null;
    const result = await publicApi.post('/sessions/refresh', { body: { refreshToken }, signal });
    if (result.ok) return toTokens(result.data);
    // Refused: the session is over. Anything else (no network, a server error) is tried again later.
    if (result.response?.status === 401) return null;
    throw new Error('The session could not be renewed', { cause: result.error });
  },
  // No signal is common on a phone and the screens already show it, so this stays out of the error reports.
  onError: (error) => console.warn(error),
});

/** Every route of the API, typed, with the session of the user. */
export const api = createSessionClient<Api>(session);

export async function signOut(): Promise<void> {
  // The server may be out of reach; the phone forgets the session anyway.
  await api.delete('/sessions', { timeout: 5_000 });
  await session.signOut();
}
