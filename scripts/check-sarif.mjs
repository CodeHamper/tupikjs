#!/usr/bin/env node
// Fails when a SARIF 2.1.0 file has findings at or above a severity (CONTRIBUTING.md, "Code scanning").
//
//   node scripts/check-sarif.mjs <file.sarif>... [--min-level error|warning|note]
//
// Exit code: 0 nothing at --min-level (default: error) or above, 1 findings (listed), 2 bad usage or a file that proves
// nothing: unreadable, not SARIF 2.1.0, no runs, a run without `results`, one with an invocation that does not say
// `executionSuccessful: true` (the standard requires the property), or a result whose level depends on a tool component that
// is not in the run. An empty report is not a clean one, so exit code 2 prints no summary.
//
// Not counted: a result whose `kind` is not `fail` (absent means `fail`) and a suppressed result. The level of the others
// is the first of (SARIF 2.1.0, 3.27.10):
//   1. `result.level`;
//   2. `ruleConfigurationOverrides` of the invocation that `result.provenance` points at;
//   3. `defaultConfiguration.level` of the rule, found by index or id in the driver or in an extension;
//   4. `result.rule.defaultConfiguration.level`: not in the standard, read for tools that write the rule inline;
//   5. `warning`, unless the result names a tool component that is not in the run: the rule may say `error`.
import { readFileSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const LEVELS = ['none', 'note', 'warning', 'error'];
const KINDS = ['fail', 'pass', 'open', 'review', 'notApplicable', 'informational'];
const MIN_LEVELS = ['error', 'warning', 'note'];
const USAGE = 'usage: node scripts/check-sarif.mjs <file.sarif>... [--min-level error|warning|note]';
/** Findings printed per run of the script; the summary always has the full count. */
const MAX_LISTED = 50;

/** `CA1000/1` is a sub-id of the rule `CA1000` (SARIF 3.27.5). */
const matchesId = (rule, id) => id === rule?.id || (typeof rule?.id === 'string' && id.startsWith(`${rule.id}/`));

const namesComponent = (reference) => reference?.index >= 0 || Boolean(reference?.guid || reference?.name);

/**
 * The tool component a rule reference names, or undefined when it names none, or one that is not in the run. The index, the
 * guid and the name are tried in this order: one that finds nothing does not hide the next.
 */
function componentOf(tool, reference) {
  const extensions = tool.extensions ?? [];
  if (reference?.index >= 0 && extensions[reference.index]) return extensions[reference.index];
  const components = [tool.driver, ...extensions];
  const by = (key) => (reference?.[key] ? components.find((component) => component?.[key] === reference[key]) : undefined);
  return by('guid') ?? by('name');
}

const isMissing = (tool, reference) => namesComponent(reference) && componentOf(tool, reference) === undefined;

/**
 * The descriptor of a rule reference. An index that disagrees with the id is ignored: the id says which rule it is. So is
 * the index into a component that is not in the run: the same position in the driver is an unrelated rule.
 */
function findRule(tool, { id, index, toolComponent }) {
  const named = componentOf(tool, toolComponent);
  const component = namesComponent(toolComponent) ? named : tool.driver;
  const indexed = index >= 0 ? component?.rules?.[index] : undefined;
  if (indexed && (id === undefined || matchesId(indexed, id))) return indexed;
  if (id === undefined) return undefined;
  const rules = (named ? [named] : [tool.driver, ...(tool.extensions ?? [])]).flatMap((searched) => searched?.rules ?? []);
  return rules.find((rule) => rule.id === id) ?? rules.find((rule) => matchesId(rule, id));
}

const ruleReference = (result) => ({
  id: result.rule?.id ?? result.ruleId,
  index: result.rule?.index ?? result.ruleIndex,
  toolComponent: result.rule?.toolComponent,
});

function overriddenLevel(run, result, rule) {
  const overrides = run.invocations?.[result.provenance?.invocationIndex]?.ruleConfigurationOverrides ?? [];
  return rule && overrides.find((override) => findRule(run.tool, override.descriptor) === rule)?.configuration?.level;
}

/**
 * Severity of a result. Throws on what would otherwise pass the gate unseen: a value that is not a SARIF level, and a level
 * that only a tool component missing from the run could give.
 */
export function resolveLevel(run, result) {
  const reference = ruleReference(result);
  const rule = findRule(run.tool, reference);
  const level =
    result.level ??
    overriddenLevel(run, result, rule) ??
    rule?.defaultConfiguration?.level ??
    result.rule?.defaultConfiguration?.level ??
    (rule || !isMissing(run.tool, reference.toolComponent) ? 'warning' : undefined);
  if (level === undefined) throw new Error(`the tool component of the rule ${reference.id ?? '(no id)'} is not in the run: its level is unknown`);
  if (!LEVELS.includes(level)) throw new Error(`unknown level ${JSON.stringify(level)}`);
  return level;
}

/** Whether the result reports a problem; throws on a value that is not a SARIF kind, for the same reason as the level. */
function isFailure(result) {
  const kind = result.kind ?? 'fail';
  if (!KINDS.includes(kind)) throw new Error(`unknown kind ${JSON.stringify(kind)}`);
  return kind === 'fail';
}

/** Suppressed only when every suppression is accepted (no status means accepted): SARIF 3.27.23. */
function isSuppressed(result) {
  const suppressions = result.suppressions ?? [];
  return suppressions.length > 0 && suppressions.every(({ status }) => (status ?? 'accepted') === 'accepted');
}

const oneLine = (text) => String(text).replace(/\s+/g, ' ').trim();

function locationOf(result) {
  const physical = result.locations?.[0]?.physicalLocation;
  const uri = physical?.artifactLocation?.uri;
  if (!uri) return '(no location)';
  return oneLine(physical.region?.startLine ? `${uri}:${physical.region.startLine}` : uri);
}

/** Every open finding of a parsed SARIF log with its level. Throws when the log does not prove that an analysis ran. */
export function readFindings(log) {
  if (log?.version !== '2.1.0') throw new Error('not a SARIF 2.1.0 log');
  if (!Array.isArray(log.runs) || log.runs.length === 0) throw new Error('the log has no runs');
  return log.runs.flatMap((run, index) => {
    if (!run?.tool?.driver) throw new Error(`run ${index} has no tool.driver`);
    if (!Array.isArray(run.results)) throw new Error(`run ${index} has no results: the analysis did not finish`);
    if (run.invocations?.some((invocation) => invocation?.executionSuccessful !== true)) {
      throw new Error(`run ${index} has an invocation without executionSuccessful: true: the analysis failed, or does not say`);
    }
    return run.results
      .filter((result) => isFailure(result) && !isSuppressed(result))
      .map((result) => ({
        level: resolveLevel(run, result),
        rule: oneLine(ruleReference(result).id ?? findRule(run.tool, ruleReference(result))?.id ?? '(no rule)'),
        location: locationOf(result),
        message: oneLine(result.message?.text ?? '').slice(0, 120),
      }));
  });
}

function parseArguments(args) {
  const files = [];
  let minLevel = 'error';
  for (let i = 0; i < args.length; i++) {
    const [, inline] = /^--min-level(?:=(.*))?$/.exec(args[i]) ?? [];
    if (args[i] === '--min-level' || inline !== undefined) minLevel = inline ?? args[++i];
    else if (args[i].startsWith('-')) throw new Error(`unknown option ${args[i]}`);
    else files.push(args[i]);
  }
  if (!MIN_LEVELS.includes(minLevel)) throw new Error(`--min-level must be one of ${MIN_LEVELS.join(', ')}`);
  if (files.length === 0) throw new Error('no SARIF file given');
  return { files, minLevel };
}

function main(args) {
  let options;
  try {
    options = parseArguments(args);
  } catch (error) {
    console.error(`check-sarif: ${error.message}\n${USAGE}`);
    return 2;
  }
  const findings = [];
  let unreadable = false;
  for (const file of options.files) {
    try {
      findings.push(...readFindings(JSON.parse(readFileSync(file, 'utf8'))));
    } catch (error) {
      console.error(`check-sarif: ${file}: ${oneLine(error.message)}`);
      unreadable = true;
    }
  }
  const failing = findings.filter(({ level }) => LEVELS.indexOf(level) >= LEVELS.indexOf(options.minLevel));
  for (const { level, location, rule, message } of failing.slice(0, MAX_LISTED)) {
    console.error(`${level}  ${location}  ${rule}  ${message}`.trimEnd());
  }
  if (failing.length > MAX_LISTED) console.error(`... and ${failing.length - MAX_LISTED} more`);
  if (unreadable) return 2;
  const counts = [...LEVELS].reverse().map((level) => `${findings.filter((finding) => finding.level === level).length} ${level}`);
  console.log(`check-sarif: ${counts.join(', ')}; ${failing.length} at ${options.minLevel} or above`);
  return failing.length > 0 ? 1 : 0;
}

/**
 * Whether the module at `moduleUrl` is the script Node.js was started with (`argv[1]`), also through a symbolic link. Does
 * not use `import.meta.filename`: before Node.js 20.11 it is undefined, and a gate that never runs exits 0.
 */
export function isEntrypoint(moduleUrl, script) {
  if (!script) return false;
  try {
    return realpathSync(fileURLToPath(moduleUrl)) === realpathSync(resolve(script));
  } catch (error) {
    // `node -e` puts its first argument in argv[1]: not a file, so not this script.
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return false;
    throw error;
  }
}

if (isEntrypoint(import.meta.url, process.argv[1])) {
  process.exitCode = main(process.argv.slice(2));
}
