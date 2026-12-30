import type { ContractAppLike } from './contract.js';

/** I/O seams of the CLIs (tests inject them; defaults use `import()` and `node:fs`). */
export interface CliDeps {
  /** Loads the app module. Default: dynamic `import()` (paths resolved against `cwd`). */
  loadModule?: (specifier: string) => Promise<unknown>;
  stdout?: (line: string) => void;
  /** Errors and usage text, so stdout stays clean for piped output (e.g. `--format json`). Default: console.error. */
  stderr?: (line: string) => void;
  readFile?: (path: string) => Promise<string>;
  writeFile?: (path: string, data: string) => Promise<void>;
  /** Base directory for relative paths. Default: the process working directory. */
  cwd?: string;
}

export interface ResolvedCliDeps {
  readonly loadModule: (specifier: string) => Promise<unknown>;
  readonly stdout: (line: string) => void;
  readonly stderr: (line: string) => void;
  readonly readFile: (path: string) => Promise<string>;
  readonly writeFile: (path: string, data: string) => Promise<void>;
  readonly cwd: string | undefined;
}

export class UsageError extends Error {}

export interface ParsedArgs {
  readonly positionals: string[];
  readonly options: Map<string, string | true>;
  /** Every value of a value flag given more than once (`--header a --header b`), in order. */
  readonly repeated: Map<string, string[]>;
}

/** `--flag value`, `--flag=value` and boolean `--flag`; names in `valueFlags` take the next argument. */
export function parseArgs(argv: readonly string[], valueFlags: ReadonlySet<string>): ParsedArgs {
  const positionals: string[] = [];
  const options = new Map<string, string | true>();
  const repeated = new Map<string, string[]>();
  const set = (name: string, value: string): void => {
    options.set(name, value);
    repeated.set(name, [...(repeated.get(name) ?? []), value]);
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === undefined) continue;
    if (!arg.startsWith('--')) {
      positionals.push(arg);
      continue;
    }
    const eq = arg.indexOf('=');
    const name = eq === -1 ? arg.slice(2) : arg.slice(2, eq);
    if (eq !== -1) {
      set(name, arg.slice(eq + 1));
    } else if (valueFlags.has(name)) {
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) throw new UsageError(`missing value for --${name}`);
      set(name, next);
      i++;
    } else {
      options.set(name, true);
    }
  }
  return { positionals, options, repeated };
}

/**
 * Throws a `UsageError` for an option `command` does not take (`--help` is
 * always allowed): a misspelled `--fail-on-breaking` or `--strict` must not
 * silently turn a CI check off.
 */
export function assertKnownOptions(args: ParsedArgs, command: string, known: ReadonlySet<string>): void {
  for (const name of args.options.keys()) {
    if (name !== 'help' && !known.has(name)) throw new UsageError(`unknown option --${name} for "${command}"`);
  }
}

export function optionalValue(args: ParsedArgs, name: string): string | undefined {
  const value = args.options.get(name);
  if (value === true || value === '') throw new UsageError(`missing value for --${name}`);
  return value;
}

export function requireValue(args: ParsedArgs, name: string): string {
  const value = args.options.get(name);
  if (typeof value !== 'string' || value === '') throw new UsageError(`missing --${name} <file>`);
  return value;
}

/** `--name` restricted to `choices` (default when absent). */
export function choiceValue<TChoice extends string>(args: ParsedArgs, name: string, choices: readonly TChoice[], fallback: TChoice): TChoice {
  const value = optionalValue(args, name);
  if (value === undefined) return fallback;
  if (!(choices as readonly string[]).includes(value)) throw new UsageError(`--${name} must be one of ${choices.join(', ')} (got "${value}")`);
  return value as TChoice;
}

/** The `<module>` positional at `index` (after the command words). */
export function requireModule(args: ParsedArgs, index = 1): string {
  const spec = args.positionals[index];
  if (spec === undefined) throw new UsageError('missing <module>');
  return spec;
}

function isAbsolute(path: string): boolean {
  return path.startsWith('/') || path.startsWith('\\') || /^[A-Za-z]:[\\/]/.test(path);
}

