import { manifestPayload } from '@tupik/mobile';
import { sha256Hex } from './crypto.js';
import { buildManifest, isAsPublished } from './manifest.js';
import { rollbackId, timeoutOf, trimSlash } from './names.js';
import type { Adoption, DeploymentResult, ManifestSignature, PrepareResult, PublishedRelease, TargetStatus } from './service.js';
import type { AssetRef, Deployment, FileRef, Release, Signer, UpdateTarget, Verifier } from './types.js';

export type PublisherTarget = Omit<UpdateTarget, 'appId'>;

export interface PublisherOptions {
  /** Address of the server, without a path of the API. */
  readonly url: string;
  readonly appId: string;
  /** A token, or a function that gives one for each attempt. When it fails, it is called again as a request is. */
  readonly token: string | (() => Promise<string>);
  /** Needed to publish, and to roll back when the server has no signer of the app. */
  readonly signer?: Signer;
  /**
   * Checks that the release a rollback brings back is the one that was published. Default: signs it again and compares, which
   * works while the key is the same and the signer is deterministic, as `createSigner` is. Give it after changing the key.
   */
  readonly verifier?: Verifier;
  /** Time each attempt of a request may take, until the end of the answer. Default 2 minutes, and 10 minutes for one that uploads a file. */
  readonly timeoutMs?: number;
  readonly fetch?: typeof globalThis.fetch;
  /** Wait between two attempts, for tests. */
  readonly sleep?: (ms: number) => Promise<void>;
  readonly now?: () => number;
}

export interface Publication extends PublisherTarget {
  /** Names this content forever. Repeating it with the same content is safe; with other content it is refused. */
  readonly releaseId: string;
  readonly bundle: Uint8Array<ArrayBuffer>;
  readonly assets?: readonly { readonly path: string; readonly bytes: Uint8Array<ArrayBuffer> }[];
  /** 0 to 100. Default 100. */
  readonly rollout?: number;
}

export interface PublishResult {
  /** `false` when this release was already published. */
  readonly published: boolean;
  /** Files sent now. */
  readonly uploaded: number;
}

/** An answer of the server that is not a success. */
export class UpdatesRequestError extends Error {
  override readonly name = 'UpdatesRequestError';
  readonly status: number;
  /** For example `BAD_SIGNATURE`. */
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface RollbackOptions {
  /** An earlier release, instead of the one under the current one. */
  readonly to?: string | undefined;
  /**
   * Id of the deployment to take out. With it the call can be repeated: when that deployment is already out, nothing more is
   * undone. Default: the current one.
   */
  readonly from?: string | undefined;
}

export interface RolloutOptions {
  /** The release that has to be the current one, or its deployment. With another one current, nothing changes. */
  readonly release?: string | undefined;
  /** The same, by the id of the deployment only. */
  readonly from?: string | undefined;
}

export interface Publisher {
  publish(publication: Publication): Promise<PublishResult>;
  /**
   * Changes the percentage of the current deployment. Repeating it with the same percentage keeps it. The last call to arrive
   * wins, also when it is a new attempt of an earlier one: a percentage above 0 after a stop starts the rollout again.
   */
  setRollout(target: PublisherTarget, percentage: number, options?: RolloutOptions): Promise<Deployment>;
  /** Takes the current deployment out. */
  rollback(target: PublisherTarget, options?: RollbackOptions): Promise<DeploymentResult>;
  status(target: PublisherTarget): Promise<TargetStatus>;
  adoption(channel: string, days?: number): Promise<Adoption>;
}

const ATTEMPTS = 4;
const PARALLEL_UPLOADS = 4;
const TIMEOUT_MS = 2 * 60_000;
const UPLOAD_TIMEOUT_MS = 10 * 60_000;
/** A date far ahead, signed, would make the apps refuse every later update. The server says what the current date is. */
const MAX_AHEAD_MS = 86_400_000;

interface Call {
  readonly method?: string;
  readonly query?: Readonly<Record<string, string>>;
  readonly json?: unknown;
  readonly bytes?: Uint8Array<ArrayBuffer>;
}

async function readError(response: Response): Promise<UpdatesRequestError> {
  const text = await response.text();
  let problem: { code?: unknown; title?: unknown; errors?: unknown } = {};
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed === 'object' && parsed !== null) problem = parsed;
  } catch {
    // A proxy in front of the server answered: the status says what there is to say.
  }
  const detail = problem.errors === undefined ? '' : ` ${JSON.stringify(problem.errors)}`;
  const title = typeof problem.title === 'string' ? problem.title : 'The update server refused the request';
  return new UpdatesRequestError(response.status, typeof problem.code === 'string' ? problem.code : 'HTTP_ERROR', `${title}${detail} (${response.status})`);
}

