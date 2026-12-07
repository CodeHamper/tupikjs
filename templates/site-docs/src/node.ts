import { serve } from '@tupik/node';
import { withStatic } from '@tupik/pages/node';
// @ts-ignore -- built server bundle (`vite build` writes dist/server/server.mjs) ships no types.
import app from '../dist/server/server.mjs';

// Node production entry: serve dist/client statics, fall back to the app.
const port = Number(process.env['PORT'] ?? 3000);
serve(withStatic(app as { fetch(request: Request): Promise<Response> }, { dir: 'dist/client' }), { port });
console.log('Tupik Pages listening on http://localhost:' + port);
