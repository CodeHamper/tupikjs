import { readFile, stat } from 'node:fs/promises';
import { relative, resolve } from 'node:path';
import { parseSync } from 'oxc-parser';
import { glob } from 'tinyglobby';
import { createLocator } from './ast.js';
import { findRoutes } from './routes.js';
import { RULES } from './rules/index.js';
import type { Diagnostic, LintConfig, LintResult, Preset, RuleDefinition, RuleId, Severity } from './types.js';

export const SOURCE_EXTENSIONS = ['ts', 'tsx', 'mts', 'cts', 'js', 'jsx', 'mjs', 'cjs'] as const;
const ALWAYS_IGNORED = ['**/node_modules/**', '**/dist/**', '**/build/**', '**/coverage/**', '**/*.d.ts', '**/*.d.mts', '**/*.d.cts'];

export interface LintSourceOptions {
  /** Used for the language (by extension) and in diagnostics. Default `input.ts`. */
  readonly filename?: string;
  readonly config?: LintConfig;
}

export const PRESETS: readonly Preset[] = ['recommended', 'security', 'strict'];

function severityOf(rule: RuleDefinition, config: LintConfig | undefined): Severity {
  const explicit = config?.rules?.[rule.id];
  if (explicit !== undefined) return explicit;
  if (config?.preset === 'security') return rule.category === 'security' ? rule.defaultSeverity : 'off';
  if (config?.preset === 'strict' && rule.category === 'security') return 'error';
  return rule.defaultSeverity;
}

/** `tupik-lint-disable`, `tupik-lint-disable-line` and `tupik-lint-disable-next-line`, each with optional rule ids. */
const DIRECTIVE = /^[\s*]*tupik-lint-disable(-next-line|-line)?(?=[\s,]|$)([^\n]*)/;

interface Suppression {
  /** Line the directive silences; `undefined` for the whole file. */
  readonly line: number | undefined;
  /** Known rule ids it names. */
  readonly rules: ReadonlySet<string>;
  /** A bare directive (no ids) silences every rule. */
  readonly all: boolean;
}

/**
 * Reads the suppression comments of a file. Text after ` -- ` is the reason and is ignored. A token that is not
 * the id of a rule silences nothing and is reported as `tupik/invalid-suppression`, so a typo cannot hide a finding.
 */
function suppressions(
  comments: ReadonlyArray<{ value: string; start: number; end: number }>,
  locate: (offset: number) => { line: number },
  position: (start: number, end: number) => Pick<Diagnostic, 'line' | 'column' | 'endLine' | 'endColumn'>,
  file: string,
  known: ReadonlySet<string>,
): { found: Suppression[]; problems: Diagnostic[] } {
  const found: Suppression[] = [];
  const problems: Diagnostic[] = [];
  for (const comment of comments) {
    const match = DIRECTIVE.exec(comment.value);
    if (!match) continue;
    const ids = (match[2] ?? '').split(' -- ')[0] ?? '';
    const tokens = ids.split(/[\s,]+/).filter((token) => token !== '');
    const rules = new Set<string>();
    for (const token of tokens) {
      if (known.has(token)) {
        rules.add(token);
        continue;
      }
      const message = token.startsWith('tupik/')
        ? `Unknown rule id "${token}" in a suppression comment: it silences nothing. Check the id against \`tupik-lint --help\`.`
        : `"${token}" in a suppression comment is not a rule id: it silences nothing. Write the id with the prefix, "tupik/${token}".`;
      problems.push({ ruleId: 'tupik/invalid-suppression', severity: 'error', message, file, ...position(comment.start, comment.end) });
    }
    const line = match[1] === '-next-line' ? locate(comment.end).line + 1 : match[1] === '-line' ? locate(comment.start).line : undefined;
    found.push({ line, rules, all: tokens.length === 0 });
  }
  return { found, problems };
}

/** Lints one source text. Parse errors come back as `tupik/parse-error` diagnostics. */
export function lintSource(source: string, options: LintSourceOptions = {}): Diagnostic[] {
  const file = options.filename ?? 'input.ts';
  const locate = createLocator(source);
  const { program, errors, comments } = parseSync(file, source);
  const at = (start: number, end: number): Pick<Diagnostic, 'line' | 'column' | 'endLine' | 'endColumn'> => {
    const from = locate(start);
    const to = locate(end);
    return { line: from.line, column: from.column, endLine: to.line, endColumn: to.column };
  };
  const diagnostics: Diagnostic[] = errors.map((error) => {
    const span = error.labels[0];
    return { ruleId: 'tupik/parse-error', severity: 'error', message: error.message, file, ...at(span?.start ?? 0, span?.end ?? 0) };
  });
  const known: ReadonlySet<string> = new Set(RULES.map((rule) => rule.id));
  const { found: disabled, problems } = suppressions(comments, locate, at, file, known);
  diagnostics.push(...problems);
  if (errors.length > 0) return diagnostics;
  const routes = findRoutes(program);
  const isSuppressed = (rule: RuleId, line: number): boolean =>
    disabled.some((entry) => (entry.line === undefined || entry.line === line) && (entry.all || entry.rules.has(rule)));
  for (const rule of RULES) {
    const severity = severityOf(rule, options.config);
    if (severity === 'off') continue;
    rule.check({
      program,
      source,
      routes,
      report: (node, message) => {
        const position = at(node.start, node.end);
        if (!isSuppressed(rule.id, position.line)) diagnostics.push({ ruleId: rule.id, severity, message, file, ...position });
      },
    });
  }
  return diagnostics.sort((a, b) => a.line - b.line || a.column - b.column);
}

