import { defineConfig } from 'vite';
import { tupikPages } from '@tupik/pages/vite';

// `vite build` targets Node; `vite build --mode workers` targets Cloudflare Workers.
export default defineConfig(({ mode }) => ({
  plugins: [tupikPages(mode === 'workers' ? { target: 'workers' } : {})],
}));
