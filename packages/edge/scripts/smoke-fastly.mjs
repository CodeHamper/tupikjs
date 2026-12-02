/**
 * Real Fastly Compute smoke test (not part of the Vitest/CI suite, which runs on Node).
 * Uses only official Fastly tooling from npm, at exact versions, so nothing is installed in the workspace:
 *
 *   pnpm --filter @tupik/core --filter @tupik/edge build
 *   pnpm --filter @tupik/edge smoke:fastly   # node scripts/smoke-fastly.mjs
 *
 * 1. Writes a Fastly Compute app (fastly.toml + index.js) to a temp dir. It imports the built `dist` of
 *    `@tupik/edge` and `@tupik/core` (what npm publishes) and is wired with
 *    `addEventListener('fetch', (event) => event.respondWith(handler(event.request, undefined, event)))`.
 * 2. Compiles it to Wasm with `js-compute-runtime` from `@fastly/js-compute`.
 * 3. Serves it locally with `fastly compute serve --file` from `@fastly/cli`, which runs Viceroy, Fastly's local
 *    Compute runtime (the CLI fetches the Viceroy release from github.com/fastly/viceroy on first use).
 *    No Fastly account, login or deploy.
 * 4. Checks the answers with `fetch`, prints `SMOKE OK` and stops the server. Exit code 1 on failure.
 *
 * Env: SMOKE_PORT (default 37676), FASTLY_SMOKE_DIR (keep the generated project there instead of a temp dir).
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const JS_COMPUTE = '@fastly/js-compute@4.3.0';
const FASTLY_CLI = '@fastly/cli@17.2.0';

const here = dirname(fileURLToPath(import.meta.url));
const edgeDist = resolve(here, '../dist/index.mjs');
const coreDist = resolve(here, '../../core/dist/index.mjs');
for (const file of [edgeDist, coreDist]) {
  if (!existsSync(file)) {
    console.error('Missing ' + file + '. Run: pnpm --filter @tupik/core --filter @tupik/edge build');
    process.exit(1);
  }
}

const keepDir = process.env.FASTLY_SMOKE_DIR;
const dir = keepDir === undefined ? mkdtempSync(join(tmpdir(), 'tupik-fastly-smoke-')) : resolve(keepDir);
mkdirSync(join(dir, 'bin'), { recursive: true });

// The Fastly app. `js-compute-runtime` bundles it (and the `fastly:*` modules) into one Wasm file.
const app = `
import { env } from 'fastly:env';
import { createApp, createModule } from ${JSON.stringify(coreDist)};
import { toEdgeHandler } from ${JSON.stringify(edgeDist)};

/** Hand-written Standard Schema v1: { text: string } with 1..100 chars, no validator library needed. */
const NoteBody = {
  '~standard': {
    version: 1,
    vendor: 'smoke',
    validate: (value) => {
      const text = typeof value === 'object' && value !== null ? value.text : undefined;
      return typeof text === 'string' && text.length > 0 && text.length <= 100
        ? { value: { text } }
        : { issues: [{ message: 'text must be a string of 1 to 100 characters', path: ['text'] }] };
    },
  },
};

const notes = createModule('/notes', { access: 'authenticated' })
  .get('/', { handler: (ctx) => ({ owner: ctx.principal.id }) })
  .post('/', { schema: { body: NoteBody }, handler: (ctx) => ctx.status(201).json({ by: ctx.principal.id, text: ctx.body.text }) });

const app = createApp({
  authenticate: (ctx) => (ctx.req.headers.get('authorization') === 'Bearer smoke' ? { id: 'fastly-user' } : null),
})
  .register(
    createModule()
      .access('public')
      // Fastly passes no Worker-style env: configuration comes from 'fastly:env' (or Config/Secret stores).
      .get('/health', { handler: () => ({ ok: true, runtime: 'fastly', hostname: env('FASTLY_HOSTNAME') ?? null }) })
      .get('/runtime', {
        handler: (ctx) => {
          const executionCtx = ctx.runtime.executionCtx;
          // The FetchEvent is the execution context: waitUntil keeps the instance alive after the response.
          executionCtx.waitUntil(Promise.resolve());
          return { env: typeof ctx.runtime.env, waitUntil: typeof executionCtx.waitUntil, hasClient: typeof executionCtx.client === 'object' };
        },
      }),
  )
  .register(notes);

