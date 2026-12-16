#!/usr/bin/env node
// Runtime smoke of the API templates (api-node, api-bun, api-workers): real HTTP requests against a running server,
// one result per case, exit 1 when any case fails.
//
//   node scripts/templates/smoke.mjs --runtime <node|bun|workers> --base <url> [--out <file>] [--wait <ms>]
//   node scripts/templates/smoke.mjs --runtime bun --base http://127.0.0.1:3000 --cwd templates/api-bun \
//     --out smoke-bun.json -- bun run src/index.ts
//
// After `--`, the command starts the server (in --cwd); the script waits until --base answers, runs the cases and
// stops the whole process group. Without a command it only runs the cases against --base.
// The output (stdout and --out) is a JSON array of { runtime, case, ok, detail? }.
// The cases follow the routes every API template declares in src/app.ts: GET / and GET /hello/:name (public),
// GET /me (authenticated, with no authenticate configured), and nothing else.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Runtime id -> the name in the template's GET / message ("Hello from Tupik on <name>"). */
export const RUNTIMES = { node: 'Node.js', bun: 'Bun', workers: 'Cloudflare Workers' };

/** The JSON body, or a failure detail when the response is not JSON. */
async function readJson(res) {
  const text = await res.text();
  try {
    return { body: JSON.parse(text) };
  } catch {
    return { error: `body is not JSON: ${JSON.stringify(text.slice(0, 120))}` };
  }
}

/** First failed expectation of a JSON response, or undefined when all hold. */
function expectJson(res, json, status, body) {
  if (res.status !== status) return `status ${res.status}, expected ${status}`;
  const type = res.headers.get('content-type') ?? '';
  if (!type.includes('json')) return `content-type ${JSON.stringify(type)}, expected JSON`;
  if (json.error) return json.error;
  for (const [key, value] of Object.entries(body)) {
    if (json.body?.[key] !== value) return `body.${key} is ${JSON.stringify(json.body?.[key])}, expected ${JSON.stringify(value)}`;
  }
  return undefined;
}

/** Smoke cases, in the order they run and appear in the parity table. */
export const CASES = [
  {
    id: 'root',
    label: 'GET / (JSON)',
    method: 'GET',
    path: '/',
    check: (res, json, runtime) => expectJson(res, json, 200, { message: `Hello from Tupik on ${RUNTIMES[runtime]}` }),
  },
  {
    id: 'param',
    label: 'GET /hello/:name',
    method: 'GET',
    path: '/hello/tupik',
    check: (res, json) => expectJson(res, json, 200, { hello: 'tupik' }),
  },
  {
    id: 'param-encoded',
    label: 'Percent-encoded parameter',
    method: 'GET',
    path: '/hello/caf%C3%A9',
    check: (res, json) => expectJson(res, json, 200, { hello: 'café' }),
  },
  {
    id: 'not-found',
    label: 'Unknown path (404)',
    method: 'GET',
    path: '/no-such-route',
    check: (res, json) => expectJson(res, json, 404, { code: 'NOT_FOUND' }),
  },
  {
    id: 'method-not-allowed',
    label: 'Wrong method (405 + Allow)',
    method: 'POST',
    path: '/',
    check: (res, json) => {
      const failed = expectJson(res, json, 405, { code: 'METHOD_NOT_ALLOWED' });
      if (failed) return failed;
      const allow = res.headers.get('allow') ?? '';
      return allow.split(',').map((m) => m.trim()).includes('GET') ? undefined : `allow ${JSON.stringify(allow)}, expected GET in it`;
    },
  },
  {
    id: 'unauthenticated',
    label: 'Authenticated route, no principal (401)',
    method: 'GET',
    path: '/me',
    check: (res, json) => expectJson(res, json, 401, { code: 'UNAUTHORIZED' }),
  },
];

/** Polls base until any HTTP response arrives; false after `waitMs`. */
export async function waitForServer(base, waitMs, isAlive = () => true) {
  const deadline = Date.now() + waitMs;
  while (Date.now() < deadline) {
    if (!isAlive()) return false;
    try {
      await fetch(base, { signal: AbortSignal.timeout(2000) });
      return true;
    } catch {
      await new Promise((done) => setTimeout(done, 250));
    }
  }
  return false;
}

/** Runs every case against base; never throws, a network error is a failed case. */
export async function runCases(runtime, base, cases = CASES) {
  const results = [];
  for (const item of cases) {
    let detail;
    try {
      const res = await fetch(new URL(item.path, base), { method: item.method, signal: AbortSignal.timeout(10_000) });
      detail = item.check(res, await readJson(res), runtime);
    } catch (error) {
      detail = `request failed: ${error instanceof Error ? error.message : String(error)}`;
    }
    results.push(detail === undefined ? { runtime, case: item.id, ok: true } : { runtime, case: item.id, ok: false, detail });
  }
  return results;
}

function parseArgs(argv) {
  const split = argv.indexOf('--');
  const flags = split === -1 ? argv : argv.slice(0, split);
  const command = split === -1 ? [] : argv.slice(split + 1);
  const options = {};
  for (let i = 0; i < flags.length; i += 2) {
    const name = flags[i];
    const value = flags[i + 1];
    if (!name?.startsWith('--') || value === undefined) throw new Error(`smoke: bad argument ${JSON.stringify(name)}`);
    options[name.slice(2)] = value;
  }
  if (!(options.runtime in RUNTIMES)) throw new Error(`smoke: --runtime must be one of ${Object.keys(RUNTIMES).join(', ')}`);
  if (!options.base) throw new Error('smoke: --base <url> is required');
  return { ...options, wait: Number(options.wait ?? 60_000), command };
}

/** Starts the server command in its own process group; stop() kills the group (wrangler spawns workerd). */
function startServer(command, cwd) {
  const child = spawn(command[0], command.slice(1), { cwd, detached: true, stdio: ['ignore', 'inherit', 'inherit'] });
  let alive = true;
  child.on('exit', () => {
    alive = false;
  });
  return {
    isAlive: () => alive,
    stop: async () => {
      if (!alive) return;
      const exited = new Promise((done) => child.once('exit', done));
      for (const signal of ['SIGTERM', 'SIGKILL']) {
        try {
          process.kill(-child.pid, signal);
        } catch {
          return;
        }
        if (await Promise.race([exited.then(() => true), new Promise((done) => setTimeout(() => done(false), 5000))])) return;
      }
    },
  };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const server = options.command.length > 0 ? startServer(options.command, resolve(options.cwd ?? '.')) : undefined;
  let results;
  try {
    const up = await waitForServer(options.base, options.wait, server?.isAlive);
    results = up
      ? await runCases(options.runtime, options.base)
      : CASES.map((item) => ({ runtime: options.runtime, case: item.id, ok: false, detail: `server at ${options.base} did not answer` }));
  } finally {
    await server?.stop();
  }
  const json = `${JSON.stringify(results, null, 2)}\n`;
  if (options.out) {
    mkdirSync(dirname(resolve(options.out)), { recursive: true });
    writeFileSync(options.out, json);
  }
  process.stdout.write(json);
  const failed = results.filter((result) => !result.ok);
  for (const result of failed) console.error(`smoke ${result.runtime} ${result.case}: ${result.detail}`);
  process.exitCode = failed.length > 0 ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
