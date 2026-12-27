import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isEntrypoint, readFindings, resolveLevel } from './check-sarif.mjs';

const SCRIPT = fileURLToPath(new URL('check-sarif.mjs', import.meta.url));
const work = mkdtempSync(join(tmpdir(), 'tupik-sarif-'));
after(() => rmSync(work, { recursive: true, force: true }));

const rule = (id, level) => ({ id, ...(level ? { defaultConfiguration: { level } } : {}) });
/** A run in the shape CodeQL writes: a driver without rules, and the rules of the query pack in an extension. */
const run = ({ rules = [], extensions = [], results = [], ...rest } = {}) => ({
  tool: { driver: { name: 'CodeQL', rules }, extensions },
  results,
  ...rest,
});
const log = (...runs) => ({ version: '2.1.0', runs });
const at = (uri, startLine) => [{ physicalLocation: { artifactLocation: { uri }, region: { startLine } } }];

let files = 0;
function write(content) {
  const file = join(work, `${files++}.sarif`);
  writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
  return file;
}
const check = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
const statusOf = (content, ...args) => check(write(content), ...args).status;

describe('level of a result', () => {
  const rules = [rule('a', 'note'), rule('b', 'error')];
  const extension = { name: 'codeql/javascript-queries', rules: [rule('js/xss', 'error'), rule('js/unused', 'note')] };
  const cases = [
    ['the explicit level wins over the rule', { rules }, { level: 'note', ruleId: 'b', ruleIndex: 1 }, 'note'],
    ['ruleIndex alone', { rules }, { ruleIndex: 1 }, 'error'],
    ['ruleIndex picks between rules with the same id', { rules: [rule('a', 'note'), rule('a', 'error')] }, { ruleId: 'a', ruleIndex: 1 }, 'error'],
    ['ruleId alone', { rules }, { ruleId: 'b' }, 'error'],
    ['ruleIndex -1 means absent', { rules }, { ruleId: 'b', ruleIndex: -1 }, 'error'],
    ['ruleId when the index points at another rule', { rules }, { ruleId: 'b', ruleIndex: 0 }, 'error'],
    ['a sub-id of the rule', { rules }, { ruleId: 'b/1' }, 'error'],
    ['ruleId in an extension', { extensions: [extension] }, { ruleId: 'js/xss' }, 'error'],
    ['rule reference into an extension', { rules, extensions: [extension] }, { ruleIndex: 0, rule: { index: 0, toolComponent: { index: 0 } } }, 'error'],
    ['rule reference by component name', { rules, extensions: [extension] }, { rule: { index: 0, toolComponent: { name: extension.name } } }, 'error'],
    ['rule reference by id', { rules }, { rule: { id: 'b' } }, 'error'],
    ['the rule written inline, outside the standard', {}, { rule: { id: 'x', defaultConfiguration: { level: 'error' } } }, 'error'],
    ['the configuration of the rule wins over the one written inline', { rules }, { rule: { id: 'a', defaultConfiguration: { level: 'error' } } }, 'note'],
    ['an empty guid next to a valid name', { rules, extensions: [extension] }, { rule: { index: 0, toolComponent: { guid: '', name: extension.name } } }, 'error'],
    ['a guid that is not in the run next to a valid name', { rules, extensions: [extension] }, { rule: { index: 0, toolComponent: { guid: 'x', name: extension.name } } }, 'error'],
    ['the guid before the name', { rules, extensions: [{ ...extension, guid: 'g' }] }, { rule: { index: 0, toolComponent: { guid: 'g', name: 'CodeQL' } } }, 'error'],
    ['an empty component reference is the driver', { rules, extensions: [extension] }, { rule: { index: 0, toolComponent: { guid: '', name: '' } } }, 'note'],
    ['an explicit level next to a component that is not in the run', { rules }, { level: 'note', rule: { index: 0, toolComponent: { index: 7 } } }, 'note'],
    ['an inline level next to a component that is not in the run', { rules }, { rule: { index: 0, toolComponent: { index: 7 }, defaultConfiguration: { level: 'error' } } }, 'error'],
    ['a rule without configuration, found by id, next to a component that is not in the run', { rules: [rule('c')] }, { rule: { id: 'c', toolComponent: { index: 7 } } }, 'warning'],
    ['a component index out of range next to a valid name', { rules, extensions: [extension] }, { rule: { index: 0, toolComponent: { index: 7, name: extension.name } } }, 'error'],
    ['a component index out of range next to a rule id', { rules }, { rule: { id: 'b', index: 0, toolComponent: { index: 7 } } }, 'error'],
    ['a rule without configuration', { rules: [rule('c')] }, { ruleId: 'c' }, 'warning'],
    ['an unknown rule', { rules }, { ruleId: 'zzz' }, 'warning'],
    ['no rule at all', {}, {}, 'warning'],
  ];
  for (const [name, options, result, expected] of cases) {
    it(`${name}: ${expected}`, () => assert.equal(resolveLevel(run(options), result), expected));
  }

  it('reads the override of the invocation the result came from', () => {
    const invocations = [{}, { ruleConfigurationOverrides: [{ descriptor: { id: 'a' }, configuration: { level: 'error' } }] }];
    const overridden = run({ rules, invocations });
    assert.equal(resolveLevel(overridden, { ruleId: 'a', provenance: { invocationIndex: 1 } }), 'error');
    assert.equal(resolveLevel(overridden, { ruleId: 'a', provenance: { invocationIndex: 0 } }), 'note');
    assert.equal(resolveLevel(overridden, { ruleId: 'a' }), 'note');
  });

  it('prefers the explicit level to the override of the invocation', () => {
    const invocations = [{ ruleConfigurationOverrides: [{ descriptor: { id: 'a' }, configuration: { level: 'error' } }] }];
    const result = { ruleId: 'a', provenance: { invocationIndex: 0 } };
    assert.equal(resolveLevel(run({ rules, invocations }), result), 'error');
    assert.equal(resolveLevel(run({ rules, invocations }), { ...result, level: 'note' }), 'note');
  });

  it('refuses a component that is not in the run when the level depends on it', () => {
    for (const rule of [{ index: 0, toolComponent: { index: 7 } }, { index: 0, toolComponent: { name: 'x' } }, { index: 0, toolComponent: { guid: 'x' } }, { id: 'zzz', toolComponent: { index: 7 } }]) {
      assert.throws(() => resolveLevel(run({ rules, extensions: [extension] }), { rule }), /is not in the run: its level is unknown/, JSON.stringify(rule));
    }
  });

  it('refuses a level that is not in the standard', () => {
    assert.throws(() => resolveLevel(run(), { level: 'critical' }), /unknown level "critical"/);
  });
});

