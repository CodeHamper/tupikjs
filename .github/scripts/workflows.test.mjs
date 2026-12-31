import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { dropEmptyChangesets } from './drop-empty-changesets.mjs';

const folder = new URL('../workflows/', import.meta.url);
const workflows = readdirSync(folder).filter((name) => /\.ya?ml$/.test(name)).map((name) => [name, readFileSync(new URL(name, folder), 'utf8')]);

/** `uses:` lines that are not `owner/action@<40 hex> # v1.2.3` (docs/RELEASING.md, "Dependencies"). */
function unpinned(text) {
  const uses = text.split('\n').filter((line) => /^\s*(?:- )?uses:/.test(line));
  return uses.filter((line) => !/uses: (?:\.\/|[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$)/.test(line)).map((line) => line.trim());
}

/** Permissions of the whole workflow: the block at the start of a line. */
function defaultPermissions(text) {
  return /^permissions:\n((?: {2}.+\n)+)/m.exec(text)?.[1]?.trim();
}

/** The lines that configure something: no blank lines, no comments. */
function settings(text) {
  return text.split('\n').map((line) => line.replace(/(?:^|\s+)#.*$/, '').trimEnd()).filter((line) => line !== '');
}

/** The lines nested under the line `header`, without the indentation they share. */
function block(lines, header) {
  const start = lines.indexOf(header);
  assert.notEqual(start, -1, `no line "${header}"`);
  const indentOf = (line) => /^ */.exec(line)[0].length;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => indentOf(line) <= indentOf(header));
  const nested = end === -1 ? rest : rest.slice(0, end);
  return nested.map((line) => line.slice(indentOf(nested[0])));
}

/** The keys of a block, at its first level only. */
const keysOf = (lines) => lines.filter((line) => !line.startsWith(' ')).map((line) => line.split(':')[0]);

/** Every step of a job as its own text, without the `- ` and the indentation. */
function stepsOf(job) {
  const steps = [];
  for (const line of block(job, 'steps:')) {
    if (line.startsWith('- ')) steps.push([line.slice(2)]);
    else steps.at(-1).push(line.slice(2));
  }
  return steps.map((step) => step.join('\n'));
}

/** A step as the action it uses (`run` without one) and the rest of its text. `name:` only labels an action, so it is left out. */
function actionOf(step) {
  const lines = step.split('\n');
  const uses = lines.find((line) => /^uses: [\w./-]+@/.test(line));
  if (uses === undefined) return { action: 'run', inputs: step };
  const name = lines.find((line) => /^name: ./.test(line));
  return { action: uses.slice('uses: '.length).split('@')[0], inputs: lines.filter((line) => line !== uses && line !== name).join('\n') };
}

/** `branches:` with one item per line, written as `branches: [a, b]`. */
const inlineBranches = (text) => text.replace(/branches:((?:\n +- .+)+)/g, (_, items) => `branches: [${items.trim().slice(2).split(/\n +- /).join(', ')}]`);

const CODEQL_TRIGGERS = `
push:
  branches: [main]
pull_request:
  branches: [main]
schedule:
  - cron: '20 5 * * 1'
workflow_dispatch:`;

const CODEQL_CHECKOUT = `
with:
  persist-credentials: false`;

const CODEQL_INIT = `
with:
  languages: javascript-typescript
  build-mode: none
  config-file: ./.github/codeql/codeql-config.yml`;

const CODEQL_ANALYZE = `
id: analyze
with:
  category: /language:javascript-typescript
  output: \${{ runner.temp }}/codeql
  upload: never`;

const CODEQL_GATE = `
name: No finding at the level error
run: node scripts/check-sarif.mjs "$RUNNER_TEMP"/codeql/*.sarif`;

const CODEQL_UPLOAD = `
if: >-
  !cancelled() && steps.analyze.outcome == 'success' &&
  (github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository)
with:
  sarif_file: \${{ runner.temp }}/codeql
  category: /language:javascript-typescript`;

/** The numbers of a version. A part that is left out or `x` counts as `open`. */
const versionParts = (version, open) => [0, 1, 2].map((index) => Number(version.split('.')[index]?.replace('x', open) ?? open));

/** Oldest Node.js for the step that runs the gate: the `>=` of `engines` in the root package.json. */
const { engines } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
const MIN_GATE_NODE = versionParts(/^>=(\d+(?:\.\d+){0,2})$/.exec(engines.node)?.[1] ?? 'unreadable', '0');

/**
 * The `node-version` YAML would shorten: without quotes `22.20` is the number 22.2. `24.0` and `24.10` would still be new
 * enough as 24 and 24.1, but they are not the version somebody wrote, so they are refused too; quotes settle all of them.
 */
const losesZero = (setupNode) => /^ {2}node-version: (\d+\.\d*0)$/m.exec(setupNode)?.[1];

/** What to do about a refused `node-version`. */
function gateNodeMessage(setupNode) {
  const number = losesZero(setupNode);
  const hint = number === undefined ? '' : `; use quotes, node-version: '${number}', because YAML reads ${number} as the number ${Number(number)}`;
  return `Node.js ${engines.node} for the gate${hint}`;
}

/**
 * Whether the `node-version` of a setup-node step is MIN_GATE_NODE or later. setup-node installs the newest release that
 * matches, so `22` and `22.x` are the end of that line and `22.0.0` is only itself. Refused without a number (an alias or an
 * expression can give any version) and for a version losesZero refuses.
 */
function supportsGate(setupNode) {
  const [, , version] = /^ {2}node-version: (['"]?)(\d+(?:\.(?:\d+|x)){0,2})\1$/m.exec(setupNode) ?? [];
  if (version === undefined || losesZero(setupNode)) return false;
  const parts = versionParts(version, 'Infinity');
  const different = parts.findIndex((part, index) => part !== MIN_GATE_NODE[index]);
  return different === -1 || parts[different] > MIN_GATE_NODE[different];
}

/**
 * Compares the parts of codeql.yml that decide what is analyzed, whether the gate runs and what it reads with the text above.
 * The keys of the workflow and of the job are complete lists, so an `if:`, `defaults:` or `continue-on-error:` is refused at any
 * level. Free to change: comments, the `name:` of an action, action versions, a Node.js from MIN_GATE_NODE on, the timeout.
 */
function assertCodeqlGate(text) {
  const lines = settings(text);
  assert.deepEqual(keysOf(lines), ['name', 'on', 'permissions', 'concurrency', 'jobs']);
  assert.equal(inlineBranches(block(lines, 'on:').join('\n')), CODEQL_TRIGGERS.trim(), 'the triggers, without path filters');

  const jobs = block(lines, 'jobs:');
  assert.deepEqual(keysOf(jobs), ['codeql']);
  const job = block(jobs, 'codeql:');
  assert.deepEqual(keysOf(job), ['name', 'runs-on', 'timeout-minutes', 'permissions', 'env', 'steps']);
  assert.ok(job.includes('name: codeql'), 'the name branch protection refers to');
  assert.deepEqual(block(job, 'env:'), ["CODEQL_ACTION_DIFF_INFORMED_QUERIES: 'false'"]);

  const steps = stepsOf(job).map(actionOf);
  const order = ['actions/checkout', 'actions/setup-node', 'github/codeql-action/init', 'github/codeql-action/analyze', 'run', 'github/codeql-action/upload-sarif'];
  assert.deepEqual(steps.map(({ action }) => action), order);
  const [checkout, setupNode, init, analyze, gate, upload] = steps.map(({ inputs }) => inputs);
  assert.equal(checkout, CODEQL_CHECKOUT.trim(), 'the checkout, of the commit that started the run');
  assert.deepEqual(keysOf(setupNode.split('\n')), ['with']);
  assert.ok(supportsGate(setupNode), gateNodeMessage(setupNode));
  assert.equal(init, CODEQL_INIT.trim(), 'the language and the config');
  assert.equal(analyze, CODEQL_ANALYZE.trim(), 'the analysis');
  assert.equal(gate, CODEQL_GATE.trim());
  assert.equal(upload, CODEQL_UPLOAD.trim());
  assert.equal(new Set(lines.join('\n').match(/codeql-action\/[\w-]+@\w+/g).map((use) => use.split('@')[1])).size, 1, 'one version of codeql-action');
}

const GATE_NAME = '      - name: No finding at the level error';
const GATE_RUN = 'run: node scripts/check-sarif.mjs "$RUNNER_TEMP"/codeql/*.sarif';
const FORK_CONDITION = "(github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository)";

/** The line with the Node.js version, whatever the version and the comment after it. */
const NODE_VERSION = /^ {10}node-version: .*$/m;
const withNode = (text, version) => text.replace(NODE_VERSION, () => `          node-version: ${version}`);

/** Edits that would turn the gate off, or narrow it, without a red check: [what, text or pattern to replace, replacement]. */
const CODEQL_DEFECTS = [
  ['`if: false` on the gate', GATE_NAME, `${GATE_NAME}\n        if: false`],
  ['a gate that skips pull requests', GATE_NAME, `${GATE_NAME}\n        if: github.event_name != 'pull_request'`],
  ['`continue-on-error` on the gate', GATE_NAME, `${GATE_NAME}\n        continue-on-error: true`],
  ['`; true` after the gate', GATE_RUN, `${GATE_RUN}; true`],
  ['`|| true` after the gate', GATE_RUN, `${GATE_RUN} || true`],
  ['another level for the gate', GATE_RUN, `${GATE_RUN} --min-level error`],
  ['`if: false` on the job', '    name: codeql\n', '    name: codeql\n    if: false\n'],
  ['a default shell that ignores failures', 'jobs:\n', 'defaults:\n  run:\n    shell: bash {0} || true\n\njobs:\n'],
  ['no `pull_request` trigger', '  pull_request:\n    branches: [main]\n', ''],
  ['no diff-informed setting', "      CODEQL_ACTION_DIFF_INFORMED_QUERIES: 'false'\n", ''],
  ['diff-informed queries on', "DIFF_INFORMED_QUERIES: 'false'", "DIFF_INFORMED_QUERIES: 'true'"],
  ['`paths-ignore` on a trigger', '  pull_request:\n', "  pull_request:\n    paths-ignore: ['docs/**']\n"],
  ['a quoted `paths-ignore` on a trigger', '  pull_request:\n', "  pull_request:\n    'paths-ignore': ['docs/**']\n"],
  ['an upload that a failed gate skips', '!cancelled() && ', ''],
  ['an upload attempted from a fork', ` &&\n          ${FORK_CONDITION}`, ''],
  ['an upload before the gate', 'upload: never', 'upload: always'],
  ['a conditional analysis', '        id: analyze\n', "        id: analyze\n        if: github.event_name == 'push'\n"],
  ['diff-informed queries on in the analysis step', '        id: analyze\n', "        id: analyze\n        env:\n          CODEQL_ACTION_DIFF_INFORMED_QUERIES: 'true'\n"],
  ['a checkout of `main`', '          persist-credentials: false\n', '          persist-credentials: false\n          ref: main\n'],
  ['another language', 'languages: javascript-typescript', 'languages: actions'],
  ['only one folder analyzed', '          build-mode: none\n', '          build-mode: none\n          source-root: docs\n'],
  ['a conditional Node.js setup', '      - uses: actions/setup-node@', "      - if: github.event_name == 'push'\n        uses: actions/setup-node@"],
  ['no Node.js version', NODE_VERSION, '          check-latest: true'],
  ['the Node.js version in a file', NODE_VERSION, '          node-version-file: .nvmrc'],
  ['`continue-on-error` on the analysis', '        id: analyze\n', '        id: analyze\n        continue-on-error: true\n'],
  ['another branch in a multi-line list', '  pull_request:\n    branches: [main]\n', '  pull_request:\n    branches:\n      - main\n      - dev\n'],
  ['a condition on a named checkout', '      - uses: actions/checkout@', '      - name: Checkout\n        if: false\n        uses: actions/checkout@'],
];

describe('workflows', () => {
  const codeql = workflows.find(([name]) => name === 'codeql.yml')[1];

  for (const [name, text] of workflows) {
    it(`${name} pins every action by commit, with its version`, () => assert.deepEqual(unpinned(text), []));
    it(`${name} gives the token read access by default`, () => assert.equal(defaultPermissions(text), 'contents: read'));
  }

  it('gives write access to security events only to the workflows that upload SARIF', () => {
    const writers = workflows.filter(([, text]) => /security-events: write/.test(text)).map(([name]) => name);
    assert.deepEqual(writers.sort(), ['codeql.yml', 'scorecard.yml']);
  });

  it('codeql.yml gates the SARIF file before uploading it, and nothing lets a failed gate pass', () => assertCodeqlGate(codeql));

  it('codeql.yml may gain and lose comments', () => {
    assertCodeqlGate(codeql.replace(/^ *#.*\n/gm, ''));
    assertCodeqlGate(codeql.replace(GATE_NAME, `      # Why.\n${GATE_NAME} # and how`));
    assertCodeqlGate(codeql.replace(GATE_NAME, `      # No continue-on-error here.\n${GATE_NAME}`));
  });

  it('codeql.yml may name its actions and write `branches` one per line', () => {
    const named = codeql.replace(/^ {6}- uses: /gm, '      - name: A label\n        uses: ');
    assert.notEqual(named, codeql);
    assertCodeqlGate(named);
    const listed = codeql.replaceAll('    branches: [main]\n', '    branches:\n      - main\n');
    assert.notEqual(listed, codeql);
    assertCodeqlGate(listed);
  });

  it('codeql.yml may move to a newer Node.js', () => {
    assert.match(codeql, NODE_VERSION);
    const [major, minor, patch] = MIN_GATE_NODE;
    const oldest = [`${major}.${minor}.${patch}`, `'${major}.${minor}'`, `${major}`, `"${major}.x"`];
    for (const version of [...oldest, `${major + 2} # the next LTS`, `${major + 2}.0.0`, `'${major + 2}.10'`]) {
      assert.doesNotThrow(() => assertCodeqlGate(withNode(codeql, version)), `node-version: ${version}`);
    }
  });

  for (const version of ['18', '20', "'20.10.0'", '22.0.0', "'22.11'", '22.11.0', '22.20', '>=22', 'v22', 'lts/*', 'latest', '${{ vars.NODE }}', "''"]) {
    it(`codeql.yml is refused with node-version: ${version}`, () => {
      assert.match(codeql, NODE_VERSION);
      assert.throws(() => assertCodeqlGate(withNode(codeql, version)), /Node\.js >=\S+ for the gate/);
    });
  }

  it('codeql.yml is refused with a version YAML shortens, and quotes settle it', () => {
    const line = MIN_GATE_NODE[0];
    for (const [version, read] of [[`${line}.20`, `${line}.2`], [`${line + 2}.0`, `${line + 2}`], [`${line + 2}.10`, `${line + 2}.1`]]) {
      assert.throws(() => assertCodeqlGate(withNode(codeql, version)), (error) => {
        assert.ok(error.message.includes(`use quotes, node-version: '${version}', because YAML reads ${version} as the number ${read}`), error.message);
        return true;
      });
      assert.doesNotThrow(() => assertCodeqlGate(withNode(codeql, `'${version}'`)), version);
    }
    // No hint for a version YAML reads as written.
    assert.throws(() => assertCodeqlGate(withNode(codeql, '20')), (error) => !error.message.includes('quotes'));
  });

  for (const [defect, from, to] of CODEQL_DEFECTS) {
    it(`codeql.yml is refused with ${defect}`, () => {
      // Also after a Node.js upgrade: a row must not depend on the version of today.
      for (const text of [codeql, withNode(codeql, `${MIN_GATE_NODE[0] + 2} # the next LTS`)]) {
        const planted = text.replace(from, () => to);
        assert.notEqual(planted, text, 'the defect was not planted: update its row');
        assert.throws(() => assertCodeqlGate(planted), assert.AssertionError);
      }
    });
  }

  it('the CodeQL config leaves out only the benchmark fixtures', () => {
    const config = readFileSync(new URL('../codeql/codeql-config.yml', import.meta.url), 'utf8');
    assert.deepEqual(settings(config), ['name: tupik', 'paths-ignore:', "  - 'benchmarks/**/fixtures/**'"]);
  });

  it('refuses a tag, a branch, a short commit and a missing version', () => {
    const lines = ['- uses: a/b@v7', '- uses: a/b@main', '- uses: a/b@3d3c42e # v7.0.1', `- uses: a/b@${'a'.repeat(40)}`, `  uses: a/b/c@${'a'.repeat(40)} # v1.2.3`];
    assert.deepEqual(unpinned(lines.join('\n')), lines.slice(0, 4));
  });
});

/**
 * Evaluates the part of the GitHub Actions expression syntax the release condition uses: context paths, string literals,
 * `==`, `!=`, `!`, `&&`, `||` and parentheses. Anything else (a function call, a number) throws, so a condition that
 * leaves this subset is refused instead of guessed. Strings compare case-insensitively, as in Actions; a missing path is null.
 */
function evaluate(expression, context) {
  const tokens = expression.match(/'(?:[^']|'')*'|&&|\|\||==|!=|!|\(|\)|[A-Za-z_][\w.-]*|\S/g) ?? [];
  let position = 0;
  const peek = () => tokens[position];
  const take = (expected) => {
    const token = tokens[position++];
    if (expected !== undefined && token !== expected) throw new Error(`expected ${expected}, found ${token}`);
    return token;
  };
  const lookup = (path) => path.split('.').reduce((value, key) => (value !== null && typeof value === 'object' && key in value ? value[key] : null), context);
  const equal = (left, right) => (typeof left === 'string' && typeof right === 'string' ? left.toLowerCase() === right.toLowerCase() : left === right);
  const truthy = (value) => value !== null && value !== false && value !== '';
  function primary() {
    const token = take();
    if (token === '(') {
      const value = or();
      take(')');
      return value;
    }
    if (token === '!') return !truthy(primary());
    if (token?.startsWith("'")) return token.slice(1, -1).replaceAll("''", "'");
    if (token !== undefined && /^[A-Za-z_][\w.-]*$/.test(token) && peek() !== '(') return lookup(token);
    throw new Error(`unsupported token ${token}`);
  }
  function comparison() {
    const left = primary();
    if (peek() === '==' || peek() === '!=') {
      const negate = take() === '!=';
      return equal(left, primary()) !== negate;
    }
    return left;
  }
  function and() {
    let value = comparison();
    while (peek() === '&&') {
      take();
      const right = comparison();
      value = truthy(value) ? right : value;
    }
    return value;
  }
  function or() {
    let value = and();
    while (peek() === '||') {
      take();
      const right = and();
      value = truthy(value) ? value : right;
    }
    return value;
  }
  const value = or();
  if (position !== tokens.length) throw new Error(`unexpected ${peek()}`);
  return truthy(value);
}

/** The `release` job of release.yml, as configuration lines. */
const releaseJob = (text) => block(block(settings(text), 'jobs:'), 'release:');

/** The `if:` of the release job, folded into one line as `>-` does. */
const releaseCondition = (text) => block(releaseJob(text), 'if: >-').join(' ');

const OLD_COMMIT = 'a'.repeat(40);
const MAIN_TIP = 'b'.repeat(40);

/** A run of release.yml: the github context of each trigger. */
const ciFinished = (workflowRun, sha = MAIN_TIP) => ({
  github: {
    repository: 'CodeHamper/tupikjs',
    ref: 'refs/heads/main',
    sha,
    event_name: 'workflow_run',
    event: { workflow_run: { conclusion: 'success', event: 'push', head_branch: 'main', head_sha: sha, ...workflowRun } },
  },
});
const dispatched = (ref = 'refs/heads/main') => ({ github: { repository: 'CodeHamper/tupikjs', ref, sha: MAIN_TIP, event_name: 'workflow_dispatch', event: {} } });

/** [scenario, context, whether the release job runs]. */
const RELEASE_SCENARIOS = [
  ['green CI for an older commit while main is already at a newer one', ciFinished({ head_sha: OLD_COMMIT }), false],
  ['green CI for the commit that is the tip of main', ciFinished({}), true],
  ['a manual run from main', dispatched(), true],
  ['a manual run from another branch', dispatched('refs/heads/dev'), false],
  ['a failed CI run for the tip of main', ciFinished({ conclusion: 'failure' }), false],
  ['a cancelled CI run for the tip of main', ciFinished({ conclusion: 'cancelled' }), false],
  ['green CI of a pull request', ciFinished({ event: 'pull_request' }), false],
  ['green CI of another branch', ciFinished({ head_branch: 'dev' }), false],
];

/** The release runs only on the commit its green CI ran on, and the checkout keeps the default github.sha. */
function assertReleaseGuard(text) {
  const condition = releaseCondition(text);
  for (const [scenario, context, runs] of RELEASE_SCENARIOS) assert.equal(evaluate(condition, context), runs, scenario);
  const checkout = stepsOf(releaseJob(text)).map(actionOf).find(({ action }) => action === 'actions/checkout');
  assert.ok(checkout, 'a checkout step');
  assert.doesNotMatch(checkout.inputs, /^\s*['"]?ref['"]?\s*:/m, 'no ref override on the checkout');
}

const HEAD_SHA_GUARD = ' && github.event.workflow_run.head_sha == github.sha';
const RELEASE_FETCH_DEPTH = '          fetch-depth: 0\n';

/** Edits that would release a commit CI was not green on: [what, text to replace, replacement]. */
const RELEASE_DEFECTS = [
  ['no head_sha guard', HEAD_SHA_GUARD, ''],
  ['an inverted head_sha guard', 'head_sha == github.sha', 'head_sha != github.sha'],
  ['a guard on another commit', 'head_sha == github.sha', "head_sha == 'main'"],
  ['a guard that accepts any commit', HEAD_SHA_GUARD, ' && (github.event.workflow_run.head_sha == github.sha || github.sha != \'\')'],
  ['no manual run', "github.event_name == 'workflow_dispatch' ||", "github.event_name == 'never' ||"],
  ['a checkout of the triggering commit', RELEASE_FETCH_DEPTH, `${RELEASE_FETCH_DEPTH}          ref: \${{ github.event.workflow_run.head_sha || github.sha }}\n`],
  ['a checkout of main by name', RELEASE_FETCH_DEPTH, `${RELEASE_FETCH_DEPTH}          ref: main\n`],
  ['a quoted ref override', RELEASE_FETCH_DEPTH, `${RELEASE_FETCH_DEPTH}          'ref': main\n`],
];

const VERSION_PR_STEP_NAME = 'name: CI and CodeQL on the version pull request';

/** The step that dispatches CI and CodeQL on the "Version Packages" branch, as configuration lines (no comments). */
const VERSION_PR_CHECKS = `${VERSION_PR_STEP_NAME}
if: steps.changesets.outputs.has-changesets == 'true' && vars.RELEASE_APP_ID == ''
run: |
  if [ -z "$PR" ]; then
    echo "changesets/action reported no pull request number" >&2
    exit 1
  fi
  branch="$(gh pr view "$PR" --repo "$GITHUB_REPOSITORY" --json headRefName --jq .headRefName)"
  if [ -z "$branch" ]; then
    echo "no head branch for pull request $PR" >&2
    exit 1
  fi
  gh workflow run ci.yml --repo "$GITHUB_REPOSITORY" --ref "$branch"
  gh workflow run codeql.yml --repo "$GITHUB_REPOSITORY" --ref "$branch"
env:
  GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
  PR: \${{ steps.changesets.outputs.pr-number }}`;

/** A run of the release job after `changesets/action`: its outputs and whether the Release App is configured. */
const versioned = (hasChangesets, appId = '') => ({ steps: { changesets: { outputs: { 'has-changesets': hasChangesets, 'pr-number': '7' } } }, vars: { RELEASE_APP_ID: appId } });

/** [scenario, context, whether the checks are dispatched]. An unset variable reads as '' in Actions. */
const VERSION_PR_SCENARIOS = [
  ['pending changesets and no Release App', versioned('true'), true],
  ['pending changesets with the Release App, which already starts the pull request events', versioned('true', '123456'), false],
  ['no pending changesets (the publish path)', versioned('false'), false],
  ['no pending changesets with the Release App', versioned('false', '123456'), false],
];

/**
 * Without the Release App, the "Version Packages" pull request would get no checks: the release job may dispatch workflows
 * (actions: write) and, after `changesets/action`, dispatches ci.yml and codeql.yml on the head branch of that pull request.
 */
function assertVersionPrChecks(text) {
  const job = releaseJob(text);
  assert.ok(block(job, 'permissions:').includes('actions: write'), 'the release job grants actions: write');
  const steps = stepsOf(job);
  const versioning = steps.findIndex((step) => step.split('\n').includes('name: Version Packages pull request'));
  const dispatch = steps.findIndex((step) => step.split('\n')[0] === VERSION_PR_STEP_NAME);
  assert.notEqual(versioning, -1, 'a "Version Packages pull request" step');
  assert.notEqual(dispatch, -1, `a step "${VERSION_PR_STEP_NAME}"`);
  assert.ok(dispatch > versioning, 'the checks are dispatched after the "Version Packages pull request" step');
  assert.equal(steps[dispatch], VERSION_PR_CHECKS);
  const condition = /^if: (.+)$/m.exec(steps[dispatch])?.[1];
  assert.ok(condition, 'the dispatch step has a condition');
  for (const [scenario, context, runs] of VERSION_PR_SCENARIOS) assert.equal(evaluate(condition, context), runs, scenario);
}

/** Both workflows the release job dispatches accept workflow_dispatch. */
function assertDispatchable(text) {
  assert.ok(keysOf(block(settings(text), 'on:')).includes('workflow_dispatch'), 'workflow_dispatch among the triggers');
}

const VERSION_PR_STEP = /\n( {6}# A pull request pushed with GITHUB_TOKEN[\s\S]*?\n {10}PR: .*\n)/;
const VERSION_PR_GUARD = "steps.changesets.outputs.has-changesets == 'true' && vars.RELEASE_APP_ID == ''";

/** Edits that would leave the version pull request without checks: [what, edit of release.yml]. */
const VERSION_PR_DEFECTS = [
  ['no actions: write', (text) => text.replace('      actions: write\n', '')],
  ['actions: read', (text) => text.replace('      actions: write\n', '      actions: read\n')],
  ['no condition', (text) => text.replace(`        if: ${VERSION_PR_GUARD}\n`, '')],
  ['no has-changesets guard', (text) => text.replace(VERSION_PR_GUARD, "vars.RELEASE_APP_ID == ''")],
  ['no Release App guard', (text) => text.replace(VERSION_PR_GUARD, "steps.changesets.outputs.has-changesets == 'true'")],
  ['an inverted Release App guard', (text) => text.replace("&& vars.RELEASE_APP_ID == ''", "&& vars.RELEASE_APP_ID != ''")],
  ['guards joined with ||', (text) => text.replace("== 'true' && vars.RELEASE_APP_ID", "== 'true' || vars.RELEASE_APP_ID")],
  ['the dispatch before the version pull request', (text) => {
    const step = VERSION_PR_STEP.exec(text)?.[1] ?? '';
    return text.replace(step, '').replace('      - name: Version Packages pull request\n', () => `${step}      - name: Version Packages pull request\n`);
  }],
  ['no dispatch step', (text) => text.replace(VERSION_PR_STEP, '\n')],
  ['no CI dispatch', (text) => text.replace('          gh workflow run ci.yml --repo "$GITHUB_REPOSITORY" --ref "$branch"\n', '')],
  ['no CodeQL dispatch', (text) => text.replace('          gh workflow run codeql.yml --repo "$GITHUB_REPOSITORY" --ref "$branch"\n', '')],
  ['a dispatch on main', (text) => text.replace('codeql.yml --repo "$GITHUB_REPOSITORY" --ref "$branch"', 'codeql.yml --repo "$GITHUB_REPOSITORY" --ref main')],
  ['a dispatch that ignores a failure', (text) => text.replace('--ref "$branch"\n', '--ref "$branch" || true\n')],
  ['no check of the head branch', (text) => text.replace('          if [ -z "$branch" ]; then\n            echo "no head branch for pull request $PR" >&2\n            exit 1\n          fi\n', '')],
  ['a head branch read from another field', (text) => text.replace('--json headRefName --jq .headRefName', '--json baseRefName --jq .baseRefName')],
  ['another pull request number', (text) => text.replace('PR: ${{ steps.changesets.outputs.pr-number }}', "PR: '1'")],
  ['no token for gh', (text) => text.replace('          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}\n          PR:', '          PR:')],
  ['continue-on-error on the dispatch', (text) => text.replace(`        if: ${VERSION_PR_GUARD}\n`, `        if: ${VERSION_PR_GUARD}\n        continue-on-error: true\n`)],
];

describe('release.yml', () => {
  const release = workflows.find(([name]) => name === 'release.yml')[1];

  it('releases only the commit its green CI ran on, from a checkout without a ref override', () => assertReleaseGuard(release));

  for (const [scenario, context, runs] of RELEASE_SCENARIOS) {
    it(`${runs ? 'runs' : 'skips'} for ${scenario}`, () => assert.equal(evaluate(releaseCondition(release), context), runs));
  }

  for (const [defect, from, to] of RELEASE_DEFECTS) {
    it(`is refused with ${defect}`, () => {
      const planted = release.replace(from, () => to);
      assert.notEqual(planted, release, 'the defect was not planted: update its row');
      assert.throws(() => assertReleaseGuard(planted), assert.AssertionError);
    });
  }

  it('the condition evaluator refuses what it does not understand', () => {
    assert.throws(() => evaluate("always() || github.sha == 'x'", ciFinished({})), /unsupported token/);
    assert.throws(() => evaluate('github.sha == 1', ciFinished({})), /unsupported token/);
    assert.throws(() => evaluate("(github.sha == 'x'", ciFinished({})), /expected \)/);
    assert.equal(evaluate("github.sha == 'B" + 'b'.repeat(39) + "'", ciFinished({})), true, 'case-insensitive strings');
    assert.equal(evaluate("github.missing.path == ''", ciFinished({})), false);
  });

  it('dispatches CI and CodeQL on the version pull request branch when no Release App opens it', () => assertVersionPrChecks(release));

  for (const [scenario, context, runs] of VERSION_PR_SCENARIOS) {
    it(`${runs ? 'dispatches' : 'does not dispatch'} the version pull request checks for ${scenario}`, () => {
      const condition = /^if: (.+)$/m.exec(VERSION_PR_CHECKS)?.[1];
      assert.equal(evaluate(condition, context), runs);
    });
  }

  it('the version pull request checks may gain and lose comments', () => {
    const bare = release.replace(/^ *#.*\n/gm, '');
    assert.notEqual(bare, release);
    assertVersionPrChecks(bare);
  });

  for (const [defect, plant] of VERSION_PR_DEFECTS) {
    it(`is refused with ${defect}`, () => {
      const planted = plant(release);
      assert.notEqual(planted, release, 'the defect was not planted: update its row');
      assert.throws(() => assertVersionPrChecks(planted), assert.AssertionError);
    });
  }

  for (const name of ['ci.yml', 'codeql.yml']) {
    const text = workflows.find(([file]) => file === name)[1];

    it(`${name}, dispatched on the version pull request, accepts workflow_dispatch`, () => assertDispatchable(text));

    it(`${name} is refused without workflow_dispatch`, () => {
      const planted = text.replace(/^ {2}workflow_dispatch:\n/m, '');
      assert.notEqual(planted, text, 'the defect was not planted: update its row');
      assert.throws(() => assertDispatchable(planted), assert.AssertionError);
    });
  }
});

describe('drop-empty-changesets.mjs', () => {
  const script = new URL('drop-empty-changesets.mjs', import.meta.url).pathname;
  const dirs = [];
  after(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

  /** A temporary .changeset directory with `files` ({ name: contents }); the repository's own is never read. */
  function changesets(files) {
    const dir = mkdtempSync(join(tmpdir(), 'tupik-changesets-'));
    dirs.push(dir);
    for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
    return dir;
  }
  const run = (dir) => spawnSync(process.execPath, [script, dir], { encoding: 'utf8' });
  const left = (dir) => readdirSync(dir).sort();

  const README = '# Changesets\n\n---\n\nNot a changeset.\n';
  const REAL = "---\n'@tupik/core': patch\n---\n\nFix.\n";

  for (const [label, text] of [
    ['an empty changeset', '---\n---\n'],
    ['an empty changeset with a body', '---\n---\n\nTests only.\n'],
    ['an empty changeset with a --- line in its body', '---\n---\n\nTests only.\n\n---\n\nmore\n'],
    ['an empty changeset with blank lines and comments', '---\n\n  \n# tests only\n---\n\nTests.\n'],
    ['an empty changeset with CRLF and trailing whitespace', '--- \r\n\r\n---\t\r\n\r\nTests.\r\n'],
  ]) {
    it(`drops ${label}`, () => {
      const dir = changesets({ 'README.md': README, 'empty.md': text });
      const result = run(dir);
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(left(dir), ['README.md']);
      assert.match(result.stdout, /dropped .*empty\.md/);
    });
  }

  for (const [label, text] of [
    ['a real changeset', REAL],
    ['a real changeset with CRLF', REAL.replaceAll('\n', '\r\n')],
    ['a real changeset with old Mac line endings', REAL.replaceAll('\n', '\r')],
    ['a real changeset with trailing whitespace on ---', "--- \n'@tupik/core': patch\n---  \n\nFix.\n"],
    ['a real changeset with a byte order mark', `\uFEFF${REAL}`],
    ['a changeset with double quotes, a bare name and a comment', '---\n"@tupik/node": minor\ncreate-tupik: major # breaking\n---\n'],
    ['a changeset with a none bump', "---\n'@tupik/core': none\n---\n"],
  ]) {
    it(`keeps ${label}`, () => {
      const dir = changesets({ 'README.md': README, 'real.md': text });
      const result = run(dir);
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(left(dir), ['README.md', 'real.md']);
      assert.match(result.stdout, /no empty changesets/);
    });
  }

  it('drops only the empty changesets of a mixed directory', () => {
    const dir = changesets({ 'README.md': README, 'a-empty.md': '---\n---\n', 'b-real.md': REAL, 'c-crlf.md': REAL.replaceAll('\n', '\r\n') });
    assert.deepEqual(dropEmptyChangesets(dir), { dropped: ['a-empty.md'], errors: [] });
    assert.deepEqual(left(dir), ['README.md', 'b-real.md', 'c-crlf.md']);
  });

  it('does nothing with an empty directory or only the README', () => {
    for (const files of [{}, { 'README.md': README }, { 'config.json': '{}' }]) {
      const dir = changesets(files);
      const result = run(dir);
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(left(dir), Object.keys(files).sort());
    }
  });

  for (const [label, text, reason] of [
    ['a body without frontmatter', 'Fix the router.\n', /no frontmatter/],
    ['a frontmatter that does not start on line 1', "\n---\n'@tupik/core': patch\n---\n", /no frontmatter/],
    ['a frontmatter without a closing ---', "---\n'@tupik/core': patch\n", /no closing ---/],
    ['an empty file', '', /no frontmatter/],
    ['a frontmatter line that is not an entry', "---\n'@tupik/core': patch\nsummary: Fix\n---\n", /line 3 is not/],
    ['an entry with an unknown bump', "---\n'@tupik/core': patchh\n---\n", /line 2 is not/],
  ]) {
    it(`refuses ${label} and deletes nothing`, () => {
      const dir = changesets({ 'README.md': README, 'bad.md': text, 'empty.md': '---\n---\n' });
      const result = run(dir);
      assert.equal(result.status, 1);
      assert.match(result.stderr, reason);
      assert.match(result.stderr, /bad\.md/);
      assert.match(result.stderr, /No changeset was deleted/);
      assert.deepEqual(left(dir), ['README.md', 'bad.md', 'empty.md']);
    });
  }

  it('release.yml runs it after the install and before the Version Packages pull request', () => {
    const release = readFileSync(new URL('../workflows/release.yml', import.meta.url), 'utf8');
    const drop = release.indexOf('run: node .github/scripts/drop-empty-changesets.mjs');
    assert.notEqual(drop, -1);
    assert.ok(release.indexOf('run: pnpm install --frozen-lockfile') < drop);
    assert.ok(release.indexOf('id: app-token') < drop);
    assert.ok(drop < release.indexOf('name: Version Packages pull request'));
    assert.ok(existsSync(script));
  });
});
