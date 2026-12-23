// CPU time of one Argon2id hash and one verification per profile of `@tupik/password`, next to the native
// `@node-rs/argon2` with the same parameters. One operation at a time.
//
// Usage: pnpm build && pnpm bench:password
// Env: BENCH_SAMPLES (operations per cell, default 40).
import { createRequire } from 'node:module';
import { cpus, loadavg } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { envNumber, quantile } from './lib/numbers.mjs';
import { REPO_ROOT, tupikLine } from './versions.mjs';

const SAMPLES = envNumber(process.env, 'BENCH_SAMPLES', 40, { integer: true });
const WARMUP = 5;
const PASSWORD = 'correct horse battery staple';
const packageDir = join(REPO_ROOT, 'packages', 'password');
const { hashPassword, verifyPassword, PROFILES } = await import(pathToFileURL(join(packageDir, 'dist', 'index.mjs')).href);
const native = createRequire(join(packageDir, 'package.json'))('@node-rs/argon2');

/** CPU milliseconds (user + system, every thread of the process) of each operation. */
async function sample(operation) {
  for (let i = 0; i < WARMUP; i++) await operation();
  const times = [];
  for (let i = 0; i < SAMPLES; i++) {
    const start = process.cpuUsage();
    await operation();
    const { user, system } = process.cpuUsage(start);
    times.push((user + system) / 1000);
  }
  return times;
}

const at = (times, q) => quantile(times, q).toFixed(1);

console.log(tupikLine(['@tupik/password']));
console.log(`password bench: CPU ms per operation, ${SAMPLES} samples · ${cpus()[0]?.model.trim()} · load ${loadavg()[0].toFixed(1)}`);
for (const [profile, params] of Object.entries(PROFILES)) {
  const { memoryCost, timeCost, parallelism } = params;
  const phc = await hashPassword(PASSWORD, { profile });
  const operations = {
    'wasm hash': () => hashPassword(PASSWORD, { profile }),
    'wasm verify': () => verifyPassword(phc, PASSWORD),
    'native hash': () => native.hash(PASSWORD, { memoryCost, timeCost, parallelism }),
    'native verify': () => native.verify(phc, PASSWORD),
  };
  console.log(`${profile} (m=${memoryCost} t=${timeCost} p=${parallelism})`);
  for (const [name, operation] of Object.entries(operations)) {
    const times = await sample(operation);
    console.log(`  ${name.padEnd(13)} p10=${at(times, 0.1)} p50=${at(times, 0.5)} p90=${at(times, 0.9)}`);
  }
}
