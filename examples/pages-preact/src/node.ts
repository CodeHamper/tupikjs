import { serve } from '@tupik/node';
import { withStatic } from '@tupik/pages/node';
// @ts-ignore -- built server bundle (`vite build` → dist/server/server.mjs) ships no types.
import app from '../dist/server/server.mjs';

/** Node production entry: serve `dist/client` statics, fall back to the app. `PORT` sets the port (default 3000). */
const staticApp = withStatic(app as { fetch(r: Request): Promise<Response> }, { dir: 'dist/client' });

serve(staticApp, { port: Number(process.env['PORT'] ?? 3000) });
