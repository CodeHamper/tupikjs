import { createMcpServer } from '@tupik/mcp';

// «routes with tags: ['mcp'] become tools|rotas com tags: ['mcp'] viram ferramentas»
const mcp = createMcpServer(app, { name: 'clinic', version: '1.0.0' });

export default {
  fetch: (request: Request) => (new URL(request.url).pathname === '/mcp' ? mcp.fetch(request) : app.fetch(request)),
};
