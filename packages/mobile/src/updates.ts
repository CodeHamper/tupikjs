export type UpdatePlatform = 'ios' | 'android';

/** A file that comes with the bundle, such as an image or a font. */
export interface UpdateAsset {
  /** Name inside the update: relative, with `/`, and without `..`. */
  readonly path: string;
  /** `https` address of the file. */
  readonly url: string;
  readonly size: number;
  /** SHA-256 of the file, in lower-case hexadecimal. */
  readonly sha256: string;
}

/** An asset after its size and SHA-256 were checked. */
export interface DownloadedAsset extends UpdateAsset {
  readonly bytes: Uint8Array;
}

/** One published update: JavaScript and assets for the native builds of one `runtimeVersion`. */
export interface UpdateManifest {
  readonly id: string;
  readonly channel: string;
  readonly platform: UpdatePlatform;
  /** Version of the native code the bundle was made for. A bundle for another one could crash the app. */
  readonly runtimeVersion: string;
  /** Epoch ms of the publication. An update is only taken when it is newer than the running one. */
  readonly createdAt: number;
  /** `https` address of the bundle. */
  readonly bundleUrl: string;
  /** Bytes of the bundle. */
  readonly size: number;
  /** SHA-256 of the bundle, in lower-case hexadecimal. */
  readonly sha256: string;
  /** Files that come with the bundle. Absent when there is none. */
  readonly assets?: readonly UpdateAsset[];
  /** Signature of {@link manifestPayload}, in the encoding of the verifier. */
  readonly signature: string;
}

export interface UpdateRequest {
  readonly endpoint: string;
  readonly channel: string;
  readonly platform: UpdatePlatform;
  readonly runtimeVersion: string;
  readonly currentId: string;
}

/** Talks to the update server. */
export interface UpdateTransport {
  /** The newest update for the request, as the server sent it, or `null` when there is none. */
  check(request: UpdateRequest, signal?: AbortSignal): Promise<unknown>;
  download(manifest: UpdateManifest, signal?: AbortSignal): Promise<Uint8Array>;
  /** Downloads one asset. Without it, an update that has assets is refused. */
  downloadAsset?(asset: UpdateAsset, signal?: AbortSignal): Promise<Uint8Array>;
}

/** Cryptography of the platform. The public key ships inside the app, never in the answer of the server. */
export interface UpdateVerifier {
  verify(payload: Uint8Array, signature: string): Promise<boolean>;
  /** SHA-256 in lower-case hexadecimal. */
  sha256(bytes: Uint8Array): Promise<string>;
}

/** Writes a checked bundle and its assets where the native side starts it from, and restarts the app or waits for the next launch. */
export interface UpdateInstaller {
  install(manifest: UpdateManifest, bundle: Uint8Array, assets: readonly DownloadedAsset[]): Promise<void>;
}

export interface UpdatesOptions {
  /** Address of the update server. Without it the hook does nothing. */
  endpoint?: string | undefined;
  channel?: string | undefined;
  platform: UpdatePlatform;
  runtimeVersion: string;
  /**
   * The bundle that is running; for the one built into the app, any id and the time of the build, in epoch ms. Required to
   * turn the hook on: without it there is no telling an old update, whose signature is still good, from a new one.
   */
  current?: { readonly id: string; readonly createdAt: number } | undefined;
  transport?: UpdateTransport | undefined;
  verifier?: UpdateVerifier | undefined;
  installer?: UpdateInstaller | undefined;
  /** Largest update accepted, bundle and assets together. Default 50 MiB. */
  maxBytes?: number;
}

type UpdatePart = 'endpoint' | 'channel' | 'current' | 'transport' | 'verifier' | 'installer';

/** Why an update was refused. */
export type UpdateRefusal = 'invalid-manifest' | 'wrong-target' | 'not-newer' | 'bad-signature' | 'bad-bundle' | 'bad-asset' | 'unsupported-assets' | 'unchecked';

export type UpdateCheck =
  /** Not configured: `missing` lists what the hook still needs. */
  | { readonly status: 'disabled'; readonly missing: readonly UpdatePart[] }
  | { readonly status: 'up-to-date' }
  | { readonly status: 'available'; readonly manifest: UpdateManifest }
  | { readonly status: 'refused'; readonly reason: UpdateRefusal }
  | { readonly status: 'failed'; readonly error: unknown };

export type UpdateApplication = { readonly status: 'applied' } | Exclude<UpdateCheck, { status: 'up-to-date' | 'available' }>;

