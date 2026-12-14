import mdx from '@mdx-js/rollup';
import { defineConfig } from 'vite';
import { tupikPages } from '@tupik/pages/vite';

// Vite serves the pages in dev and builds dist/client + dist/server/server.mjs.
// MDX is compiled here, by `@mdx-js/rollup`: each `.mdx` file becomes a Preact component (see src/content/collection.ts).
// `mdExtensions: []` keeps the plugin away from `.md`, which the collection reads as text and renders itself.
export default defineConfig({
  plugins: [mdx({ jsxImportSource: 'preact', mdExtensions: [] }), tupikPages()],
});
