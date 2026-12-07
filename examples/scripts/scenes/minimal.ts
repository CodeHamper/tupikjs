import type { Scene, SceneRuntime } from '../lib/scene.js';
import { plainActor } from '../lib/scene.js';

export const minimal: Scene = {
  name: 'minimal',
  module: './src/app.ts',
  baseUrl: 'http://localhost:3000',
  load: async (): Promise<SceneRuntime> => {
    const { app } = await import('../../minimal/src/app.js');
    return {
      actors: { main: plainActor((request) => app.fetch(request)) },
      steps: [
        { note: 'Public catalog with a validated query', method: 'GET', path: '/books?author=Machado%20de%20Assis', show: ['content-type'] },
        { note: 'A repeated query parameter: typed RFC 9457 error', method: 'GET', path: '/books?author=a&author=b', show: ['content-type'] },
        { note: 'No token: 401 from the route\'s access', method: 'GET', path: '/me', show: ['content-type'] },
        {
          note: 'Signed in: the authenticated route answers',
          method: 'GET',
          path: '/me',
          headers: { authorization: 'Bearer demo-ana' },
          show: ['content-type'],
        },
      ],
    };
  },
};
