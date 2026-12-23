// Comparative HTTP benchmark: Tupik vs Hono vs Fastify vs raw node:http,
// plus a dependency audit. Plain ESM on purpose (kept out of `tsc` typecheck).
//
// Usage (from tupik-monorepo/): node benchmarks/compare.mjs
// Output: markdown on stdout, raw JSON at /tmp/opencode/bench-compare.json
import { once } from 'node:events';
import { createServer } from 'node:http';
import { execFileSync, fork } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import os from 'node:os';
import { envNumber, readBudgets } from './lib/numbers.mjs';
import { benchmarkEnvironment, formatTupikLine } from './versions.mjs';

const BENCH_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = join(BENCH_DIR, '..');
const OUT_DIR = '/tmp/opencode';
const OUT_JSON = join(OUT_DIR, 'bench-compare.json');

const WARMUP_S = envNumber(process.env, 'WARMUP', 3);
const DURATION_S = envNumber(process.env, 'DURATION', 10);
const CONNECTIONS = envNumber(process.env, 'CONNECTIONS', 100, { integer: true });
const ROUTES = ['/', '/users/42'];

// ---------------------------------------------------------------- servers
// Each factory: dynamically imports its framework (timed separately), builds
// the app, starts listening, and returns { port, close }.

async function closeNodeServer(server) {
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(() => resolve()));
}

const frameworks = [
  {
    name: 'tupik',
    label: 'Tupik (@tupik/core + @tupik/node)',
    async load() {
      const [{ createApp, createModule }, { serve }] = await Promise.all([
        import('@tupik/core'),
        import('@tupik/node'),
      ]);
      return { createApp, createModule, serve };
    },
    async start({ createApp, createModule, serve }) {
      const app = createApp().register(
        createModule().access('public')
          .get('/', { handler: (ctx) => ctx.json({ ok: true }) })
          .get('/users/:id', { handler: (ctx) => ctx.json({ id: ctx.params.id }) }),
      );
      const server = serve(app, { port: 0, hostname: '127.0.0.1' });
      await once(server, 'listening');
      return { port: server.address().port, close: () => closeNodeServer(server) };
    },
  },
  {
    name: 'hono',
    label: 'Hono + @hono/node-server',
    async load() {
      const [{ Hono }, { serve }] = await Promise.all([import('hono'), import('@hono/node-server')]);
      return { Hono, honoServe: serve };
    },
    async start({ Hono, honoServe }) {
      const app = new Hono()
        .get('/', (c) => c.json({ ok: true }))
        .get('/users/:id', (c) => c.json({ id: c.req.param('id') }));
      const server = honoServe({ fetch: app.fetch, port: 0, hostname: '127.0.0.1' });
      if (!server.listening) await once(server, 'listening');
      return { port: server.address().port, close: () => closeNodeServer(server) };
    },
  },
  {
    name: 'fastify',
    label: 'Fastify',
    async load() {
      const mod = await import('fastify');
      return { Fastify: mod.default };
    },
    async start({ Fastify }) {
      const app = Fastify();
      app.get('/', async () => ({ ok: true }));
      app.get('/users/:id', async (req) => ({ id: req.params.id }));
      await app.listen({ port: 0, host: '127.0.0.1' });
      return { port: app.server.address().port, close: () => app.close() };
    },
  },
  {
    name: 'node-http',
    label: 'node:http puro (baseline)',
    async load() {
      return {};
    },
    async start() {
      const server = createServer((req, res) => {
        const url = req.url ?? '/';
        const q = url.indexOf('?');
        const path = q === -1 ? url : url.slice(0, q);
        if (req.method === 'GET' && path === '/') {
          const body = JSON.stringify({ ok: true });
          res.writeHead(200, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) });
          res.end(body);
          return;
        }
        if (req.method === 'GET' && path.startsWith('/users/') && path.indexOf('/', 7) === -1 && path.length > 7) {
          const body = JSON.stringify({ id: decodeURIComponent(path.slice(7)) });
          res.writeHead(200, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) });
          res.end(body);
          return;
        }
        res.writeHead(404, { 'content-type': 'application/json' });
        res.end('{"error":"not found"}');
      });
      server.listen(0, '127.0.0.1');
      await once(server, 'listening');
      return { port: server.address().port, close: () => closeNodeServer(server) };
    },
  },
];

async function runAutocannon(opts) {
  const { default: autocannon } = await import('autocannon');
  return new Promise((resolve, reject) => {
    const inst = autocannon(opts, (err, result) => (err ? reject(err) : resolve(result)));
    autocannon.track(inst, { renderProgressBar: false, renderResultsTable: false, renderLatencyTable: false });
  });
}

