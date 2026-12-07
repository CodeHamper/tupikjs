import type { Scene, SceneRuntime } from '../lib/scene.js';
import { plainActor } from '../lib/scene.js';

export const honoMount: Scene = {
  name: 'hono-mount',
  module: './src/app.ts',
  baseUrl: 'http://localhost:3000',
  load: async (): Promise<SceneRuntime> => {
    const { hono } = await import('../../hono-mount/src/app.js');
    return {
      actors: { main: plainActor(async (request) => hono.request(request)) },
      steps: [
        {
          note: 'Migrated route on Tupik: Ana\'s own invoice, Hono middleware still runs',
          method: 'GET',
          path: '/api/invoices/inv-1',
          headers: { authorization: 'Bearer demo-ana' },
          show: ['content-type', 'x-served-by'],
        },
        {
          note: 'Bia asks for Ana\'s invoice: 404 from access: { owner }',
          method: 'GET',
          path: '/api/invoices/inv-1',
          headers: { authorization: 'Bearer demo-bia' },
          show: ['content-type', 'x-served-by'],
        },
        {
          note: 'A path Tupik does not have falls through to the legacy Hono route',
          method: 'GET',
          path: '/api/reports',
          headers: { authorization: 'Bearer demo-bia' },
          show: ['content-type', 'x-served-by'],
        },
      ],
    };
  },
};