export interface LintFilesOptions {
  /** Base directory for patterns, config lookup and reported paths. Default `process.cwd()`. */
  readonly cwd?: string;
  /** Overrides the config file. */
  readonly config?: LintConfig;
}

/** `path` without its trailing `/`: one scan from the end, linear in the length of `path`. */
export function trimTrailingSlashes(path: string): string {
  let end = path.length;
  while (end > 0 && path.charCodeAt(end - 1) === 0x2f) end--;
  return path.slice(0, end);
}

/** Expands files, directories (all JS/TS sources inside) and glob patterns. */
async function expand(patterns: readonly string[], cwd: string, ignore: readonly string[]): Promise<string[]> {
  const globs = await Promise.all(
    patterns.map(async (pattern) => {
      const info = await stat(resolve(cwd, pattern)).catch(() => undefined);
      return info?.isDirectory() ? `${trimTrailingSlashes(pattern)}/**/*.{${SOURCE_EXTENSIONS.join(',')}}` : pattern;
    }),
  );
  const files = await glob(globs, { cwd, ignore: [...ALWAYS_IGNORED, ...ignore], absolute: true, dot: false });
  return files.sort();
}

/** Lints files, directories or globs (relative to `cwd`). */
export async function lintFiles(patterns: readonly string[], options: LintFilesOptions = {}): Promise<LintResult> {
  const cwd = resolve(options.cwd ?? process.cwd());
  const config = options.config ?? (await loadConfig(cwd));
  const files = await expand(patterns.length > 0 ? patterns : ['.'], cwd, config.ignore ?? []);
  const diagnostics: Diagnostic[] = [];
  for (const file of files) {
    const source = await readFile(file, 'utf8');
    diagnostics.push(...lintSource(source, { filename: relative(cwd, file).split('\\').join('/'), config }));
  }
  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  return { diagnostics, errorCount, warningCount: diagnostics.length - errorCount, fileCount: files.length };
}

const SEVERITIES: readonly Severity[] = ['off', 'warn', 'error'];
const RULE_IDS: ReadonlySet<string> = new Set(RULES.map((rule) => rule.id));

/** Validates a parsed config object (from JSON); throws a readable error. */
export function parseConfig(value: unknown, origin: string): LintConfig {
  if (typeof value !== 'object' || value === null) throw new TypeError(`${origin}: config must be an object`);
  const { rules, ignore, preset } = value as { rules?: unknown; ignore?: unknown; preset?: unknown };
  if (preset !== undefined && !PRESETS.includes(preset as Preset)) throw new TypeError(`${origin}: "preset" must be one of ${PRESETS.join(', ')}`);
  const parsedRules: Partial<Record<RuleId, Severity>> = {};
  if (rules !== undefined) {
    if (typeof rules !== 'object' || rules === null) throw new TypeError(`${origin}: "rules" must be an object`);
    for (const [id, severity] of Object.entries(rules)) {
      if (!RULE_IDS.has(id)) throw new TypeError(`${origin}: unknown rule "${id}" (known: ${[...RULE_IDS].join(', ')})`);
      if (!SEVERITIES.includes(severity as Severity)) throw new TypeError(`${origin}: rule "${id}" must be one of ${SEVERITIES.join(', ')}`);
      parsedRules[id as RuleId] = severity as Severity;
    }
  }
  if (ignore !== undefined && (!Array.isArray(ignore) || !ignore.every((item) => typeof item === 'string'))) {
    throw new TypeError(`${origin}: "ignore" must be an array of glob strings`);
  }
  return { ...(preset !== undefined ? { preset: preset as Preset } : {}), rules: parsedRules, ...(ignore ? { ignore: ignore as string[] } : {}) };
}

/** Reads `tupik-lint.config.json`, else the `tupikLint` field of `package.json`, in `cwd`. */
export async function loadConfig(cwd: string, file?: string): Promise<LintConfig> {
  const read = async (path: string): Promise<unknown> => JSON.parse(await readFile(resolve(cwd, path), 'utf8')) as unknown;
  if (file) return parseConfig(await read(file), file);
  const own = await read('tupik-lint.config.json').catch((error: unknown) => (isMissing(error) ? undefined : Promise.reject(error)));
  if (own !== undefined) return parseConfig(own, 'tupik-lint.config.json');
  const pkg = await read('package.json').catch((error: unknown) => (isMissing(error) ? undefined : Promise.reject(error)));
  const field = typeof pkg === 'object' && pkg !== null ? (pkg as { tupikLint?: unknown }).tupikLint : undefined;
  return field === undefined ? {} : parseConfig(field, 'package.json#tupikLint');
}

function isMissing(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'ENOENT';
}
