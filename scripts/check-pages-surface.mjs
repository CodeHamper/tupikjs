#!/usr/bin/env node
// Public API surface of @tupik/pages: the sorted names each subpath of its `exports` map declares, read from the built
// declaration files (dist/*.d.mts), compared with the committed snapshot packages/pages/api-surface.json.
//
//   node scripts/check-pages-surface.mjs [--check]        exit 1 with the added and removed names when they differ
//   node scripts/check-pages-surface.mjs --update         rewrite the snapshot from the current build
//   ... --snapshot <file>                                 compare with (or write) another snapshot file
//
// Build the package first (pnpm --filter @tupik/pages build): the script reads dist and says so when it is missing.
// Changing the surface is allowed, but on purpose: update the snapshot in the same pull request.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PACKAGE_DIR = join(ROOT, 'packages/pages');
const SNAPSHOT = join(PACKAGE_DIR, 'api-surface.json');

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/** Exported names of one bundled declaration file, sorted. Comments are ignored; `export *` is refused. */
export function exportedNames(text, file) {
  const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  if (/^\s*export\s*\*/m.test(code)) throw new Error(`export * in ${file}: list the names so the snapshot can see them`);
  const names = new Set();
  for (const [, list] of code.matchAll(/^\s*export\s+(?:type\s+)?\{([^}]*)\}/gm)) {
    for (const raw of list.split(',')) {
      const specifier = raw.trim().replace(/^type\s+/, '');
      if (specifier === '') continue;
      const name = specifier.split(/\s+as\s+/).pop()?.trim() ?? '';
      if (!IDENTIFIER.test(name) && name !== 'default') throw new Error(`cannot read the export ${JSON.stringify(specifier)} in ${file}`);
      names.add(name);
    }
  }
  if (/^\s*export\s+default\b/m.test(code)) names.add('default');
  const declared =
    /^\s*export\s+(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(?:function\*?|const|let|var|class|interface|type|enum|namespace)\s+([A-Za-z_$][\w$]*)/gm;
  for (const [, name] of code.matchAll(declared)) names.add(name);
  return [...names].sort();
}

/** The surface of a package: subpath -> sorted names, for every subpath whose types live in dist. */
export function readSurface(packageDir = PACKAGE_DIR) {
  const manifest = JSON.parse(readFileSync(join(packageDir, 'package.json'), 'utf8'));
  const surface = {};
  for (const [subpath, target] of Object.entries(manifest.exports ?? {})) {
    const types = typeof target === 'object' && target !== null ? target.types : undefined;
    // `./virtual` points at ambient `declare module` blocks outside dist: they declare no export of the package.
    if (typeof types !== 'string' || !types.startsWith('./dist/')) continue;
    const file = join(packageDir, types.replace(/\.d\.ts$/, '.d.mts'));
    if (!existsSync(file)) {
      throw new Error(`${relative(packageDir, file)} does not exist: build the package first (pnpm --filter @tupik/pages build)`);
    }
    surface[subpath] = exportedNames(readFileSync(file, 'utf8'), relative(packageDir, file));
  }
  return surface;
}

/** Readable differences, one line each: `- <subpath> <name>` removed, `+ <subpath> <name>` added. */
export function diffSurface(expected, actual) {
  const lines = [];
  for (const [subpath, names] of Object.entries(expected)) {
    const now = actual[subpath];
    if (now === undefined) {
      lines.push(`- ${subpath} (whole subpath: ${names.join(', ')})`);
      continue;
    }
    for (const name of names) if (!now.includes(name)) lines.push(`- ${subpath} ${name}`);
    for (const name of now) if (!names.includes(name)) lines.push(`+ ${subpath} ${name}`);
  }
  for (const [subpath, names] of Object.entries(actual)) {
    if (!(subpath in expected)) lines.push(`+ ${subpath} (whole subpath: ${names.join(', ')})`);
  }
  return lines;
}

function main() {
  const args = process.argv.slice(2);
  const update = args.includes('--update');
  const at = args.indexOf('--snapshot');
  const snapshot = at === -1 ? SNAPSHOT : args[at + 1];
  if (snapshot === undefined) throw new Error('--snapshot needs a file');
  const unknown = args.filter((arg, index) => !['--check', '--update', '--snapshot'].includes(arg) && index !== at + 1);
  if (unknown.length > 0 || (at !== -1 && args[at + 1]?.startsWith('--'))) throw new Error(`unknown arguments: ${unknown.join(' ')}`);

  let surface;
  try {
    surface = readSurface();
  } catch (error) {
    console.error(`check-pages-surface: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
    return;
  }
  const json = `${JSON.stringify(surface, null, 2)}\n`;
  const shown = relative(ROOT, snapshot).startsWith('..') ? snapshot : relative(ROOT, snapshot);
  if (update) {
    writeFileSync(snapshot, json);
    console.log(`wrote ${shown} (${Object.values(surface).flat().length} names in ${Object.keys(surface).length} subpaths)`);
    return;
  }
  if (!existsSync(snapshot)) {
    console.error(`check-pages-surface: ${shown} does not exist: run node scripts/check-pages-surface.mjs --update`);
    process.exitCode = 1;
    return;
  }
  const lines = diffSurface(JSON.parse(readFileSync(snapshot, 'utf8')), surface);
  if (lines.length === 0) {
    console.log(`@tupik/pages public surface matches ${shown}`);
    return;
  }
  console.error(`@tupik/pages public surface differs from ${shown} (- in the snapshot only, + in the build only):`);
  for (const line of lines) console.error(`  ${line}`);
  console.error('If the change is intended, run node scripts/check-pages-surface.mjs --update and commit the snapshot with it.');
  process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
