import { app, mcp } from '../src/app.js';

// POST /mcp speaks MCP (Streamable HTTP); everything else is the REST API.
export default {
  fetch: (request: Request): Promise<Response> => (new URL(request.url).pathname === '/mcp' ? mcp.fetch(request) : app.fetch(request)),
};
