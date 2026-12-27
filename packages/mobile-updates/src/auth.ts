import { fromBase64, sha256Hex, toBase64Url, utf8 } from './crypto.js';
import { SHA256, trimSlash } from './names.js';
import type { Authenticator, Grant, Scope } from './types.js';

const SCOPES: readonly Scope[] = ['publish', 'rollout', 'rollback', 'read'];

/** Whether a grant covers an operation. Without `scope`, any grant of the app and channel does. */
export function allows(grant: Grant, appId: string, channel: string, scope?: Scope): boolean {
  return (
    grant.appId === appId &&
    (grant.channels === undefined || grant.channels.includes(channel)) &&
    (scope === undefined || grant.scopes.includes(scope))
  );
}

function checkScopes(scopes: readonly Scope[], label: string): void {
  if (scopes.length === 0 || !scopes.every((scope) => SCOPES.includes(scope))) throw new TypeError(`${label}: scopes must be some of ${SCOPES.join(', ')}`);
}

export interface TokenGrant extends Omit<Grant, 'by'> {
  /** Name of the token in the history. */
  readonly name: string;
  /** SHA-256 of the token, in hexadecimal: the server never needs the token itself. */
  readonly sha256: string;
  /** Epoch ms. */
  readonly expiresAt?: number;
}

/** A random token and the hash to configure on the server. */
export async function generateToken(): Promise<{ readonly token: string; readonly sha256: string }> {
  const token = `tup_${toBase64Url(crypto.getRandomValues(new Uint8Array(32)))}`;
  return { token, sha256: await sha256Hex(token) };
}

/** Tokens of `generateToken`, from a list or looked up by their SHA-256. A token that is in the list twice has both grants. */
export function createTokenAuth(
  tokens: readonly TokenGrant[] | ((sha256: string) => Promise<TokenGrant | undefined>),
  { now = Date.now }: { readonly now?: () => number } = {},
): Authenticator {
  if (typeof tokens !== 'function') {
    for (const { name, scopes, sha256, expiresAt } of tokens) {
      checkScopes(scopes, `createTokenAuth: ${name}`);
      if (!SHA256.test(sha256)) throw new TypeError(`createTokenAuth: ${name}: sha256 must be the SHA-256 of the token in lower-case hexadecimal`);
      if (expiresAt !== undefined && !Number.isFinite(expiresAt)) throw new TypeError(`createTokenAuth: ${name}: expiresAt must be a date in epoch ms`);
    }
  }
  return async (token) => {
    // What is compared is a digest, so the time it takes says nothing about the token.
    const digest = await sha256Hex(token);
    const known = typeof tokens === 'function' ? [await tokens(digest)] : tokens;
    const grants: Grant[] = [];
    for (const entry of known) {
      if (entry?.sha256 !== digest) continue;
      const { appId, scopes, channels, name, expiresAt } = entry;
      // A date that is not a number compares as false with everything: it must not mean "never".
      if (expiresAt !== undefined && !(Number.isFinite(expiresAt) && now() < expiresAt)) continue;
      grants.push({ appId, scopes, by: name, ...(channels === undefined ? {} : { channels }) });
    }
    return grants.length > 1 ? grants : grants[0];
  };
}

/**
 * Which workflow runs may act on an app. Every field that is given must match the token of the run. A run gets the grant of every
 * rule that matches it, so a repository with two apps has a rule for each.
 */
export interface GitHubTrust extends Omit<Grant, 'by'> {
  /** `owner/name`. */
  readonly repository: string;
  /** Numeric id of the repository, which a new repository with the same name does not have. */
  readonly repositoryId?: string;
  /** For example `refs/heads/main`. */
  readonly ref?: string;
  /** A GitHub environment, which may ask for reviewers. */
  readonly environment?: string;
}

export interface GitHubOidcOptions {
  /** What the workflow asks the token for. Use the address of this server, so a token made for another one is refused. */
  readonly audience: string;
  readonly trust: readonly GitHubTrust[];
  /** Default `https://token.actions.githubusercontent.com`. GitHub Enterprise Server has its own. */
  readonly issuer?: string;
  readonly fetch?: typeof globalThis.fetch;
  readonly now?: () => number;
}

const KEYS_TTL_MS = 60 * 60_000;
/** Least time between two reads of the keys because of a key id that is not known. */
const KEYS_RETRY_MS = 60_000;
/** Least time between two reads after one that failed. Shorter than the retries of the publisher, so they still get through. */
const KEYS_FAILURE_MS = 2_000;
const KEYS_TIMEOUT_MS = 10_000;
const CLOCK_TOLERANCE_S = 60;

