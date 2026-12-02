#!/usr/bin/env node
// Regenerates wasm/argon2.wasm from the Rust crate in rust/ (needs cargo and
// `rustup target add wasm32-unknown-unknown`). Runs wasm-opt -Oz when it is on PATH.
import { spawnSync } from 'node:child_process';
import { copyFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const crate = root + 'rust';
const built = crate + '/target/wasm32-unknown-unknown/release/tupik_argon2_wasm.wasm';
const target = root + 'wasm/argon2.wasm';

function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run('cargo', ['build', '--release', '--target', 'wasm32-unknown-unknown', '--locked'], crate);
copyFileSync(built, target);

const hasWasmOpt = spawnSync('wasm-opt', ['--version'], { stdio: 'ignore' }).status === 0;
if (hasWasmOpt) run('wasm-opt', ['-Oz', '--strip-debug', target, '-o', target], root);
else console.log('wasm-opt not found: skipping (output is already built with opt-level="z" + LTO)');

console.log(`wasm/argon2.wasm: ${statSync(target).size} bytes`);
