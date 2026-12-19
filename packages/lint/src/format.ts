import { RULES } from './rules/index.js';
import type { Diagnostic, LintResult, RuleDefinition } from './types.js';

export type OutputFormat = 'text' | 'json' | 'sarif';

const README_URL = 'https://github.com/CodeHamper/tupikjs/tree/main/packages/lint';

/** `file:line:col  severity  message  rule`, then a summary line. */
export function formatText(result: LintResult): string {
  const lines = result.diagnostics.map(
    (d: Diagnostic) => `${d.file}:${d.line}:${d.column}  ${d.severity === 'error' ? 'error' : 'warning'}  ${d.message}  ${d.ruleId}`,
  );
  const total = result.errorCount + result.warningCount;
  lines.push(
    total === 0
      ? `tupik-lint: ${result.fileCount} file(s), no problems`
      : `tupik-lint: ${total} problem(s) (${result.errorCount} error(s), ${result.warningCount} warning(s)) in ${result.fileCount} file(s)`,
  );
  return lines.join('\n') + '\n';
}

export function formatJson(result: LintResult): string {
  return JSON.stringify(result, null, 2) + '\n';
}

/** `security` plus the weakness id in the form code scanning groups by (`external/cwe/cwe-079`). */
function ruleTags(rule: RuleDefinition): string[] {
  const number = rule.cwe?.replace(/^CWE-/, '');
  return [rule.category, ...(number ? [`external/cwe/cwe-${number.padStart(3, '0')}`] : [])];
}

/** SARIF 2.1.0, as consumed by GitHub code scanning (`github/codeql-action/upload-sarif`). */
export function formatSarif(result: LintResult): string {
  const sarif = {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: 'tupik-lint',
            informationUri: README_URL,
            rules: RULES.map((rule) => ({
              id: rule.id,
              shortDescription: { text: rule.description },
              helpUri: `${README_URL}#${rule.id.replace('/', '')}`,
              defaultConfiguration: { level: rule.defaultSeverity === 'error' ? 'error' : 'warning' },
              properties: { category: rule.category, tags: ruleTags(rule) },
            })),
          },
        },
        results: result.diagnostics.map((d) => ({
          ruleId: d.ruleId,
          level: d.severity === 'error' ? 'error' : 'warning',
          message: { text: d.message },
          locations: [
            {
              physicalLocation: {
                artifactLocation: { uri: d.file },
                region: { startLine: d.line, startColumn: d.column, endLine: d.endLine, endColumn: d.endColumn },
              },
            },
          ],
        })),
      },
    ],
  };
  return JSON.stringify(sarif, null, 2) + '\n';
}

export const FORMATTERS: Readonly<Record<OutputFormat, (result: LintResult) => string>> = {
  text: formatText,
  json: formatJson,
  sarif: formatSarif,
};
