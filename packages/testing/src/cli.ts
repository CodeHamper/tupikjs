// Node-only entry (`@tupik/testing/cli`): the `tupik-fuzz` command line (also `tupik fuzz`).
import {
  assertKnownOptions,
  choiceValue,
  loadApp,
  optionalValue,
  parseArgs,
  readJson,
  requireModule,
  resolveCliDeps,
  runCommand,
  UsageError,
  writeOutput,
} from '@tupik/openapi/cli';
import type { CliDeps, ParsedArgs } from '@tupik/openapi/cli';
import { formatFuzzReport, fuzz } from './fuzz/index.js';
import type { FuzzOptions } from './fuzz/index.js';
import type { InspectableApp, PrincipalRequest, RouteFixture, TestPrincipals } from './routes.js';

export const FUZZ_CLI_USAGE = [
  'Usage: tupik-fuzz <module> [options]',
  '',
  'Options:',
  '  --seed <n>              same seed, same inputs (default 1)',
  '  --runs <n>              sampled variations per route (default 30)',
  '  --principals <file>     JSON { owner: { headers?, cookies? }, other: { ... }, anonymous?: { ... } }',
  '  --fixtures <file>       JSON { "GET /notes/:id": { params?, query?, body?, headers? } }',
  '  --foreign-ids <a,b>     ids of records principals.owner must not reach',
  '  --shrink-runs <n>       requests spent on reducing each failing input (default 200, 0 turns it off)',
  '  --replay <token>        send only the request of a reported failure (same --principals and --fixtures)',
  '  --format text|json      report format (default text)',
  '  --out <file>            write the report to a file',
  '',
  '<module> must export a Tupik app as `default` or `app`.',
  'Exit codes: 0 no failures, 1 failures, 2 usage, 3 error.',
].join('\n');

const VALUE_FLAGS = new Set(['seed', 'runs', 'principals', 'fixtures', 'foreign-ids', 'shrink-runs', 'replay', 'format', 'out']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringMap(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every((item) => typeof item === 'string');
}

function integerOption(args: ParsedArgs, name: string): number | undefined {
  const value = optionalValue(args, name);
  if (value === undefined) return undefined;
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 0) throw new UsageError(`--${name} must be a non-negative integer (got "${value}")`);
  return number;
}

function parsePrincipal(value: unknown, name: string): PrincipalRequest {
  const valid = isRecord(value)
    && (value['headers'] === undefined || isStringMap(value['headers']))
    && (value['cookies'] === undefined || isStringMap(value['cookies']));
  if (!valid) throw new Error(`invalid principals: ${name} must be { headers?, cookies? }`);
  // Checked above: optional string maps only.
  return value as PrincipalRequest;
}

function parsePrincipals(value: unknown): NonNullable<FuzzOptions['principals']> {
  if (!isRecord(value)) throw new Error('invalid principals: expected { owner, other, anonymous? }');
  const principals: { -readonly [K in keyof TestPrincipals]: PrincipalRequest } = {};
  for (const name of ['owner', 'other', 'anonymous'] as const) {
    if (value[name] !== undefined) principals[name] = parsePrincipal(value[name], name);
  }
  return principals;
}

function parseFixtures(value: unknown): Record<string, RouteFixture> {
  if (!isRecord(value) || !Object.values(value).every(isRecord)) throw new Error('invalid fixtures: expected { "METHOD /path": { params?, query?, body?, headers? } }');
  // Each entry is an object; `fuzz` reads only the known keys.
  return value as Record<string, RouteFixture>;
}

/** `tupik-fuzz` entry point. Never throws: returns the exit code. */
export async function runFuzzCli(argv: readonly string[], deps: CliDeps = {}): Promise<number> {
  const io = resolveCliDeps(deps);
  return runCommand(io, FUZZ_CLI_USAGE, async () => {
    const args = parseArgs(argv, VALUE_FLAGS);
    if (args.options.has('help')) {
      io.stdout(FUZZ_CLI_USAGE);
      return 0;
    }
    // Every option takes a value: a misspelled one must not run the fuzzer with defaults and pass.
    assertKnownOptions(args, 'tupik-fuzz', VALUE_FLAGS);
    const moduleSpec = requireModule(args, 0);
    const seed = integerOption(args, 'seed');
    const runs = integerOption(args, 'runs');
    const shrinkRuns = integerOption(args, 'shrink-runs');
    const replay = optionalValue(args, 'replay');
    const format = choiceValue(args, 'format', ['text', 'json'] as const, 'text');
    const principalsPath = optionalValue(args, 'principals');
    const fixturesPath = optionalValue(args, 'fixtures');
    const foreignIds = optionalValue(args, 'foreign-ids')?.split(',').map((id) => id.trim()).filter((id) => id !== '');
    const out = optionalValue(args, 'out');

    const options: FuzzOptions = {
      ...(seed === undefined ? {} : { seed }),
      ...(runs === undefined ? {} : { runs }),
      ...(principalsPath === undefined ? {} : { principals: parsePrincipals(await readJson(io, principalsPath, 'principals')) }),
      ...(fixturesPath === undefined ? {} : { fixtures: parseFixtures(await readJson(io, fixturesPath, 'fixtures')) }),
      ...(foreignIds === undefined ? {} : { foreignIds }),
      ...(shrinkRuns === undefined ? {} : { shrinkRuns }),
      ...(replay === undefined ? {} : { replay }),
    };
    const app = await loadApp(io, moduleSpec);
    if (typeof (app as Partial<InspectableApp>).fetch !== 'function') throw new Error(`module "${moduleSpec}" must export an app with fetch(request)`);
    // Checked above: the loaded app lists its routes and answers `fetch`.
    const report = await fuzz(app as InspectableApp, options);
    const { log: _log, ...summary } = report;
    const output = format === 'json' ? JSON.stringify(summary, null, 2) : formatFuzzReport(report);
    if (out === undefined) io.stdout(output);
    else {
      await writeOutput(io, out, `${output}\n`);
      io.stdout(`fuzz report written: ${out} (${report.cases} cases, ${report.failures.length} failures)`);
    }
    return report.ok ? 0 : 1;
  });
}
