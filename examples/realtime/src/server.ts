import { serve } from '@tupik/node';
import { createRealtimeApp } from './app.js';
import { attachWebSockets } from './websocket.js';

const port = Number(process.env['PORT'] ?? 3000);
const { app, hub } = createRealtimeApp();
attachWebSockets(serve(app, { port }), app, hub);
console.log(`realtime example: SSE on http://127.0.0.1:${port}/events, WebSocket on ws://127.0.0.1:${port}/ws`);
