import { serve } from '@hono/node-server';
import { hono } from './app.js';

const port = Number(process.env['PORT'] ?? 3000);
serve({ fetch: hono.fetch, port });
console.log(`hono-mount example on http://127.0.0.1:${port}`);