async function verifyRoute(base, route, expected) {
  const res = await fetch(base + route);
  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = text;
  }
  const ok = res.status === 200 && JSON.stringify(parsed) === JSON.stringify(expected);
  return { route, status: res.status, contentType: res.headers.get('content-type'), body: text, ok };
}

// Child mode: `node compare.mjs --server <name>` boots one framework in an
// isolated process (fresh module cache), measures its own cold start and
// reports over IPC. The parent runs autocannon so client and server do not
// share an event loop.
async function childMain(name) {
  const fw = frameworks.find((f) => f.name === name);
  if (!fw) throw new Error(`unknown framework ${name}`);
  const t0 = performance.now();
  const deps = await fw.load();
  const importMs = performance.now() - t0;
  const tStart = performance.now();
  const handle = await fw.start(deps);
  const listenMs = performance.now() - tStart;
  const base = `http://127.0.0.1:${handle.port}`;
  for (;;) {
    const res = await fetch(base + '/');
    await res.arrayBuffer();
    if (res.status === 200) break;
    if (performance.now() - tStart > 10_000) throw new Error(`first request never returned 200 (last ${res.status})`);
  }
  const coldStartMs = performance.now() - tStart;
  process.on('message', async (msg) => {
    if (msg === 'close') {
      await handle.close();
      process.exit(0);
    }
  });
  process.send({ type: 'ready', port: handle.port, importMs, listenMs, coldStartMs });
}

function spawnServer(name) {
  const child = fork(fileURLToPath(import.meta.url), ['--server', name], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
  const ready = new Promise((resolve, reject) => {
    child.once('message', (m) => (m?.type === 'ready' ? resolve(m) : reject(new Error(m?.error ?? 'bad message'))));
    child.once('exit', (code) => reject(new Error(`server process exited early (code ${code})`)));
    child.once('error', reject);
  });
  const close = async () => {
    if (child.exitCode !== null) return;
    const exited = once(child, 'exit');
    child.send('close');
    const timer = setTimeout(() => child.kill('SIGKILL'), 5000);
    await exited;
    clearTimeout(timer);
  };
  return { child, ready, close };
}

async function benchFramework(fw) {
  const entry = { name: fw.name, label: fw.label, error: null, importMs: null, listenMs: null, coldStartMs: null, checks: [], routes: {} };
  let proc;
  try {
    proc = spawnServer(fw.name);
    const info = await proc.ready;
    entry.importMs = round(info.importMs, 2);
    entry.listenMs = round(info.listenMs, 2);
    entry.coldStartMs = round(info.coldStartMs, 2);
    const base = `http://127.0.0.1:${info.port}`;
    console.error(`  up on :${info.port} (import ${entry.importMs} ms, listen ${entry.listenMs} ms, 1st 200 ${entry.coldStartMs} ms)`);

    entry.checks.push(await verifyRoute(base, '/', { ok: true }));
    entry.checks.push(await verifyRoute(base, '/users/42', { id: '42' }));
    for (const c of entry.checks) {
      if (!c.ok) console.error(`  ! ${fw.name} ${c.route}: unexpected response ${c.status} ${c.body}`);
    }

    console.error(`  warmup ${WARMUP_S}s on / ...`);
    await runAutocannon({ url: base + '/', connections: CONNECTIONS, duration: WARMUP_S, pipelining: 1 });

    for (const route of ROUTES) {
      console.error(`  measuring ${route} (${CONNECTIONS} conns, ${DURATION_S}s) ...`);
      const r = await runAutocannon({ url: base + route, connections: CONNECTIONS, duration: DURATION_S, pipelining: 1 });
      entry.routes[route] = {
        reqPerSec: r.requests.average,
        reqPerSecStddev: r.requests.stddev,
        totalRequests: r.requests.total,
        latencyP50: r.latency.p50,
        latencyP99: r.latency.p99,
        latencyAvg: r.latency.average,
        errors: r.errors,
        timeouts: r.timeouts,
        non2xx: r.non2xx,
        throughputBytesPerSec: r.throughput.average,
      };
      console.error(`    ${round(r.requests.average, 0)} req/s, p50 ${r.latency.p50} ms, p99 ${r.latency.p99} ms, errors ${r.errors}, non2xx ${r.non2xx}`);
    }
  } catch (err) {
    entry.error = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    console.error(`  ✗ ${fw.name} failed: ${entry.error}`);
  } finally {
    if (proc) {
      try {
        await proc.close();
      } catch (err) {
        console.error(`  ! close failed for ${fw.name}: ${err}`);
      }
    }
  }
  return entry;
}

// ---------------------------------------------------------------- audit

const PUBLISHABLE = ['core', 'schema', 'node', 'edge', 'bun', 'client', 'openapi', 'infra'];

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (name === '__tests__' || name === 'node_modules') continue;
      walk(p, out);
    } else if (/\.(m|c)?[tj]sx?$/.test(name) && !/\.(test|spec|bench)\.[tj]sx?$/.test(name)) {
      out.push(p);
    }
  }
  return out;
}

