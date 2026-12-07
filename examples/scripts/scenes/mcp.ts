import type { Scene, SceneRuntime } from '../lib/scene.js';
import { plainActor } from '../lib/scene.js';

export const mcpServer: Scene = {
  name: 'mcp-server',
  module: './src/app.ts',
  baseUrl: 'http://clinic.local',
  load: async (): Promise<SceneRuntime> => {
    const { mcp } = await import('../../mcp-server/src/app.js');
    const rpc = (method: string, params: unknown): string =>
      JSON.stringify({ method, params, jsonrpc: '2.0', id: 1 });
    const headers = { 'content-type': 'application/json', authorization: 'Bearer dr-costa' };

    return {
      actors: { main: plainActor((request) => mcp.fetch(request)) },
      steps: [
        {
          note: 'The model only sees routes tagged mcp: the chart route is not listed',
          method: 'POST',
          path: '/mcp',
          headers,
          body: rpc('tools/list', {}),
          bodyLines: 16,
        },
        {
          note: 'A tool call runs the route with the caller\'s token; pii and health fields are removed and listed',
          method: 'POST',
          path: '/mcp',
          headers,
          body: rpc('tools/call', { name: 'getPatientsById', arguments: { params: { id: 'p1' } } }),
          bodyLines: 32,
        },
      ],
    };
  },
};
