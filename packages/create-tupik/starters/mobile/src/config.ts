import { Platform } from 'react-native';

/** The machine that runs `npm run api`, seen from a simulator. The Android emulator has its own address for it. */
const LOCAL_API = Platform.select({ android: 'http://10.0.2.2:3000', default: 'http://localhost:3000' });

function apiUrl(): string {
  const url = process.env.EXPO_PUBLIC_API_URL;
  if (__DEV__) return url || LOCAL_API;
  // A release build talks to the internet: without https, anyone on the same network could read the session.
  if (!url?.startsWith('https://')) throw new Error('EXPO_PUBLIC_API_URL must be an https address in a release build');
  return url;
}

export const API_URL = apiUrl();

export const LINK_HOST = process.env.EXPO_PUBLIC_LINK_HOST || undefined;

export const UPDATES = {
  endpoint: process.env.EXPO_PUBLIC_UPDATES_URL || undefined,
  channel: process.env.EXPO_PUBLIC_UPDATES_CHANNEL || undefined,
  /** Raise it with every change of native code: an update only reaches the builds of the same number. */
  runtimeVersion: '1',
};
