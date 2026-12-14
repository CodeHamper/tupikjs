// Fails when an ESM bundle (gzip, not minified) exceeds its limit in benchmarks/budgets.json:
// @tupik/core (core.maxGzipBytes) and @tupik/schema/builders (schemaBuilders.maxGzipBytes).
// Each bundle has its own limit: room left in one is not room for the other.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const root = new URL('../', import.meta.url);
const budgets = JSON.parse(readFileSync(new URL('benchmarks/budgets.json', root), 'utf8'));
const bundles = [
  { name: '@tupik/core', file: 'packages/core/dist/index.mjs', budget: 'core' },
  { name: '@tupik/schema/builders', file: 'packages/schema/dist/builders.mjs', budget: 'schemaBuilders' },
];

let failed = false;
for (const { name, file, budget } of bundles) {
  const limit = budgets[budget]?.maxGzipBytes;
  if (!Number.isInteger(limit) || limit <= 0) {
    console.error(`${name}: benchmarks/budgets.json has no ${budget}.maxGzipBytes -> FAIL`);
    failed = true;
    continue;
  }
  let source;
  try {
    source = readFileSync(new URL(file, root));
  } catch {
    console.error(`${name}: ${file} not found (build the package first) -> FAIL`);
    failed = true;
    continue;
  }
  const bytes = gzipSync(source).length;
  const ok = bytes <= limit;
  console.log(`${name}: ${bytes} B gzip (limit ${limit}) -> ${ok ? 'PASS' : 'FAIL'}`);
  if (!ok) failed = true;
}
if (failed) process.exit(1);
