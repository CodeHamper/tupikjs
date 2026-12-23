import { auditApp, AUDIT_RULES, auditToSarif, formatAuditText, hasWeakenings, shouldFail } from './audit.js';
import type { AuditFailOn, AuditReport, AuditRuleId } from './audit.js';
import { buildScanReport, formatScanText, parseLintResult, scanToSarif } from './scan.js';
import type { ScanPreset } from './scan.js';
import { runContractCommand } from './contract-cli.js';
import { runRequest, runRoutes } from './inspect-cli.js';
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
} from './cli-support.js';
import type { CliDeps, ParsedArgs, ResolvedCliDeps } from './cli-support.js';
import { parseContractSnapshot } from './contract.js';
import { buildDataMap, formatDataMapMarkdown, parseDataMapConfig } from './data-map.js';

/** Captured result of an external `tupik-<command>` binary (used by `scan`). */
export interface SpawnCaptureResult {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

export interface TupikCliDeps extends CliDeps {
  /** Runs an external `tupik-<command>` binary; resolves its exit code. Default: `node:child_process`. */
  spawn?: (command: string, args: readonly string[], cwd?: string) => Promise<number>;
  /** Runs an external binary and captures its output and exit code (`scan` needs the lint JSON). Default: `node:child_process`. */
  spawnCapture?: (command: string, args: readonly string[], cwd?: string) => Promise<SpawnCaptureResult>;
}

export const TUPIK_CLI_USAGE = [
  'Usage: tupik <command> [options]',
  '',
  'Commands:',
  '  audit <module>      security report of the route metadata',
  '      [--format text|json|sarif] [--out <file>] [--fail-on error|warning|note|none]',
  '      [--baseline <contract.json> [--fail-on-weakening]] [--disable <rule,...>] [--rate-limit-tag <tag>]',
  '  scan <module>       one security gate: audit + lint (security) + data map + contract baseline',
  '      [--format text|json|sarif] [--out <file>] [--fail-on error|warning|note|none]',
  '      [--preset recommended|security|strict] [--target <path>] [--lint-config <file>]',
  '      [--baseline <contract.json> [--fail-on-weakening]] [--data-map-config <file>]',
  '      [--disable <rule,...>] [--rate-limit-tag <tag>]',
  '  data-map <module>   personal data map (LGPD/GDPR) as Markdown (+ JSON with --out)',
  '      [--config <file>] [--out <file.md>] [--format markdown|json] [--strict]',
  '  routes <module>     every route with its access rule, auth, sensitive data and tags',
  '      [--format text|json]',
  '  request <module> <METHOD> <path>   calls the app in this process (no server, no port)',
  '      [--header "name: value"]... [--body <json>|@file.json]; prints { status, headers, body } as JSON',
  '  contract snapshot|check ...   same as tupik-contract',
  '  fuzz, lint          run tupik-fuzz (@tupik/testing) / tupik-lint (@tupik/lint)',
  '',
  '<module> must export a Tupik app as `default` or `app`.',
  `Audit rules: ${Object.keys(AUDIT_RULES).join(', ')}.`,
  'Exit codes: 0 ok, 1 findings at --fail-on, a protection weaker than the baseline with',
  '--fail-on-weakening, or missing legal basis with --strict (data-map), 2 usage, 3 error.',
].join('\n');

const VALUE_FLAGS = new Set([
  'format', 'out', 'fail-on', 'baseline', 'disable', 'rate-limit-tag', 'config', 'header', 'body',
  'preset', 'target', 'lint-config', 'data-map-config',
]);
const FAIL_ON: readonly AuditFailOn[] = ['error', 'warning', 'note', 'none'];
const SCAN_PRESETS: readonly ScanPreset[] = ['recommended', 'security', 'strict'];

/** Commands provided by other packages, run as `tupik-<command>`. */
const EXTERNAL_COMMANDS: Readonly<Record<string, string>> = { fuzz: '@tupik/testing', lint: '@tupik/lint' };

type CommandIo = ResolvedCliDeps & {
  readonly spawn: NonNullable<TupikCliDeps['spawn']>;
  readonly spawnCapture: NonNullable<TupikCliDeps['spawnCapture']>;
};
type CommandRunner = (io: CommandIo, args: ParsedArgs) => Promise<number>;

function disabledRules(args: ParsedArgs): AuditRuleId[] {
  const value = optionalValue(args, 'disable');
  if (value === undefined) return [];
  const rules = value.split(',').map((rule) => rule.trim()).filter((rule) => rule !== '');
  for (const rule of rules) {
    if (!Object.hasOwn(AUDIT_RULES, rule)) throw new UsageError(`unknown audit rule "${rule}" (rules: ${Object.keys(AUDIT_RULES).join(', ')})`);
  }
  return rules as AuditRuleId[];
}

/** `--fail-on-weakening`, refused when it could never fire: without a baseline, or with its rule disabled. */
function failsOnWeakening(args: ParsedArgs): boolean {
  if (!args.options.has('fail-on-weakening')) return false;
  if (optionalValue(args, 'baseline') === undefined) throw new UsageError('--fail-on-weakening needs --baseline <contract.json>');
  if (disabledRules(args).includes('security-weakened')) throw new UsageError('--fail-on-weakening cannot be used with --disable security-weakened');
  return true;
}

const AUDIT_FORMATS = {
  text: (report: AuditReport) => formatAuditText(report),
  json: (report: AuditReport) => JSON.stringify(report, null, 2),
  sarif: (report: AuditReport, uri: string) => JSON.stringify(auditToSarif(report, { uri }), null, 2),
} as const;

/** Module path as a SARIF artifact URI (relative, forward slashes). */
function artifactUri(spec: string): string {
  return spec.replace(/\\/g, '/').replace(/^\.\//, '');
}

const audit: CommandRunner = async (io, args) => {
  const moduleSpec = requireModule(args);
  const format = choiceValue(args, 'format', Object.keys(AUDIT_FORMATS) as (keyof typeof AUDIT_FORMATS)[], 'text');
  const failOn = choiceValue(args, 'fail-on', FAIL_ON, 'error');
  const failOnWeakening = failsOnWeakening(args);
  const disable = disabledRules(args);
  const baselinePath = optionalValue(args, 'baseline');
  const rateLimitTag = optionalValue(args, 'rate-limit-tag');
  const out = optionalValue(args, 'out');

  const app = await loadApp(io, moduleSpec);
  const report = auditApp(app, {
    disable,
    ...(rateLimitTag === undefined ? {} : { rateLimitTag }),
    ...(baselinePath === undefined ? {} : { baseline: parseContractSnapshot(await readJson(io, baselinePath, 'baseline')) }),
  });
  const output = AUDIT_FORMATS[format](report, artifactUri(moduleSpec));
  if (out === undefined) io.stdout(output);
  else {
    await writeOutput(io, out, `${output}\n`);
    io.stdout(`audit written: ${out} (${report.findings.length} findings in ${report.routes} routes)`);
  }
  return shouldFail(report, failOn) || (failOnWeakening && hasWeakenings(report)) ? 1 : 0;
};

const SCAN_FORMATS = ['text', 'json', 'sarif'] as const;

const scan: CommandRunner = async (io, args) => {
  if (args.options.has('help')) {
    io.stdout(TUPIK_CLI_USAGE);
    return 0;
  }
  const moduleSpec = requireModule(args);
  const format = choiceValue(args, 'format', SCAN_FORMATS, 'text');
  const failOn = choiceValue(args, 'fail-on', FAIL_ON, 'error');
  const failOnWeakening = failsOnWeakening(args);
  const preset = choiceValue(args, 'preset', SCAN_PRESETS, 'security');
  const target = optionalValue(args, 'target') ?? '.';
  const lintConfig = optionalValue(args, 'lint-config');
  const baselinePath = optionalValue(args, 'baseline');
  const dataMapConfigPath = optionalValue(args, 'data-map-config');
  const disable = disabledRules(args);
  const rateLimitTag = optionalValue(args, 'rate-limit-tag');
  const out = optionalValue(args, 'out');

  const app = await loadApp(io, moduleSpec);
  const auditReport = auditApp(app, {
    disable,
    ...(rateLimitTag === undefined ? {} : { rateLimitTag }),
    ...(baselinePath === undefined ? {} : { baseline: parseContractSnapshot(await readJson(io, baselinePath, 'baseline')) }),
  });

  const lintArgs = [target, '--format', 'json', '--preset', preset];
  if (lintConfig !== undefined) lintArgs.push('--config', lintConfig);
  let captured: SpawnCaptureResult;
  try {
    captured = await io.spawnCapture('tupik-lint', lintArgs, io.cwd);
  } catch (error) {
    if ((error as { code?: unknown }).code === 'ENOENT') throw new Error('tupik scan needs tupik-lint: install @tupik/lint');
    throw error;
  }
  if (captured.code !== 0 && captured.code !== 1) {
    const detail = captured.stderr.trim();
    throw new Error(`tupik scan: tupik-lint failed with exit code ${captured.code}${detail === '' ? '' : ` (${detail})`}`);
  }
  const lintResult = parseLintResult(captured.stdout, { preset, target, exitCode: captured.code });

  let dataMap = null;
  if (dataMapConfigPath !== undefined) {
    const config = parseDataMapConfig(await readJson(io, dataMapConfigPath, 'data map config'));
    const map = buildDataMap(app, config);
    dataMap = { config: dataMapConfigPath, routes: map.routes.length, unannotated: map.unannotated, unmatchedConfig: map.unmatchedConfig };
  }

  const report = buildScanReport({ module: moduleSpec, preset, failOn, failOnWeakening, audit: auditReport, lint: lintResult, dataMap });
  const output = format === 'json'
    ? JSON.stringify(report, null, 2)
    : format === 'sarif'
      ? JSON.stringify(scanToSarif(report, { uri: artifactUri(moduleSpec) }), null, 2)
      : formatScanText(report);
  if (out === undefined) io.stdout(output);
  else {
    await writeOutput(io, out, `${output}\n`);
    io.stdout(`scan written: ${out} (${report.findings.length} findings in ${report.audit.routes} routes)`);
  }
  return report.status === 'fail' ? 1 : 0;
};

const dataMap: CommandRunner = async (io, args) => {
  const moduleSpec = requireModule(args);
  const configPath = optionalValue(args, 'config');
  const out = optionalValue(args, 'out');
  const format = choiceValue(args, 'format', ['markdown', 'json'] as const, 'markdown');
  const config = configPath === undefined ? {} : parseDataMapConfig(await readJson(io, configPath, 'data map config'));
  const map = buildDataMap(await loadApp(io, moduleSpec), config);
  const markdown = formatDataMapMarkdown(map);
  const json = `${JSON.stringify(map, null, 2)}\n`;
  if (out === undefined) io.stdout(format === 'json' ? json.trimEnd() : markdown.trimEnd());
  else {
    const base = out.replace(/\.(md|json)$/, '');
    await writeOutput(io, `${base}.md`, markdown);
    await writeOutput(io, `${base}.json`, json);
    io.stdout(`data map written: ${base}.md, ${base}.json (${map.routes.length} routes, ${map.unannotated.length} without legal basis)`);
  }
  return args.options.has('strict') && map.unannotated.length > 0 ? 1 : 0;
};

const contract: CommandRunner = (io, args) => runContractCommand(io, args.positionals.slice(1), args.options);

const COMMANDS: Readonly<Record<string, CommandRunner>> = { audit, scan, 'data-map': dataMap, contract, routes: runRoutes, request: runRequest };
/** Options of the commands run here (`contract` checks its own, per subcommand); any other one is a usage error. */
const COMMAND_OPTIONS: Readonly<Record<string, ReadonlySet<string>>> = {
  audit: new Set(['format', 'out', 'fail-on', 'baseline', 'fail-on-weakening', 'disable', 'rate-limit-tag']),
  scan: new Set(['format', 'out', 'fail-on', 'preset', 'target', 'lint-config', 'baseline', 'fail-on-weakening', 'data-map-config', 'disable', 'rate-limit-tag']),
  'data-map': new Set(['config', 'out', 'format', 'strict']),
  routes: new Set(['format']),
  request: new Set(['header', 'body']),
};

/** Default external runner: child process inheriting stdio. Exported for tests and wrappers. */
export async function defaultSpawn(command: string, args: readonly string[]): Promise<number> {
  const { spawn } = await import('node:child_process');
  return new Promise((resolve, reject) => {
    const child = spawn(command, [...args], { stdio: 'inherit', shell: process.platform === 'win32' });
    child.once('error', reject);
    child.once('exit', (code) => resolve(code ?? 1));
  });
}

/** Default capturing runner used by `scan`: pipes stdout/stderr. Exported for tests and wrappers. */
export async function defaultSpawnCapture(command: string, args: readonly string[], cwd?: string): Promise<SpawnCaptureResult> {
  const { spawn } = await import('node:child_process');
  return new Promise((resolve, reject) => {
    const child = spawn(command, [...args], {
      cwd: cwd ?? process.cwd(),
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: process.platform === 'win32',
    });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => { stdout += chunk; });
    child.stderr.on('data', (chunk: string) => { stderr += chunk; });
    child.once('error', reject);
    child.once('close', (code) => { resolve({ code: code ?? 1, stdout, stderr }); });
  });
}

async function runExternal(io: ResolvedCliDeps, spawn: NonNullable<TupikCliDeps['spawn']>, command: string, argv: readonly string[]): Promise<number> {
  const binary = `tupik-${command}`;
  try {
    return await spawn(binary, argv);
  } catch (error) {
    if ((error as { code?: unknown }).code !== 'ENOENT') throw error;
    throw new Error(`tupik ${command} needs ${binary}: install ${EXTERNAL_COMMANDS[command] ?? 'the package that provides it'}`);
  }
}

/**
 * `tupik` entry point: `audit`, `data-map`, `routes`, `request` and `contract` run here; `fuzz`
 * and `lint` run the `tupik-<command>` binary of their package. Never throws.
 */
export async function runTupikCli(argv: readonly string[], deps: TupikCliDeps = {}): Promise<number> {
  const io: CommandIo = {
    ...resolveCliDeps(deps),
    spawn: deps.spawn ?? defaultSpawn,
    spawnCapture: deps.spawnCapture ?? defaultSpawnCapture,
  };
  return runCommand(io, TUPIK_CLI_USAGE, async () => {
    const command = argv[0];
    if (command !== undefined && Object.hasOwn(EXTERNAL_COMMANDS, command)) return runExternal(io, io.spawn, command, argv.slice(1));
    const args = parseArgs(argv, VALUE_FLAGS);
    const name = args.positionals[0];
    if (name === undefined && args.options.has('help')) {
      io.stdout(TUPIK_CLI_USAGE);
      return 0;
    }
    const runner = name !== undefined && Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : undefined;
    if (name === undefined || runner === undefined) throw new UsageError(name === undefined ? 'missing command' : `unknown command "${name}"`);
    const known = COMMAND_OPTIONS[name];
    if (known !== undefined) assertKnownOptions(args, name, known);
    return runner(io, args);
  });
}
