import { defineConfig } from 'vitest/config';

// The skill examples are checked apart from the per-package workspace (`pnpm test:skill`).
export default defineConfig({
  test: {
    root: new URL('.', import.meta.url).pathname,
    include: ['__tests__/**/*.test.ts'],
  },
});