describe('results that do not count', () => {
  const errors = (result) => readFindings(log(run({ results: [{ level: 'error', ...result }] }))).length;

  it('counts only the kind fail, which is the default', () => {
    assert.equal(errors({}), 1);
    assert.equal(errors({ kind: 'fail' }), 1);
    for (const kind of ['pass', 'notApplicable', 'open', 'review', 'informational']) assert.equal(errors({ kind }), 0, kind);
  });

  it('refuses a kind that is not in the standard', () => {
    assert.throws(() => errors({ kind: 'Fail' }), /unknown kind "Fail"/);
  });

  it('skips a suppressed result, unless a suppression is rejected or under review', () => {
    assert.equal(errors({ suppressions: [] }), 1);
    assert.equal(errors({ suppressions: [{ kind: 'inSource' }] }), 0);
    assert.equal(errors({ suppressions: [{ kind: 'external', status: 'accepted' }] }), 0);
    assert.equal(errors({ suppressions: [{ kind: 'external', status: 'rejected' }] }), 1);
    assert.equal(errors({ suppressions: [{ kind: 'inSource' }, { kind: 'external', status: 'underReview' }] }), 1);
  });
});

describe('command', () => {
  const finding = (level) => log(run({ results: [{ level, ruleId: 'r', message: { text: 'm' } }] }));

  it('passes without results, with warnings and with notes', () => {
    assert.equal(statusOf(log(run())), 0);
    assert.equal(statusOf(finding('warning')), 0);
    assert.equal(statusOf(finding('note')), 0);
  });

  it('fails on an error and lists its place and rule in one line', () => {
    const results = [{ ruleId: 'js/xss', ruleIndex: 0, message: { text: 'Cross-site\n::error::scripting' }, locations: at('src/a.ts', 12) }];
    const { status, stderr, stdout } = check(write(log(run({ rules: [rule('js/xss', 'error')], results }))));
    assert.equal(status, 1);
    assert.equal(stderr, 'error  src/a.ts:12  js/xss  Cross-site ::error::scripting\n');
    assert.equal(stdout, 'check-sarif: 1 error, 0 warning, 0 note, 0 none; 1 at error or above\n');
  });

  it('lists a result without locations, or without a region', () => {
    const results = [{ level: 'error', ruleId: 'a' }, { level: 'error', ruleId: 'b', locations: [{ physicalLocation: { artifactLocation: { uri: 'x.ts' } } }] }];
    assert.equal(check(write(log(run({ results })))).stderr, 'error  (no location)  a\nerror  x.ts  b\n');
  });

  it('lists at most 50 findings and counts all of them', () => {
    const { stderr, stdout } = check(write(log(run({ results: Array.from({ length: 60 }, () => ({ level: 'error' })) }))));
    assert.equal(stderr.trim().split('\n').length, 51);
    assert.match(stderr, /and 10 more/);
    assert.match(stdout, /60 at error/);
  });

  it('reads every run and every file', () => {
    assert.equal(statusOf(log(run(), run({ results: [{ level: 'error' }] }))), 1);
    assert.equal(check(write(log(run())), write(finding('error'))).status, 1);
  });

  it('lowers the bar with --min-level', () => {
    assert.equal(statusOf(finding('warning'), '--min-level', 'warning'), 1);
    assert.equal(statusOf(finding('note'), '--min-level', 'warning'), 0);
    assert.equal(statusOf(finding('note'), '--min-level=note'), 1);
    assert.equal(statusOf(finding('none'), '--min-level=note'), 0);
  });

  it('exits 2 on bad usage', () => {
    for (const args of [[], ['--min-level', 'warning'], ['a.sarif', '--min-level'], ['a.sarif', '--min-level=none'], ['a.sarif', '--nope']]) {
      const { status, stderr } = check(...args);
      assert.equal(status, 2, args.join(' '));
      assert.match(stderr, /usage:/);
    }
  });

  it('exits 2 on a file that does not prove an analysis ran', () => {
    const invalid = {
      'not JSON': '{',
      'null': 'null',
      'another version': { version: '2.0.0', runs: [run()] },
      'no runs': { version: '2.1.0' },
      'empty runs': log(),
      'a run without results': log({ tool: { driver: { name: 'x' } } }),
      'a run without a tool': log({ results: [] }),
      'an unknown level': finding('critical'),
      'an unknown kind': log(run({ results: [{ kind: 'Fail', level: 'error' }] })),
      'a failed invocation': log(run({ invocations: [{ executionSuccessful: true }, { executionSuccessful: false }] })),
      'an invocation that does not say how it ended': log(run({ invocations: [{}] })),
      'an invocation with the text "true"': log(run({ invocations: [{ executionSuccessful: 'true' }] })),
      'a null invocation': log(run({ invocations: [null] })),
      'a component that is not in the run': log(run({ results: [{ rule: { index: 0, toolComponent: { index: 0 } } }] })),
    };
    for (const [name, content] of Object.entries(invalid)) {
      const { status, stdout } = check(write(content));
      assert.equal(status, 2, name);
      assert.equal(stdout, '', `${name}: no summary that reads as a clean result`);
    }
    assert.equal(check(join(work, 'missing.sarif')).status, 2);
    assert.equal(check(write(finding('error')), write('{')).status, 2, 'an invalid file is not hidden by the findings of another');
  });

  it('accepts a run whose invocations succeeded', () => {
    assert.equal(statusOf(log(run({ invocations: [{ executionSuccessful: true }] }))), 0);
  });

  it('accepts a run without invocations, which the standard makes optional', () => {
    assert.equal(statusOf(log(run({ invocations: [] }))), 0);
    assert.equal(statusOf(log(run())), 0);
  });

  it('still lists the findings of the readable files when another is not', () => {
    const { status, stderr, stdout } = check(write('{'), write(finding('error')));
    assert.equal(status, 2);
    assert.match(stderr, /^error {2}\(no location\) {2}r {2}m$/m);
    assert.equal(stdout, '');
  });
});

