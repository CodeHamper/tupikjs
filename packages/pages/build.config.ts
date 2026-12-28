import { defineBuildConfig } from 'unbuild';

// Published libraries ship readable ESM: the consumer's bundler minifies.
export default defineBuildConfig({
  entries: ['src/index', 'src/client', 'src/vite', 'src/node', 'src/content', 'src/image', 'src/highlight', 'src/feed', 'src/images', 'src/testing', 'src/router'],
  declaration: true,
  clean: true,
  externals: ['vite', 'sharp', 'preact', 'preact/hooks', 'preact/jsx-runtime', 'preact-render-to-string'],
  rollup: { emitCJS: false },
});
