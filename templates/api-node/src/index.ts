import { serve } from '@tupik/node';
import { app } from './app.js';

const port = Number(process.env['PORT'] ?? 3000);
const server = serve(app, { port });

server.on('listening', () => {
  console.log('Tupik listening on http://127.0.0.1:' + port);
});
