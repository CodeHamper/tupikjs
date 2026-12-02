import { readdirSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

/** One Vitest project per package, discovered from the workspace layout. */
const packageDirs = readdirSync(new URL('./packages', import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

export default defineConfig({
  test: {
    projects: packageDirs.map((name) => ({
      test: {
        name,
        root: './packages/' + name,
      },
    })),
    // Measure product source only: no tests, declarations, dist or build config.
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json'],
      include: ['packages/*/src/**/*.ts'],
      exclude: ['**/__tests__/**', '**/*.test.ts', '**/*.d.ts'],
    },
  },
});
