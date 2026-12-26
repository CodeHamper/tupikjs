import { serve } from '@tupik/node';
import { app } from './app';

const port = Number(process.env.PORT ?? 3000);
serve(app, { port });
console.log(`API on http://localhost:${port}`);
