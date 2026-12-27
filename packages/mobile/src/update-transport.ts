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

/** The manifest is read before its signature is checked. With the most assets, each with the longest path, it has about 2 MiB. */
const MAX_MANIFEST_BYTES = 4 * 1024 * 1024;

/** Reads at most `size` bytes: an answer longer than that is dropped before it fills the memory. */
async function readBytes(response: Response, size: number, refusal: string): Promise<Uint8Array> {
  const tooLarge = () => new Error(refusal);
  if (Number(response.headers.get('content-length') ?? 0) > size) throw tooLarge();
  // The fetch of React Native has no stream: the size is then checked after the download.
  if (response.body === null || response.body === undefined) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength > size) throw tooLarge();
    return bytes;
  }
  const reader = response.body.getReader();
  const bytes = new Uint8Array(size);
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return total === size ? bytes : bytes.slice(0, total);
    if (total + value.byteLength > size) {
      reader.cancel().catch(() => undefined);
      throw tooLarge();
    }
    bytes.set(value, total);
    total += value.byteLength;
  }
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
      const bytes = await readBytes(response, MAX_MANIFEST_BYTES, `The manifest is larger than ${MAX_MANIFEST_BYTES} bytes`);
      return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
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
