/**
 * Node HTTP throughput on a POST route with a JSON body and a body schema
 * (Fase 7, item 3): a synchronous Standard Schema validator (the shape of
 * typia / TypeBox `Compile` / Ajv standalone adapters) vs the same validator
 * answering through a promise. Measured with autocannon.
 */
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import autocannon from 'autocannon';
import { createApp, createModule } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';
import { serve } from '@tupik/node';
import { envNumber } from './lib/numbers.mjs';
import { tupikLine } from './versions.mjs';

const CONNECTIONS = envNumber(process.env, 'BENCH_CONNECTIONS', 50, { integer: true });
const DURATION = envNumber(process.env, 'BENCH_DURATION', 5);
const BODY = JSON.stringify({ name: 'tupik', qty: 3 });

interface Item {
  name: string;
  qty: number;
}

const check = (value: unknown): StandardSchemaV1.Result<Item> =>
  typeof value === 'object' && value !== null && typeof (value as Item).name === 'string' && typeof (value as Item).qty === 'number'
    ? { value: value as Item }
    : { issues: [{ message: 'invalid item' }] };

const schemas: Record<string, StandardSchemaV1<unknown, Item>> = {
  sync: { '~standard': { version: 1, vendor: 'bench', validate: check } },
  async: { '~standard': { version: 1, vendor: 'bench', validate: async (value) => check(value) } },
};

console.log(tupikLine(['@tupik/core', '@tupik/node']));
console.log(`body bench: POST /items JSON, connections=${CONNECTIONS} duration=${DURATION}s node=${process.version}`);
for (const [label, schema] of Object.entries(schemas)) {
  const app = createApp().register(
    createModule()
      .access('public')
      .post('/items', { schema: { body: schema }, handler: (ctx) => ctx.json({ ok: true, name: ctx.body.name }) }),
  );
  const server = serve(app, { port: 0 });
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  const result = await autocannon({
    url: `http://127.0.0.1:${port}/items`,
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: BODY,
    connections: CONNECTIONS,
    duration: DURATION,
  });
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  console.log(
    `  ${label.padEnd(5)} validator: req/s avg=${result.requests.average.toFixed(0)} p99=${result.latency.p99}ms errors=${result.errors} non2xx=${result.non2xx}`,
  );
}
