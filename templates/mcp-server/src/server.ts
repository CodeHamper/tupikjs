import { serve } from '@tupik/node';
import { app, mcp } from './app.js';

const port = Number(process.env['PORT'] ?? 3000);

// `POST /mcp` speaks MCP (Streamable HTTP); everything else is the REST API.
serve({ fetch: (request) => (new URL(request.url).pathname === '/mcp' ? mcp.fetch(request) : app.fetch(request)) }, { port });
console.log(`MCP endpoint on http://127.0.0.1:${port}/mcp`);
