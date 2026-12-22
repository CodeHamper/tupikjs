// CPU profile of the Tupik Node server under load.
//
// Usage (from tupik-monorepo/, after `pnpm build`):
//   node benchmarks/profile.mjs
// Env: CONNECTIONS (100), DURATION (10), ROUTE ('/'), PROF_DIR (/tmp/opencode/prof),
//      OUT (/tmp/opencode/claude-runG-profile.md), TOP (25).
//
// The server runs in a child process started with `--cpu-prof` (so the
// profile only covers server work); autocannon runs here. The child exits via
// IPC so V8 flushes the `.cpuprofile`, which is then aggregated by self time.
import { once } from 'node:events';
import { fork } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import autocannon from 'autocannon';
import { tupikLine } from './versions.mjs';

const CONNECTIONS = Number(process.env.CONNECTIONS ?? 100);
const DURATION = Number(process.env.DURATION ?? 10);
const ROUTE = process.env.ROUTE ?? '/';
const PROF_DIR = process.env.PROF_DIR ?? '/tmp/opencode/prof';
const OUT = process.env.OUT ?? '/tmp/opencode/claude-runG-profile.md';
const TOP = Number(process.env.TOP ?? 25);

async function serverMain() {
  const [{ createApp, createModule }, { serve }] = await Promise.all([import('@tupik/core'), import('@tupik/node')]);
  const app = createApp().register(
    createModule().access('public')
      .get('/', { handler: (ctx) => ctx.json({ ok: true }) })
      .get('/users/:id', { handler: (ctx) => ctx.json({ id: ctx.params.id }) }),
  );
  const server = serve(app, { port: 0, hostname: '127.0.0.1' });
  await once(server, 'listening');
  process.on('message', (msg) => {
    if (msg !== 'close') return;
    server.closeAllConnections?.();
    server.close(() => process.exit(0));
  });
  process.send({ type: 'ready', port: server.address().port });
}

function runAutocannon(opts) {
  return new Promise((resolve, reject) => {
    autocannon(opts, (err, result) => (err ? reject(err) : resolve(result)));
  });
}

/** Aggregates `.cpuprofile` nodes by function + url (self time = sampled hits). */
function summarize(file) {
  const profile = JSON.parse(readFileSync(file, 'utf8'));
  const hits = new Map();
  for (const node of profile.nodes) hits.set(node.id, node.hitCount ?? 0);
  // Prefer timeDeltas-weighted samples when present (more accurate than hitCount).
  const selfUs = new Map();
  if (Array.isArray(profile.samples) && Array.isArray(profile.timeDeltas)) {
    for (let i = 0; i < profile.samples.length; i += 1) {
      const id = profile.samples[i];
      const dt = profile.timeDeltas[i + 1] ?? 0;
      selfUs.set(id, (selfUs.get(id) ?? 0) + Math.max(0, dt));
    }
  } else {
    for (const [id, count] of hits) selfUs.set(id, count);
  }
  const groups = new Map();
  let total = 0;
  for (const node of profile.nodes) {
    const t = selfUs.get(node.id) ?? 0;
    total += t;
    const cf = node.callFrame;
    const name = cf.functionName || '(anonymous)';
    const url = cf.url ? cf.url.replace(/^file:\/\//, '') : '';
    const key = name + '\u0000' + url + ':' + cf.lineNumber;
    const g = groups.get(key) ?? { name, url, line: cf.lineNumber + 1, self: 0 };
    g.self += t;
    groups.set(key, g);
  }
  const rows = [...groups.values()].sort((a, b) => b.self - a.self);
  return { rows, total };
}

function classify(url, name) {
  if (url.includes('/packages/core/') || url.includes('/packages/node/')) return 'sim (Tupik)';
  if (name === '(garbage collector)') return 'indireto (alocação)';
  if (name === '(idle)' || name === '(program)' || name === '(root)') return 'não';
  if (url.startsWith('node:internal/deps/undici') || url.includes('undici')) return 'indireto (undici: Response/Headers)';
  if (url.startsWith('node:internal/webstreams')) return 'indireto (web streams)';
  if (url.startsWith('node:')) return 'não (núcleo Node)';
  return 'não';
}

function shortUrl(url) {
  const i = url.indexOf('/packages/');
  return i === -1 ? url || '(native)' : url.slice(i + 1);
}

async function parentMain() {
  mkdirSync(PROF_DIR, { recursive: true });
  const before = new Set(readdirSync(PROF_DIR));
  const child = fork(fileURLToPath(import.meta.url), ['--server'], {
    execArgv: ['--cpu-prof', '--cpu-prof-dir=' + PROF_DIR, '--expose-gc'],
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
  });
  const [ready] = await once(child, 'message');
  const url = `http://127.0.0.1:${ready.port}${ROUTE}`;
  console.error(`profiling ${url} with ${CONNECTIONS} connections for ${DURATION}s`);
  const result = await runAutocannon({ url, connections: CONNECTIONS, duration: DURATION });
  const exited = once(child, 'exit');
  child.send('close');
  await exited;

  const created = readdirSync(PROF_DIR)
    .filter((f) => f.endsWith('.cpuprofile') && !before.has(f))
    .map((f) => join(PROF_DIR, f))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  const file = created[0];
  if (file === undefined) throw new Error('no .cpuprofile produced');
  const { rows, total } = summarize(file);
  const pct = (v) => ((v / total) * 100).toFixed(2);
  const lines = [
    `# Perfil CPU — Tupik (${ROUTE}, ${CONNECTIONS} conexões, ${DURATION}s)`,
    '',
    `- Arquivo: \`${file}\``,
    `- Throughput durante o perfil: ${Math.round(result.requests.average)} req/s (p50 ${result.latency.p50} ms, p99 ${result.latency.p99} ms, erros ${result.errors}, non2xx ${result.non2xx})`,
    `- ${tupikLine(['@tupik/core', '@tupik/node'])}`,
    '',
    '| # | função | arquivo:linha | self % | acionável? |',
    '| ---: | --- | --- | ---: | --- |',
  ];
  rows.slice(0, TOP).forEach((r, i) => {
    lines.push(`| ${i + 1} | \`${r.name}\` | ${shortUrl(r.url)}:${r.line} | ${pct(r.self)} | ${classify(r.url, r.name)} |`);
  });
  // Totals per bucket, so wins are visible beyond the top N.
  const buckets = new Map();
  for (const r of rows) {
    const b = classify(r.url, r.name);
    buckets.set(b, (buckets.get(b) ?? 0) + r.self);
  }
  lines.push('', '## Self time por categoria', '', '| categoria | self % |', '| --- | ---: |');
  for (const [b, v] of [...buckets].sort((a, c) => c[1] - a[1])) lines.push(`| ${b} | ${pct(v)} |`);
  const md = lines.join('\n') + '\n';
  writeFileSync(OUT, md);
  process.stdout.write(md);
}

if (process.argv.includes('--server')) await serverMain();
else await parentMain();
