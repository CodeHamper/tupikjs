import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { tupikPages } from '@tupik/pages/vite';

export default defineConfig({
  plugins: [tupikPages()],
  resolve: {
    alias: {
      '@site-data': fileURLToPath(new URL('./src/data', import.meta.url)),
      '@site-lib': fileURLToPath(new URL('./src/lib', import.meta.url)),
    },
  },
});
