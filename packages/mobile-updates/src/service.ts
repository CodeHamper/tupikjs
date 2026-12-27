import { HttpError } from '@tupik/core';
import { isAssetPath, manifestPayload, MAX_MANIFEST_ASSETS } from '@tupik/mobile';
import type { UpdateManifest } from '@tupik/mobile';
import { sha256Hex } from './crypto.js';
import { buildManifest, isAsPublished } from './manifest.js';
import { APP_ID, BUILT_IN, fileKey, rollbackId, targetKey, trimSlash } from './names.js';
import { baseOf, headOf, selectDeployment } from './rollout.js';
import type {
  AdoptionRow,
  AssetRef,
  AssetStore,
  Deployment,
  FileRef,
  Release,
  ReleaseKey,
  ReleaseStore,
  StoredAsset,
  StoredTimeline,
  Timeline,
  UpdatesApp,
  UpdatesApps,
  UpdateTarget,
} from './types.js';

const DAY_MS = 86_400_000;
/** How far ahead of this server the clock of a publisher may be. A date far in the future would block every later update. */
const CLOCK_SKEW_MS = 5 * 60_000;
const WRITE_ATTEMPTS = 5;
const PARALLEL_STORAGE_CALLS = 8;

export interface UpdatesServiceOptions {
  readonly apps: UpdatesApps;
  readonly releases: ReleaseStore;
  readonly assets: AssetStore;
  /** `https` address where this server is reached. It is part of what is signed. */
  readonly publicUrl: string;
  /**
   * `https` address of the files, when a CDN or a public bucket serves them under the same keys. Default: this server
   * (`<publicUrl>/v1/files`).
   */
  readonly filesUrl?: string;
  /**
   * Largest release accepted, in bytes, bundle and assets together. Default 50 MiB, as `maxBytes` of `createUpdates`: an app
   * refuses a larger one.
   */
  readonly maxReleaseBytes?: number;
  /** Most assets in a release. Default 1000. At most 2000 (`MAX_MANIFEST_ASSETS` of `@tupik/mobile`): an app refuses more. */
  readonly maxAssets?: number;
  /** Clock, for tests. */
  readonly now?: () => number;
}

export interface ReleaseInput extends UpdateTarget, ReleaseKey {
  readonly bundle: FileRef;
  readonly assets: readonly AssetRef[];
}

/** What the publisher signed: the server rebuilds the rest of the manifest. */
export interface ManifestSignature {
  readonly createdAt: number;
  readonly signature: string;
}

/** A release with the signed deployment that published it, or `null` while it is not finished. */
export interface PublishedRelease extends Release {
  readonly publication: Deployment | null;
}

export interface PrepareResult {
  /** `active`: it was published before, and there is nothing left to do. */
  readonly state: 'pending' | 'active';
  /** SHA-256 of the files that still have to be uploaded. */
  readonly missing: readonly string[];
}

export interface DeploymentResult {
  readonly deployment: Deployment;
  /** `true` when an earlier call did it. */
  readonly replayed: boolean;
}

export interface RollbackInput {
  /** The deployment to take out. It must still be the current one. */
  readonly from: string;
  /** Default: the release under the current one. */
  readonly to?: string | undefined;
  /** Required unless the app has a signer on the server. */
  readonly manifest?: ManifestSignature | undefined;
}

export interface TargetStatus {
  /** Start of the address of the files, needed to sign. */
  readonly filesUrl: string;
  readonly current: Deployment | null;
  /** Where a rollback goes by default. */
  readonly previous: Deployment | null;
  /** Newest first, at most 20. */
  readonly history: readonly Deployment[];
}

export interface Adoption {
  /** First day counted, `YYYY-MM-DD` in UTC. */
  readonly since: string;
  readonly installations: number;
  readonly releases: readonly (AdoptionRow & { /** 0 to 1. */ readonly share: number })[];
}

