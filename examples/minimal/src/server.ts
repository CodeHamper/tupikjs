import { serve } from '@tupik/node';
import { app } from './app.js';

const port = Number(process.env['PORT'] ?? 3000);
serve(app, { port });
console.log(`minimal example on http://127.0.0.1:${port}`);
