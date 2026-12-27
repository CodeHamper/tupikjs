import { appendFile, readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { generateToken } from './auth.js';
import { createSigner, createVerifier, generateSigningKeys } from './crypto.js';
import { RELEASE_ID, trimSlash } from './names.js';
import { createPublisher } from './publisher.js';
import type { Publication, Publisher, PublisherTarget } from './publisher.js';
import { releaseStoreSchema } from './sql-store.js';

/** Seams for tests. */
export interface UpdatesCliDeps {
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly cwd?: string;
  readonly fetch?: typeof globalThis.fetch;
  readonly stdout?: (line: string) => void;
  readonly stderr?: (line: string) => void;
  readonly sleep?: (ms: number) => Promise<void>;
  readonly now?: () => number;
}

const USAGE = `Usage: tupik-updates <command> [options]

Commands
  keygen     Print a new pair of signing keys
  token      Print a new token and the SHA-256 to configure on the server
  schema     Print the SQL of the tables, for D1 and PostgreSQL (--prefix)
  publish    Upload a bundle and its assets and make them current
  rollout    Change the percentage of devices that get the current update (--percentage). With --release <id> or
             --from <id>, only while that one is the current update
  rollback   Bring the release under the current one back, or the one of --to. With --from <id>, the
             update to take out, it can be run again without going further back
  status     Show the current update and its history
  adoption   Show how many installations run each release (--days)

Each command takes only its own options, and refuses the ones of another.

Where
  --url               Address of the server               (TUPIK_UPDATES_URL)
  --app               Id of the app                       (TUPIK_UPDATES_APP)
  --channel           For example production              (TUPIK_UPDATES_CHANNEL)
  --platform          ios or android
  --runtime-version   Version of the native code of the build

What to publish
  --export <dir>      Output of "expo export"
  --bundle <file>     Or a bundle, with --assets <dir> for the files that go with it
  --release <id>      Name of the release. On GitHub Actions: run, commit and platform
  --rollout <0-100>   Percentage of devices to start with. Default 100

Credentials, from the environment only
  TUPIK_UPDATES_TOKEN         Token of the server. On GitHub Actions, --oidc uses the identity of the run instead
  TUPIK_UPDATES_PRIVATE_KEY   Signing key, for publish and rollback
  TUPIK_UPDATES_PUBLIC_KEY    Only to roll back to a release signed with an earlier key: the public keys, separated by commas`;

const OPTIONS = {
  url: { type: 'string' },
  app: { type: 'string' },
  channel: { type: 'string' },
  platform: { type: 'string' },
  'runtime-version': { type: 'string' },
  export: { type: 'string' },
  bundle: { type: 'string' },
  assets: { type: 'string' },
  release: { type: 'string' },
  rollout: { type: 'string' },
  percentage: { type: 'string' },
  to: { type: 'string' },
  from: { type: 'string' },
  days: { type: 'string' },
  prefix: { type: 'string' },
  oidc: { type: 'boolean' },
  help: { type: 'boolean', short: 'h' },
} as const;

type Option = keyof typeof OPTIONS;

const SERVER: readonly Option[] = ['url', 'app', 'channel', 'oidc'];
const TARGET: readonly Option[] = [...SERVER, 'platform', 'runtime-version'];
/** What each command takes, besides `--help`. An option it would ignore could be the one that limits what it does. */
const COMMANDS: ReadonlyMap<string, readonly Option[]> = new Map([
  ['keygen', []],
  ['token', []],
  ['schema', ['prefix']],
  ['publish', [...TARGET, 'export', 'bundle', 'assets', 'release', 'rollout']],
  ['rollout', [...TARGET, 'percentage', 'release', 'from']],
  ['rollback', [...TARGET, 'to', 'from']],
  ['status', TARGET],
  ['adoption', [...SERVER, 'days']],
]);

class UsageError extends Error {}

type Values = ReturnType<typeof parseCommand>['values'];
type Env = Readonly<Record<string, string | undefined>>;

function parseCommand(argv: readonly string[]) {
  try {
    return parseArgs({ args: [...argv], options: OPTIONS, allowPositionals: true });
  } catch (error) {
    throw new UsageError((error as Error).message);
  }
}

function required(value: string | undefined, name: string): string {
  if (value === undefined || value === '') throw new UsageError(`${name} is required`);
  return value;
}

function numberOf(value: string, name: string, min: number, max: number): number {
  const number = value.trim() === '' ? Number.NaN : Number(value);
  if (!(number >= min && number <= max)) throw new UsageError(`${name} must be a number from ${min} to ${max}`);
  return number;
}

function serverUrl(value: string): string {
  const url = URL.canParse(value) ? new URL(value) : undefined;
  const local = url?.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url?.protocol !== 'https:' && !local) throw new UsageError('--url must be an https address: the token goes to it');
  // The address is also the audience of --oidc, which the server compares.
  return trimSlash(value);
}

