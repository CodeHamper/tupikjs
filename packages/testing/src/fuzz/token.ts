/** Replay tokens: the request of a failure as one shell-safe word. */
import type { FuzzExpectation, FuzzPrincipal } from './cases.js';
import type { FuzzInput } from './shrink.js';

export interface ReplayCase {
  readonly route: string;
  readonly name: string;
  readonly as: FuzzPrincipal;
  readonly expect: FuzzExpectation;
  readonly input: FuzzInput;
  /** The fixture of the route set headers: they are not in the token, so the replay needs the fixture again. */
  readonly fixtureHeaders: boolean;
}

/** Version of the format. A change to it needs another prefix. */
const PREFIX = 'tf1_';
const PRINCIPALS: readonly unknown[] = ['anonymous', 'owner', 'other'];
const EXPECTATIONS: readonly unknown[] = ['default', 'foreign'];

/** Deflate: inputs such as 60 000 repeated characters fit in a line of a CI log. */
async function pipe(bytes: Uint8Array<ArrayBuffer>, through: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(through)).arrayBuffer());
}

export async function encodeToken(replay: ReplayCase): Promise<string> {
  const { route, name, as, expect, input, fixtureHeaders } = replay;
  const json = JSON.stringify([route, name, as, expect, input.params, input.query, input.body ?? null, fixtureHeaders ? 1 : 0]);
  const packed = await pipe(new TextEncoder().encode(json), new CompressionStream('deflate-raw'));
  let binary = '';
  for (const byte of packed) binary += String.fromCharCode(byte);
  return PREFIX + btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function isStringPair(value: unknown): value is [string, string] {
  return Array.isArray(value) && value.length === 2 && value.every((item) => typeof item === 'string');
}

function isStringMap(value: unknown): value is Record<string, string> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && Object.values(value).every((item) => typeof item === 'string');
}

/** Rejects with a `TypeError` for anything `encodeToken` did not write (a token cut short by a terminal, for example). */
export async function decodeToken(token: string): Promise<ReplayCase> {
  const invalid = (): TypeError => new TypeError(`fuzz: invalid replay token (expected ${PREFIX}..., copied in full)`);
  if (!token.startsWith(PREFIX)) throw invalid();
  let fields: unknown;
  try {
    const binary = atob(token.slice(PREFIX.length).replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    fields = JSON.parse(new TextDecoder().decode(await pipe(bytes, new DecompressionStream('deflate-raw'))));
  } catch {
    throw invalid();
  }
  if (!Array.isArray(fields)) throw invalid();
  const [route, name, as, expect, params, query, body, fixtureHeaders] = fields as unknown[];
  if (
    typeof route !== 'string' || typeof name !== 'string' || !PRINCIPALS.includes(as) || !EXPECTATIONS.includes(expect)
    || !isStringMap(params) || !Array.isArray(query) || !query.every(isStringPair) || (body !== null && typeof body !== 'string')
  ) throw invalid();
  return {
    route,
    name,
    // Both checked against the lists above.
    as: as as FuzzPrincipal,
    expect: expect as FuzzExpectation,
    input: { params, query, ...(body === null ? {} : { body }) },
    fixtureHeaders: fixtureHeaders === 1,
  };
}
