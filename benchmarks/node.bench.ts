/**
 * Node HTTP throughput: `@tupik/node` serve() + core app against a bare `node:http` server answering the same JSON,
 * measured with autocannon in the same run. The target is relative (>= 90% of bare `node:http` on the same
 * machine), because absolute req/s depends on the hardware: an absolute target says nothing on another machine.
 * Rounds alternate between the two servers so drift (thermal, other load) hits both equally.
 */
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import autocannon from 'autocannon';
import { createApp, createModule } from '@tupik/core';
import { serve } from '@tupik/node';
import { envNumber } from './lib/numbers.mjs';
import { tupikLine } from './versions.mjs';

const CONNECTIONS = envNumber(process.env, 'BENCH_CONNECTIONS', 100, { integer: true });
const DURATION = envNumber(process.env, 'BENCH_DURATION', 5);
const ROUNDS = envNumber(process.env, 'BENCH_ROUNDS', 2, { integer: true });
/** Tupik's share of bare `node:http` throughput on the same machine. */
const TARGET_RATIO = 0.9;

const BODY = JSON.stringify({ hello: 'world' });
const bare = createServer((_req, res) => {
  res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(BODY) });
  res.end(BODY);
}).listen(0, '127.0.0.1');
const app = createApp().register(createModule().access('public').get('/', { handler: (ctx) => ctx.json({ hello: 'world' }) }));
const tupik = serve(app, { port: 0 });
await Promise.all([once(bare, 'listening'), once(tupik, 'listening')]);

async function run(server: Server): Promise<autocannon.Result> {
  const { port } = server.address() as AddressInfo;
  return autocannon({ url: `http://127.0.0.1:${port}/`, connections: CONNECTIONS, duration: DURATION });
}

const totals = { bare: 0, tupik: 0 };
let last: autocannon.Result | undefined;
for (let round = 0; round < ROUNDS; round++) {
  totals.bare += (await run(bare)).requests.average;
  last = await run(tupik);
  totals.tupik += last.requests.average;
}

for (const server of [bare, tupik]) {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
}

const bareRps = totals.bare / ROUNDS;
const tupikRps = totals.tupik / ROUNDS;
if (!(bareRps > 0)) throw new Error('the bare node:http server answered nothing: there is no baseline to compare with');
const ratio = tupikRps / bareRps;
console.log(tupikLine(['@tupik/core', '@tupik/node']));
console.log(`node bench: GET / JSON, connections=${CONNECTIONS} duration=${DURATION}s x${ROUNDS} rounds node=${process.version}`);
console.log(`  bare node:http req/s avg=${bareRps.toFixed(0)}`);
console.log(`  @tupik/node    req/s avg=${tupikRps.toFixed(0)} (${(ratio * 100).toFixed(0)}% of bare)`);
if (last !== undefined) {
  console.log(`  last round latency p50=${last.latency.p50}ms p99=${last.latency.p99}ms errors=${last.errors} non2xx=${last.non2xx}`);
}
console.log(`throughput ${ratio >= TARGET_RATIO ? 'PASS' : 'BELOW TARGET'} (target >= ${TARGET_RATIO * 100}% of bare node:http)`);
