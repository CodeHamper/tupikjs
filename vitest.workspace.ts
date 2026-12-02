import { readdirSync } from 'node:fs';
import { defineWorkspace } from 'vitest/config';

/**
 * One Vitest project per package, discovered from the workspace layout.
 * Empty suites stay green during Step 1 via the root `--passWithNoTests` flag.
 */
const packageDirs = readdirSync(new URL('./packages', import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

/** Measure product source only: no tests, declarations, dist or build config. */
const coverage = {
  provider: 'v8' as const,
  reporter: ['text', 'html', 'json'],
  all: true,
  include: ['src/**/*.ts'],
  exclude: ['src/**/__tests__/**', 'src/**/*.test.ts', 'src/**/*.d.ts'],
};

export default defineWorkspace(
  packageDirs.map((name) => ({
    test: {
      name,
      root: './packages/' + name,
      coverage,
    },
  })),
);
