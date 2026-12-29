#!/usr/bin/env node
// Step "Drop empty changesets" of release.yml, before the "Version Packages" pull request. An empty changeset
// (`pnpm changeset --empty`) marks a test-only change under packages/ for the changeset gate, but changesets/action
// counts every changeset file, empty included, as a pending release: it would neither open the "Version Packages"
// pull request nor publish versions already committed to main. An empty changeset releases nothing, so it is deleted.
//
// Only a file whose frontmatter has no release entry (blank lines and comments only) is deleted. A file without a
// frontmatter, without a closing `---`, or with a frontmatter line that is not `<package>: <bump>` stops the step
// with an error and nothing is deleted: guessing there could drop a real changeset and silently skip a release.
// CRLF line endings and trailing whitespace on the `---` lines are accepted, as the changeset gate does.
//
// Usage: node .github/scripts/drop-empty-changesets.mjs [dir]   (dir defaults to .changeset at the repo root)
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const DELIMITER = /^---[ \t]*$/;
const ENTRY = /^\s*(?:"[^"]+"|'[^']+'|[^\s"':#][^:]*?)\s*:\s*(?:major|minor|patch|none)\s*(?:#.*)?$/;
const IGNORED = /^\s*(?:#.*)?$/;

/**
 * Release entries of a changeset's frontmatter, or the reason it cannot be read.
 * @param {string} text file contents
 * @returns {{ entries: number } | { error: string }}
 */
export function frontmatterEntries(text) {
  const lines = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  if (!DELIMITER.test(lines[0] ?? '')) return { error: 'no frontmatter: the first line is not ---' };
  const end = lines.findIndex((line, index) => index > 0 && DELIMITER.test(line));
  if (end === -1) return { error: 'the frontmatter has no closing ---' };
  let entries = 0;
  for (const [index, line] of lines.slice(1, end).entries()) {
    if (ENTRY.test(line)) entries++;
    else if (!IGNORED.test(line)) return { error: `line ${index + 2} is not a "<package>: <bump>" entry: ${line.trim()}` };
  }
  return { entries };
}

/**
 * Deletes the changesets of `dir` that release nothing. When any changeset cannot be read, nothing is deleted.
 * @param {string} dir the .changeset directory
 * @returns {{ dropped: string[], errors: string[] }} file names dropped, and `<file>: <reason>` for each unreadable one
 */
export function dropEmptyChangesets(dir) {
  const files = readdirSync(dir).filter((name) => name.endsWith('.md') && name !== 'README.md').sort();
  const empty = [];
  const errors = [];
  for (const name of files) {
    const result = frontmatterEntries(readFileSync(join(dir, name), 'utf8'));
    if ('error' in result) errors.push(`${name}: ${result.error}`);
    else if (result.entries === 0) empty.push(name);
  }
  if (errors.length > 0) return { dropped: [], errors };
  for (const name of empty) rmSync(join(dir, name));
  return { dropped: empty, errors };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const dir = resolve(process.argv[2] ?? join(import.meta.dirname, '..', '..', '.changeset'));
  const { dropped, errors } = dropEmptyChangesets(dir);
  if (errors.length > 0) {
    for (const error of errors) console.error(`invalid changeset ${error}`);
    console.error('No changeset was deleted.');
    process.exit(1);
  }
  for (const name of dropped) console.log(`dropped ${join(dir, name)}`);
  if (dropped.length === 0) console.log('no empty changesets');
}
