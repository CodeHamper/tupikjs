/** Node HTTP throughput: `@tupik/node` serve() + core app, measured with autocannon (target >=85k req/s). */
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import autocannon from 'autocannon';
import { createApp, createModule } from '@tupik/core';
import { serve } from '@tupik/node';

const CONNECTIONS = Number(process.env.BENCH_CONNECTIONS ?? 100);
const DURATION = Number(process.env.BENCH_DURATION ?? 10);
const TARGET = 85_000;

const app = createApp().register(createModule().access('public').get('/', { handler: (ctx) => ctx.json({ hello: 'world' }) }));
const server = serve(app, { port: 0 });
await once(server, 'listening');
const { port } = server.address() as AddressInfo;

const result = await autocannon({
  url: `http://127.0.0.1:${port}/`,
  connections: CONNECTIONS,
  duration: DURATION,
});

server.closeAllConnections();
await new Promise<void>((resolve) => server.close(() => resolve()));

const rps = result.requests.average;
console.log(`node bench: GET / JSON, connections=${CONNECTIONS} duration=${DURATION}s node=${process.version}`);
console.log(`  req/s avg=${rps.toFixed(0)} p50=${result.requests.p50} total=${result.requests.total}`);
console.log(`  latency p50=${result.latency.p50}ms p99=${result.latency.p99}ms max=${result.latency.max}ms`);
console.log(`  errors=${result.errors} timeouts=${result.timeouts} non2xx=${result.non2xx}`);
console.log(`throughput ${rps >= TARGET ? 'PASS' : 'BELOW TARGET'} (target >=${TARGET} req/s)`);
