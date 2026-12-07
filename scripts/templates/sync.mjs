#!/usr/bin/env node
// `pnpm templates:sync` regenerates templates/ from the create-tupik source. `--check` generates into a
// temporary folder and fails when templates/ differs, so CI catches a stale generated tree.

import { execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { generateAll, repoRoot } from './generate.mjs';
import { TEMPLATES } from './templates.mjs';

const check = process.argv.includes('--check');
const IGNORED = new Set(['node_modules', 'dist', '.wrangler', '.turbo']);

async function filesIn(root, base = root, files = new Set()) {
  for (const entry of await readdir(root, { withFileTypes: true })) {
    if (entry.isDirectory() && IGNORED.has(entry.name)) continue;
    if (entry.isFile() && entry.name === 'package-lock.json') continue;
    const path = join(root, entry.name);
    if (entry.isDirectory()) await filesIn(path, base, files);
    else files.add(relative(base, path).split(sep).join('/'));
  }
  return files;
}

async function compare(expectedRoot, actualRoot) {
  const expected = await filesIn(expectedRoot);
  const actual = await filesIn(actualRoot);
  const problems = [];
  for (const file of expected) {
    if (!actual.has(file)) problems.push(`missing ${file}`);
    else {
      const before = await readFile(join(expectedRoot, file), 'utf8');
      const after = await readFile(join(actualRoot, file), 'utf8');
      if (before !== after) problems.push(`differs ${file}`);
    }
  }
  for (const file of actual) if (!expected.has(file)) problems.push(`extra ${file}`);
  return problems.sort();
}

execFileSync('pnpm', ['--filter', 'create-tupik', 'build'], { cwd: repoRoot, stdio: 'inherit' });

const temporary = await mkdtemp(join(tmpdir(), 'tupik-templates-'));
const expected = join(temporary, 'templates');
try {
  await mkdir(expected, { recursive: true });
  await generateAll(expected);
  const target = join(repoRoot, 'templates');
  if (check) {
    const problems = await compare(expected, target);
    if (problems.length === 0) {
      console.log('templates: up to date');
    } else {
      for (const problem of problems) console.log(`templates: ${problem}`);
      console.log('templates: run `pnpm templates:sync`');
      process.exitCode = 1;
    }
  } else {
    await rm(target, { recursive: true, force: true });
    await cp(expected, target, { recursive: true });
    console.log(`templates: wrote ${TEMPLATES.length} templates`);
  }
} finally {
  await rm(temporary, { recursive: true, force: true });
}
