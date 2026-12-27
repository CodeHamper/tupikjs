import { defineBuildConfig } from 'unbuild';

// Published libraries ship readable ESM: the consumer's bundler minifies.
export default defineBuildConfig({
  entries: ['src/index'],
  declaration: true,
  clean: true,
  rollup: {
    emitCJS: false,
    // The Next.js App Router reads the directive from the first statement of the file. Rollup drops the ones in the sources.
    output: { banner: "'use client';" },
    esbuild: { jsx: 'automatic' },
  },
});