export interface PruneOptions {
  /** Most recent releases to keep in each target, besides the ones in use. Default 10. */
  readonly keep?: number;
  /** Age after which a publication that never finished is removed. Default 1 day. */
  readonly abandonedAfterMs?: number;
  /** Installations not seen for this many days leave the adoption numbers. Default 90. */
  readonly installRetentionDays?: number;
}

export interface UpdatesService {
  /** Declares a release and answers which files are missing. The same content can be sent again. */
  prepare(input: ReleaseInput): Promise<PrepareResult>;
  /** Stores one declared file after checking its size and SHA-256. */
  upload(key: ReleaseKey, sha256: string, read: (limit: number) => Promise<Uint8Array<ArrayBuffer>>): Promise<void>;
  /** Checks that every file is there and the signature is good, then makes the release current. */
  activate(key: ReleaseKey, manifest: ManifestSignature, rollout: number, by: string): Promise<DeploymentResult>;
  setRollout(target: UpdateTarget, deploymentId: string, percentage: number): Promise<Deployment>;
  /** Makes an earlier release current again. No file is copied, moved or deleted. */
  rollback(target: UpdateTarget, input: RollbackInput, by: string): Promise<DeploymentResult>;
  /** The signed manifest for an installation, or `undefined` when it has nothing to install. */
  manifest(target: UpdateTarget, installationId?: string, currentId?: string): Promise<UpdateManifest | undefined>;
  file(key: ReleaseKey, sha256: string): Promise<StoredAsset | undefined>;
  release(key: ReleaseKey): Promise<PublishedRelease>;
  status(target: UpdateTarget): Promise<TargetStatus>;
  recordInstall(target: UpdateTarget, installationId: string, updateId: string): Promise<void>;
  adoption(appId: string, channel: string, days?: number): Promise<Adoption>;
  /**
   * Deletes the files of old releases and of publications that never finished. The current release, the one under it and
   * the most recent ones stay. Run it on a schedule. Answers the releases removed.
   */
  prune(appId: string, options?: PruneOptions): Promise<readonly ReleaseKey[]>;
}

const fail = (status: number, code: string, message: string): HttpError => new HttpError(message, { status, code });
const beingRemoved = (): HttpError => fail(409, 'RELEASE_BEING_REMOVED', 'A release with this id is being removed; use another id');
const EMPTY: Timeline = { deployments: [], pruning: [] };

function httpsUrl(url: string, label: string): string {
  if (!URL.canParse(url) || !url.startsWith('https://')) throw new TypeError(`${label} must be an https address: the app refuses any other`);
  return trimSlash(url);
}

/** Runs `work` for each item, a few at a time. */
async function each<T>(items: readonly T[], work: (item: T) => Promise<void>): Promise<void> {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(PARALLEL_STORAGE_CALLS, queue.length) }, async () => {
      for (let item = queue.pop(); item !== undefined; item = queue.pop()) await work(item);
    }),
  );
}

/** One entry per distinct file: two assets with the same content share it. */
function filesOf(release: { readonly bundle: FileRef; readonly assets: readonly FileRef[] }): ReadonlyMap<string, FileRef> {
  return new Map([release.bundle, ...release.assets].map((file) => [file.sha256, file]));
}

const contentOf = ({ platform, runtimeVersion, bundle, assets }: ReleaseInput): string =>
  JSON.stringify([platform, runtimeVersion, bundle.sha256, bundle.size, assets.map(({ path, sha256, size }) => [path, sha256, size])]);

/** The deployment that published a release, not one that brought it back. */
const publicationOf = (timeline: Timeline | undefined, releaseId: string): Deployment | undefined =>
  timeline?.deployments.find(({ id, kind }) => id === releaseId && kind === 'publish');

const targetOf = ({ appId, channel, platform, runtimeVersion }: UpdateTarget): UpdateTarget => ({ appId, channel, platform, runtimeVersion });

