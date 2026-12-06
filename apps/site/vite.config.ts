import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { tupikPages } from '@tupik/pages/vite';

const siteData = fileURLToPath(new URL('../docs/src/data', import.meta.url));

export default defineConfig({
  plugins: [tupikPages()],
  resolve: {
    alias: {
      '@site-data': siteData,
    },
  },
  server: {
    fs: {
      allow: [fileURLToPath(new URL('../..', import.meta.url))],
    },
  },
});
