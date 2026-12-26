import { manifestPayload } from '@tupik/mobile';
import { sha256Hex } from './crypto.js';
import { buildManifest } from './manifest.js';
import { rollbackId, trimSlash } from './names.js';
import type { Adoption, DeploymentResult, ManifestSignature, PrepareResult, TargetStatus } from './service.js';
import type { AssetRef, Deployment, FileRef, Release, Signer, UpdateTarget } from './types.js';

export type PublisherTarget = Omit<UpdateTarget, 'appId'>;

export interface PublisherOptions {
  /** Address of the server, without a path of the API. */
  readonly url: string;
  readonly appId: string;
  /** A token, or a function that gives one for each request. */
  readonly token: string | (() => Promise<string>);
  /** Needed to publish, and to roll back when the server has no signer of the app. */
  readonly signer?: Signer;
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

export interface Publisher {
  publish(publication: Publication): Promise<PublishResult>;
  /** Changes the percentage of the current deployment. */
  setRollout(target: PublisherTarget, percentage: number): Promise<Deployment>;
  /** Takes the current deployment out. `to` picks an earlier release instead of the one under it. */
  rollback(target: PublisherTarget, options?: { readonly to?: string | undefined }): Promise<DeploymentResult>;
  status(target: PublisherTarget): Promise<TargetStatus>;
  adoption(channel: string, days?: number): Promise<Adoption>;
}

const ATTEMPTS = 4;
const PARALLEL_UPLOADS = 4;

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

  /** Every operation can be sent twice without harm, so a lost answer or a 5xx is tried again. */
  async function call(path: string, { method = 'GET', query = {}, json, bytes }: Call = {}): Promise<Response> {
    const search = new URLSearchParams(query).toString();
    for (let attempt = 1; ; attempt += 1) {
      let failure: unknown;
      const headers: Record<string, string> = { authorization: `Bearer ${typeof options.token === 'function' ? await options.token() : options.token}` };
      if (json !== undefined) headers['content-type'] = 'application/json';
      if (bytes !== undefined) headers['content-type'] = 'application/octet-stream';
      const body = bytes ?? (json === undefined ? undefined : JSON.stringify(json));
      try {
        // A redirect would send the token to another address.
        const init: RequestInit = { method, headers, redirect: 'error', ...(body === undefined ? {} : { body }) };
        const response = await send(`${base}/${path}${search === '' ? '' : `?${search}`}`, init);
        if (response.ok) return response;
        failure = await readError(response);
        if (response.status < 500 && response.status !== 429) throw failure;
      } catch (error) {
        if (error instanceof UpdatesRequestError && error === failure) throw error;
        failure = error;
      }
      if (attempt >= ATTEMPTS) throw failure;
      await sleep(500 * 2 ** (attempt - 1));
    }
  }

  // The answers are the results of the service: same package, same types.
  const read = async <T>(path: string, init?: Call): Promise<T> => (await (await call(path, init)).json()) as T;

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
          const { replayed } = await read<DeploymentResult>(`${path}/activate`, { method: 'POST', json: { ...manifest, rollout } });
          return { published: !replayed || attempt > 1, uploaded: missing.length };
        } catch (error) {
          if (!(error instanceof UpdatesRequestError && error.code === 'NOT_NEWER') || attempt >= ATTEMPTS) throw error;
        }
      }
    },

    async setRollout(target, percentage) {
      const { current } = await currentOf(target);
      const { channel, platform, runtimeVersion } = target;
      return read(`${channel}/rollout`, { method: 'PATCH', json: { platform, runtimeVersion, deploymentId: current.id, percentage } });
    },

    async rollback(target, { to } = {}) {
      const { channel, platform, runtimeVersion } = target;
      const answer = await currentOf(target);
      const body = { platform, runtimeVersion, from: answer.current.id };
      const releaseId = to ?? answer.previous?.releaseId;
      if (releaseId === undefined) throw new Error('There is no earlier release to go back to: set the rollout to 0 and publish a fixed one');
      if (signer === undefined) return read(`${channel}/rollback`, { method: 'POST', json: { ...body, to: releaseId } });
      const release = await read<Release>(`${channel}/releases/${encodeURIComponent(releaseId)}`);
      const manifest = await signRelease(signer, release, (createdAt) => rollbackId(releaseId, createdAt), answer);
      return read(`${channel}/rollback`, { method: 'POST', json: { ...body, to: releaseId, manifest } });
    },
  };
}
