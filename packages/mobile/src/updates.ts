export type UpdatePlatform = 'ios' | 'android';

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
}

/** Cryptography of the platform. The public key ships inside the app, never in the answer of the server. */
export interface UpdateVerifier {
  verify(payload: Uint8Array, signature: string): Promise<boolean>;
  /** SHA-256 in lower-case hexadecimal. */
  sha256(bytes: Uint8Array): Promise<string>;
}

/** Writes a checked bundle where the native side starts it from, and restarts the app or waits for the next launch. */
export interface UpdateInstaller {
  install(manifest: UpdateManifest, bundle: Uint8Array): Promise<void>;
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
  /** Largest bundle accepted. Default 50 MiB. */
  maxBytes?: number;
}

type UpdatePart = 'endpoint' | 'channel' | 'current' | 'transport' | 'verifier' | 'installer';

/** Why an update was refused. */
export type UpdateRefusal = 'invalid-manifest' | 'wrong-target' | 'not-newer' | 'bad-signature' | 'bad-bundle' | 'unchecked';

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
 * line. JSON escapes line breaks, so no value can pass for another field.
 */
export function manifestPayload(manifest: Omit<UpdateManifest, 'signature'>): Uint8Array {
  const { id, channel, platform, runtimeVersion, createdAt, bundleUrl, size, sha256 } = manifest;
  const lines = [id, channel, platform, runtimeVersion, createdAt, bundleUrl, size, sha256].map((value) => JSON.stringify(value));
  return new TextEncoder().encode(['tupik-update-v1', ...lines].join('\n'));
}

const isCount = (field: unknown): field is number => Number.isSafeInteger(field) && (field as number) > 0;

function readManifest(value: unknown, maxBytes: number): UpdateManifest | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { id, channel, platform, runtimeVersion, createdAt, bundleUrl, size, sha256, signature } = value as Record<string, unknown>;
  const text = (field: unknown): field is string => typeof field === 'string' && field !== '';
  if (!text(id) || !text(channel) || !text(runtimeVersion) || !text(signature) || !text(bundleUrl) || !text(sha256)) return undefined;
  if (platform !== 'ios' && platform !== 'android') return undefined;
  if (!isCount(createdAt) || !isCount(size) || size > maxBytes) return undefined;
  if (!bundleUrl.startsWith('https://') || !/^[0-9a-f]{64}$/.test(sha256)) return undefined;
  return Object.freeze({ id, channel, platform, runtimeVersion, createdAt, bundleUrl, size, sha256, signature });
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

  const apply = async (manifest: UpdateManifest, signal: AbortSignal | undefined): Promise<UpdateApplication> => {
    const bundle = await transport.download(manifest, signal);
    if (bundle.byteLength !== manifest.size || (await verifier.sha256(bundle)) !== manifest.sha256) {
      return { status: 'refused', reason: 'bad-bundle' };
    }
    if (signal?.aborted === true) throw signal.reason;
    await installer.install(manifest, bundle);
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
