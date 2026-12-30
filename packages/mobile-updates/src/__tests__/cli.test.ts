import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSigner, createVerifier } from '../index.js';
import { runUpdatesCli } from '../cli.js';
import type { UpdatesCliDeps } from '../cli.js';
import { bytes, fullTarget, installations, keys, otherKeys, setup, URL_BASE } from './support.js';
import type { Setup } from './support.js';

let cwd = '';
beforeEach(async () => { cwd = await mkdtemp(join(tmpdir(), 'tupik-updates-')); });
afterEach(() => rm(cwd, { recursive: true, force: true }));

async function write(files: Record<string, string>): Promise<void> {
  for (const [path, content] of Object.entries(files)) {
    await mkdir(join(cwd, path, '..'), { recursive: true });
    await writeFile(join(cwd, path), content);
  }
}

const EXPORT = {
  'dist/metadata.json': JSON.stringify({
    version: 0, bundler: 'metro',
    fileMetadata: { android: { bundle: '_expo/static/js/android/index-1.hbc', assets: [{ path: 'assets/4f1c', ext: 'png' }, { path: 'assets\\9a2b', ext: 'ttf' }, { path: 'assets/4f1c', ext: 'png' }] } },
  }),
  'dist/_expo/static/js/android/index-1.hbc': 'bundle', 'dist/assets/4f1c': 'image', 'dist/assets\\9a2b': 'font',
};
const TARGET = ['--platform', 'android', '--runtime-version', '1'];

/** Whether a request goes to the token endpoint of the run, by the origin of its parsed URL rather than a text prefix. */
const toRunIdentity = (input: RequestInfo | URL): boolean => new URL(input instanceof Request ? input.url : String(input)).origin === 'https://actions.test';

async function cli(server: Setup | undefined, argv: readonly string[], env: Record<string, string | undefined> = {}, deps: UpdatesCliDeps = {}) {
  const out: string[] = [];
  const err: string[] = [];
  const code = await runUpdatesCli(argv, {
    cwd,
    env: {
      TUPIK_UPDATES_URL: URL_BASE, TUPIK_UPDATES_APP: 'acme', TUPIK_UPDATES_CHANNEL: 'production',
      TUPIK_UPDATES_TOKEN: server?.ci, TUPIK_UPDATES_PRIVATE_KEY: keys.privateKey, ...env,
    },
    stdout: (line) => out.push(line), stderr: (line) => err.push(line), sleep: async () => undefined,
    ...(server === undefined ? {} : { fetch: server.fetch, now: server.now }),
    ...deps,
  });
  return { code, out: out.join('\n'), err: err.join('\n') };
}

