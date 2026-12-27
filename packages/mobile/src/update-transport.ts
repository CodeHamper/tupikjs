import { MAX_MANIFEST_BYTES } from './updates.js';
import type { UpdateManifest, UpdatePlatform, UpdateTransport } from './updates.js';

export interface UpdateServerTransportOptions {
  /**
   * Random id of this installation, 16 to 64 letters, digits, `_` and `-`: create it once and keep it on the device. It
   * decides whether a partial rollout includes this phone. Never use an id of the user or of the hardware.
   */
  readonly installationId: string | (() => string | Promise<string>);
  /** Default: the global `fetch`. */
  readonly fetch?: typeof globalThis.fetch;
}

/** What is running, for the adoption numbers of the server. */
export interface InstalledUpdate {
  /** The same address as `createUpdates`. It must end in `/manifest`. */
  readonly endpoint: string;
  readonly channel: string;
  readonly platform: UpdatePlatform;
  readonly runtimeVersion: string;
  /** `id` of the running manifest, or `built-in` for the bundle that came with the app. */
  readonly updateId: string;
}

/** `UpdateTransport` for a server of `@tupik/mobile-updates`, self-hosted or managed: only the address changes. */
export interface UpdateServerTransport extends Required<UpdateTransport> {
  /** Tells the server which update is running. Optional: call it once after the app starts well. */
  report(installed: InstalledUpdate, signal?: AbortSignal): Promise<void>;
}

const INSTALLATION_ID = /^[A-Za-z0-9_-]{16,64}$/;

/** Most manifests are smaller than this. The buffer of a larger one grows as it arrives. */
const MANIFEST_START_BYTES = 16 * 1024;

/**
 * Reads at most `size` bytes: an answer longer than that is dropped before it fills the memory. `start` is the size of the first
 * buffer, for when `size` is a limit and not what is expected.
 */
async function readBytes(response: Response, size: number, refusal: string, start = size): Promise<Uint8Array> {
  const tooLarge = () => new Error(refusal);
  if (Number(response.headers.get('content-length') ?? 0) > size) throw tooLarge();
  // The fetch of React Native has no stream: the size is then checked after the download.
  if (response.body === null || response.body === undefined) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength > size) throw tooLarge();
    return bytes;
  }
  const reader = response.body.getReader();
  let bytes = new Uint8Array(start);
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return total === bytes.byteLength ? bytes : bytes.slice(0, total);
    const needed = total + value.byteLength;
    if (needed > size) {
      reader.cancel().catch(() => undefined);
      throw tooLarge();
    }
    if (needed > bytes.byteLength) {
      const larger = new Uint8Array(Math.min(size, Math.max(needed, bytes.byteLength * 2)));
      larger.set(bytes);
      bytes = larger;
    }
    bytes.set(value, total);
    total = needed;
  }
}

/** The text of a manifest, of at most `MAX_MANIFEST_BYTES`. */
async function readManifest(response: Response): Promise<string> {
  const refusal = `The manifest is larger than ${MAX_MANIFEST_BYTES} bytes`;
  if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(await readBytes(response, MAX_MANIFEST_BYTES, refusal, MANIFEST_START_BYTES));
  // Some versions of Hermes have no `TextDecoder`: the platform decodes, and the size is checked after the download. A text never
  // has more characters than bytes, so nothing under the limit is refused.
  if (Number(response.headers.get('content-length') ?? 0) > MAX_MANIFEST_BYTES) throw new Error(refusal);
  const text = await response.text();
  if (text.length > MAX_MANIFEST_BYTES) throw new Error(refusal);
  return text;
}

/** Talks to a server of `@tupik/mobile-updates`. The signature and the hashes are checked by `createUpdates`, not here. */
export function createUpdateTransport(options: UpdateServerTransportOptions): UpdateServerTransport {
  const send: typeof globalThis.fetch = options.fetch ?? ((input, init) => globalThis.fetch(input, init));

  const installationHeader = async (): Promise<Record<string, string>> => {
    const id = typeof options.installationId === 'function' ? await options.installationId() : options.installationId;
    if (!INSTALLATION_ID.test(id)) throw new TypeError('installationId must have 16 to 64 letters, digits, "_" or "-"');
    return { 'tupik-installation-id': id };
  };
  const withSignal = (init: RequestInit, signal: AbortSignal | undefined): RequestInit => (signal === undefined ? init : { ...init, signal });

  const download = async (url: string, size: number, signal: AbortSignal | undefined): Promise<Uint8Array> => {
    const response = await send(url, withSignal({}, signal));
    if (!response.ok) throw new Error(`The update server answered ${response.status} to a download`);
    return readBytes(response, size, 'The download is larger than the size in the manifest');
  };

  return {
    async check({ endpoint, channel, platform, runtimeVersion, currentId }, signal) {
      const query = Object.entries({ channel, platform, runtimeVersion, current: currentId })
        .map(([name, value]) => `${name}=${encodeURIComponent(value)}`)
        .join('&');
      const response = await send(`${endpoint}?${query}`, withSignal({ headers: await installationHeader() }, signal));
      if (response.status === 204) return null;
      if (!response.ok) throw new Error(`The update server answered ${response.status}`);
      return JSON.parse(await readManifest(response)) as unknown;
    },
    download: (manifest: UpdateManifest, signal) => download(manifest.bundleUrl, manifest.size, signal),
    downloadAsset: (asset, signal) => download(asset.url, asset.size, signal),
    async report({ endpoint, ...installed }, signal) {
      if (!endpoint.endsWith('/manifest')) throw new TypeError('The update endpoint must end in /manifest');
      const response = await send(endpoint.replace(/manifest$/, 'installs'), withSignal({
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(await installationHeader()) },
        body: JSON.stringify(installed),
      }, signal));
      if (!response.ok) throw new Error(`The update server answered ${response.status}`);
    },
  };
}
