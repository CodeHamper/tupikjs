import { cors } from '@tupik/middleware';
import { serve } from '@tupik/node';
import { app } from './app';

// `cors` is for the demo in a browser, where the page and the API have different ports. A native app does not need it.
const port = Number(process.env.PORT ?? 3000);
serve(app.use(cors({ origin: 'http://localhost:8081' })), { port });
console.log(`API on http://localhost:${port}`);