describe('tupik-updates publish', () => {
  const run = { GITHUB_RUN_ID: '99', GITHUB_SHA: 'abcdef0123456789abcdef' };

  it('publishes an Expo export from a workflow, and a second attempt of the run changes nothing', async () => {
    const server = await setup();
    await write(EXPORT);
    const env = { ...run, GITHUB_OUTPUT: join(cwd, 'output') };
    const first = await cli(server, ['publish', '--export', 'dist', ...TARGET, '--rollout', '100'], env);
    expect(first).toEqual({ code: 0, err: '', out: 'Published 99-abcdef012345-android to production, for 100% of the devices (3 files sent)' });
    expect((await server.service.manifest(fullTarget))?.assets?.map(({ path }) => path)).toEqual(['assets/4f1c.png', 'assets/9a2b.ttf']);
    expect(await cli(server, ['publish', '--export', 'dist', ...TARGET], env)).toMatchObject({ code: 0, out: '99-abcdef012345-android was already published' });
    expect(await readFile(env.GITHUB_OUTPUT, 'utf8')).toBe('release=99-abcdef012345-android\n'.repeat(2));
  });

  it('publishes a bundle with a folder of assets, to part of the devices', async () => {
    const server = await setup();
    await write({ 'out/main.js': 'bundle', 'out/files/img/a.png': 'a', 'out/files/b.txt': 'b' });
    const { out } = await cli(server, ['publish', '--bundle', 'out/main.js', '--assets', 'out/files', '--release', 'v1', '--rollout', '12.5', ...TARGET]);
    expect(out).toBe('Published v1 to production, for 12.5% of the devices (3 files sent)');
    expect((await server.service.release({ ...fullTarget, releaseId: 'v1' })).assets.map(({ path }) => path)).toEqual(['b.txt', 'img/a.png']);
    expect((await cli(server, ['publish', '--bundle', 'out/main.js', '--release', 'v2', ...TARGET])).code).toBe(0);
  });

  it.each(['', '  '])('refuses --assets %j before any request, instead of sending the working directory', async (assets) => {
    const server = await setup();
    await write({ 'main.js': 'bundle', 'secret.env': 'KEY=1', 'src/a.ts': 'code' });
    const fetch = vi.fn(server.fetch);
    const result = await cli(server, ['publish', '--bundle', 'main.js', '--assets', assets, '--release', 'v1', ...TARGET], {}, { fetch });
    expect(result).toMatchObject({ code: 2, out: '', err: expect.stringMatching(/^--assets is empty[^]*Usage: tupik-updates/) as string });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('uses the identity of the run with --oidc, asked again when it gets old or was not given', async () => {
    const server = await setup();
    await write(EXPORT);
    const asked: [string, string | null, string | undefined][] = [];
    const oidc = { ACTIONS_ID_TOKEN_REQUEST_URL: 'https://actions.test/token?api=1', ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'request-secret' };
    let answers = 0;
    const fetch: typeof globalThis.fetch = async (input, init) => {
      if (!toRunIdentity(input)) {
        server.clock.now += 60_000;
        return server.fetch(input, init);
      }
      asked.push([String(input), new Headers(init?.headers).get('authorization'), init?.redirect]);
      answers += 1;
      return answers === 1 ? new Response(null, { status: 500 }) : Response.json({ value: server.ci });
    };
    // The slash at the end is not part of the audience.
    const argv = ['publish', '--oidc', '--url', `${URL_BASE}/`, '--export', 'dist', ...TARGET];
    expect(await cli(server, argv, { ...run, ...oidc, TUPIK_UPDATES_TOKEN: undefined }, { fetch })).toMatchObject({ code: 0 });
    expect(asked[0]).toEqual([`https://actions.test/token?api=1&audience=${encodeURIComponent(URL_BASE)}`, 'Bearer request-secret', 'error']);
    expect(asked.length).toBeGreaterThan(2);
    const down: typeof globalThis.fetch = async () => new Response(null, { status: 500 });
    expect(await cli(server, argv, { ...run, ...oidc, TUPIK_UPDATES_TOKEN: undefined }, { fetch: down })).toMatchObject({ code: 1, err: expect.stringContaining('500') as string });
    expect(await cli(server, argv, { ...run })).toMatchObject({ code: 2, err: expect.stringContaining('id-token: write') as string });
  });

  it('waits 30 seconds for the identity of the run, and not forever', async () => {
    const server = await setup();
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    let signal: AbortSignal | null | undefined;
    const fetch: typeof globalThis.fetch = async (input, init) => {
      if (!toRunIdentity(input)) return server.fetch(input, init);
      signal = init?.signal;
      return Response.json({ value: server.ci });
    };
    const oidc = { ACTIONS_ID_TOKEN_REQUEST_URL: 'https://actions.test/token?api=1', ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'request-secret' };
    expect(await cli(server, ['status', '--oidc', ...TARGET], oidc, { fetch })).toMatchObject({ code: 0 });
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(timeout.mock.calls[timeout.mock.results.findIndex(({ value }) => value === signal)]).toEqual([30_000]);
    timeout.mockRestore();
  });

  it.each<[string, readonly string[], Record<string, string | undefined>, RegExp]>([
    ['an empty release name', ['publish', '--export', 'dist', '--release=', ...TARGET], {}, /^--release is empty/],
    ['a rollout of an empty name', ['rollout', '--percentage', '5', '--release=', ...TARGET], {}, /^--release is empty/],
    ['a rollback from an empty name', ['rollback', '--from=', ...TARGET], {}, /^--from is empty/],
    ['a rollback to an empty name', ['rollback', '--to', '', ...TARGET], {}, /^--to is empty/],
    ['an empty export', ['publish', '--export', '', '--release', 'r', ...TARGET], {}, /^--export is empty/],
    ['an empty bundle', ['publish', '--bundle=', '--release', 'r', ...TARGET], {}, /^--bundle is empty/],
    ['a blank bundle', ['publish', '--bundle', ' ', '--release', 'r', ...TARGET], {}, /^--bundle is empty/],
    ['no files', ['publish', '--release', 'r', ...TARGET], {}, /either --export or --bundle/],
    ['both kinds of files', ['publish', '--release', 'r', '--export', 'dist', '--bundle', 'x', ...TARGET], {}, /either --export or --bundle/],
    ['assets next to an export', ['publish', '--release', 'r', '--export', 'dist', '--assets', 'x', ...TARGET], {}, /--assets goes with --bundle/],
    ['a platform that was not exported', ['publish', '--release', 'r', '--export', 'dist', '--platform', 'ios', '--runtime-version', '1'], {}, /has no ios export/],
    ['no release name', ['publish', '--export', 'dist', ...TARGET], {}, /--release is required/],
    ['a release name with a path', ['publish', '--export', 'dist', '--release', '../x', ...TARGET], {}, /--release takes/],
    ['no key', ['publish', '--export', 'dist', '--release', 'r', ...TARGET], { TUPIK_UPDATES_PRIVATE_KEY: '' }, /PRIVATE_KEY.* is required/],
    ['no token', ['publish', '--export', 'dist', '--release', 'r', ...TARGET], { TUPIK_UPDATES_TOKEN: '' }, /TOKEN.* is required/],
    ['a server over http', ['publish', '--export', 'dist', '--release', 'r', ...TARGET], { TUPIK_UPDATES_URL: 'http://updates.acme.test' }, /https/],
    ['an address that is none', ['status', ...TARGET], { TUPIK_UPDATES_URL: 'acme' }, /https/],
    ['an unknown platform', ['status', '--platform', 'web', '--runtime-version', '1'], {}, /ios or android/],
    ['a percentage over 100', ['publish', '--export', 'dist', '--release', 'r', '--rollout', '101', ...TARGET], {}, /from 0 to 100/],
    ['an empty percentage', ['rollout', '--percentage', ' ', ...TARGET], {}, /from 0 to 100/],
    ['an unknown command', ['deploy'], {}, /Unknown command/],
    ['no command', [], {}, /Which command/],
    ['an extra word', ['status', 'now'], {}, /Unexpected argument/],
    ['an unknown option', ['status', '--token', 'x'], {}, /--token/],
  ])('explains %s', async (_name, argv, env, message) => {
    const server = await setup();
    await write(EXPORT);
    const { code, err } = await cli(server, argv, env);
    expect(code).toBe(2);
    expect(err).toMatch(message);
    expect(server.requests).toEqual([]);
  });
});

describe('options of another command', () => {
  const publish = ['publish', '--export', 'dist', '--release', 'r3', ...TARGET];
  it.each<[string, readonly string[], RegExp]>([
    ['publish --percentage', [...publish, '--percentage', '10'], /publish does not take --percentage/],
    ['publish --to and --days', [...publish, '--to', 'r1', '--days', '3'], /publish does not take --to, --days/],
    ['rollout --rollout', ['rollout', '--percentage', '100', '--rollout', '5', ...TARGET], /rollout does not take --rollout/],
    ['rollout --to', ['rollout', '--percentage', '100', '--to', 'r1', ...TARGET], /rollout does not take --to/],
    ['rollback --release', ['rollback', '--release', 'r1', ...TARGET], /rollback does not take --release/],
    ['rollback --percentage', ['rollback', '--percentage', '5', ...TARGET], /rollback does not take --percentage/],
    ['status --release', ['status', '--release', 'r1', ...TARGET], /status does not take --release/],
    ['adoption --platform', ['adoption', '--platform', 'ios'], /adoption does not take --platform/],
    ['schema --app', ['schema', '--app', 'acme'], /schema does not take --app/],
    ['keygen --prefix', ['keygen', '--prefix', 'x'], /keygen does not take --prefix/],
    ['token --oidc', ['token', '--oidc'], /token does not take --oidc/],
  ])('%s is refused, and nothing changes', async (_name, argv, message) => {
    const server = await setup();
    await write(EXPORT);
    await server.publish('r1');
    await server.publish('r2', { rollout: 5 });
    const stored = async () => [await server.releases.getTimeline(fullTarget), await server.releases.listReleases('acme'), server.assets.keys()];
    const before = structuredClone(await stored());
    const requests = server.requests.length;
    const { code, out, err } = await cli(server, argv);
    expect([code, out]).toEqual([2, '']);
    expect(err).toMatch(message);
    expect(await stored()).toEqual(before);
    expect(server.requests).toHaveLength(requests);
  });

  it('--help goes with any command', async () => {
    expect(await cli(undefined, ['rollout', '--help', '--to', 'x'])).toMatchObject({ code: 0, out: expect.stringMatching(/^Usage/) as string });
  });
});

describe('the other commands', () => {
  it('changes the rollout of the release that is named only while it is the current one', async () => {
    const server = await setup();
    await server.publish('r1');
    await server.publish('r2', { rollout: 5 });
    const rollout = (...argv: string[]) => cli(server, ['rollout', '--percentage', '100', ...argv, ...TARGET]);
    const before = structuredClone(await server.releases.getTimeline(fullTarget));
    for (const argv of [['--release', 'r1'], ['--from', 'r1'], ['--release', 'r2', '--from', 'r1']]) {
      expect(await rollout(...argv)).toMatchObject({ code: 1, out: '', err: expect.stringMatching(/^r1 is not the current update, r2 is/) as string });
    }
    expect(await server.releases.getTimeline(fullTarget)).toEqual(before);
    expect(server.requests.some((request) => request.startsWith('PATCH'))).toBe(false);
    expect(await rollout('--release', 'r2', '--from', 'r2')).toMatchObject({ code: 0, out: 'r2 now goes to 100% of the devices' });
    server.clock.now += 1000;
    await cli(server, ['rollback', ...TARGET]);
    // Brought back, r1 is current again under another id.
    expect((await rollout('--release', 'r1')).code).toBe(0);
    expect((await rollout('--from', 'r1')).code).toBe(1);
  });

  it('changes the rollout, rolls back and shows both', async () => {
    const server = await setup();
    expect((await cli(server, ['status', ...TARGET])).out).toBe('Nothing was published here yet');
    await server.publish('r1');
    await server.publish('r2', { rollout: 5 });
    expect((await cli(server, ['rollout', '--percentage', '50', ...TARGET])).out).toBe('r2 now goes to 50% of the devices');
    server.clock.now += 1000;
    const { out } = await cli(server, ['rollback', ...TARGET]);
    expect(out).toBe(`r1 is current again, as r1.r${server.clock.now}`);
    const lines = (await cli(server, ['status', ...TARGET])).out.split('\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toMatch(/^\* r1\.r\d+ {2}rollback {2}100% {2}2027-01-10T\S+ {2}ci$/);
    expect(lines[1]).toMatch(/^ {2}r2 {2}publish {2}50%/);
    expect(await cli(server, ['rollback', ...TARGET])).toMatchObject({ code: 1, err: expect.stringContaining('no earlier release') as string });
  });

  it('rolls back with a token alone when the server signs', async () => {
    const server = await setup({ apps: [{ id: 'acme', verifier: createVerifier(keys.publicKey), signer: createSigner(keys.privateKey) }] });
    await server.publish('r1');
    await server.publish('r2');
    expect(await cli(server, ['rollback', '--to', 'r1', ...TARGET], { TUPIK_UPDATES_PRIVATE_KEY: undefined })).toMatchObject({ code: 0 });
  });

  it('takes out only the update of --from, however many times it runs', async () => {
    const server = await setup();
    for (const id of ['r1', 'r2', 'r3']) await server.publish(id);
    const argv = ['rollback', '--from', 'r3', ...TARGET];
    const first = await cli(server, argv);
    expect(first).toMatchObject({ code: 0, out: expect.stringMatching(/^r2 is current again/) as string });
    expect(await cli(server, argv)).toEqual(first);
    expect(await cli(server, ['rollback', '--from', 'r2', ...TARGET])).toMatchObject({ code: 1, err: expect.stringContaining('current deployment is another one') as string });
    expect((await server.service.status(fullTarget)).history).toHaveLength(4);
  });

  it('goes back over a change of keys with the earlier public key', async () => {
    const both = createVerifier([otherKeys.publicKey, keys.publicKey]);
    const server = await setup({ apps: [{ id: 'acme', verifier: both }] });
    await server.publish('r1');
    await server.publish('r2');
    const env = { TUPIK_UPDATES_PRIVATE_KEY: otherKeys.privateKey };
    expect(await cli(server, ['rollback', ...TARGET], env)).toMatchObject({ code: 1, err: expect.stringContaining('nothing was signed') as string });
    expect(await cli(server, ['rollback', ...TARGET], { ...env, TUPIK_UPDATES_PUBLIC_KEY: `${otherKeys.publicKey}, ${keys.publicKey}` })).toMatchObject({ code: 0 });
  });

  it('shows the adoption', async () => {
    const server = await setup();
    for (const id of installations(3)) await server.service.recordInstall(fullTarget, id, 'built-in');
    expect((await cli(server, ['adoption', '--days', '7'])).out).toBe('3 installations since 2027-01-04\n100.0%  3  built-in  android, runtime 1');
  });

  it('prints keys, a token, the SQL and the help without a server', async () => {
    const { out } = await cli(undefined, ['keygen']);
    const [, publicKey = '', , , privateKey = ''] = out.split('\n');
    const signature = await createSigner(privateKey).sign(bytes('x'));
    expect(await createVerifier(publicKey).verify(bytes('x'), signature)).toBe(true);
    expect((await cli(undefined, ['token'])).out).toMatch(/^tup_[\w-]{43}$/m);
    expect((await cli(undefined, ['schema'])).out).toContain('tupik_updates_releases');
    expect((await cli(undefined, ['schema', '--prefix', 'ota'])).out).toContain('ota_timelines');
    expect((await cli(undefined, ['--help'])).out).toMatch(/^Usage: tupik-updates/);
  });

  it('writes to the console by default, and shows a refusal of the server', async () => {
    const server = await setup();
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await runUpdatesCli(['--help'])).toBe(0);
    expect(await runUpdatesCli(['nothing'])).toBe(2);
    expect([log.mock.calls.length, error.mock.calls.length]).toEqual([1, 1]);
    vi.restoreAllMocks();
    expect(await cli(server, ['status', ...TARGET], { TUPIK_UPDATES_TOKEN: 'tup_wrong' })).toEqual({ code: 1, out: '', err: 'Unauthorized (401)' });
  });
});
