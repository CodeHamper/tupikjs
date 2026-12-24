/**
 * Keeps `request` alive for as long as `signal` can still abort it; returns the release. A `Request` follows the
 * signal it was created with through a weak reference (Node's fetch does), and nothing else holds it once it was
 * handed to `fetch`: a garbage collection in the middle of a call would drop it, and the abort or the timeout with it.
 *
 * The listener is an object that has the request as a property: bundlers drop a closure that only mentions it.
 */
export function holdRequest(signal: AbortSignal, request: Request): () => void {
  const holder = { request, handleEvent: (): void => undefined };
  signal.addEventListener('abort', holder, { once: true });
  return () => signal.removeEventListener('abort', holder);
}