type Claims = Readonly<Record<string, unknown>>;

function decode(segment: string | undefined): Claims | undefined {
  const bytes = segment === undefined ? undefined : fromBase64(segment);
  if (bytes === undefined) return undefined;
  try {
    const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return typeof value === 'object' && value !== null ? (value as Claims) : undefined;
  } catch {
    return undefined;
  }
}

/** Accepts the OIDC token of a GitHub Actions run, so that the repository stores no token of this server. */
export function createGitHubOidcAuth(options: GitHubOidcOptions): Authenticator {
  const { trust } = options;
  const audience = trimSlash(options.audience);
  const issuer = options.issuer ?? 'https://token.actions.githubusercontent.com';
  const now = options.now ?? Date.now;
  const load: typeof globalThis.fetch = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  if (audience === '') throw new TypeError('createGitHubOidcAuth: audience is required');
  for (const { repository, ref, environment, scopes } of trust) {
    checkScopes(scopes, `createGitHubOidcAuth: ${repository}`);
    if (!/^[^/\s]+\/[^/\s]+$/.test(repository)) throw new TypeError('createGitHubOidcAuth: repository must be owner/name');
    // With only the repository, a workflow on any branch could publish.
    if (!ref && !environment) throw new TypeError(`createGitHubOidcAuth: ${repository} needs a ref or an environment`);
  }

  let keys: ReadonlyMap<string, CryptoKey> = new Map();
  let loadedAt = Number.NEGATIVE_INFINITY;
  let loading: Promise<void> | undefined;
  let failed: { readonly at: number; readonly error: unknown } | undefined;

  const loadKeys = async (): Promise<void> => {
    const response = await load(`${issuer}/.well-known/jwks`, { signal: AbortSignal.timeout(KEYS_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`The keys of ${issuer} answered ${response.status}`);
    const { keys: list } = (await response.json()) as { keys: readonly (JsonWebKey & { kid?: string })[] };
    const imported = new Map<string, CryptoKey>();
    for (const jwk of list) {
      if (jwk.kty !== 'RSA' || jwk.kid === undefined) continue;
      const { kty, n, e } = jwk as { kty: string; n: string; e: string };
      imported.set(jwk.kid, await crypto.subtle.importKey('jwk', { kty, n, e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']));
    }
    keys = imported;
    loadedAt = now();
    failed = undefined;
  };

  const keyOf = async (kid: string): Promise<CryptoKey | undefined> => {
    const age = now() - loadedAt;
    if (age >= KEYS_TTL_MS || (!keys.has(kid) && age >= KEYS_RETRY_MS)) {
      if (loading === undefined && failed !== undefined && now() - failed.at < KEYS_FAILURE_MS) throw failed.error;
      loading ??= loadKeys()
        .catch((error: unknown) => {
          failed = { at: now(), error };
          throw error;
        })
        .finally(() => { loading = undefined; });
      await loading;
    }
    return keys.get(kid);
  };

  return async (token) => {
    const parts = token.split('.');
    if (parts.length !== 3 || token.length > 16_384) return undefined;
    const [head = '', body = '', signature = ''] = parts;
    const header = decode(head);
    const claims = decode(body);
    const bytes = fromBase64(signature);
    if (header?.['alg'] !== 'RS256' || typeof header['kid'] !== 'string' || claims === undefined || bytes === undefined) return undefined;
    // Before the keys are asked for: a token of somebody else costs no request.
    const seconds = now() / 1000;
    const { exp, nbf } = claims;
    if (claims['iss'] !== issuer || (claims['aud'] !== audience && claims['aud'] !== `${audience}/`)) return undefined;
    if (typeof exp !== 'number' || seconds >= exp + CLOCK_TOLERANCE_S) return undefined;
    if (nbf !== undefined && (typeof nbf !== 'number' || seconds + CLOCK_TOLERANCE_S < nbf)) return undefined;

    const key = await keyOf(header['kid']);
    if (key === undefined || !(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, bytes, utf8(`${head}.${body}`)))) return undefined;

    const rules = trust.filter(
      ({ repository, repositoryId, ref, environment }) =>
        claims['repository'] === repository &&
        (repositoryId === undefined || claims['repository_id'] === repositoryId) &&
        (ref === undefined || claims['ref'] === ref) &&
        (environment === undefined || claims['environment'] === environment),
    );
    if (rules.length === 0) return undefined;
    return rules.map(({ appId, scopes, channels, repository }) => ({
      appId, scopes, by: `${repository}#${String(claims['run_id'])}`, ...(channels === undefined ? {} : { channels }),
    }));
  };
}
