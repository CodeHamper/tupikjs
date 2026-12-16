/**
 * Entry script for the graceful shutdown test: one server, a slow route, and `READY <port>` on stdout.
 * `KEEP_ALIVE=1` leaves a timer running, as an app with open pools or schedulers would.
 */
import { once } from 'node:events';
import { createApp, createModule } from '@tupik/core';
import { serve } from '../../server.js';

const app = createApp().register(
  createModule()
    .access('public')
    .get('/slow', {
      handler: async (ctx) => {
        await new Promise((resolve) => setTimeout(resolve, 300));
        return ctx.json({ slow: true });
      },
    }),
);

const server = serve(app, { port: 0 });
await once(server, 'listening');
const address = server.address();
if (process.env['KEEP_ALIVE'] === '1') setInterval(() => undefined, 1000);
process.stdout.write('READY ' + (typeof address === 'object' && address !== null ? address.port : 0) + '\n');
