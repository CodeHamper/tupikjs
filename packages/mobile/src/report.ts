/** Hands an exception of an app callback to the host, so it cannot break a session or a reconnect loop. */
export function reportError(error: unknown): void {
  const report = (globalThis as { reportError?: (error: unknown) => void }).reportError;
  if (report !== undefined) report(error);
  else console.error(error);
}

/** Calls an app callback; what it throws is reported, not rethrown. */
export function safely(callback: () => void): void {
  try {
    callback();
  } catch (error) {
    reportError(error);
  }
}
