/**
 * Entry script for the cluster test: the primary and every worker run it.
 * The primary prints `READY <port>` once all workers listen, and each worker `CLOSING <pid>` once its server closes.
 */
import cluster from 'node:cluster';
import { createApp, createModule } from '@tupik/core';
import { serve } from '../../server.js';

const app = createApp().register(
  createModule()
    .access('public')
    .get('/pid', { handler: (ctx) => ctx.json({ pid: process.pid }) })
    .get('/slow', {
      handler: async (ctx) => {
        await new Promise((resolve) => setTimeout(resolve, 300));
        return ctx.json({ slow: true });
      },
    }),
);

const result = serve(app, {
  port: 0,
  workers: Number(process.env['WORKERS'] ?? '2'),
  return503OnClosing: process.env['RETURN_503'] === '1',
  ...(process.env['REUSE_PORT'] === undefined ? {} : { reusePort: process.env['REUSE_PORT'] === '1' }),
});

if ('listening' in result) {
  // With a shared socket, `disconnect` only fires after the drain: watch the server itself.
  result.once('listening', () => {
    const watch = setInterval(() => {
      if (result.listening) return;
      clearInterval(watch);
      process.stdout.write('CLOSING ' + process.pid + '\n');
    }, 5).unref();
  });
}

if (cluster.isPrimary && 'ready' in result) {
  const port = await result.ready;
  process.stdout.write('READY ' + port + '\n');
  process.once('message', () => undefined);
}