function targetOf(values: Values, channel: string): PublisherTarget {
  const { platform } = values;
  if (platform !== 'ios' && platform !== 'android') throw new UsageError('--platform must be ios or android');
  return { channel, platform, runtimeVersion: required(values['runtime-version'], '--runtime-version') };
}

/** Tokens of a run last a few minutes: ask for a new one before that, because an upload may take longer. */
const OIDC_REUSE_MS = 2 * 60_000;
const OIDC_TIMEOUT_MS = 30_000;

function oidcToken(env: Env, audience: string, send: typeof globalThis.fetch, now: () => number): () => Promise<string> {
  const url = env['ACTIONS_ID_TOKEN_REQUEST_URL'];
  const secret = env['ACTIONS_ID_TOKEN_REQUEST_TOKEN'];
  if (!url || !secret) throw new UsageError('--oidc works on GitHub Actions, in a job with "permissions: id-token: write"');
  let token: Promise<string> | undefined;
  let askedAt = 0;
  const ask = async (): Promise<string> => {
    const response = await send(`${url}&audience=${encodeURIComponent(audience)}`, { headers: { authorization: `Bearer ${secret}` }, redirect: 'error', signal: AbortSignal.timeout(OIDC_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`GitHub answered ${response.status} to the request of an identity token`);
    return ((await response.json()) as { value: string }).value;
  };
  return () => {
    if (token === undefined || now() - askedAt >= OIDC_REUSE_MS) {
      askedAt = now();
      token = ask();
      token.catch(() => { token = undefined; });
    }
    return token;
  };
}

type Files = Pick<Publication, 'bundle'> & { readonly assets: NonNullable<Publication['assets']> };

const bytesOf = async (path: string): Promise<Uint8Array<ArrayBuffer>> => new Uint8Array(await readFile(path));

/** The files `expo export` lists for a platform in `metadata.json`. */
async function readExport(dir: string, platform: string): Promise<Files> {
  const metadata = JSON.parse(await readFile(join(dir, 'metadata.json'), 'utf8')) as {
    fileMetadata?: Record<string, { bundle: string; assets: readonly { path: string; ext: string }[] } | undefined>;
  };
  const files = metadata.fileMetadata?.[platform];
  if (files === undefined) throw new UsageError(`${dir} has no ${platform} export: run "npx expo export --platform ${platform}" first`);
  const assets = new Map<string, Uint8Array<ArrayBuffer>>();
  for (const { path, ext } of files.assets) {
    // The file on disk has no extension; the name in the update does, so the app can tell what it is.
    assets.set(`${path.replaceAll('\\', '/')}.${ext}`, await bytesOf(join(dir, path)));
  }
  return { bundle: await bytesOf(join(dir, files.bundle)), assets: [...assets].map(([path, bytes]) => ({ path, bytes })) };
}

async function readFolder(dir: string): Promise<Files['assets']> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  const paths = entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name)).sort();
  return Promise.all(paths.map(async (path) => ({ path: path.slice(join(dir, '/').length).replaceAll('\\', '/'), bytes: await bytesOf(path) })));
}

async function readFiles(values: Values, platform: string, cwd: string): Promise<Files> {
  if ((values.export === undefined) === (values.bundle === undefined)) throw new UsageError('Give either --export or --bundle');
  if (values.export !== undefined) {
    if (values.assets !== undefined) throw new UsageError('--assets goes with --bundle: an export lists its own');
    return readExport(resolve(cwd, values.export), platform);
  }
  const bundle = await bytesOf(resolve(cwd, required(values.bundle, '--bundle')));
  return { bundle, assets: values.assets === undefined ? [] : await readFolder(resolve(cwd, values.assets)) };
}

/** The same for every attempt of a run, so "Re-run jobs" finishes the publication instead of making another. */
function releaseName(values: Values, env: Env, platform: string): string {
  const { GITHUB_RUN_ID: run, GITHUB_SHA: sha } = env;
  const id = values.release ?? (run && sha ? `${run}-${sha.slice(0, 12)}-${platform}` : undefined);
  if (id === undefined) throw new UsageError('--release is required outside GitHub Actions');
  if (!RELEASE_ID.test(id)) throw new UsageError('--release takes up to 100 letters, digits, "-" and "_"');
  return id;
}

