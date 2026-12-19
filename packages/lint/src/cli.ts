import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { FORMATTERS, type OutputFormat } from './format.js';
import { lintFiles, loadConfig, PRESETS } from './lint.js';
import type { Preset } from './types.js';
import { RULES } from './rules/index.js';

/** Width of the id column in `--help`: the longest id plus two spaces. */
const RULE_COLUMN = Math.max(...RULES.map((rule) => rule.id.length)) + 2;

const USAGE = `Usage: tupik-lint [files, directories or globs...] [options]

Options:
  --format <text|json|sarif>  output format (default: text)
  --output <file>             write the report to a file instead of stdout
  --config <file>             config file (default: tupik-lint.config.json, then package.json#tupikLint)
  --preset <name>             recommended (default): every rule at its default severity
                              security: only the security rules
                              strict: security rules as errors
  -h, --help                  show this help

Exit code: 0 clean or warnings only, 1 at least one error, 2 bad usage or config.

Silence one finding with a comment on the line above: // tupik-lint-disable-next-line tupik/<rule> -- reason

${(['security', 'convention'] as const)
  .map(
    (category) =>
      `${category === 'security' ? 'Security rules' : 'Convention rules'}:\n` +
      RULES.filter((rule) => rule.category === category)
        .map((rule) => `  ${rule.id.padEnd(RULE_COLUMN)} ${rule.defaultSeverity.padEnd(5)}  ${rule.description}`)
        .join('\n'),
  )
  .join('\n\n')}
`;

interface CliIo {
  readonly cwd?: string;
  readonly stdout?: (text: string) => void;
  readonly stderr?: (text: string) => void;
}

const isFormat = (value: string): value is OutputFormat => Object.hasOwn(FORMATTERS, value);
const isPreset = (value: string): value is Preset => (PRESETS as readonly string[]).includes(value);

/** Runs the CLI; resolves the process exit code. */
export async function runLintCli(argv: readonly string[], io: CliIo = {}): Promise<number> {
  const cwd = io.cwd ?? process.cwd();
  const stdout = io.stdout ?? ((text: string) => process.stdout.write(text));
  const stderr = io.stderr ?? ((text: string) => process.stderr.write(text));
  const patterns: string[] = [];
  let format: OutputFormat = 'text';
  let output: string | undefined;
  let configFile: string | undefined;
  let preset: Preset | undefined;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] ?? '';
    const [flag, inline] = arg.startsWith('--') && arg.includes('=') ? [arg.slice(0, arg.indexOf('=')), arg.slice(arg.indexOf('=') + 1)] : [arg, undefined];
    const value = (): string | undefined => inline ?? argv[++i];
    if (flag === '-h' || flag === '--help') {
      stdout(USAGE);
      return 0;
    } else if (flag === '--format') {
      const chosen = value() ?? '';
      if (!isFormat(chosen)) {
        stderr(`tupik-lint: unknown format "${chosen}" (text, json, sarif)\n`);
        return 2;
      }
      format = chosen;
    } else if (flag === '--output') output = value();
    else if (flag === '--config') configFile = value();
    else if (flag === '--preset') {
      const chosen = value() ?? '';
      if (!isPreset(chosen)) {
        stderr(`tupik-lint: unknown preset "${chosen}" (${PRESETS.join(', ')})\n`);
        return 2;
      }
      preset = chosen;
    }
    else if (flag.startsWith('-')) {
      stderr(`tupik-lint: unknown option "${flag}"\n${USAGE}`);
      return 2;
    } else patterns.push(arg);
  }
  let config;
  try {
    config = await loadConfig(cwd, configFile);
  } catch (error) {
    stderr(`tupik-lint: ${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }
  if (preset !== undefined) config = { ...config, preset };
  const result = await lintFiles(patterns, { cwd, config });
  const report = FORMATTERS[format](result);
  if (output) await writeFile(resolve(cwd, output), report);
  else stdout(report);
  return result.errorCount > 0 ? 1 : 0;
}