function grepFiles(files, predicate) {
  const hits = [];
  for (const f of files) {
    const lines = readFileSync(f, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (predicate(line)) hits.push(`${relative(ROOT, f)}:${i + 1}: ${line.trim()}`);
    });
  }
  return hits;
}

function du(paths) {
  if (paths.length === 0) return { human: '0', kb: 0 };
  const out = execFileSync('du', ['-sck', ...paths], { encoding: 'utf8' });
  const totalLine = out.trim().split('\n').at(-1) ?? '0';
  const kb = Number(totalLine.split(/\s+/)[0]);
  return { kb, human: kb >= 1024 ? `${(kb / 1024).toFixed(1)}M` : `${kb}K` };
}

// Resolve a package dir from another package's real location (pnpm layout:
// deps are siblings inside the .pnpm/<pkg>/node_modules dir, or hoisted).
function resolvePkgDir(name, fromDir) {
  let dir = fromDir;
  for (;;) {
    const candidate = join(dir, 'node_modules', name);
    if (existsSync(join(candidate, 'package.json'))) return realpathSync(candidate);
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function pkgClosure(name) {
  const rootDir = resolvePkgDir(name, BENCH_DIR);
  if (!rootDir) return null;
  const seen = new Map();
  const stack = [rootDir];
  while (stack.length) {
    const dir = stack.pop();
    if (seen.has(dir)) continue;
    const pj = readJson(join(dir, 'package.json'));
    seen.set(dir, `${pj.name}@${pj.version}`);
    // pnpm places a package's deps next to it: <store>/node_modules/<dep>
    const nmRoot = pj.name.startsWith('@') ? dirname(dirname(dir)) : dirname(dir);
    for (const dep of Object.keys(pj.dependencies ?? {})) {
      const sibling = join(nmRoot, dep);
      const resolved = existsSync(join(sibling, 'package.json')) ? realpathSync(sibling) : resolvePkgDir(dep, dir);
      if (resolved) stack.push(resolved);
    }
  }
  const self = readJson(join(rootDir, 'package.json'));
  return {
    name,
    version: self.version,
    directDependencies: self.dependencies ?? {},
    peerDependencies: self.peerDependencies ?? {},
    ownSize: du([rootDir]),
    transitivePackageCount: seen.size - 1,
    closureSize: du([...seen.keys()]),
    closure: [...seen.values()].sort(),
  };
}

function audit() {
  const result = {};
  const corePj = readJson(join(ROOT, 'packages/core/package.json'));
  result.coreDependencies = corePj.dependencies ?? {};
  result.coreDependenciesEmpty = Object.keys(result.coreDependencies).length === 0;

  result.packages = {};
  for (const p of PUBLISHABLE) {
    const pj = readJson(join(ROOT, 'packages', p, 'package.json'));
    const deps = pj.dependencies ?? {};
    const flagged = Object.entries(deps).filter(([, v]) => v !== 'workspace:^').map(([k, v]) => `${k}@${v}`);
    result.packages[p] = {
      name: pj.name,
      license: pj.license,
      publishAccess: pj.publishConfig?.access,
      dependencies: deps,
      peerDependencies: pj.peerDependencies ?? {},
      nonWorkspaceDeps: flagged,
    };
  }

  const coreFiles = walk(join(ROOT, 'packages/core/src'));
  result.coreNodeImports = grepFiles(coreFiles, (l) => l.includes("from 'node:") || l.includes('from "node:'));

  const allSrc = PUBLISHABLE.flatMap((p) => walk(join(ROOT, 'packages', p, 'src')));
  result.reflectMetadata = grepFiles(allSrc, (l) => l.includes('reflect-metadata'));
  // Decorator heuristic: a line whose first token is `@identifier` (excludes
  // JSDoc `* @param`, scoped package strings and emails).
  result.decoratorCandidates = grepFiles(allSrc, (l) => /^\s*@[A-Za-z_$][\w$]*(\s*\(|\s*$|\s+(class|export|async|get|set|static|public|private|protected|readonly)\b)/.test(l));
  result.experimentalDecoratorsInTsconfig = grepFiles(
    [join(ROOT, 'tsconfig.base.json'), ...PUBLISHABLE.map((p) => join(ROOT, 'packages', p, 'tsconfig.json'))].filter(existsSync),
    (l) => /experimentalDecorators|emitDecoratorMetadata/.test(l),
  );
  result.scannedSourceFiles = { core: coreFiles.length, publishable: allSrc.length };

  result.thirdParty = ['hono', '@hono/node-server', 'fastify'].map((n) => {
    try {
      return pkgClosure(n);
    } catch (err) {
      return { name: n, error: String(err) };
    }
  });

  const coreDist = join(ROOT, 'packages/core/dist/index.mjs');
  const gz = execFileSync('sh', ['-c', `gzip -c "${coreDist}" | wc -c`], { encoding: 'utf8' }).trim();
  result.coreGzipLimit = readBudgets().core.maxGzipBytes;
  result.tupikCoreBundle = { file: 'packages/core/dist/index.mjs', rawBytes: statSync(coreDist).size, gzipBytes: Number(gz) };
  const nodeDist = join(ROOT, 'packages/node/dist/index.mjs');
  const gzNode = execFileSync('sh', ['-c', `gzip -c "${nodeDist}" | wc -c`], { encoding: 'utf8' }).trim();
  result.tupikNodeBundle = { file: 'packages/node/dist/index.mjs', rawBytes: statSync(nodeDist).size, gzipBytes: Number(gzNode) };
  return result;
}

// ---------------------------------------------------------------- output

export function round(n, d = 0) {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}
/** Bytes as kB of 1000 bytes, the unit of the limit in budgets.json and of the published sizes. */
export const kilobytes = (bytes) => (bytes / 1000).toFixed(1).replace('.', ',');
const fmtInt = (n) => (n == null ? '—' : Math.round(n).toLocaleString('en-US'));

export function renderMarkdown(env, results, aud) {
  const L = [];
  L.push(`## Benchmark comparativo HTTP (${env.date})`);
  L.push('');
  L.push(formatTupikLine(env));
  L.push('');
  L.push(`Node ${env.node} · ${env.cpu} (${env.cpus} CPUs) · ${env.platform} · autocannon ${CONNECTIONS} conns, ${DURATION_S}s, pipelining 1, warmup ${WARMUP_S}s · servidor em processo filho isolado, autocannon no processo pai (mesma máquina)`);
  L.push('');
  for (const route of ROUTES) {
    L.push(`### GET ${route}`);
    L.push('');
    L.push('| Framework | req/s | p50 (ms) | p99 (ms) | erros | non2xx | vs node:http |');
    L.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: |');
    const baseline = results.find((r) => r.name === 'node-http')?.routes[route]?.reqPerSec;
    for (const r of results) {
      const m = r.routes[route];
      if (!m) {
        L.push(`| ${r.label} | FALHOU | — | — | — | — | ${r.error ?? ''} |`);
        continue;
      }
      // autocannon already counts the timeouts in `errors`.
      const rel = baseline ? `${round((m.reqPerSec / baseline) * 100, 1)}%` : '—';
      L.push(`| ${r.label} | ${fmtInt(m.reqPerSec)} | ${m.latencyP50} | ${m.latencyP99} | ${m.errors} | ${m.non2xx} | ${rel} |`);
    }
    L.push('');
  }
  L.push('### Cold start');
  L.push('');
  L.push('| Framework | import (ms) | app+listen (ms) | app+listen+1º 200 (ms) | rotas verificadas |');
  L.push('| --- | ---: | ---: | ---: | --- |');
  for (const r of results) {
    const checks = r.checks.length ? r.checks.map((c) => `${c.route} ${c.ok ? '✓' : `✗ (${c.status})`}`).join(', ') : '—';
    L.push(`| ${r.label} | ${r.importMs ?? '—'} | ${r.listenMs ?? '—'} | ${r.coldStartMs ?? '—'} | ${checks} |`);
  }
  L.push('');
  L.push('> Medido dentro do processo filho (cache de módulos limpo por framework): import = carga dos módulos; app+listen = construção do app até `listening`; 1º 200 = até o primeiro `fetch(\'/\')` responder 200 (inclui inicialização do undici/fetch no filho).');
  L.push('');
  L.push('## Auditoria de dependências');
  L.push('');
  L.push(`- \`@tupik/core\` dependencies: \`${JSON.stringify(aud.coreDependencies)}\` → ${aud.coreDependenciesEmpty ? '✅ vazio' : '❌ NÃO vazio'}`);
  L.push(`- imports \`node:*\` em packages/core/src (sem testes, ${aud.scannedSourceFiles.core} arquivos): **${aud.coreNodeImports.length}**${aud.coreNodeImports.length ? '\n  - ' + aud.coreNodeImports.join('\n  - ') : ''}`);
  L.push(`- \`reflect-metadata\` em packages/*/src publicáveis (${aud.scannedSourceFiles.publishable} arquivos): **${aud.reflectMetadata.length}**${aud.reflectMetadata.length ? '\n  - ' + aud.reflectMetadata.join('\n  - ') : ''}`);
  L.push(`- candidatos a decorator (\`@ident\` no início da linha): **${aud.decoratorCandidates.length}**${aud.decoratorCandidates.length ? '\n  - ' + aud.decoratorCandidates.join('\n  - ') : ''}`);
  L.push(`- \`experimentalDecorators\`/\`emitDecoratorMetadata\` em tsconfig: **${aud.experimentalDecoratorsInTsconfig.length}**`);
  L.push(`- bundle \`@tupik/core\`: ${aud.tupikCoreBundle.rawBytes} B raw / **${aud.tupikCoreBundle.gzipBytes} B gzip** (${kilobytes(aud.tupikCoreBundle.gzipBytes)} kB; limite ${kilobytes(aud.coreGzipLimit)} kB, sem minificação) · \`@tupik/node\`: ${aud.tupikNodeBundle.gzipBytes} B gzip`);
  L.push('');
  L.push('| Pacote | dependencies | peer | não-`workspace:^` |');
  L.push('| --- | --- | --- | --- |');
  for (const p of Object.values(aud.packages)) {
    const deps = Object.entries(p.dependencies).map(([k, v]) => `${k}@${v}`).join(', ') || '—';
    const peers = Object.entries(p.peerDependencies).map(([k, v]) => `${k}@${v}`).join(', ') || '—';
    L.push(`| ${p.name} | ${deps} | ${peers} | ${p.nonWorkspaceDeps.length ? '⚠️ ' + p.nonWorkspaceDeps.join(', ') : '✅ nenhum'} |`);
  }
  L.push('');
  L.push('| Terceiro | versão | deps diretas | pacotes transitivos | tamanho próprio | tamanho c/ closure |');
  L.push('| --- | --- | --- | ---: | ---: | ---: |');
  for (const t of aud.thirdParty) {
    if (!t || t.error) {
      L.push(`| ${t?.name ?? '?'} | erro | ${t?.error ?? 'não encontrado'} | — | — | — |`);
      continue;
    }
    const deps = Object.entries(t.directDependencies).map(([k, v]) => `${k}@${v}`).join(', ') || '—';
    L.push(`| ${t.name} | ${t.version} | ${deps} | ${t.transitivePackageCount} | ${t.ownSize.human} | ${t.closureSize.human} |`);
  }
  L.push('');
  return L.join('\n');
}

// ---------------------------------------------------------------- main

const env = {
  date: new Date().toISOString(),
  node: process.version,
  platform: `${os.platform()} ${os.release()} ${os.arch()}`,
  cpu: os.cpus()[0]?.model ?? 'unknown',
  cpus: os.cpus().length,
  totalMemGB: round(os.totalmem() / 1024 ** 3, 1),
  config: { connections: CONNECTIONS, durationS: DURATION_S, warmupS: WARMUP_S, pipelining: 1, routes: ROUTES },
  note: 'Cada servidor roda em processo filho (fork) isolado; autocannon roda no processo pai na mesma máquina, competindo por CPU. Números comparam frameworks entre si nesta máquina, não são absolutos.',
};

// Importing this file (its tests do) starts nothing.
if (process.argv[1] !== undefined && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const serverIdx = process.argv.indexOf('--server');
  if (serverIdx !== -1) {
    try {
      await childMain(process.argv[serverIdx + 1]);
    } catch (err) {
      process.send?.({ type: 'error', error: err instanceof Error ? `${err.name}: ${err.message}` : String(err) });
      process.exit(1);
    }
  } else {
    await parentMain();
  }
}

async function parentMain() {
const { tupik, commit } = benchmarkEnvironment(['@tupik/core', '@tupik/node']);
Object.assign(env, { tupik, commit });
console.error(formatTupikLine(env));
console.error(`Node ${env.node} · ${env.cpu} x${env.cpus}`);
const results = [];
for (const fw of frameworks) {
  console.error(`\n▶ ${fw.label}`);
  results.push(await benchFramework(fw));
}

console.error('\n▶ auditoria de dependências');
const aud = audit();

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(OUT_JSON, JSON.stringify({ env, results, audit: aud }, null, 2));
process.stdout.write(renderMarkdown(env, results, aud) + '\n');
console.error(`\nJSON bruto: ${OUT_JSON}`);
}