/** The rules of the server, without HTTP. `createUpdatesServer` puts the API on top of it. */
export function createUpdatesService(options: UpdatesServiceOptions): UpdatesService {
  const { releases, assets, apps } = options;
  const filesUrl = options.filesUrl === undefined ? `${httpsUrl(options.publicUrl, 'publicUrl')}/v1/files` : httpsUrl(options.filesUrl, 'filesUrl');
  const maxReleaseBytes = options.maxReleaseBytes ?? 50 * 1024 * 1024;
  const maxAssets = options.maxAssets ?? 1000;
  const now = options.now ?? Date.now;
  if (!Number.isSafeInteger(maxAssets) || maxAssets < 0 || maxAssets > MAX_MANIFEST_ASSETS) {
    throw new RangeError(`maxAssets must be an integer from 0 to ${MAX_MANIFEST_ASSETS}: the apps refuse an update with more assets`);
  }

  if (typeof apps !== 'function') {
    for (const { id } of apps) if (!APP_ID.test(id)) throw new TypeError(`apps: "${id}" must have lower-case letters, digits, "-" and "_"`);
    if (new Set(apps.map(({ id }) => id)).size !== apps.length) throw new TypeError('apps: two apps have the same id');
  }

  const appOf = async (appId: string): Promise<UpdatesApp> => {
    const app = typeof apps === 'function' ? await apps(appId) : apps.find(({ id }) => id === appId);
    if (app === undefined) throw fail(404, 'APP_NOT_FOUND', 'There is no such app');
    return app;
  };

  const releaseOf = async (key: ReleaseKey): Promise<Release> => {
    const release = await releases.getRelease(key);
    if (release === undefined) throw fail(404, 'RELEASE_NOT_FOUND', 'There is no such release');
    return release;
  };

  /**
   * Applies `change` to the timeline and saves it if nobody else did in between; otherwise reads it again and starts over.
   * `change` answers `undefined` for the timeline when there is nothing to save.
   */
  async function update<T>(
    target: UpdateTarget,
    change: (timeline: Timeline) => Promise<readonly [timeline: Timeline | undefined, result: T]>,
  ): Promise<T> {
    for (let attempt = 0; attempt < WRITE_ATTEMPTS; attempt += 1) {
      const stored: StoredTimeline | undefined = await releases.getTimeline(target);
      const [timeline, result] = await change(stored?.timeline ?? EMPTY);
      if (timeline === undefined || (await releases.saveTimeline(target, timeline, stored?.revision))) return result;
    }
    throw fail(409, 'CONCURRENT_CHANGE', 'Other changes to this channel are running; try again');
  }

  const checkSignature = async (
    app: UpdatesApp,
    release: Release,
    id: string,
    { createdAt, signature }: ManifestSignature,
    head: Deployment | undefined,
  ): Promise<void> => {
    if (createdAt > now() + CLOCK_SKEW_MS) throw fail(422, 'DATE_IN_FUTURE', 'createdAt is in the future; check the clock of the publisher');
    if (head !== undefined && createdAt <= head.createdAt) {
      throw fail(409, 'NOT_NEWER', 'createdAt must be after the one of the current deployment, or the apps would refuse it');
    }
    if (!(await app.verifier.verify(manifestPayload(buildManifest(release, id, createdAt, filesUrl)), signature))) {
      throw fail(422, 'BAD_SIGNATURE', 'The signature does not match the manifest and the public key of the app');
    }
  };

  async function missingFiles(release: Release): Promise<string[]> {
    const missing: string[] = [];
    await each([...filesOf(release).values()], async ({ sha256, size }) => {
      if ((await assets.head(fileKey(release, sha256)))?.size !== size) missing.push(sha256);
    });
    return missing.sort();
  }

  async function pruneTarget(target: UpdateTarget, stored: readonly Release[], keep: number, abandonedBefore: number): Promise<ReleaseKey[]> {
    // First they leave the timeline, in one write that fails if a rollback or a publication got there first. Only then are
    // the files deleted, so no manifest ever points at a file that is going away.
    const doomed = await update(target, async (timeline) => {
      const head = headOf(timeline);
      const byRecency = [...new Set(timeline.deployments.map(({ releaseId }) => releaseId).reverse())];
      const kept = new Set([...byRecency.slice(0, keep), head?.releaseId, baseOf(timeline, head)?.releaseId]);
      const ids = new Set(timeline.pruning);
      for (const { releaseId, createdAt } of stored) {
        if (byRecency.includes(releaseId) ? !kept.has(releaseId) : createdAt < abandonedBefore) ids.add(releaseId);
      }
      if (ids.size === 0) return [undefined, []];
      const pruned: Timeline = { deployments: timeline.deployments.filter(({ releaseId }) => !ids.has(releaseId)), pruning: [...ids] };
      return [pruned, [...ids]];
    });
    const removed: ReleaseKey[] = [];
    for (const releaseId of doomed) {
      const key = { appId: target.appId, channel: target.channel, releaseId };
      const release = await releases.getRelease(key);
      // The id may have gone to another platform or runtime version after a cleanup that was cut.
      if (release !== undefined && targetKey(release) === targetKey(target)) {
        await each([...filesOf(release).keys()], (sha256) => assets.delete(fileKey(key, sha256)));
        await releases.deleteRelease(key);
        removed.push(key);
      }
    }
    if (doomed.length > 0) {
      await update(target, async (timeline) => [{ ...timeline, pruning: timeline.pruning.filter((id) => !doomed.includes(id)) }, undefined]);
    }
    return removed;
  }

  return {
    async prepare(input) {
      await appOf(input.appId);
      if (input.releaseId === BUILT_IN) throw fail(422, 'INVALID_RELEASE', `"${BUILT_IN}" is the name of the bundle that came with the app`);
      if (input.assets.length > maxAssets) throw fail(422, 'TOO_MANY_ASSETS', `A release has at most ${maxAssets} assets`);
      if (new Set(input.assets.map(({ path }) => path)).size !== input.assets.length || !input.assets.every(({ path }) => isAssetPath(path))) {
        throw fail(422, 'INVALID_RELEASE', 'Each asset needs a relative path of its own, without ".."');
      }
      const files = [input.bundle, ...input.assets];
      if (files.reduce((total, { size }) => total + size, 0) > maxReleaseBytes) {
        throw fail(413, 'RELEASE_TOO_LARGE', `A release has at most ${maxReleaseBytes} bytes, or the apps would refuse it`);
      }
      if (files.some(({ sha256, size }) => filesOf(input).get(sha256)?.size !== size)) {
        throw fail(422, 'INVALID_RELEASE', 'The same SHA-256 is declared with two sizes');
      }

      const { timeline = EMPTY } = (await releases.getTimeline(input)) ?? {};
      if (timeline.pruning.includes(input.releaseId)) throw beingRemoved();

      const { appId, channel, platform, runtimeVersion, releaseId, bundle, assets: declared } = input;
      const created: Release = { appId, channel, platform, runtimeVersion, releaseId, bundle, assets: declared, createdAt: now() };
      const release = (await releases.createRelease(created)) ? created : await releaseOf(input);
      if (contentOf(release) !== contentOf(input)) {
        throw fail(409, 'RELEASE_CONFLICT', 'This release id was used for other content; a release never changes, use another id');
      }
      if (timeline.deployments.some(({ id }) => id === releaseId)) return { state: 'active', missing: [] };
      return { state: 'pending', missing: await missingFiles(release) };
    },

    async upload(key, sha256, read) {
      const release = await releaseOf(key);
      const file = filesOf(release).get(sha256);
      if (file === undefined) throw fail(404, 'FILE_NOT_DECLARED', 'The release does not declare this file');
      const bytes = await read(file.size);
      if (bytes.byteLength !== file.size || (await sha256Hex(bytes)) !== sha256) {
        throw fail(422, 'FILE_MISMATCH', 'The content does not match the declared size and SHA-256');
      }
      await assets.put(fileKey(key, sha256), bytes, file);
    },

    async activate(key, manifest, rollout, by) {
      const app = await appOf(key.appId);
      const target = targetOf(await releaseOf(key));
      return update<DeploymentResult>(target, async (timeline) => {
        const done = timeline.deployments.find(({ id }) => id === key.releaseId);
        if (done !== undefined) return [undefined, { deployment: done, replayed: true }];
        // Read again after the timeline: a cleanup that removed the release in between changed the revision too.
        const release = await releaseOf(key);
        if (timeline.pruning.includes(key.releaseId)) throw beingRemoved();
        const head = headOf(timeline);
        await checkSignature(app, release, key.releaseId, manifest, head);
        if ((await missingFiles(release)).length > 0) throw fail(409, 'FILES_MISSING', 'Upload every file of the release first');
        const deployment: Deployment = {
          id: key.releaseId,
          releaseId: key.releaseId,
          kind: 'publish',
          // An unfinished rollout is replaced: what is under it is under the new one too, so the base is always complete.
          baseId: head === undefined ? null : head.rollout >= 100 ? head.id : head.baseId,
          rollout,
          createdAt: manifest.createdAt,
          signature: manifest.signature,
          filesUrl,
          by,
        };
        return [{ ...timeline, deployments: [...timeline.deployments, deployment] }, { deployment, replayed: false }];
      });
    },

    async setRollout(target, deploymentId, percentage) {
      return update(target, async (timeline) => {
        const head = headOf(timeline);
        if (head?.id !== deploymentId) throw fail(409, 'NOT_CURRENT', 'Only the current deployment has a rollout to change');
        if (head.kind === 'rollback' && percentage < 100) throw fail(409, 'ROLLBACK_IS_COMPLETE', 'A rollback always goes to every device');
        const deployment: Deployment = { ...head, rollout: percentage };
        return [{ ...timeline, deployments: [...timeline.deployments.slice(0, -1), deployment] }, deployment];
      });
    },

    async rollback(target, { from, to, manifest }, by) {
      const app = await appOf(target.appId);
      return update<DeploymentResult>(target, async (timeline) => {
        const head = headOf(timeline);
        if (head?.kind === 'rollback' && head.replacedId === from && (to === undefined || to === head.releaseId)) {
          return [undefined, { deployment: head, replayed: true }];
        }
        if (head?.id !== from) throw fail(409, 'NOT_CURRENT', 'The current deployment is another one; check the status and try again');
        const base = baseOf(timeline, head);
        const releaseId = to ?? base?.releaseId;
        if (releaseId === undefined) {
          throw fail(409, 'NO_PREVIOUS_RELEASE', 'There is no earlier release here; set the rollout to 0 and publish a fixed one');
        }
        const original = publicationOf(timeline, releaseId);
        if (original === undefined) throw fail(404, 'RELEASE_NOT_FOUND', 'That release was not published here, or was removed');
        if (releaseId === head.releaseId) throw fail(409, 'ALREADY_CURRENT', 'That release is the current one');

        const release = await releaseOf({ appId: target.appId, channel: target.channel, releaseId });
        if ((await missingFiles(release)).length > 0) throw fail(409, 'FILES_MISSING', 'Files of that release are no longer in the storage');
        let signed = manifest;
        if (signed === undefined) {
          if (app.signer === undefined) throw fail(422, 'SIGNATURE_REQUIRED', 'This app has no signer on the server: sign the rollback with the key of the app');
          if (!(await isAsPublished(release, original, { ...targetOf(target), releaseId }, app.verifier))) {
            throw fail(409, 'RELEASE_CHANGED', 'That release is not what was signed when it was published, so the server does not sign it again');
          }
          const createdAt = Math.max(now(), head.createdAt + 1);
          const payload = manifestPayload(buildManifest(release, rollbackId(releaseId, createdAt), createdAt, filesUrl));
          signed = { createdAt, signature: await app.signer.sign(payload) };
        }
        const id = rollbackId(releaseId, signed.createdAt);
        await checkSignature(app, release, id, signed, head);
        const deployment: Deployment = {
          id,
          releaseId,
          kind: 'rollback',
          // Under it is what was under that release the first time, so a second rollback does not go back to the bad one.
          baseId: original.baseId,
          replacedId: from,
          rollout: 100,
          createdAt: signed.createdAt,
          signature: signed.signature,
          filesUrl,
          by,
        };
        return [{ ...timeline, deployments: [...timeline.deployments, deployment] }, { deployment, replayed: false }];
      });
    },

    async manifest(target, installationId, currentId) {
      const stored = await releases.getTimeline(target);
      const deployment = await selectDeployment(target.appId, stored?.timeline, installationId, currentId);
      if (deployment === undefined) return undefined;
      const release = await releaseOf({ appId: target.appId, channel: target.channel, releaseId: deployment.releaseId });
      return { ...buildManifest(release, deployment.id, deployment.createdAt, deployment.filesUrl), signature: deployment.signature };
    },

    file: (key, sha256) => assets.get(fileKey(key, sha256)),
    async release(key) {
      const release = await releaseOf(key);
      return { ...release, publication: publicationOf((await releases.getTimeline(release))?.timeline, key.releaseId) ?? null };
    },

    async status(target) {
      await appOf(target.appId);
      const timeline = (await releases.getTimeline(target))?.timeline;
      const current = headOf(timeline);
      return {
        filesUrl,
        current: current ?? null,
        previous: baseOf(timeline, current) ?? null,
        history: (timeline?.deployments ?? []).slice(-20).reverse(),
      };
    },

    async recordInstall(target, installationId, updateId) {
      await appOf(target.appId);
      let releaseId = BUILT_IN;
      if (updateId !== BUILT_IN) {
        const stored = await releases.getTimeline(target);
        const deployment = stored?.timeline.deployments.find(({ id }) => id === updateId);
        if (deployment === undefined) throw fail(404, 'UPDATE_NOT_FOUND', 'There is no such update');
        releaseId = deployment.releaseId;
      }
      const installation = await sha256Hex(`${target.appId}\n${installationId}`);
      await releases.recordInstall({ ...targetOf(target), installation, releaseId, day: Math.floor(now() / DAY_MS) * DAY_MS });
    },

    async adoption(appId, channel, days = 30) {
      const sinceDay = (Math.floor(now() / DAY_MS) - days + 1) * DAY_MS;
      const rows = await releases.adoption(appId, channel, sinceDay);
      const installations = rows.reduce((total, row) => total + row.installations, 0);
      return {
        since: new Date(sinceDay).toISOString().slice(0, 10),
        installations,
        releases: rows.map((row) => ({ ...row, share: row.installations / installations })),
      };
    },

    async prune(appId, { keep = 10, abandonedAfterMs = DAY_MS, installRetentionDays = 90 } = {}) {
      if (!Number.isSafeInteger(keep) || keep < 1) throw new RangeError('prune: keep must be an integer >= 1');
      const targets = new Map<string, Release[]>();
      for (const release of await releases.listReleases(appId)) {
        const group = targets.get(targetKey(release));
        if (group === undefined) targets.set(targetKey(release), [release]);
        else group.push(release);
      }
      const removed: ReleaseKey[] = [];
      for (const group of targets.values()) {
        const target = targetOf(group[0] as Release); // a group is created with its first release
        removed.push(...(await pruneTarget(target, group, keep, now() - abandonedAfterMs)));
      }
      await releases.deleteInstalls(appId, (Math.floor(now() / DAY_MS) - installRetentionDays) * DAY_MS);
      return removed;
    },
  };
}
