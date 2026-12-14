import { defineConfig } from 'vite';
import { tupikPages } from '@tupik/pages/vite';

// Every page is prerendered and nothing is served at run time: `dist/client` is the whole site.
export default defineConfig({
  plugins: [tupikPages({ target: 'static' })],
});
