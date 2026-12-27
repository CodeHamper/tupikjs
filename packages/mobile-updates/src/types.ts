import type { UpdatePlatform } from '@tupik/mobile';

/** One line of updates: each one has its own history, rollout and rollback. */
export interface UpdateTarget {
  readonly appId: string;
  readonly channel: string;
  readonly platform: UpdatePlatform;
  /** Version of the native code the bundle was made for. */
  readonly runtimeVersion: string;
}

/** Identifies a release, and the folder of its files: `appId/channel/releaseId`. */
export interface ReleaseKey {
  readonly appId: string;
  readonly channel: string;
  readonly releaseId: string;
}

export interface FileRef {
  readonly size: number;
  /** Lower-case hexadecimal. */
  readonly sha256: string;
}

export interface AssetRef extends FileRef {
  readonly path: string;
}

/** What a publication is made of. It never changes: other content needs another `releaseId`. */
export interface Release extends UpdateTarget, ReleaseKey {
  readonly bundle: FileRef;
  readonly assets: readonly AssetRef[];
  /** Epoch ms. */
  readonly createdAt: number;
}

/** One signed manifest that was put at the end of a target: a new release, or an earlier one brought back. */
export interface Deployment {
  /** `id` of the manifest. The one of a publication is its `releaseId`. */
  readonly id: string;
  readonly releaseId: string;
  readonly kind: 'publish' | 'rollback';
  /** The deployment that devices outside the rollout get, and that a rollback goes back to. Always complete. */
  readonly baseId: string | null;
  /** For a rollback, the deployment it took out. */
  readonly replacedId?: string;
  /** Percentage of installations, 0 to 100. */
  readonly rollout: number;
  /** `createdAt` of the manifest, in epoch ms. */
  readonly createdAt: number;
  readonly signature: string;
  /** Start of the address of the files when it was signed: a server that moves keeps serving what is already published. */
  readonly filesUrl: string;
  /** Name of the token, or repository and run of the workflow. */
  readonly by: string;
}

/** The state of a target, saved as one document: a change is one conditional write. */
export interface Timeline {
  /** In order; the last one is current. */
  readonly deployments: readonly Deployment[];
  /** Releases whose files are being deleted. Their ids cannot be used until it ends. */
  readonly pruning: readonly string[];
}

export interface StoredTimeline {
  readonly timeline: Timeline;
  readonly revision: number;
}

export interface InstallRecord extends UpdateTarget {
  /** SHA-256 of the app and the installation id: the id itself is not stored. */
  readonly installation: string;
  /** `built-in` for the bundle that came with the app. */
  readonly releaseId: string;
  /** Epoch ms of the start of the day, in UTC. */
  readonly day: number;
}

export interface AdoptionRow {
  readonly platform: UpdatePlatform;
  readonly runtimeVersion: string;
  readonly releaseId: string;
  readonly installations: number;
}

/** Where releases, timelines and adoption live. `createMemoryReleaseStore` and `createSqlReleaseStore` implement it. */
export interface ReleaseStore {
  /** Saves a new release. `false`, writing nothing, when the key is taken. */
  createRelease(release: Release): Promise<boolean>;
  getRelease(key: ReleaseKey): Promise<Release | undefined>;
  listReleases(appId: string): Promise<readonly Release[]>;
  deleteRelease(key: ReleaseKey): Promise<void>;
  getTimeline(target: UpdateTarget): Promise<StoredTimeline | undefined>;
  /**
   * Replaces the timeline only when its revision is still `expected` (`undefined`: there is none yet), and answers whether
   * it did. This has to be atomic: publications, rollbacks and cleanups that run at the same time rely on it.
   */
  saveTimeline(target: UpdateTarget, timeline: Timeline, expected: number | undefined): Promise<boolean>;
  /** Keeps the latest record of each installation of an app. */
  recordInstall(record: InstallRecord): Promise<void>;
  /** Most installations first. The SQL stores answer the 500 largest rows. */
  adoption(appId: string, channel: string, sinceDay: number): Promise<readonly AdoptionRow[]>;
  deleteInstalls(appId: string, beforeDay: number): Promise<void>;
}

export interface StoredAsset {
  readonly size: number;
  readonly body: ReadableStream<Uint8Array> | Uint8Array<ArrayBuffer>;
}

/** Where the files live. `createS3AssetStore`, `createR2AssetStore` and `createMemoryAssetStore` implement it. */
export interface AssetStore {
  /** `file` was already checked against `bytes`. Writing the same key again is harmless. */
  put(key: string, bytes: Uint8Array<ArrayBuffer>, file: FileRef): Promise<void>;
  get(key: string): Promise<StoredAsset | undefined>;
  head(key: string): Promise<{ readonly size: number } | undefined>;
  /** Deleting a key that does not exist is not an error. */
  delete(key: string): Promise<void>;
}

/** Signs the payload of a manifest. The key belongs to whoever publishes: usually the CI of the app. */
export interface Signer {
  sign(payload: Uint8Array<ArrayBuffer>): Promise<string>;
}

export interface Verifier {
  verify(payload: Uint8Array<ArrayBuffer>, signature: string): Promise<boolean>;
}

/** One app of the server. Give each app its own pair of keys: the app does not check the id of the app in a manifest. */
export interface UpdatesApp {
  readonly id: string;
  /** Checks what is published, with the public key that ships in the app. */
  readonly verifier: Verifier;
  /**
   * Optional: lets the server sign a rollback, so that a token is enough to roll back. Without it, whoever rolls back signs,
   * and a server that is broken into cannot sign anything.
   */
  readonly signer?: Signer;
}

export type UpdatesApps = readonly UpdatesApp[] | ((appId: string) => Promise<UpdatesApp | undefined>);

/** `read` covers adoption. Any scope can read the status of its channels, which publishing needs. */
export type Scope = 'publish' | 'rollout' | 'rollback' | 'read';

/** What a credential may do, on one app. */
export interface Grant {
  readonly appId: string;
  readonly scopes: readonly Scope[];
  /** Absent: every channel of the app. */
  readonly channels?: readonly string[];
  /** Kept in the history of each deployment. Do not put personal data here. */
  readonly by: string;
}

/**
 * Turns the bearer token of a request into what it may do, or `undefined` when it does not know it. With several grants, one of
 * them has to cover the operation by itself: the app of one is never joined to the scopes or channels of another.
 */
export type Authenticator = (token: string) => Promise<Grant | readonly Grant[] | undefined>;
