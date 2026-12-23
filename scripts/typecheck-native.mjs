#!/usr/bin/env node
// Type-checks the workspace with the native TypeScript compiler (7.x) next to the one the repository uses, and compares
// what they report. The gate is still `pnpm typecheck`; this one shows whether the packages also compile for people on
// TypeScript 7, and when the two compilers stop agreeing.
//
//   npm install --prefix /tmp/ts7 typescript@7.1.2
//   pnpm build && node scripts/typecheck-native.mjs /tmp/ts7/node_modules/typescript/bin/tsc
//
// Exit 1 when a project fails on either compiler or their diagnostics differ, 2 on usage errors.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const CURRENT = join(root, 'node_modules/typescript/bin/tsc');

/** One mistake per strict option of tsconfig.base.json: both compilers must refuse each one, on the same line. */
const MISTAKES = `export const implicit = (value) => value;
export const nullable: string = null;
export const indexed: string = ['a'][0];
export const optional: { a?: string } = { a: undefined };
class Base { run(): void {} }
export class Child extends Base { run(): void {} }
export function returns(flag: boolean): number | undefined { if (flag) return 1; }
export function falls(n: number): number { switch (n) { case 1: n += 1; case 2: return n; default: return 0; } }
`;

/** Diagnostics as `file(line): TS1234`, sorted. Wording and columns may differ between compilers. */
export function diagnosticsOf(output) {
  const found = [...output.matchAll(/^(?:(.+?)\((\d+),\d+\): )?error (TS\d+)/gm)];
  return found.map(([, file, line, code]) => (file === undefined ? code : `${file}(${line}): ${code}`)).sort();
}

/** What only one of the compilers reports. */
export function difference(current, native) {
  return [
    ...current.filter((entry) => !native.includes(entry)).map((entry) => `only the current one: ${entry}`),
    ...native.filter((entry) => !current.includes(entry)).map((entry) => `only the native one: ${entry}`),
  ];
}

function run(tsc, cwd, args) {
  const start = performance.now();
  const result = spawnSync(process.execPath, [tsc, '--noEmit', '--pretty', 'false', ...args], { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const output = `${result.stdout}${result.stderr}`;
  return { ms: Math.round(performance.now() - start), ok: result.status === 0, output, diagnostics: diagnosticsOf(output) };
}

/** Workspace folders whose `typecheck` script is plain `tsc --noEmit`. The Expo demo has its own lockfile and is not one. */
export function projects(base = root) {
  const folders = ['packages', 'apps', 'examples'].flatMap((group) => readdirSync(join(base, group)).sort().map((name) => `${group}/${name}`));
  return folders.filter((folder) => {
    const manifest = join(base, folder, 'package.json');
    if (!existsSync(manifest) || !existsSync(join(base, folder, 'node_modules'))) return false;
    return folder !== 'examples/ui-native-demo' && JSON.parse(readFileSync(manifest, 'utf8')).scripts?.typecheck === 'tsc --noEmit';
  });
}

/** TypeScript 6 stopped loading every `@types` package by itself; `*` asks for what the current compiler does. */
function nativeArgs(folder) {
  return /"types"\s*:/.test(readFileSync(join(root, folder, 'tsconfig.json'), 'utf8')) ? [] : ['--types', '*'];
}

/** Both compilers on a file with one mistake per strict option. */
export function compareMistakes(native, current = CURRENT, source = MISTAKES) {
  const dir = mkdtempSync(join(tmpdir(), 'tupik-native-'));
  try {
    writeFileSync(join(dir, 'mistakes.ts'), source);
    const { compilerOptions } = JSON.parse(readFileSync(join(root, 'tsconfig.base.json'), 'utf8'));
    writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { ...compilerOptions, types: [] }, files: ['mistakes.ts'] }));
    return { current: run(current, dir, []), native: run(native, dir, []) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function main(native) {
  if (native === undefined || !existsSync(native)) {
    console.error('usage: node scripts/typecheck-native.mjs <path to the bin/tsc of typescript 7>');
    return 2;
  }
  const tsc = resolve(native);
  const rows = [];
  let failed = false;
  const report = (name, current, other, expectErrors) => {
    const problems = difference(current.diagnostics, other.diagnostics);
    if (current.ok !== other.ok) problems.push(`exit status: current ${current.ok ? 'passes' : 'fails'}, native ${other.ok ? 'passes' : 'fails'}`);
    if (!expectErrors && !current.ok && problems.length === 0) problems.push(...current.diagnostics);
    if (expectErrors && current.ok) problems.push('the mistakes were accepted');
    failed ||= problems.length > 0;
    rows.push(`| ${name} | ${current.ms} | ${other.ms} | ${problems.length === 0 ? 'same' : 'DIFFERENT'} |`);
    for (const problem of problems.slice(0, 20)) console.error(`${name}: ${problem}`);
  };
  const mistakes = compareMistakes(tsc);
  report('one mistake per strict option', mistakes.current, mistakes.native, true);
  for (const folder of projects()) report(folder, run(CURRENT, join(root, folder), []), run(tsc, join(root, folder), nativeArgs(folder)), false);
  const versionOf = (bin) => spawnSync(process.execPath, [bin, '--version'], { encoding: 'utf8' }).stdout.trim().replace('Version ', '');
  const table = [`| project | ${versionOf(CURRENT)} (ms) | ${versionOf(tsc)} (ms) | diagnostics |`, '| --- | ---: | ---: | --- |', ...rows].join('\n');
  console.log(table);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### TypeScript, current and native\n\n${table}\n`);
  return failed ? 1 : 0;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exit(main(process.argv[2]));
