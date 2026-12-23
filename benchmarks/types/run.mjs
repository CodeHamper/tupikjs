#!/usr/bin/env node
// Phase O — compile-time cost of the typed router (`TupikApp` route union +
// `createTypedClient<typeof app>`). Requires `pnpm build` (uses dist d.ts).
//
// Usage: node benchmarks/types/run.mjs [--shape modules|single-module|variadic] [--no-client]
//        [--variant baseline|no-output|no-join] [--handler json|object] [sizes...]
//        (`--variant` checks against a patched temp copy of core's d.ts; see `applyTypeVariant`)
//        (default shape `modules`, sizes 50 200 500)
// Exit 1 if tsc fails, or the largest size's total time exceeds TUPIK_TYPES_MAX_MS
// (default 3000; measured ~1.1 s at 500 routes), or its instantiations exceed
// TUPIK_TYPES_MAX_INSTANTIATIONS (default 0 = disabled; CI sets it so a route
// union that turns superlinear again fails loudly).
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { envNumber } from '../lib/numbers.mjs';
import { tupikLine } from '../versions.mjs';
import { applyTypeVariant, FIXTURE_HANDLERS, FIXTURE_SHAPES, generateFixture, TYPE_VARIANTS } from './load-fixture.mjs';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');
const tsc = join(root, 'node_modules/typescript/bin/tsc');
const coreDts = join(root, 'packages/core/dist/index.d.ts');
const clientDts = join(root, 'packages/client/dist/index.d.ts');

