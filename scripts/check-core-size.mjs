// Fails when the @tupik/core ESM bundle (gzip, not minified) exceeds benchmarks/budgets.json core.maxGzipBytes.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const root = new URL('../', import.meta.url);
const { core } = JSON.parse(readFileSync(new URL('benchmarks/budgets.json', root), 'utf8'));
const bytes = gzipSync(readFileSync(new URL('packages/core/dist/index.mjs', root))).length;
const ok = bytes <= core.maxGzipBytes;
console.log(`@tupik/core: ${bytes} B gzip (limit ${core.maxGzipBytes}) -> ${ok ? 'PASS' : 'FAIL'}`);
if (!ok) process.exit(1);
