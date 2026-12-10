import { defineConfig } from 'vite';
import { tupikPages } from '@tupik/pages/vite';

// Vite serves the pages in dev and builds dist/client + dist/server/server.mjs.
export default defineConfig({
  plugins: [tupikPages()],
});
