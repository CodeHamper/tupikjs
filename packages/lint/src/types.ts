import type { Node, Program } from 'oxc-parser';
import type { RouteInfo } from './routes.js';

/** `off` disables a rule; `error` makes the CLI exit with code 1. */
export type Severity = 'off' | 'warn' | 'error';

/** Ids of the built-in rules. */
export type RuleId =
  | 'tupik/no-unscoped-lookup'
  | 'tupik/no-raw-row-response'
  | 'tupik/no-log-request-data'
  | 'tupik/no-dynamic-key-write'
  | 'tupik/no-hardcoded-secret'
  | 'tupik/relative-import-extension'
  | 'tupik/no-decorators'
  | 'tupik/no-process-env-in-handler';

/** One finding. Lines and columns are 1-based (columns in UTF-16 code units). */
export interface Diagnostic {
  readonly ruleId: RuleId | 'tupik/parse-error';
  readonly severity: Exclude<Severity, 'off'>;
  readonly message: string;
  readonly file: string;
  readonly line: number;
  readonly column: number;
  readonly endLine: number;
  readonly endColumn: number;
}

/** What a rule sees for one file. */
export interface RuleContext {
  readonly program: Program;
  readonly source: string;
  /** Route declarations found in the file (`createModule().get(...)`, `.route(...)`). */
  readonly routes: readonly RouteInfo[];
  /** Reports a finding on `node` (the engine adds file, position and severity). */
  report(node: Node, message: string): void;
}

export interface RuleDefinition {
  readonly id: RuleId;
  readonly defaultSeverity: Exclude<Severity, 'off'>;
  /** One line for `--help`, SARIF and docs. */
  readonly description: string;
  check(context: RuleContext): void;
}

/** `tupik-lint.config.json` or the `tupikLint` field of `package.json`. */
export interface LintConfig {
  /** Per-rule severity (`off` disables). Rules left out keep their default. */
  readonly rules?: Partial<Record<RuleId, Severity>>;
  /** Extra glob patterns to skip (node_modules, dist, build, coverage and `.d.ts` are always skipped). */
  readonly ignore?: readonly string[];
}

export interface LintResult {
  readonly diagnostics: readonly Diagnostic[];
  readonly errorCount: number;
  readonly warningCount: number;
  readonly fileCount: number;
}
