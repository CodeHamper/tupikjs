// Tests of the report of the comparative benchmark. Run: node --test benchmarks/compare.test.mjs
// Importing compare.mjs must not start any server or run the audit.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { kilobytes, renderMarkdown, round } from './compare.mjs';

const size = { kb: 10, human: '10K' };
const audit = {
  coreDependencies: {},
  coreDependenciesEmpty: true,
  coreNodeImports: [],
  reflectMetadata: [],
  decoratorCandidates: [],
  experimentalDecoratorsInTsconfig: [],
  scannedSourceFiles: { core: 1, publishable: 2 },
  tupikCoreBundle: { rawBytes: 90000, gzipBytes: 18900 },
  tupikNodeBundle: { gzipBytes: 7000 },
  coreGzipLimit: 18600,
  packages: { core: { name: '@tupik/core', dependencies: {}, peerDependencies: {}, nonWorkspaceDeps: [] } },
  thirdParty: [
    { name: 'hono', version: '4.0.0', directDependencies: {}, transitivePackageCount: 0, ownSize: size, closureSize: size },
    null,
    { name: 'fastify', error: 'boom' },
  ],
};
const env = { date: '2026-01-01', node: 'v24.0.0', cpu: 'cpu', cpus: 8, platform: 'linux', tupik: { '@tupik/core': '1.0.0' }, commit: 'abc1234' };
const route = (reqPerSec, extra = {}) => ({ reqPerSec, latencyP50: 1, latencyP99: 2, errors: 0, timeouts: 0, non2xx: 0, ...extra });
const framework = (name, routes, extra = {}) => ({ name, label: name, error: null, checks: [], routes, ...extra });
const row = (markdown, label) => markdown.split('\n').find((line) => line.startsWith(`| ${label} |`));

test('each framework is a share of node:http on the same route', () => {
  const markdown = renderMarkdown(env, [framework('tupik', { '/': route(9000) }), framework('node-http', { '/': route(10000) })], audit);
  assert.equal(row(markdown, 'tupik'), '| tupik | 9,000 | 1 | 2 | 0 | 0 | 90% |');
  assert.equal(row(markdown, 'node-http'), '| node-http | 10,000 | 1 | 2 | 0 | 0 | 100% |');
  assert.match(markdown, /^Tupik @tupik\/core 1\.0\.0 · commit abc1234 · Node v24\.0\.0$/m);
});

test('a timeout is one error, not two: autocannon counts it in `errors` too', () => {
  const markdown = renderMarkdown(env, [framework('tupik', { '/': route(100, { errors: 3, timeouts: 2, non2xx: 4 }) })], audit);
  assert.equal(row(markdown, 'tupik'), '| tupik | 100 | 1 | 2 | 3 | 4 | — |');
});

test('without a baseline there is no share, never Infinity or NaN', () => {
  for (const baseline of [[], [framework('node-http', {}, { error: 'Error: x' })], [framework('node-http', { '/': route(0) })]]) {
    const markdown = renderMarkdown(env, [framework('tupik', { '/': route(9000) }), ...baseline], audit);
    assert.match(row(markdown, 'tupik'), /\| — \|$/);
    assert.doesNotMatch(markdown, /NaN|Infinity|undefined/);
  }
});

test('a framework that did not run shows its error instead of a number', () => {
  const markdown = renderMarkdown(env, [framework('fastify', {}, { error: 'Error: no port' })], audit);
  assert.equal(row(markdown, 'fastify'), '| fastify | FALHOU | — | — | — | — | Error: no port |');
});

test('the size of the core and its limit are in the same unit', () => {
  // 18900 bytes are over a limit of 18600: in KiB they read as 18.46 and looked under "18,6 kB".
  const markdown = renderMarkdown(env, [], audit);
  assert.match(markdown, /\*\*18900 B gzip\*\* \(18,9 kB; limite 18,6 kB, sem minificação\)/);
  assert.equal(kilobytes(18600), '18,6');
  assert.equal(round(1.005, 1), 1);
  assert.equal(round(12.349, 2), 12.35);
});

test('an invalid setting stops the run before any server starts', () => {
  const { status, stderr } = spawnSync(process.execPath, [fileURLToPath(new URL('./compare.mjs', import.meta.url))], {
    encoding: 'utf8',
    env: { ...process.env, DURATION: 'ten' },
  });
  assert.equal(status, 1);
  assert.match(stderr, /DURATION="ten" is not a positive number/);
});