const argv = process.argv.slice(2);
let shape = 'modules';
let client = true;
let variant = 'baseline';
let handler = 'json';
const positional = [];
for (let i = 0; i < argv.length; i += 1) {
  const arg = argv[i];
  if (arg === '--shape') shape = argv[++i] ?? '';
  else if (arg?.startsWith('--shape=')) shape = arg.slice('--shape='.length);
  else if (arg === '--no-client') client = false;
  else if (arg === '--variant') variant = argv[++i] ?? '';
  else if (arg?.startsWith('--variant=')) variant = arg.slice('--variant='.length);
  else if (arg === '--handler') handler = argv[++i] ?? '';
  else if (arg?.startsWith('--handler=')) handler = arg.slice('--handler='.length);
  else positional.push(arg);
}
if (!FIXTURE_SHAPES.includes(shape)) {
  console.error(`unknown --shape ${JSON.stringify(shape)} (expected one of ${FIXTURE_SHAPES.join(', ')})`);
  process.exit(1);
}
if (!TYPE_VARIANTS.includes(variant)) {
  console.error(`unknown --variant ${JSON.stringify(variant)} (expected one of ${TYPE_VARIANTS.join(', ')})`);
  process.exit(1);
}
if (!FIXTURE_HANDLERS.includes(handler)) {
  console.error(`unknown --handler ${JSON.stringify(handler)} (expected one of ${FIXTURE_HANDLERS.join(', ')})`);
  process.exit(1);
}
const args = positional.map(Number);
const badSize = args.findIndex((n) => !Number.isInteger(n) || n <= 0);
if (badSize !== -1) {
  console.error(`${JSON.stringify(positional[badSize])} is not a number of routes`);
  process.exit(1);
}
// Smallest first: the guards judge the last row, which has to be the largest size.
const sizes = args.length > 0 ? args.sort((a, b) => a - b) : [50, 200, 500];
let maxMs;
let maxInstantiations;
try {
  maxMs = envNumber(process.env, 'TUPIK_TYPES_MAX_MS', 3000);
  // Zero is the documented way to turn this one off.
  maxInstantiations = process.env.TUPIK_TYPES_MAX_INSTANTIATIONS === '0' ? 0 : envNumber(process.env, 'TUPIK_TYPES_MAX_INSTANTIATIONS', 0);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

for (const file of [tsc, coreDts, clientDts]) {
  if (!existsSync(file)) {
    console.error(`missing ${file} — run \`pnpm install && pnpm build\` first`);
    process.exit(1);
  }
}

/** @param {string} output @param {string} label */
function metric(output, label) {
  const match = new RegExp(`^${label}:\\s+([\\d.]+)(s?)\\s*$`, 'm').exec(output);
  // A guard compared with NaN would pass, so an output without the line stops the run.
  if (!match) throw new Error(`tsc --extendedDiagnostics printed no ${JSON.stringify(label)} line:\n${output}`);
  const value = Number(match[1]);
  return match[2] === 's' ? Math.round(value * 1000) : value;
}

const dir = mkdtempSync(join(tmpdir(), 'tupik-types-'));
const rows = [];
let failed = false;
// The baseline maps `@tupik/core` to the real d.ts; other variants to a patched copy.
const coreTypes = variant === 'baseline' ? coreDts : join(dir, 'core-variant.d.ts');

try {
  if (variant !== 'baseline') writeFileSync(coreTypes, applyTypeVariant(readFileSync(coreDts, 'utf8'), variant));
  for (const size of sizes) {
    writeFileSync(join(dir, `fixture-${size}.ts`), generateFixture(size, { shape, client, handler }));
    writeFileSync(
      join(dir, `tsconfig.${size}.json`),
      JSON.stringify(
        {
          compilerOptions: {
            noEmit: true,
            strict: true,
            skipLibCheck: true,
            target: 'ES2022',
            module: 'NodeNext',
            moduleResolution: 'NodeNext',
            types: [],
            typeRoots: [join(root, 'node_modules/@types')],
            paths: { '@tupik/core': [coreTypes], '@tupik/client': [clientDts] },
          },
          files: [`fixture-${size}.ts`],
        },
        null,
        2,
      ),
    );

    const result = spawnSync(
      process.execPath,
      [
        tsc,
        '-p', join(dir, `tsconfig.${size}.json`),
        '--noEmit', '--strict', '--skipLibCheck',
        '--target', 'ES2022', '--module', 'NodeNext', '--moduleResolution', 'NodeNext',
        '--extendedDiagnostics',
      ],
      { cwd: dir, encoding: 'utf8' },
    );
    const output = `${result.stdout}${result.stderr}`;
    if (result.status !== 0) {
      console.error(`tsc failed for ${size} routes (exit ${result.status}):\n${output}`);
      failed = true;
      break;
    }
    rows.push({
      routes: size,
      checkMs: metric(output, 'Check time'),
      totalMs: metric(output, 'Total time'),
      instantiations: metric(output, 'Instantiations'),
      types: metric(output, 'Types'),
    });
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}

if (rows.length > 0) {
  console.log(tupikLine(['@tupik/core', '@tupik/client']));
  const title = `shape: ${shape}${handler === 'json' ? '' : ` handler: ${handler}`}${client ? '' : ' (app only, no typed client)'}${variant === 'baseline' ? '' : ` [variant: ${variant}]`}`;
  console.log(title);
  const header = ['routes', 'check ms', 'total ms', 'instantiations', 'types'];
  const table = [
    header,
    header.map(() => '---:'),
    ...rows.map((row) => [row.routes, row.checkMs, row.totalMs, row.instantiations, row.types]),
  ].map((cells) => `| ${cells.join(' | ')} |`).join('\n');
  console.log(table);
  // On GitHub Actions the table also goes to the page of the run, so the cost of two commits can be compared there.
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Typed-app cost, ${title}\n\n${table}\n\n`);
}

if (failed) process.exit(1);

const largest = rows[rows.length - 1];
if (largest && largest.totalMs > maxMs) {
  console.error(`FAIL: ${largest.routes} routes took ${largest.totalMs} ms total (> TUPIK_TYPES_MAX_MS=${maxMs})`);
  process.exit(1);
}
if (largest && maxInstantiations > 0 && largest.instantiations > maxInstantiations) {
  console.error(
    `FAIL: ${largest.routes} routes needed ${largest.instantiations} instantiations (> TUPIK_TYPES_MAX_INSTANTIATIONS=${maxInstantiations})`,
  );
  process.exit(1);
}
const instantiationGuard = maxInstantiations > 0 ? ` and ${largest?.instantiations} instantiations <= ${maxInstantiations}` : '';
console.log(`OK: largest (${largest?.routes} routes) total ${largest?.totalMs} ms <= ${maxMs} ms guard${instantiationGuard}`);
