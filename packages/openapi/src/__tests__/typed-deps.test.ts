import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { generateOpenApiDocument } from '../index.js';

// M7: apps with typed `deps` must be accepted (compile-time regression; `pnpm typecheck`).
describe('@tupik/openapi — typed deps', () => {
  it('accepts an app whose services are typed', () => {
    interface Deps extends Record<string, unknown> {
      db: { find(id: string): string };
    }
    const app = createApp<Deps>({ services: { db: { find: (id) => id } } }).register(
      createModule<Deps>('/users').access('public').get('/:id', { handler: (ctx) => ctx.deps.db.find(ctx.params['id'] ?? '') }),
    );

    const doc = generateOpenApiDocument(app);

    expect(doc.paths['/users/{id}']?.get).toBeDefined();
  });
});
