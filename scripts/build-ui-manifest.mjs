#!/usr/bin/env node
// Copies the manifest of @tupik/ui (packages/ui: CSS, scripts and specs/*.mjs) to the docs site, which serves it at
// /ui/manifest.json and writes the "Component contract" section of the UI docs from it. The site installs the
// published @tupik/ui, so it cannot read the manifest of the workspace package: this file is the bridge, and it is
// committed so the site build needs nothing else.
//
//   node scripts/build-ui-manifest.mjs           write apps/docs/src/data/ui/manifest.generated.json
//   node scripts/build-ui-manifest.mjs --check   exit 1 when the file is missing or out of date
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildManifestFile } from '../packages/ui/scripts/build.mjs';
import { manifestJson } from '../packages/ui/scripts/manifest.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const OUTPUT = join(ROOT, 'apps/docs/src/data/ui/manifest.generated.json');

/** The text of the generated file, from the package sources as they are now. */
export async function uiManifestText() {
  return manifestJson(await buildManifestFile());
}

async function main(argv) {
  const contents = await uiManifestText();
  const name = relative(ROOT, OUTPUT);
  if (argv.includes('--check')) {
    if (existsSync(OUTPUT) && readFileSync(OUTPUT, 'utf8') === contents) return 0;
    console.error(`${name} is out of date: run node scripts/build-ui-manifest.mjs`);
    return 1;
  }
  writeFileSync(OUTPUT, contents);
  console.log(`wrote ${name} (${contents.length} bytes)`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
