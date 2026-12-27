import { describe, expect, it, vi } from 'vitest';
import { createGitHubOidcAuth, createSigner, createTokenAuth, createVerifier, generateSigningKeys, generateToken } from '../index.js';
import type { GitHubOidcOptions, GitHubTrust } from '../index.js';
import { bytes, START } from './support.js';

const ISSUER = 'https://token.actions.githubusercontent.com';
const AUDIENCE = 'https://updates.acme.test';
const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const rsa = () => crypto.subtle.generateKey({ ...algorithm, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify']);
const github = await rsa();
const stranger = await rsa();

const trust: GitHubTrust = { appId: 'acme', repository: 'acme/app', ref: 'refs/heads/main', scopes: ['publish'], channels: ['production'] };
const claims = {
  iss: ISSUER, aud: AUDIENCE, exp: START / 1000 + 300, nbf: START / 1000 - 5, repository: 'acme/app', repository_id: '42', ref: 'refs/heads/main', run_id: '777', actor: 'ana',
};

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
async function token(changes: object = {}, { header = {}, key = github.privateKey }: { header?: object; key?: CryptoKey } = {}): Promise<string> {
  const input = `${encode({ alg: 'RS256', typ: 'JWT', kid: 'k1', ...header })}.${encode({ ...claims, ...changes })}`;
  return `${input}.${Buffer.from(await crypto.subtle.sign(algorithm, key, bytes(input))).toString('base64url')}`;
}

async function oidc(options: Partial<GitHubOidcOptions> = {}, kid = 'k1') {
  const clock = { now: START };
  const jwk = await crypto.subtle.exportKey('jwk', github.publicKey);
  const served = { kid };
  const fetch = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => Response.json({ keys: [{ kty: 'EC', kid: 'ec' }, { ...jwk, kid: undefined }, { ...jwk, kid: served.kid }] }));
  return { authenticate: createGitHubOidcAuth({ audience: AUDIENCE, trust: [trust], fetch, now: () => clock.now, ...options }), fetch, clock, served };
}

describe('createGitHubOidcAuth', () => {
  it('turns the identity of a trusted run into a grant, without the name of who started it', async () => {
    const { authenticate, fetch } = await oidc();
    const grant = { appId: 'acme', scopes: ['publish'], channels: ['production'], by: 'acme/app#777' };
    expect(await Promise.all([authenticate(await token()), authenticate(await token())])).toEqual([[grant], [grant]]);
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([`${ISSUER}/.well-known/jwks`]);
  });

  it.each([
    ['another repository', { repository: 'evil/app' }],
    ['another branch', { ref: 'refs/heads/feature' }],
    ['a pull request', { ref: 'refs/pull/7/merge' }],
    ['another audience', { aud: 'https://other.test' }],
    ['several audiences', { aud: [AUDIENCE, 'x'] }],
    ['another issuer', { iss: 'https://evil.test' }],
    ['an old date', { exp: START / 1000 - 61 }],
    ['no expiry', { exp: undefined }],
    ['a start in the future', { nbf: START / 1000 + 120 }],
    ['a start that is not a date', { nbf: 'now' }],
  ])('refuses a run with %s', async (_name, changes) => {
    expect(await (await oidc()).authenticate(await token(changes))).toBeUndefined();
  });

  it('refuses a token it cannot trust, whatever it says', async () => {
    const { authenticate } = await oidc();
    const [head = '', body = ''] = (await token()).split('.');
    for (const bad of [
      await token({}, { key: stranger.privateKey }),
      await token({}, { header: { alg: 'none' } }),
      await token({}, { header: { alg: 'HS256' } }),
      await token({}, { header: { kid: undefined } }),
      await token({}, { header: { kid: 'unknown' } }),
      `${head}.${body}.`, `${head}.${body}`, 'tup_x', `${head}.%%.x`, `${head}.${Buffer.from('nope').toString('base64url')}.AAAA`, `${encode(1)}.${body}.AAAA`, 'x'.repeat(20_000),
    ]) expect(await authenticate(bad)).toBeUndefined();
  });

  it('matches the environment and the numeric id of the repository when they are asked for', async () => {
    const { ref: _none, ...rest } = trust;
    const { authenticate } = await oidc({ trust: [{ ...rest, environment: 'production', repositoryId: '42' }] });
    expect(await authenticate(await token({ environment: 'production', ref: 'refs/tags/v1' }))).toMatchObject([{ appId: 'acme' }]);
    expect(await authenticate(await token())).toBeUndefined();
    expect(await authenticate(await token({ environment: 'production', repository_id: '43' }))).toBeUndefined();
    const open = await oidc({ trust: [{ appId: 'acme', repository: 'acme/app', ref: 'refs/heads/main', scopes: ['read'] }] });
    expect(await open.authenticate(await token())).toEqual([{ appId: 'acme', scopes: ['read'], by: 'acme/app#777' }]);
  });

  it('gives the grant of every rule that matches, and of no other', async () => {
    const rule = (appId: string, changes: Partial<GitHubTrust> = {}): GitHubTrust => ({ ...trust, appId, ...changes });
    const rules = [rule('app-one'), rule('app-two', { scopes: ['read'] }), rule('preview', { ref: 'refs/heads/next' }), rule('other', { repository: 'acme/other' })];
    const { authenticate } = await oidc({ trust: rules });
    expect(await authenticate(await token())).toMatchObject([{ appId: 'app-one', scopes: ['publish'] }, { appId: 'app-two', scopes: ['read'] }]);
    expect(await authenticate(await token({ ref: 'refs/heads/next' }))).toMatchObject([{ appId: 'preview' }]);
    expect(await authenticate(await token({ ref: 'refs/heads/none' }))).toBeUndefined();
  });

  it('reads the keys again after an hour, or for a new key, at most once a minute', async () => {
    const { authenticate, fetch, clock, served } = await oidc({}, 'k0');
    const fresh = () => token({ exp: clock.now / 1000 + 300 });
    expect(await authenticate(await fresh())).toBeUndefined();
    served.kid = 'k1';
    expect(await authenticate(await fresh())).toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(1);
    clock.now += 60_000;
    expect(await authenticate(await fresh())).toBeDefined();
    clock.now += 59 * 60_000;
    await authenticate(await fresh());
    expect(fetch).toHaveBeenCalledTimes(2);
    clock.now += 60_000;
    await authenticate(await fresh());
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('refuses a token over 16,384 characters, even one that is signed', async () => {
    const { authenticate } = await oidc();
    const size = (await token({ pad: '' })).length;
    expect(await authenticate(await token({ pad: 'x'.repeat(Math.floor(((16_384 - size) * 3) / 4) - 3) }))).toBeDefined();
    expect(await authenticate(await token({ pad: 'x'.repeat(16_384) }))).toBeUndefined();
  });

  it('takes the audience with or without the slash at the end', async () => {
    for (const audience of [AUDIENCE, `${AUDIENCE}/`]) {
      const { authenticate } = await oidc({ audience });
      expect(await authenticate(await token())).toBeDefined();
      expect(await authenticate(await token({ aud: `${AUDIENCE}/` }))).toBeDefined();
      expect(await authenticate(await token({ aud: `${AUDIENCE}/x` }))).toBeUndefined();
    }
  });

  it('fails, and tries again, when GitHub does not answer', async () => {
    const { authenticate, fetch, clock } = await oidc();
    fetch.mockResolvedValueOnce(new Response(null, { status: 500 }));
    await expect(authenticate(await token())).rejects.toThrow('500');
    // Many tokens during the failure make no request each.
    clock.now += 1_999;
    await expect(authenticate(await token())).rejects.toThrow('500');
    expect(fetch).toHaveBeenCalledTimes(1);
    clock.now += 1;
    expect(await authenticate(await token())).toBeDefined();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls.every(([, init]) => init?.signal instanceof AbortSignal)).toBe(true);
  });

  it('refuses a rule that lets any branch publish, and other mistakes', () => {
    const { ref: _none, ...open } = trust;
    const create = (rule: GitHubTrust, audience = AUDIENCE) => () => createGitHubOidcAuth({ audience, trust: [rule] });
    expect(create(open)).toThrow(/ref or an environment/);
    expect(create({ ...trust, repository: 'acme' })).toThrow(/owner\/name/);
    expect(create({ ...trust, scopes: [] })).toThrow(/scopes/);
    expect(create(trust, '')).toThrow(/audience/);
    expect(create(trust)).not.toThrow();
  });
});

describe('createTokenAuth', () => {
  it('finds a token by its hash, from a list or a function', async () => {
    const { token: secret, sha256 } = await generateToken();
    expect(secret).toMatch(/^tup_[\w-]{43}$/);
    const entry = { name: 'ci', appId: 'acme', scopes: ['read' as const], sha256 };
    expect(await createTokenAuth([entry])(secret)).toEqual({ appId: 'acme', scopes: ['read'], by: 'ci' });
    expect(await createTokenAuth([entry])(sha256)).toBeUndefined();
    const lookup = vi.fn(async () => entry);
    expect(await createTokenAuth(lookup)(secret)).toBeDefined();
    expect(lookup).toHaveBeenCalledWith(sha256);
    // A lookup that answers with the wrong row grants nothing.
    expect(await createTokenAuth(lookup)('tup_other')).toBeUndefined();
  });

  it('gives the grant of every entry with the token that has not ended', async () => {
    const { token: secret, sha256 } = await generateToken();
    const entry = (appId: string, changes: object = {}) => ({ name: appId, appId, scopes: ['read' as const], sha256, ...changes });
    const list = [entry('ended', { expiresAt: START }), entry('app-one'), entry('other', { sha256: '0'.repeat(64) }), entry('app-two', { channels: ['preview'] })];
    const authenticate = createTokenAuth(list, { now: () => START });
    expect(await authenticate(secret)).toEqual([{ appId: 'app-one', scopes: ['read'], by: 'app-one' }, { appId: 'app-two', scopes: ['read'], by: 'app-two', channels: ['preview'] }]);
    expect(await authenticate('tup_other')).toBeUndefined();
  });

  it('ends a token at its date, and never takes a date that is not one for no date', async () => {
    const { token: secret, sha256 } = await generateToken();
    const entry = (expiresAt: number) => ({ name: 'ci', appId: 'acme', scopes: ['read' as const], sha256, expiresAt });
    const at = (expiresAt: number) => createTokenAuth(async () => entry(expiresAt), { now: () => START })(secret);
    expect(await at(START + 1)).toBeDefined();
    expect(await at(START)).toBeUndefined();
    for (const bad of [Number(undefined), Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(() => createTokenAuth([entry(bad)])).toThrow(/ci: expiresAt/);
      expect(await at(bad)).toBeUndefined();
    }
  });

  it('refuses a token written in the configuration, and an unknown scope', async () => {
    const { token: secret, sha256 } = await generateToken();
    expect(() => createTokenAuth([{ name: 'ci', appId: 'acme', scopes: ['read'], sha256: secret }])).toThrow(/SHA-256/);
    expect(() => createTokenAuth([{ name: 'ci', appId: 'acme', scopes: ['admin' as 'read'], sha256 }])).toThrow(/scopes/);
  });
});

describe('keys', () => {
  it('sign and verify, and refuse what is not a key', async () => {
    const { publicKey, privateKey } = await generateSigningKeys();
    expect(Buffer.from(publicKey, 'base64')).toHaveLength(32);
    const signature = await createSigner(` ${privateKey}\n`).sign(bytes('payload'));
    expect(await createVerifier(publicKey).verify(bytes('payload'), signature)).toBe(true);
    expect(await createVerifier(publicKey).verify(bytes('payloaD'), signature)).toBe(false);
    expect(() => createSigner('')).toThrow(/keygen/);
    expect(() => createVerifier('***')).toThrow(/keygen/);
    expect(() => createVerifier([])).toThrow(/at least one/);
  });
});
