import type { RouteMeta } from '@tupik/core';
import { describeSensitiveData } from './audit.js';
import { choiceValue, loadApp, optionalValue, readJson, requireModule, UsageError } from './cli-support.js';
import type { ParsedArgs, ResolvedCliDeps } from './cli-support.js';

/** One line of `tupik routes`: what the route declares, without running it. */
export interface RouteListing {
  readonly method: string;
  readonly path: string;
  readonly access: string;
  readonly auth: string;
  readonly sensitiveData: string;
  readonly tags: readonly string[];
}

/** What `tupik request` prints: the answer of the app, read in process. */
export interface RequestResult {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: unknown;
}

const METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] as const;

function listing(route: { method: string; path: string; meta?: RouteMeta | undefined }): RouteListing {
  const meta = route.meta;
  return {
    method: route.method,
    path: route.path,
    access: meta?.access ?? '-',
    auth: meta?.auth ?? '-',
    sensitiveData: meta === undefined ? '' : describeSensitiveData(meta),
    tags: meta === undefined ? [] : [...meta.tags].sort(),
  };
}

/** Fixed-width table: one row per route, the sensitive data and tags last so long values do not push columns. */
function formatRoutes(rows: readonly RouteListing[]): string {
  const cells = rows.map((row) => [row.method, row.path, row.access, row.auth, [row.sensitiveData, row.tags.join(',')].filter(Boolean).join('  ')]);
  const header = ['METHOD', 'PATH', 'ACCESS', 'AUTH', 'DATA / TAGS'];
  const widths = header.map((title, column) => Math.max(title.length, ...cells.map((cell) => (cell[column] ?? '').length)));
  const line = (cell: readonly string[]): string => cell.map((value, column) => value.padEnd(widths[column] ?? 0)).join('  ').trimEnd();
  return [line(header), ...cells.map(line), '', `${rows.length} routes`].join('\n');
}

/** `tupik routes <module>`: every route with its access rule, auth level, sensitive data and tags. */
export async function runRoutes(io: ResolvedCliDeps, args: ParsedArgs): Promise<number> {
  const app = await loadApp(io, requireModule(args));
  const format = choiceValue(args, 'format', ['text', 'json'] as const, 'text');
  const rows = app.routes.map(listing);
  io.stdout(format === 'json' ? JSON.stringify(rows, null, 2) : formatRoutes(rows));
  return 0;
}

/** `name: value` → a header pair; anything else is a usage error. */
function headerPair(raw: string): [string, string] {
  const colon = raw.indexOf(':');
  const name = colon === -1 ? '' : raw.slice(0, colon).trim();
  if (name === '') throw new UsageError(`--header must be "name: value" (got "${raw}")`);
  return [name, raw.slice(colon + 1).trim()];
}

/** `--body '{"a":1}'` or `--body @file.json`: the request body, checked as JSON. */
async function requestBody(io: ResolvedCliDeps, args: ParsedArgs): Promise<string | undefined> {
  const raw = optionalValue(args, 'body');
  if (raw === undefined) return undefined;
  if (raw.startsWith('@')) return JSON.stringify(await readJson(io, raw.slice(1), 'request body'));
  try {
    return JSON.stringify(JSON.parse(raw));
  } catch {
    throw new UsageError('--body must be JSON or @file.json');
  }
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text === '') return null;
  if (!(response.headers.get('content-type') ?? '').includes('json')) return text;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * `tupik request <module> <METHOD> <path>`: calls `app.fetch` in this process, with no server and no port, and prints
 * `{ status, headers, body }` as JSON. Exit 0 for any answer the app gives; a 5xx is still an answer to read.
 */
export async function runRequest(io: ResolvedCliDeps, args: ParsedArgs): Promise<number> {
  const app = (await loadApp(io, requireModule(args))) as { fetch?: unknown };
  if (typeof app.fetch !== 'function') throw new Error('the module app has no fetch(request) method');
  const method = (args.positionals[2] ?? '').toUpperCase();
  if (!(METHODS as readonly string[]).includes(method)) throw new UsageError(`missing or unknown <METHOD> (one of ${METHODS.join(', ')})`);
  const path = args.positionals[3];
  if (path === undefined || !path.startsWith('/')) throw new UsageError('missing <path> (it starts with /, e.g. /users/1?page=2)');
  const headers = new Headers((args.repeated.get('header') ?? []).map(headerPair));
  const body = await requestBody(io, args);
  if (body !== undefined && !headers.has('content-type')) headers.set('content-type', 'application/json');
  const request = new Request(new URL(path, 'http://localhost'), { method, headers, ...(body === undefined ? {} : { body }) });
  const response = (await (app.fetch as (request: Request) => Promise<Response>)(request)) as Response;
  const result: RequestResult = { status: response.status, headers: Object.fromEntries(response.headers), body: await readBody(response) };
  io.stdout(JSON.stringify(result, null, 2));
  return 0;
}
