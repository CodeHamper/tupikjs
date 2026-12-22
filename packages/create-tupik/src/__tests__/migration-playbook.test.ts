// The Astro playbook (MIGRATION.md) and the migration guide of the site cover the same topics. These tests fail when
// one of them drops a topic the other keeps, or when the playbook loses the sections that name them.
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { MIGRATION_FILE, renderMigration } from '../migrate/index.js';

const siteGuide = new URL('../../../../apps/docs/src/data/content/migration.ts', import.meta.url);
const playbook = renderMigration('astro', 'blog', 'my-site')[MIGRATION_FILE] ?? '';

/** The `## N. Title` headings of the playbook, without the numbers. */
function headings(text: string): string[] {
  return [...text.matchAll(/^## \d+\. (.+)$/gm)].map((match) => match[1] ?? '');
}

describe('Astro migration playbook', () => {
  it('has a section for middleware and one for environment variables', () => {
    const titles = headings(playbook);
    expect(titles.some((title) => /^Middleware/.test(title))).toBe(true);
    expect(titles.some((title) => /^Middleware and environment$/.test(title))).toBe(true);
  });

  it('keeps the sections in order, with the new one before Images', () => {
    expect(headings(playbook)).toEqual([
      'Before you move anything',
      'Content collections',
      'Pages and routes',
      'Components and islands',
      'Middleware and environment',
      'Images',
      'Finish',
    ]);
  });

  it('maps the Astro middleware and environment APIs to the Tupik equivalents', () => {
    expect(playbook).toContain('defineMiddleware');
    expect(playbook).toContain('module.use(');
    expect(playbook).toContain('@tupik/middleware');
    expect(playbook).toContain("envPrefix: 'PUBLIC_'");
    expect(playbook).toContain('defineEnv');
    expect(playbook).toContain('@tupik/env');
  });

  it('lists a TODO(migration) item for middleware and for environment variables', () => {
    const todos = playbook.split('\n').filter((line) => line.startsWith('- [ ] TODO(migration):'));
    expect(todos.some((line) => /middleware/i.test(line))).toBe(true);
    expect(todos.some((line) => /\.env|environment|PUBLIC_/i.test(line))).toBe(true);
  });
});

describe('migration guide of the site', () => {
  it('has the middleware and the environment rows that the playbook section covers', async () => {
    const source = await readFile(siteGuide, 'utf8');
    // The Astro table (EN and PT) names `src/middleware.ts` and `import.meta.env.PUBLIC_*`.
    expect(source).toMatch(/l\('Middleware', 'Middleware'\)|\[l\('Middleware'/);
    expect(source).toContain("import.meta.env.PUBLIC_*</code>', '<code>import.meta.env.PUBLIC_*</code>'");
    expect(source).toMatch(/src\/middleware\.ts/);
    expect(source).toContain('@tupik/env');
  });
});
