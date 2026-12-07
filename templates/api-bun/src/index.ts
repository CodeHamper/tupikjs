import { serveBun } from '@tupik/bun';
import { app } from './app.js';

// serveBun wraps Bun.serve with the app's fetch handler.
const port = Number(process.env['PORT'] ?? 3000);
serveBun(app, { port });

console.log('Tupik listening on http://localhost:' + port);
