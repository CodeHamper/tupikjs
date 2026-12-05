import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// The skill examples are checked apart from the per-package workspace (`pnpm test:skill`).
export default defineConfig({
  test: {
    // fileURLToPath, not URL.pathname: pathname keeps percent-encoding (spaces, accents) and breaks paths.
    root: fileURLToPath(new URL('.', import.meta.url)),
    include: ['__tests__/**/*.test.ts'],
  },
});
