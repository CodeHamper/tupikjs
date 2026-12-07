import type { Scene, SceneRuntime } from '../lib/scene.js';
import { plainActor } from '../lib/scene.js';

export const webhooks: Scene = {
  name: 'webhooks',
  module: './test/support.ts',
  baseUrl: 'http://localhost:3000',
  load: async (): Promise<SceneRuntime> => {
    const { app, merchantKey, githubHeaders } = await import('../../webhooks/test/support.js');
    const githubBody = JSON.stringify({
      ref: 'refs/heads/main',
      after: '7f3c2a1',
      repository: { full_name: 'tupik/examples' },
    });
    const refund = JSON.stringify({ orderId: 'order-42', amountCents: 2500 });
    const merchant = { 'content-type': 'application/json', authorization: `Bearer ${merchantKey.key}` };

    return {
      actors: { main: plainActor((request) => app.fetch(request)) },
      steps: [
        {
          note: 'A signed GitHub delivery',
          method: 'POST',
          path: '/webhooks/github',
          headers: githubHeaders(githubBody, 'delivery-1'),
          body: githubBody,
          show: ['content-type'],
        },
        {
          note: 'The same delivery again: acknowledged, not processed twice',
          method: 'POST',
          path: '/webhooks/github',
          headers: githubHeaders(githubBody, 'delivery-1'),
          body: githubBody,
          show: ['content-type'],
        },
        {
          note: 'Wrong signature: refused before the handler runs',
          method: 'POST',
          path: '/webhooks/github',
          headers: { ...githubHeaders(githubBody, 'delivery-2'), 'x-hub-signature-256': `sha256=${'0'.repeat(64)}` },
          body: githubBody,
          show: ['content-type'],
        },
        {
          note: 'A refund with an Idempotency-Key',
          method: 'POST',
          path: '/refunds',
          headers: { ...merchant, 'idempotency-key': 'refund-once' },
          body: refund,
          show: ['content-type'],
        },
        {
          note: 'The same key retried: the first response is replayed',
          method: 'POST',
          path: '/refunds',
          headers: { ...merchant, 'idempotency-key': 'refund-once' },
          body: refund,
          show: ['content-type', 'idempotent-replayed'],
        },
      ],
    };
  },
};
