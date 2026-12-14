import mdx from '@mdx-js/rollup';
import { defineConfig } from 'vite';
import { tupikPages } from '@tupik/pages/vite';

// `vite build` targets Node; `vite build --mode workers` targets Cloudflare Workers.
// MDX is compiled here, by `@mdx-js/rollup`: each `.mdx` file becomes a Preact component (see src/content/collection.ts).
// `mdExtensions: []` keeps the plugin away from `.md`, which the collection reads as text and renders itself.
export default defineConfig(({ mode }) => ({
  plugins: [mdx({ jsxImportSource: 'preact', mdExtensions: [] }), tupikPages(mode === 'workers' ? { target: 'workers' } : {})],
}));
