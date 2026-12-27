import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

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

describe('workflows', () => {
  for (const [name, text] of workflows) {
    it(`${name} pins every action by commit, with its version`, () => assert.deepEqual(unpinned(text), []));
    it(`${name} gives the token read access by default`, () => assert.equal(defaultPermissions(text), 'contents: read'));
  }

  it('gives write access to security events only to the workflows that upload SARIF', () => {
    const writers = workflows.filter(([, text]) => /security-events: write/.test(text)).map(([name]) => name);
    assert.deepEqual(writers.sort(), ['codeql.yml', 'scorecard.yml']);
  });

  it('codeql.yml gates the SARIF file before uploading it, and nothing lets a failed gate pass', () => {
    const text = workflows.find(([name]) => name === 'codeql.yml')[1];
    const order = ['codeql-action/init@', 'codeql-action/analyze@', 'run: node scripts/check-sarif.mjs', 'codeql-action/upload-sarif@'].map((step) => text.indexOf(step));
    assert.ok(order.every((position, i) => position > (order[i - 1] ?? 0)), `steps missing or out of order: ${order}`);
    assert.match(text, /^ +upload: never$/m);
    assert.doesNotMatch(text, /continue-on-error|check-sarif\.mjs.*(?:\|\||--min-level)/);
    assert.equal(new Set(text.match(/codeql-action\/[\w-]+@\w+/g).map((use) => use.split('@')[1])).size, 1, 'one version of codeql-action');
  });

  it('codeql.yml runs on every path, and its config leaves out only the benchmark fixtures', () => {
    const text = workflows.find(([name]) => name === 'codeql.yml')[1];
    assert.doesNotMatch(text, /^\s*paths(?:-ignore)?:/m);
    assert.match(text, /^ +config-file: \.\/\.github\/codeql\/codeql-config\.yml$/m);
    const config = readFileSync(new URL('../codeql/codeql-config.yml', import.meta.url), 'utf8');
    const settings = config.split('\n').filter((line) => line.trim() !== '' && !line.startsWith('#'));
    assert.deepEqual(settings, ['name: tupik', 'paths-ignore:', "  - 'benchmarks/**/fixtures/**'"]);
  });

  it('refuses a tag, a branch, a short commit and a missing version', () => {
    const lines = ['- uses: a/b@v7', '- uses: a/b@main', '- uses: a/b@3d3c42e # v7.0.1', `- uses: a/b@${'a'.repeat(40)}`, `  uses: a/b/c@${'a'.repeat(40)} # v1.2.3`];
    assert.deepEqual(unpinned(lines.join('\n')), lines.slice(0, 4));
  });
});
