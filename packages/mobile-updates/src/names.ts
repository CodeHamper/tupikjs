import type { ReleaseKey, UpdateTarget } from './types.js';

/** Every id ends up in a storage key and in a URL: the patterns leave no room for a `/`, a `.` or an escape. */
export const APP_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
export const CHANNEL = /^[a-z0-9][a-z0-9_-]{0,63}$/;
export const RELEASE_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/;
export const RUNTIME_VERSION = /^[A-Za-z0-9][A-Za-z0-9._+-]{0,63}$/;
export const SHA256 = /^[0-9a-f]{64}$/;
export const INSTALLATION_ID = /^[A-Za-z0-9_-]{16,64}$/;

/** The bundle that came with the app, in the adoption numbers. */
export const BUILT_IN = 'built-in';

export function fileKey({ appId, channel, releaseId }: ReleaseKey, sha256: string): string {
  return `${appId}/${channel}/${releaseId}/${sha256}`;
}

/** Id of the manifest that brings a release back. The dot keeps it apart from every `releaseId`. */
export function rollbackId(releaseId: string, createdAt: number): string {
  return `${releaseId}.r${createdAt}`;
}

export function targetKey({ appId, channel, platform, runtimeVersion }: UpdateTarget): string {
  return [appId, channel, platform, runtimeVersion].join('/');
}

/** `url` without its trailing `/`: one scan from the end, linear in the length of `url`. */
export function trimSlash(url: string): string {
  let end = url.length;
  while (end > 0 && url.charCodeAt(end - 1) === 0x2f) end--;
  return url.slice(0, end);
}

/** A time limit in ms. `setTimeout` and `AbortSignal.timeout` fire at once for a delay past 2^31-1 ms. */
export function timeoutOf(label: string, value: number | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  if (!Number.isSafeInteger(value) || value < 1 || value > 2_147_483_647) throw new RangeError(`${label}: timeoutMs must be an integer from 1 to 2147483647`);
  return value;
}
