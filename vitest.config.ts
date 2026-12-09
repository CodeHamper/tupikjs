import { readdirSync } from 'node:fs';
import { configDefaults, defineConfig } from 'vitest/config';

/**
 * Per-package floors (percent) at the totals measured on the last full run, rounded down, so a package cannot
 * slip below its own level while the aggregate still passes. Packages with a floor under the 95% goal
 * (node, uws, password, mcp, client, ...) are the ones to raise first. The @tupik/ui* packages are not listed:
 * their sources are plain JS (the coverage include reads *.ts), so they have no measured totals yet.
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
  node: { statements: 82, branches: 76, functions: 74, lines: 86 },
  openapi: { statements: 96, branches: 90, functions: 95, lines: 98 },
  password: { statements: 89, branches: 81, functions: 96, lines: 94 },
  schema: { statements: 97, branches: 92, functions: 100, lines: 99 },
  testing: { statements: 94, branches: 86, functions: 95, lines: 97 },
  uws: { statements: 82, branches: 71, functions: 84, lines: 88 },
};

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
        // Starter folders hold templates with their own tests (create-tupik/starters): the templates job runs those.
        exclude: [...configDefaults.exclude, 'starters/**'],
      },
    })),
    // Measure product source only: no tests, declarations, dist or build config.
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json'],
      include: ['packages/*/src/**/*.ts'],
      exclude: ['**/__tests__/**', '**/*.test.ts', '**/*.d.ts'],
      // Aggregate floors, a little under the measured totals (statements 93.4, branches 88.4, functions 93.8,
      // lines 96.2 at the time of writing). Per-package floors below gate each package on its own.
      thresholds: {
        statements: 92,
        branches: 87,
        functions: 92,
        lines: 95,
        // A glob key gates the files it matches as one group: the package floor, not a per-file floor.
        ...Object.fromEntries(
          Object.entries(packageFloors).map(([name, floor]) => [`packages/${name}/src/**/*.ts`, floor]),
        ),
      },
    },
  },
});
