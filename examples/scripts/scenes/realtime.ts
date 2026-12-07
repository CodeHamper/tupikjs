import type { Scene, SceneRuntime } from '../lib/scene.js';
import { plainActor } from '../lib/scene.js';

export const realtime: Scene = {
  name: 'realtime',
  module: './src/app.ts',
  baseUrl: 'http://localhost:3000',
  load: async (): Promise<SceneRuntime> => {
    const { app } = await import('../../realtime/src/app.js');
    return {
      actors: { main: plainActor((request) => app.fetch(request)) },
      steps: [
        {
          note: 'Ana publishes a message',
          method: 'POST',
          path: '/messages',
          headers: { 'content-type': 'application/json', authorization: 'Bearer demo-ana' },
          body: JSON.stringify({ text: 'hello from the terminal' }),
          show: ['content-type'],
        },
        {
          note: 'Bia\'s SSE stream replays it and stays open for live events',
          method: 'GET',
          path: '/events',
          headers: { authorization: 'Bearer demo-bia' },
          stream: 8,
          show: ['content-type', 'cache-control'],
        },
        { note: 'No token: 401 before any stream opens', method: 'GET', path: '/events', show: ['content-type'] },
      ],
    };
  },
};
