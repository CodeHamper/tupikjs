import type { StreamHandle } from './reconnect.js';

/** The part of `AppState` of React Native that is used. */
export interface AppStateLike {
  readonly currentState?: string | null | undefined;
  addEventListener(type: 'change', listener: (state: string) => void): { remove(): void };
}

/**
 * Pauses the streams while the app is in the background and resumes them when it is active again: the system cuts the
 * connections of a suspended app without telling it. `inactive` (a call, the app switcher) changes nothing.
 * Returns the function that stops listening; it does not close the streams.
 */
export function pauseInBackground(appState: AppStateLike, ...streams: readonly Pick<StreamHandle, 'pause' | 'resume'>[]): () => void {
  const apply = (state: string | null | undefined): void => {
    if (state === 'background') for (const stream of streams) stream.pause();
    else if (state === 'active') for (const stream of streams) stream.resume();
  };
  if (appState.currentState === 'background') apply('background');
  const subscription = appState.addEventListener('change', apply);
  return () => subscription.remove();
}