const handler = toEdgeHandler(app);
addEventListener('fetch', (event) => event.respondWith(handler(event.request, undefined, event)));
`;
writeFileSync(join(dir, 'index.js'), app);
writeFileSync(join(dir, 'fastly.toml'), 'manifest_version = 3\nname = "tupik-edge-smoke"\nlanguage = "javascript"\n');

/** Runs a command to completion, streaming its output; rejects on a non-zero exit. */
function run(command, args, cwd) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, { cwd, stdio: ['ignore', 'inherit', 'inherit'] });
    child.on('error', reject);
    child.on('exit', (code) => (code === 0 ? resolvePromise() : reject(new Error(command + ' ' + args.join(' ') + ' exited with ' + code))));
  });
}

console.log('Compiling with ' + JS_COMPUTE + ' in ' + dir);
await run('npx', ['-y', '-p', JS_COMPUTE, 'js-compute-runtime', 'index.js', 'bin/main.wasm'], dir);

const port = Number(process.env.SMOKE_PORT ?? '37676');
const base = 'http://127.0.0.1:' + port;
let serverLog = '';
// detached: npx -> fastly -> viceroy is one process group, killed together at the end.
const server = spawn('npx', ['-y', FASTLY_CLI, 'compute', 'serve', '--non-interactive', '--file', 'bin/main.wasm', '--addr', '127.0.0.1:' + port], {
  cwd: dir,
  detached: true,
  stdio: ['ignore', 'pipe', 'pipe'],
});
server.stdout.on('data', (chunk) => (serverLog += chunk));
server.stderr.on('data', (chunk) => (serverLog += chunk));

function stopServer() {
  try {
    process.kill(-server.pid, 'SIGTERM');
  } catch {
    // Already gone.
  }
}

async function waitForServer() {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) break;
    try {
      await fetch(base + '/health');
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  stopServer();
  console.error(serverLog);
  console.error('SMOKE FAILED: the local Fastly server did not start');
  process.exit(1);
}

console.log('Serving with ' + FASTLY_CLI + ' (Viceroy) on ' + base);
await waitForServer();

const auth = { authorization: 'Bearer smoke' };
const json = { ...auth, 'content-type': 'application/json' };
const checks = [
  ['GET /health (public)', () => fetch(base + '/health'), 200, (body) => body.includes('"runtime":"fastly"')],
  ['GET /runtime (no env, FetchEvent as executionCtx)', () => fetch(base + '/runtime'), 200, (body) => body === '{"env":"undefined","waitUntil":"function","hasClient":true}'],
  ['GET /notes without token', () => fetch(base + '/notes'), 401, (body) => body.includes('UNAUTHORIZED')],
  ['GET /notes with token', () => fetch(base + '/notes', { headers: auth }), 200, (body) => body === '{"owner":"fastly-user"}'],
  ['GET /missing', () => fetch(base + '/missing'), 404, () => true],
  ['DELETE /health', () => fetch(base + '/health', { method: 'DELETE' }), 405, () => true],
  [
    'POST /notes valid body',
    () => fetch(base + '/notes', { method: 'POST', headers: json, body: JSON.stringify({ text: 'hi from fastly' }) }),
    201,
    (body) => body === '{"by":"fastly-user","text":"hi from fastly"}',
  ],
  ['POST /notes invalid body', () => fetch(base + '/notes', { method: 'POST', headers: json, body: JSON.stringify({ text: '' }) }), 400, (body) => body.includes('/body/text')],
  ['POST /notes malformed JSON', () => fetch(base + '/notes', { method: 'POST', headers: json, body: '{"text":' }), 400, () => true],
];

let failed = false;
try {
  for (const [name, request, status, expectBody] of checks) {
    const response = await request();
    const body = await response.text();
    const ok = response.status === status && expectBody(body);
    if (!ok) failed = true;
    console.log((ok ? 'ok   ' : 'FAIL ') + name + ' -> ' + response.status + ' ' + body.slice(0, 120));
  }
} catch (error) {
  failed = true;
  console.error(error);
} finally {
  stopServer();
}

const viceroyBin = join(process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config'), 'fastly', 'viceroy');
const viceroy = existsSync(viceroyBin) ? execFileSync(viceroyBin, ['--version'], { encoding: 'utf8' }).trim() : 'viceroy';
const runtime = viceroy + ' via ' + FASTLY_CLI + ', ' + JS_COMPUTE;
if (keepDir === undefined) rmSync(dir, { recursive: true, force: true });
if (failed) {
  console.error(serverLog);
  console.error('SMOKE FAILED on Fastly Compute (' + runtime + ')');
  process.exit(1);
}
console.log('SMOKE OK on Fastly Compute (' + runtime + ')');