/** `path` without its trailing `/` and `\\`: one scan from the end, linear in the length of `path`. */
function trimTrailingSeparators(path: string): string {
  let end = path.length;
  while (end > 0) {
    const code = path.charCodeAt(end - 1);
    if (code !== 0x2f && code !== 0x5c) break;
    end--;
  }
  return path.slice(0, end);
}

export function resolvePath(cwd: string | undefined, path: string): string {
  if (cwd === undefined || isAbsolute(path)) return path;
  return `${trimTrailingSeparators(cwd)}/${path}`;
}

function isPathSpecifier(spec: string): boolean {
  return spec.startsWith('.') || isAbsolute(spec);
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isObjectLike(value: unknown): value is Record<string, unknown> {
  return (typeof value === 'object' || typeof value === 'function') && value !== null;
}

function isAppLike(value: unknown): value is ContractAppLike {
  if (!isObjectLike(value)) return false;
  const routes = value['routes'];
  return Array.isArray(routes) && routes.every((r: unknown) =>
    isObjectLike(r) && typeof r['method'] === 'string' && typeof r['path'] === 'string');
}

/** The app a module exports as `default` or `app`. */
export function extractApp(mod: unknown, specifier: string): ContractAppLike {
  const candidate = isObjectLike(mod) ? (mod['default'] ?? mod['app']) : undefined;
  if (!isAppLike(candidate)) {
    throw new Error(`module "${specifier}" must export a Tupik app with \`routes\` as \`default\` or \`app\``);
  }
  return candidate;
}

async function defaultLoadModule(specifier: string, cwd: string | undefined): Promise<unknown> {
  const { resolve } = await import('node:path');
  const { existsSync } = await import('node:fs');
  const file = resolve(cwd ?? process.cwd(), specifier);
  // `src/app.ts` is a file when it exists here (what package.json scripts write), else a package name.
  if (!isPathSpecifier(specifier) && !existsSync(file)) return import(specifier);
  const { pathToFileURL } = await import('node:url');
  return import(pathToFileURL(file).href);
}

async function defaultReadFile(path: string): Promise<string> {
  const fs = await import('node:fs/promises');
  return fs.readFile(path, 'utf8');
}

async function defaultWriteFile(path: string, data: string): Promise<void> {
  const fs = await import('node:fs/promises');
  const { dirname } = await import('node:path');
  await fs.mkdir(dirname(path), { recursive: true });
  await fs.writeFile(path, data, 'utf8');
}

export function resolveCliDeps(deps: CliDeps): ResolvedCliDeps {
  const cwd = deps.cwd;
  return {
    cwd,
    stdout: deps.stdout ?? ((line: string): void => { console.log(line); }),
    stderr: deps.stderr ?? ((line: string): void => { console.error(line); }),
    loadModule: deps.loadModule ?? ((spec: string) => defaultLoadModule(spec, cwd)),
    readFile: deps.readFile ?? defaultReadFile,
    writeFile: deps.writeFile ?? defaultWriteFile,
  };
}

/** Loads `<module>` and returns its app. */
export async function loadApp(io: ResolvedCliDeps, specifier: string): Promise<ContractAppLike> {
  return extractApp(await io.loadModule(specifier), specifier);
}

/** Reads and parses a JSON file (relative to `cwd`), naming the file on a syntax error. */
export async function readJson(io: ResolvedCliDeps, path: string, label: string): Promise<unknown> {
  const raw = await io.readFile(resolvePath(io.cwd, path));
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new Error(`invalid ${label}: ${path} is not valid JSON (${errorMessage(error)})`);
  }
}

export async function writeOutput(io: ResolvedCliDeps, path: string, data: string): Promise<void> {
  await io.writeFile(resolvePath(io.cwd, path), data);
}

/**
 * Runs `body`, mapping a `UsageError` to exit 2 (with `usage`) and any other
 * error to exit 3. CLIs never throw.
 */
export async function runCommand(io: ResolvedCliDeps, usage: string, body: () => Promise<number>): Promise<number> {
  try {
    return await body();
  } catch (error) {
    io.stderr(`error: ${errorMessage(error)}`);
    if (!(error instanceof UsageError)) return 3;
    io.stderr(usage);
    return 2;
  }
}
