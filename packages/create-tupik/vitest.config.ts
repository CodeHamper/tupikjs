import { defineConfig } from 'vitest/config';

// The starters under starters/ carry their own test files: they are checked by the templates job, not here.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
  },
});
