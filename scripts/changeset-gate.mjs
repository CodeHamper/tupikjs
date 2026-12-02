#!/usr/bin/env node
// CI gate: a pull request that touches `packages/**` must add, edit or consume a changeset
// (`.changeset/*.md`, README excluded). Consuming (deleting) changesets is how
// `changeset version` release PRs look, so deletions count too.
//
// Usage: node scripts/changeset-gate.mjs <base-ref>   (diffs <base-ref>...HEAD)
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** @param {readonly string[]} files repo-relative paths changed by the PR */
export function evaluateChangesetGate(files) {
  const packageFiles = files.filter((f) => f.startsWith('packages/'));
  const changesets = files.filter((f) => /^\.changeset\/[^/]+\.md$/.test(f) && f !== '.changeset/README.md');
  return { ok: packageFiles.length === 0 || changesets.length > 0, packageFiles, changesets };
}

function main(argv) {
  const base = argv[0];
  if (base === undefined || base === '') {
    console.error('usage: changeset-gate <base-ref>');
    return 2;
  }
  // `--relative` keeps paths relative to the monorepo even if it is nested in a larger git repo.
  const out = execFileSync('git', ['diff', '--name-only', '--relative', `${base}...HEAD`], { encoding: 'utf8' });
  const result = evaluateChangesetGate(out.split('\n').filter(Boolean));
  if (result.ok) {
    console.log(result.packageFiles.length === 0
      ? 'changeset gate: no changes under packages/ — no changeset required'
      : `changeset gate: ok (${result.changesets.join(', ')})`);
    return 0;
  }
  console.error('changeset gate: this PR changes packages/ but has no changeset.');
  console.error('Run `pnpm changeset` and commit the generated .changeset/*.md (see docs/RELEASING.md).');
  for (const f of result.packageFiles.slice(0, 20)) console.error('  ' + f);
  return 1;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
