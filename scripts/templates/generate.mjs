// Runs the built create-tupik CLI once per template and applies the deploy overlays in memory. Writing the tree
// is the caller's job, so --check can generate into a temporary folder. For a target directory the CLI only writes
// files: no install and no git, and every flag is passed explicitly so it never prompts.

import { execFile } from 'node:child_process';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { applyOverlays } from './overlays.mjs';
import { templateMetadata, templatesReadme } from './readme.mjs';
import { TEMPLATES } from './templates.mjs';

const execFileAsync = promisify(execFile);

export const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
export const CLI = join(repoRoot, 'packages', 'create-tupik', 'dist', 'index.mjs');

async function readTree(root, base = root, files = {}) {
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) await readTree(path, base, files);
    else files[relative(base, path)] = await readFile(path, 'utf8');
  }
  return files;
}

async function writeTree(root, files) {
  for (const [file, contents] of Object.entries(files)) {
    const path = join(root, file);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, contents);
  }
}

/** Generate every template under `destination` (which must be empty). */
export async function generateAll(destination) {
  await mkdir(destination, { recursive: true });
  for (const spec of TEMPLATES) {
    const directory = join(destination, spec.slug);
    await mkdir(directory, { recursive: true });
    await execFileAsync(process.execPath, [CLI, directory, ...spec.args], { cwd: repoRoot });
    const files = await readTree(directory);
    const pkg = JSON.parse(files['package.json']);
    if (pkg.name !== spec.slug) throw new Error(`${spec.slug}: create-tupik named the package "${pkg.name}"`);
    applyOverlays(files, spec);
    files['template.json'] = JSON.stringify(templateMetadata(spec), null, 2) + '\n';
    await writeTree(directory, files);
  }
  await writeFile(join(destination, 'README.md'), templatesReadme(TEMPLATES));
}