export interface Updates {
  /** `false` until every part is configured; then `checkForUpdate` and `applyUpdate` answer `disabled` and call nothing. */
  readonly enabled: boolean;
  /** Asks the server and checks the signature, the target and the age of the answer. Never rejects. */
  checkForUpdate(signal?: AbortSignal): Promise<UpdateCheck>;
  /** Downloads, checks size and SHA-256 and installs. Takes only a manifest `checkForUpdate` of this object gave. Never rejects. */
  applyUpdate(manifest: UpdateManifest, signal?: AbortSignal): Promise<UpdateApplication>;
}

/**
 * The bytes the server signs: a version line, then the fields in this order, each as a JSON string or number on its own
 * line. JSON escapes line breaks, so no value can pass for another field. An update with assets has another version line and
 * one more line per asset, so taking the assets out, or adding one, breaks the signature.
 */
export function manifestPayload(manifest: Omit<UpdateManifest, 'signature'>): Uint8Array<ArrayBuffer> {
  const { id, channel, platform, runtimeVersion, createdAt, bundleUrl, size, sha256, assets = [] } = manifest;
  const lines = [id, channel, platform, runtimeVersion, createdAt, bundleUrl, size, sha256].map((value) => JSON.stringify(value));
  const files = assets.map((asset) => JSON.stringify([asset.path, asset.url, asset.size, asset.sha256]));
  return new TextEncoder().encode([assets.length === 0 ? 'tupik-update-v1' : 'tupik-update-v2', ...lines, ...files].join('\n'));
}

/** Most assets in a manifest: the app refuses one with more. The update server takes no higher limit. */
export const MAX_MANIFEST_ASSETS = 2000;

/**
 * Most bytes of a manifest: `createUpdateTransport` reads no further, because its signature is checked after. With the most assets,
 * each with the longest path, it has about 2 MiB.
 */
export const MAX_MANIFEST_BYTES = 4 * 1024 * 1024;
const PARALLEL_DOWNLOADS = 4;

const isCount = (field: unknown): field is number => Number.isSafeInteger(field) && (field as number) > 0;
const isHttps = (field: unknown): field is string => typeof field === 'string' && field.startsWith('https://');
const isSha256 = (field: unknown): field is string => typeof field === 'string' && /^[0-9a-f]{64}$/.test(field);

/** A path that stays inside the folder of the update, on every platform. */
export function isAssetPath(path: unknown): path is string {
  if (typeof path !== 'string' || path.length > 512 || !/^[A-Za-z0-9_@()[\]+=, ./-]+$/.test(path)) return false;
  return path.split('/').every((part) => part !== '' && !/^\.+$/.test(part));
}

function readAssets(value: unknown): readonly UpdateAsset[] | undefined {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_MANIFEST_ASSETS) return undefined;
  const assets: UpdateAsset[] = [];
  const paths = new Set<string>();
  for (const entry of value as unknown[]) {
    if (typeof entry !== 'object' || entry === null) return undefined;
    const { path, url, size, sha256 } = entry as Record<string, unknown>;
    // An empty file is a valid asset; an empty bundle is not.
    if (!isAssetPath(path) || paths.has(path) || !isHttps(url) || !isSha256(sha256) || (size !== 0 && !isCount(size))) return undefined;
    paths.add(path);
    assets.push(Object.freeze({ path, url, size, sha256 }));
  }
  return Object.freeze(assets);
}

function readManifest(value: unknown, maxBytes: number): UpdateManifest | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { id, channel, platform, runtimeVersion, createdAt, bundleUrl, size, sha256, signature, ...rest } = value as Record<string, unknown>;
  const text = (field: unknown): field is string => typeof field === 'string' && field !== '';
  if (!text(id) || !text(channel) || !text(runtimeVersion) || !text(signature)) return undefined;
  if (platform !== 'ios' && platform !== 'android') return undefined;
  if (!isCount(createdAt) || !isCount(size) || !isHttps(bundleUrl) || !isSha256(sha256)) return undefined;
  const assets = readAssets(rest['assets']);
  if (assets === undefined || assets.reduce((total, asset) => total + asset.size, size) > maxBytes) return undefined;
  const fields: UpdateManifest = { id, channel, platform, runtimeVersion, createdAt, bundleUrl, size, sha256, signature };
  return Object.freeze(assets.length === 0 ? fields : { ...fields, assets });
}

/**
 * Over-the-air updates, as ports: the server, the cryptography and the native installation come from outside. Until all
 * of them are given, nothing is asked, downloaded or installed. A transport without a verifier stays off.
 */
