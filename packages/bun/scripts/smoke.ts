/**
 * Real Bun smoke test (not part of the Vitest/CI suite, which runs on Node).
 *
 *   ~/.bun/bin/bun run packages/bun/scripts/smoke.ts &
 *   curl -s http://127.0.0.1:$PORT/health
 *
 * Serves a Tupik app through `serveBun` (the real `Bun.serve`), self-checks
 * with `fetch`, prints `READY <port>` and keeps serving for `SMOKE_TTL_MS`
 * (default 5000 ms) so an external `curl` can hit it, then stops.
 */
import { createApp, createModule } from '@tupik/core';
import { serveBun } from '../src/index.js';

const port = Number(process.env['SMOKE_PORT'] ?? '38787');
const ttl = Number(process.env['SMOKE_TTL_MS'] ?? '5000');

const app = createApp().register(
  createModule()
    .access('public')
    .get('/health', { handler: () => ({ ok: true, runtime: 'bun', version: Bun.version }) })
    .get('/users/:id', { handler: (ctx) => ({ id: ctx.params.id }) })
    .get('/files/*rest', { handler: (ctx) => ({ rest: ctx.params.rest }) }),
);

const server = serveBun(app, { port, hostname: '127.0.0.1' });

const self = await fetch('http://127.0.0.1:' + port + '/users/42');
const body: unknown = await self.json();
if (self.status !== 200 || JSON.stringify(body) !== '{"id":"42"}') {
  console.error('SELF-CHECK FAILED', self.status, body);
  server.stop();
  process.exit(1);
}
// Native `routes` (wildcard) and the `fetch` fallback (unknown path, wrong method).
const files = await fetch('http://127.0.0.1:' + port + '/files/a/b.txt');
const missing = await fetch('http://127.0.0.1:' + port + '/nope');
const wrongMethod = await fetch('http://127.0.0.1:' + port + '/health', { method: 'DELETE' });
const filesBody = JSON.stringify(await files.json());
if (filesBody !== '{"rest":"a/b.txt"}' || missing.status !== 404 || wrongMethod.status !== 405) {
  console.error('SELF-CHECK FAILED', filesBody, missing.status, wrongMethod.status);
  server.stop();
  process.exit(1);
}
console.log('SELF-CHECK OK', JSON.stringify(body), filesBody, missing.status, wrongMethod.status);
console.log('READY ' + port);

setTimeout(() => {
  server.stop();
  console.log('STOPPED');
}, ttl);
