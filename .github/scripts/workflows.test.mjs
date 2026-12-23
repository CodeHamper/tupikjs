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

  it('refuses a tag, a branch, a short commit and a missing version', () => {
    const lines = ['- uses: a/b@v7', '- uses: a/b@main', '- uses: a/b@3d3c42e # v7.0.1', `- uses: a/b@${'a'.repeat(40)}`, `  uses: a/b/c@${'a'.repeat(40)} # v1.2.3`];
    assert.deepEqual(unpinned(lines.join('\n')), lines.slice(0, 4));
  });
});