describe('entrypoint', () => {
  const failing = () => write(log(run({ results: [{ level: 'error' }] })));
  const node = (args, options) => spawnSync(process.execPath, args, { encoding: 'utf8', ...options });

  it('runs the gate from a relative path and through a symbolic link', () => {
    const link = join(work, 'link.mjs');
    symlinkSync(SCRIPT, link);
    assert.equal(node(['check-sarif.mjs', failing()], { cwd: dirname(SCRIPT) }).status, 1);
    assert.equal(node([link, failing()]).status, 1);
    assert.equal(node(['--preserve-symlinks-main', link, failing()]).status, 1);
  });

  it('runs the gate on a Node.js without import.meta.filename and import.meta.dirname (before 20.11)', () => {
    const old = join(work, 'old-node.mjs');
    writeFileSync(old, `delete import.meta.filename;\ndelete import.meta.dirname;\n${readFileSync(SCRIPT, 'utf8').replace(/^#!.*\n/, '')}`);
    const { status, stderr } = node([old, failing()]);
    assert.equal(status, 1);
    assert.match(stderr, /^error /m);
  });

  it('does not run the gate when it is imported', () => {
    const importer = join(work, 'importer.mjs');
    writeFileSync(importer, `await import(${JSON.stringify(pathToFileURL(SCRIPT).href)});\n`);
    for (const args of [[importer, failing()], ['--input-type=module', '-e', readFileSync(importer, 'utf8'), 'not-a-file']]) {
      const { status, stdout, stderr } = node(args);
      assert.deepEqual({ status, stdout, stderr }, { status: 0, stdout: '', stderr: '' });
    }
  });

  it('compares the module with argv[1]', () => {
    const url = pathToFileURL(SCRIPT).href;
    assert.equal(isEntrypoint(url, SCRIPT), true);
    assert.equal(isEntrypoint(url, relative(process.cwd(), SCRIPT)), true);
    assert.equal(isEntrypoint(url, fileURLToPath(import.meta.url)), false);
    assert.equal(isEntrypoint(url, join(work, 'missing.mjs')), false);
    assert.equal(isEntrypoint(url, undefined), false);
  });
});
