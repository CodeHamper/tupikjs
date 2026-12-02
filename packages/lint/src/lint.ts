import { readFile, stat } from 'node:fs/promises';
import { relative, resolve } from 'node:path';
import { parseSync } from 'oxc-parser';
import { glob } from 'tinyglobby';
import { createLocator } from './ast.js';
import { findRoutes } from './routes.js';
import { RULES } from './rules/index.js';
import type { Diagnostic, LintConfig, LintResult, RuleId, Severity } from './types.js';

export const SOURCE_EXTENSIONS = ['ts', 'tsx', 'mts', 'cts', 'js', 'jsx', 'mjs', 'cjs'] as const;
const ALWAYS_IGNORED = ['**/node_modules/**', '**/dist/**', '**/build/**', '**/coverage/**', '**/*.d.ts', '**/*.d.mts', '**/*.d.cts'];

export interface LintSourceOptions {
  /** Used for the language (by extension) and in diagnostics. Default `input.ts`. */
  readonly filename?: string;
  readonly config?: LintConfig;
}

function severityOf(id: RuleId, fallback: Exclude<Severity, 'off'>, config: LintConfig | undefined): Severity {
  return config?.rules?.[id] ?? fallback;
}

/** Lints one source text. Parse errors come back as `tupik/parse-error` diagnostics. */
export function lintSource(source: string, options: LintSourceOptions = {}): Diagnostic[] {
  const file = options.filename ?? 'input.ts';
  const locate = createLocator(source);
  const { program, errors } = parseSync(file, source);
  const at = (start: number, end: number): Pick<Diagnostic, 'line' | 'column' | 'endLine' | 'endColumn'> => {
    const from = locate(start);
    const to = locate(end);
    return { line: from.line, column: from.column, endLine: to.line, endColumn: to.column };
  };
  const diagnostics: Diagnostic[] = errors.map((error) => {
    const span = error.labels[0];
    return { ruleId: 'tupik/parse-error', severity: 'error', message: error.message, file, ...at(span?.start ?? 0, span?.end ?? 0) };
  });
  if (errors.length > 0) return diagnostics;
  const routes = findRoutes(program);
  for (const rule of RULES) {
    const severity = severityOf(rule.id, rule.defaultSeverity, options.config);
    if (severity === 'off') continue;
    rule.check({
      program,
      source,
      routes,
      report: (node, message) => diagnostics.push({ ruleId: rule.id, severity, message, file, ...at(node.start, node.end) }),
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

/** Expands files, directories (all JS/TS sources inside) and glob patterns. */
async function expand(patterns: readonly string[], cwd: string, ignore: readonly string[]): Promise<string[]> {
  const globs = await Promise.all(
    patterns.map(async (pattern) => {
      const info = await stat(resolve(cwd, pattern)).catch(() => undefined);
      return info?.isDirectory() ? `${pattern.replace(/\/+$/, '')}/**/*.{${SOURCE_EXTENSIONS.join(',')}}` : pattern;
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
  const { rules, ignore } = value as { rules?: unknown; ignore?: unknown };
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
  return { rules: parsedRules, ...(ignore ? { ignore: ignore as string[] } : {}) };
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
