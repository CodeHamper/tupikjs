import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const root = path.dirname(fileURLToPath(import.meta.url));
const docsSrc = path.resolve(root, '../docs/src');

export default defineConfig({
  resolve: {
    alias: {
      '@site-data': path.resolve(docsSrc, 'data'),
    },
  },
  esbuild: {
    jsx: 'automatic',
    jsxImportSource: 'preact',
  },
  test: {
    environment: 'node',
  },
});
