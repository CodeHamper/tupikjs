import {
  diffContracts,
  formatContractChanges,
  hasBreakingChanges,
  parseContractSnapshot,
  snapshotContract,
} from './contract.js';
import { detectWeakenings, formatWeakenings } from './weakening.js';
import { assertKnownOptions, choiceValue, loadApp, parseArgs, readJson, requireModule, requireValue, resolveCliDeps, runCommand, UsageError, writeOutput } from './cli-support.js';
import type { CliDeps, ResolvedCliDeps } from './cli-support.js';

export type ContractCliDeps = CliDeps;

export const CONTRACT_CLI_USAGE = [
  'Usage: tupik-contract <command> [options]',
  '',
  'Commands:',
  '  snapshot <module> --out <file>                         write the route contract of <module> as JSON',
  '  check <module> --baseline <file>                       diff <module> against a baseline snapshot',
  '      [--fail-on-breaking] [--fail-on-weakening] [--format text|json]',
  '',
  '<module> must export a Tupik app as `default` or `app`.',
  'Exit codes: 0 ok, 1 breaking changes (with --fail-on-breaking) or a weaker protection (with',
  '--fail-on-weakening), 2 usage, 3 error.',
  '',
  'WEAKENED lines list the protections of the baseline that no longer hold: a looser access rule, a',
  'field that lost its data class, a request part without its schema, a response that is not',
  'declared or not shaped any more, a rate limit that is gone. Removed routes and fields are not listed.',
  '',
  'Note: only runtime-inspectable facts are compared: routes, methods, paths, declared',
  'response status codes, presence of body/query/params/headers schemas, the access kind,',
  'auth level, data classes and error codes of each route (route metadata), and, for every schema that',
  'exposes a JSON Schema, the fields, required fields, types and enum values of each request slot',
  'and of each declared response. Other changes inside a schema are not detected.',
].join('\n');

const VALUE_FLAGS = new Set(['out', 'baseline', 'format']);
/** Options each command takes; any other one is a usage error. */
const COMMAND_OPTIONS: Readonly<Record<string, ReadonlySet<string>>> = {
  snapshot: new Set(['out']),
  check: new Set(['baseline', 'fail-on-breaking', 'fail-on-weakening', 'format']),
};

/**
 * `tupik-contract` entry point. Never throws: returns the process exit code
 * (0 ok, 1 breaking with `--fail-on-breaking` or weakened with `--fail-on-weakening`, 2 usage, 3 runtime error).
 */
export async function runContractCli(argv: readonly string[], deps: ContractCliDeps = {}): Promise<number> {
  const io = resolveCliDeps(deps);
  return runCommand(io, CONTRACT_CLI_USAGE, async () => {
    const args = parseArgs(argv, VALUE_FLAGS);
    const command = args.positionals[0];
    if (args.options.has('help') && command === undefined) {
      io.stdout(CONTRACT_CLI_USAGE);
      return 0;
    }
    return runContractCommand(io, args.positionals, args.options);
  });
}

/** `snapshot` / `check` with already parsed arguments (shared with `tupik contract`). */
export async function runContractCommand(io: ResolvedCliDeps, positionals: string[], options: Map<string, string | true>): Promise<number> {
  const args = { positionals, options, repeated: new Map<string, string[]>() };
  const command = positionals[0];
  const known = command !== undefined && Object.hasOwn(COMMAND_OPTIONS, command) ? COMMAND_OPTIONS[command] : undefined;
  if (command !== undefined && known !== undefined) assertKnownOptions(args, command, known);
  if (command === 'snapshot') {
    const moduleSpec = requireModule(args);
    const out = requireValue(args, 'out');
    const snapshot = snapshotContract(await loadApp(io, moduleSpec));
    await writeOutput(io, out, `${JSON.stringify(snapshot, null, 2)}\n`);
    io.stdout(`snapshot written: ${out} (${snapshot.routes.length} routes)`);
    return 0;
  }
  if (command === 'check') {
    const moduleSpec = requireModule(args);
    const format = choiceValue(args, 'format', ['text', 'json'] as const, 'text');
    const baselinePath = requireValue(args, 'baseline');
    const baseline = parseContractSnapshot(await readJson(io, baselinePath, 'baseline'));
    const current = snapshotContract(await loadApp(io, moduleSpec));
    const changes = diffContracts(baseline, current);
    const weakenings = detectWeakenings(baseline, current);
    const failed = (options.has('fail-on-breaking') && hasBreakingChanges(changes)) || (options.has('fail-on-weakening') && weakenings.length > 0);
    if (format === 'json') {
      io.stdout(JSON.stringify({ version: 1, status: failed ? 'fail' : 'pass', changes, weakenings }, null, 2));
      return failed ? 1 : 0;
    }
    // Some weakenings change nothing for a client (a rate limit that is gone): "no changes" would be wrong then.
    if (changes.length > 0 || weakenings.length === 0) io.stdout(formatContractChanges(changes));
    if (weakenings.length > 0) io.stdout(formatWeakenings(weakenings));
    return failed ? 1 : 0;
  }
  throw new UsageError(command === undefined ? 'missing command' : `unknown command "${command}"`);
}