export function createUpdates(options: UpdatesOptions): Updates {
  const { endpoint, channel, platform, runtimeVersion, transport, verifier, installer } = options;
  // A date that cannot be compared, such as the NaN of an empty variable, would let every update through.
  const current = options.current !== undefined && options.current.id !== '' && isCount(options.current.createdAt) ? options.current : undefined;
  const maxBytes = options.maxBytes ?? 50 * 1024 * 1024;
  const parts = { endpoint, channel, current, transport, verifier, installer };
  const missing = (Object.keys(parts) as UpdatePart[]).filter((part) => parts[part] === undefined || parts[part] === '');
  if (endpoint === undefined || endpoint === '' || channel === undefined || channel === '' || current === undefined || transport === undefined || verifier === undefined || installer === undefined) {
    const disabled = { status: 'disabled', missing } as const;
    return { enabled: false, checkForUpdate: async () => disabled, applyUpdate: async () => disabled };
  }
  if (!endpoint.startsWith('https://')) throw new TypeError('The update endpoint must be https');

  /** Manifests that passed every check. `applyUpdate` takes no other. */
  const checked = new WeakSet<UpdateManifest>();
  let applying: Promise<UpdateApplication> | undefined;

  const check = async (signal: AbortSignal | undefined): Promise<UpdateCheck> => {
    const answer = await transport.check({ endpoint, channel, platform, runtimeVersion, currentId: current.id }, signal);
    if (answer === null || answer === undefined) return { status: 'up-to-date' };
    const manifest = readManifest(answer, maxBytes);
    if (manifest === undefined) return { status: 'refused', reason: 'invalid-manifest' };
    // The signature first: the other answers then talk about what the publisher signed.
    if ((await verifier.verify(manifestPayload(manifest), manifest.signature)) !== true) return { status: 'refused', reason: 'bad-signature' };
    if (manifest.channel !== channel || manifest.platform !== platform || manifest.runtimeVersion !== runtimeVersion) {
      return { status: 'refused', reason: 'wrong-target' };
    }
    if (manifest.id === current.id) return { status: 'up-to-date' };
    // An old manifest has a good signature too: replaying it would bring back a fixed bug.
    if (manifest.createdAt <= current.createdAt) return { status: 'refused', reason: 'not-newer' };
    checked.add(manifest);
    return { status: 'available', manifest };
  };

  const matches = async (bytes: Uint8Array, file: { readonly size: number; readonly sha256: string }): Promise<boolean> =>
    bytes.byteLength === file.size && (await verifier.sha256(bytes)) === file.sha256;

  /** The checked assets in the order of the manifest, or `undefined` when one is not what was signed. */
  const downloadAssets = async (
    assets: readonly UpdateAsset[],
    download: (asset: UpdateAsset) => Promise<Uint8Array>,
  ): Promise<readonly DownloadedAsset[] | undefined> => {
    const files: DownloadedAsset[] = [];
    let next = 0;
    let stopped = false;
    const worker = async (): Promise<void> => {
      while (!stopped && next < assets.length) {
        const index = next++;
        const asset = assets[index] as UpdateAsset; // the index is under the length
        try {
          const bytes = await download(asset);
          if (await matches(bytes, asset)) files[index] = { ...asset, bytes };
          else stopped = true;
        } catch (error) {
          stopped = true;
          throw error;
        }
      }
    };
    await Promise.all(Array.from({ length: PARALLEL_DOWNLOADS }, worker));
    return stopped ? undefined : files;
  };

  const apply = async (manifest: UpdateManifest, signal: AbortSignal | undefined): Promise<UpdateApplication> => {
    const wanted = manifest.assets ?? [];
    if (wanted.length > 0 && transport.downloadAsset === undefined) return { status: 'refused', reason: 'unsupported-assets' };
    const bundle = await transport.download(manifest, signal);
    if (!(await matches(bundle, manifest))) return { status: 'refused', reason: 'bad-bundle' };
    const assets = await downloadAssets(wanted, (asset) => {
      if (signal?.aborted === true) throw signal.reason;
      return (transport as Required<UpdateTransport>).downloadAsset(asset, signal); // present: checked above
    });
    // Nothing is installed unless every file is the signed one.
    if (assets === undefined) return { status: 'refused', reason: 'bad-asset' };
    if (signal?.aborted === true) throw signal.reason;
    await installer.install(manifest, bundle, assets);
    return { status: 'applied' };
  };

  return {
    enabled: true,
    checkForUpdate: (signal) => check(signal).catch((error: unknown) => ({ status: 'failed', error })),
    async applyUpdate(manifest, signal) {
      if (!checked.has(manifest)) return { status: 'refused', reason: 'unchecked' };
      // One installation at a time; a second call gets the result of the first.
      applying ??= apply(manifest, signal)
        .catch((error: unknown): UpdateApplication => ({ status: 'failed', error }))
        .finally(() => { applying = undefined; });
      return applying;
    },
  };
}
