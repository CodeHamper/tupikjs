import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { tupikPages } from '@tupik/pages/vite';
import { downloadsPlugin } from './scripts/downloads-plugin.mjs';

export default defineConfig({
  // PUBLIC_* keep their names in import.meta.env (e.g. PUBLIC_ERROS_DSN).
  envPrefix: ['PUBLIC_'],
  plugins: [downloadsPlugin(), tupikPages()],
  resolve: {
    alias: {
      '@site-data': fileURLToPath(new URL('./src/data', import.meta.url)),
      '@site-lib': fileURLToPath(new URL('./src/lib', import.meta.url)),
    },
  },
});
