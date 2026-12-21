/**
 * Entry script for the lifecycle test: prints each hook as it runs. `READY <port>` comes from the server (or the
 * cluster primary, with `WORKERS`). The hooks stand in for a pool that opens at startup and closes at shutdown.
 */
import cluster from 'node:cluster';
import { once } from 'node:events';
import type { Server } from 'node:http';
import { createApp, createModule } from '@tupik/core';
import { serve } from '../../server.js';

const print = (text: string): void => void process.stdout.write(text + '\n');
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const { FAIL, WORKERS } = process.env;

let open = false;
const app = createApp()
  .onStartup(async () => {
    await wait(50);
    if (FAIL === 'startup') throw new Error('no database');
    open = true;
    print('STARTUP');
  })
  .onShutdown(async () => {
    await wait(20);
    open = false;
    print('SHUTDOWN first');
  })
  .onShutdown(() => {
    print('SHUTDOWN last');
    if (FAIL === 'shutdown') throw new Error('cache already closed');
  })
  .register(
    createModule()
      .access('public')
      .get('/slow', {
        handler: async (ctx) => {
          await wait(300);
          return ctx.json({ open });
        },
      }),
  );

if (WORKERS === undefined) {
  const server: Server = serve(app, { port: 0 });
  await once(server, 'listening');
  const address = server.address();
  print('READY ' + (typeof address === 'object' && address !== null ? address.port : 0));
} else {
  const handle = serve(app, { port: 0, workers: Number(WORKERS) });
  if (cluster.isPrimary && 'ready' in handle) print('READY ' + (await handle.ready));
}