async function runCommand(argv: readonly string[], deps: UpdatesCliDeps, print: (line: string) => void): Promise<void> {
  const { values, positionals } = parseCommand(argv);
  const [command, ...extra] = positionals;
  if (values.help === true) return print(USAGE);
  if (command === undefined) throw new UsageError('Which command?');
  if (extra.length > 0) throw new UsageError(`Unexpected argument: ${extra.join(' ')}`);
  const accepted = COMMANDS.get(command);
  if (accepted === undefined) throw new UsageError(`Unknown command: ${command}`);
  const foreign = (Object.keys(values) as Option[]).filter((name) => !accepted.includes(name));
  if (foreign.length > 0) throw new UsageError(`${command} does not take ${foreign.map((name) => `--${name}`).join(', ')}, so nothing was done`);

  // An empty variable of a workflow: it must not count as an option that was not given, nor as the name of an update.
  for (const name of ['release', 'from', 'to'] as const) if (values[name] === '') throw new UsageError(`--${name} is empty: give it an id`);
  // An empty path resolves to the working directory, and everything in it would be published.
  for (const name of ['export', 'bundle', 'assets'] as const) if (values[name]?.trim() === '') throw new UsageError(`--${name} is empty: give it a path`);

  if (command === 'keygen') {
    const { publicKey, privateKey } = await generateSigningKeys();
    return print(
      `Public key, for the server and the app:\n${publicKey}\n\n` +
        `Private key, for the secret TUPIK_UPDATES_PRIVATE_KEY of the repository that publishes. Keep a copy in a safe place:\n${privateKey}`,
    );
  }
  if (command === 'token') {
    const { token, sha256 } = await generateToken();
    return print(`Token, for the secret TUPIK_UPDATES_TOKEN. It is shown only now:\n${token}\n\nSHA-256, for the server:\n${sha256}`);
  }
  if (command === 'schema') return print(releaseStoreSchema(values.prefix === undefined ? {} : { prefix: values.prefix }));

  const env = deps.env ?? process.env;
  const cwd = deps.cwd ?? process.cwd();
  const now = deps.now ?? Date.now;
  const send = deps.fetch ?? globalThis.fetch;
  const url = serverUrl(required(values.url ?? env['TUPIK_UPDATES_URL'], '--url'));
  const appId = required(values.app ?? env['TUPIK_UPDATES_APP'], '--app');
  const channel = required(values.channel ?? env['TUPIK_UPDATES_CHANNEL'], '--channel');
  const token = values.oidc === true ? oidcToken(env, url, send, now) : required(env['TUPIK_UPDATES_TOKEN'], 'TUPIK_UPDATES_TOKEN (or --oidc)');
  const privateKey = env['TUPIK_UPDATES_PRIVATE_KEY'];
  if (command === 'publish') required(privateKey, 'TUPIK_UPDATES_PRIVATE_KEY');
  const publicKeys = env['TUPIK_UPDATES_PUBLIC_KEY'];
  const publisher: Publisher = createPublisher({
    url, appId, token, now, fetch: send,
    ...(privateKey ? { signer: createSigner(privateKey) } : {}),
    ...(publicKeys ? { verifier: createVerifier(publicKeys.split(',')) } : {}),
    ...(deps.sleep === undefined ? {} : { sleep: deps.sleep }),
  });

  if (command === 'adoption') {
    const days = numberOf(values.days ?? '30', '--days', 1, 365);
    const { since, installations, releases } = await publisher.adoption(channel, days);
    print(`${installations} installations since ${since}`);
    for (const { releaseId, platform, runtimeVersion, installations: count, share } of releases) {
      print(`${(share * 100).toFixed(1).padStart(5)}%  ${count}  ${releaseId}  ${platform}, runtime ${runtimeVersion}`);
    }
    return;
  }

  const target = targetOf(values, channel);
  if (command === 'status') {
    const { history } = await publisher.status(target);
    if (history.length === 0) print('Nothing was published here yet');
    for (const [index, { id, kind, rollout, createdAt, by }] of history.entries()) {
      print(`${index === 0 ? '*' : ' '} ${id}  ${kind}  ${rollout}%  ${new Date(createdAt).toISOString()}  ${by}`);
    }
  } else if (command === 'rollout') {
    const percentage = numberOf(required(values.percentage, '--percentage'), '--percentage', 0, 100);
    const { id } = await publisher.setRollout(target, percentage, { release: values.release, from: values.from });
    print(`${id} now goes to ${percentage}% of the devices`);
  } else if (command === 'rollback') {
    const { deployment } = await publisher.rollback(target, { to: values.to, from: values.from });
    print(`${deployment.releaseId} is current again, as ${deployment.id}`);
  } else {
    const rollout = numberOf(values.rollout ?? '100', '--rollout', 0, 100);
    const releaseId = releaseName(values, env, target.platform);
    const files = await readFiles(values, target.platform, cwd);
    const { published, uploaded } = await publisher.publish({ ...target, ...files, releaseId, rollout });
    print(published ? `Published ${releaseId} to ${channel}, for ${rollout}% of the devices (${uploaded} files sent)` : `${releaseId} was already published`);
    if (env['GITHUB_OUTPUT']) await appendFile(env['GITHUB_OUTPUT'], `release=${releaseId}\n`);
  }
}

/** Runs `tupik-updates` and answers its exit code: 0, 1 for a failure, 2 for a wrong command line. */
export async function runUpdatesCli(argv: readonly string[], deps: UpdatesCliDeps = {}): Promise<number> {
  const print = deps.stdout ?? ((line: string) => console.log(line));
  const printError = deps.stderr ?? ((line: string) => console.error(line));
  try {
    await runCommand(argv, deps, print);
    return 0;
  } catch (error) {
    if (error instanceof UsageError) {
      printError(`${error.message}\n\n${USAGE}`);
      return 2;
    }
    printError(error instanceof Error ? error.message : String(error));
    return 1;
  }
}