/** Publishes to a server of `@tupik/mobile-updates`. The CLI is made of it; use it directly in a script of your own. */
export function createPublisher(options: PublisherOptions): Publisher {
  const { appId, signer } = options;
  const base = `${trimSlash(options.url)}/v1/apps/${appId}/channels`;
  const send: typeof globalThis.fetch = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms); }));
  const now = options.now ?? Date.now;
  const timeoutFor = (upload: boolean): number => timeoutOf('createPublisher', options.timeoutMs, upload ? UPLOAD_TIMEOUT_MS : TIMEOUT_MS);
  timeoutFor(false); // a wrong value fails here, not in the first request
  const verifierOf = (key: Signer): Verifier =>
    options.verifier ?? { verify: async (payload, signature) => (await key.sign(payload)) === signature };

  /**
   * Answers the body, read inside the attempt: the time limit covers it, and an answer that is cut is a lost answer.
   * A lost answer or a 5xx is tried again, so every operation can be sent twice. That includes a rollback without `from`: the
   * deployment to take out is read once, before the request, and the server answers a repeated one as done. A repeated rollout
   * sets the same percentage again, which changes nothing unless another call changed it between the two attempts: the last to
   * arrive wins, so it can start again a rollout that was just stopped.
   */
  async function call(path: string, { method = 'GET', query = {}, json, bytes }: Call = {}): Promise<string> {
    const search = new URLSearchParams(query).toString();
    for (let attempt = 1; ; attempt += 1) {
      let failure: unknown;
      let signal: AbortSignal | undefined;
      const timeoutMs = timeoutFor(bytes !== undefined);
      const body = bytes ?? (json === undefined ? undefined : JSON.stringify(json));
      try {
        const headers: Record<string, string> = { authorization: `Bearer ${typeof options.token === 'function' ? await options.token() : options.token}` };
        if (json !== undefined) headers['content-type'] = 'application/json';
        if (bytes !== undefined) headers['content-type'] = 'application/octet-stream';
        signal = AbortSignal.timeout(timeoutMs);
        // A redirect would send the token to another address.
        const init: RequestInit = { method, headers, redirect: 'error', signal, ...(body === undefined ? {} : { body }) };
        const response = await send(`${base}/${path}${search === '' ? '' : `?${search}`}`, init);
        if (response.ok) return await response.text();
        failure = await readError(response);
        if (response.status < 500 && response.status !== 429) throw failure;
      } catch (error) {
        if (error instanceof UpdatesRequestError && error === failure) throw error;
        failure = signal?.aborted === true ? new Error(`${method} ${new URL(base).pathname}/${path} timed out after ${timeoutMs} ms`, { cause: error }) : error;
      }
      if (attempt >= ATTEMPTS) throw failure;
      await sleep(500 * 2 ** (attempt - 1));
    }
  }

  // The answers are the results of the service: same package, same types.
  const read = async <T>(path: string, init?: Call): Promise<T> => JSON.parse(await call(path, init)) as T;

  const status = ({ channel, platform, runtimeVersion }: PublisherTarget): Promise<TargetStatus> =>
    read(`${channel}/status`, { query: { platform, runtimeVersion } });

  const currentOf = async (target: PublisherTarget): Promise<TargetStatus & { readonly current: Deployment }> => {
    const answer = await status(target);
    if (answer.current === null) throw new Error('Nothing was published to this channel, platform and runtime version yet');
    return { ...answer, current: answer.current };
  };

  const signRelease = async (key: Signer, release: Release, idAt: (createdAt: number) => string, { filesUrl, current }: TargetStatus): Promise<ManifestSignature> => {
    // After the current one even when the clock of this machine is behind.
    const createdAt = Math.max(now(), (current?.createdAt ?? 0) + 1);
    if (createdAt > now() + MAX_AHEAD_MS) throw new Error('The date of the current deployment is more than a day ahead of this machine, so nothing was signed');
    return { createdAt, signature: await key.sign(manifestPayload(buildManifest(release, idAt(createdAt), createdAt, filesUrl))) };
  };

  return {
    status,
    adoption: (channel, days = 30) => read(`${channel}/adoption`, { query: { days: String(days) } }),

    async publish({ channel, platform, runtimeVersion, releaseId, bundle, assets = [], rollout = 100 }) {
      if (signer === undefined) throw new TypeError('publish needs a signer');
      const contents = new Map<string, Uint8Array<ArrayBuffer>>();
      const describe = async (bytes: Uint8Array<ArrayBuffer>): Promise<FileRef> => {
        const sha256 = await sha256Hex(bytes);
        contents.set(sha256, bytes);
        return { sha256, size: bytes.byteLength };
      };
      const files: AssetRef[] = [];
      for (const { path, bytes } of assets) files.push({ path, ...(await describe(bytes)) });
      const release: Release = { appId, channel, platform, runtimeVersion, releaseId, bundle: await describe(bundle), assets: files, createdAt: now() };

      const path = `${channel}/releases/${encodeURIComponent(releaseId)}`;
      const declared = { platform, runtimeVersion, bundle: release.bundle, assets: files };
      const { state, missing } = await read<PrepareResult>(path, { method: 'PUT', json: declared });
      if (state === 'active') return { published: false, uploaded: 0 };

      const queue = [...missing];
      await Promise.all(
        Array.from({ length: PARALLEL_UPLOADS }, async () => {
          for (let sha256 = queue.pop(); sha256 !== undefined; sha256 = queue.pop()) {
            const bytes = contents.get(sha256);
            if (bytes === undefined) throw new Error('The server asked for a file this release does not have');
            await call(`${path}/files/${sha256}`, { method: 'PUT', bytes });
          }
        }),
      );

      // Signed last, so the date is the one of the publication. Another publication may still get in between.
      for (let attempt = 1; ; attempt += 1) {
        const manifest = await signRelease(signer, release, () => releaseId, await status({ channel, platform, runtimeVersion }));
        try {
          const { replayed, deployment } = await read<DeploymentResult>(`${path}/activate`, { method: 'POST', json: { ...manifest, rollout } });
          // Done before, but with the signature made now: it was this call, and its first answer was lost.
          return { published: !replayed || deployment.signature === manifest.signature, uploaded: missing.length };
        } catch (error) {
          if (!(error instanceof UpdatesRequestError && error.code === 'NOT_NEWER') || attempt >= ATTEMPTS) throw error;
        }
      }
    },

    async setRollout(target, percentage, { release, from } = {}) {
      const { current } = await currentOf(target);
      const other = release !== undefined && release !== current.id && release !== current.releaseId ? release : from !== current.id ? from : undefined;
      if (other !== undefined) {
        throw new Error(`${other} is not the current update, ${current.id} is: only the current one has a rollout to change, so nothing changed`);
      }
      const { channel, platform, runtimeVersion } = target;
      return read(`${channel}/rollout`, { method: 'PATCH', json: { platform, runtimeVersion, deploymentId: current.id, percentage } });
    },

    async rollback(target, { to, from } = {}) {
      const { channel, platform, runtimeVersion } = target;
      const answer = await currentOf(target);
      const body = { platform, runtimeVersion, from: from ?? answer.current.id };
      // Taken out before, or replaced since: the server tells which, and there is nothing to sign.
      if (body.from !== answer.current.id) return read(`${channel}/rollback`, { method: 'POST', json: { ...body, to } });
      const releaseId = to ?? answer.previous?.releaseId;
      if (releaseId === undefined) throw new Error('There is no earlier release to go back to: set the rollout to 0 and publish a fixed one');
      if (signer === undefined) return read(`${channel}/rollback`, { method: 'POST', json: { ...body, to: releaseId } });
      const release = await read<PublishedRelease>(`${channel}/releases/${encodeURIComponent(releaseId)}`);
      // The server is not trusted with what gets signed: only content this app signed before is signed again.
      const asked = { appId, channel, platform, runtimeVersion, releaseId };
      if (!release.publication || !(await isAsPublished(release, release.publication, asked, verifierOf(signer)))) {
        throw new Error(
          `The server did not answer ${JSON.stringify(releaseId)} as it was signed when it was published, so nothing was signed. ` +
            'After a change of keys, give the earlier public key too; otherwise check the server',
        );
      }
      const manifest = await signRelease(signer, release, (createdAt) => rollbackId(releaseId, createdAt), answer);
      return read(`${channel}/rollback`, { method: 'POST', json: { ...body, to: releaseId, manifest } });
    },
  };
}
