#!/usr/bin/env node
// Build: checks the generated files, compiles src/ with tsc (one ES module per file, so the app's bundler drops what it
// does not import) and writes dist/manifest.json.

import { execFileSync } from 'node:child_process';
import { rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { staleFiles } from './generate.mjs';
import { buildManifest } from './manifest.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

const stale = await staleFiles();
if (stale.length > 0) {
  console.error(`out of date: ${stale.join(', ')}. Run \`pnpm --filter @tupik/ui-native generate\` and commit the result.`);
  process.exit(1);
}
await rm(dist, { recursive: true, force: true });
const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
execFileSync(process.execPath, [tsc, '-p', 'tsconfig.build.json'], { cwd: root, stdio: 'inherit' });
await writeFile(path.join(dist, 'manifest.json'), `${JSON.stringify(await buildManifest(), null, 2)}\n`);
console.log('dist/ written');
