import { readdirSync } from 'node:fs';
import { configDefaults, defineConfig } from 'vitest/config';

/**
 * Per-package floors (percent) at the totals measured on the last full run, rounded down, so a package cannot
 * slip below its own level while the aggregate still passes. Packages with a floor under the 95% goal
 * (password, mcp, client, testing, middleware, ...) are the ones to raise first. The CSS packages (@tupik/ui and
 * its add-ons) are not listed: their sources are plain JS (the coverage include reads TypeScript), so they have no
 * measured totals yet.
 */
const packageFloors = {
  bun: { statements: 100, branches: 73, functions: 100, lines: 100 },
  client: { statements: 94, branches: 93, functions: 93, lines: 97 },
  core: { statements: 97, branches: 92, functions: 96, lines: 98 },
  'create-tupik': { statements: 98, branches: 97, functions: 100, lines: 98 },
  edge: { statements: 100, branches: 94, functions: 100, lines: 100 },
  env: { statements: 95, branches: 91, functions: 97, lines: 100 },
  hono: { statements: 96, branches: 95, functions: 100, lines: 100 },
  infra: { statements: 98, branches: 97, functions: 100, lines: 100 },
  lint: { statements: 96, branches: 88, functions: 98, lines: 98 },
  mcp: { statements: 93, branches: 84, functions: 97, lines: 96 },
  middleware: { statements: 94, branches: 89, functions: 96, lines: 97 },
  mobile: { statements: 99, branches: 99, functions: 97, lines: 99 },
  'mobile-updates': { statements: 98, branches: 96, functions: 97, lines: 99 },
  node: { statements: 99, branches: 95, functions: 98, lines: 100 },
  openapi: { statements: 96, branches: 90, functions: 95, lines: 98 },
  password: { statements: 89, branches: 81, functions: 96, lines: 94 },
  postgres: { statements: 100, branches: 96, functions: 100, lines: 100 },
  redis: { statements: 100, branches: 96, functions: 100, lines: 100 },
  schema: { statements: 97, branches: 92, functions: 100, lines: 99 },
  testing: { statements: 94, branches: 86, functions: 95, lines: 97 },
  'ui-native': { statements: 99, branches: 94, functions: 99, lines: 99 },
  'ui-react': { statements: 99, branches: 96, functions: 98, lines: 100 },
  uws: { statements: 99, branches: 97, functions: 100, lines: 100 },
};

/** One Vitest project per package, discovered from the workspace layout. */
const packageDirs = readdirSync(new URL('./packages', import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

/** Packages whose tests need their own environment: ui-native and ui-react render components in jsdom. */
const ownConfig = new Set(['ui-native', 'ui-react']);

export default defineConfig({
  test: {
    projects: packageDirs.map((name) =>
      ownConfig.has(name)
        ? `./packages/${name}/vitest.config.ts`
        : {
            test: {
              name,
              root: './packages/' + name,
              // Starter folders hold templates with their own tests (create-tupik/starters): the templates job runs those.
              exclude: [...configDefaults.exclude, 'starters/**'],
            },
          },
    ),
    // Measure product source only: no tests, declarations, dist or build config.
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json'],
      include: ['packages/*/src/**/*.ts', 'packages/ui-native/src/**/*.tsx', 'packages/ui-react/src/**/*.tsx'],
      exclude: ['**/__tests__/**', '**/*.test.ts', '**/*.d.ts', 'packages/ui-native/src/generated/**'],
      // Aggregate floors, a little under the measured totals (statements 93.4, branches 88.4, functions 93.8,
      // lines 96.2 at the time of writing). Per-package floors below gate each package on its own.
      thresholds: {
        statements: 92,
        branches: 87,
        functions: 92,
        lines: 95,
        // A glob key gates the files it matches as one group: the package floor, not a per-file floor.
        ...Object.fromEntries(
          Object.entries(packageFloors).map(([name, floor]) => [`packages/${name}/src/**/*.{ts,tsx}`, floor]),
        ),
      },
    },
  },
});
