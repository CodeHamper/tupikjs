import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

/** Queries that answer yes. jsdom has no matchMedia; without an entry here the scheme is light and motion is allowed. */
export const media = new Set<string>();
// generated.test.ts runs in the Node environment, with no window.
if (typeof window !== 'undefined') window.matchMedia = (query: string): MediaQueryList => {
  const list = new EventTarget() as MediaQueryList;
  // A getter, because react-native-web keeps the list it asked for once and reads it again later.
  Object.defineProperty(list, 'matches', { get: () => media.has(query) });
  // The names of the first version of the API, which react-native-web calls.
  return Object.assign(list, { addListener: () => undefined, removeListener: () => undefined });
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
