import { defineBuildConfig } from 'unbuild';

// Published libraries ship readable ESM: the consumer's bundler minifies.
export default defineBuildConfig({
  entries: ['src/index'],
  declaration: true,
  clean: true,
  rollup: {
    emitCJS: false,
    inlineDependencies: ['@tupik/infra'],
    // The declaration pass reuses the esbuild plugin; left alone it would empty
    // infra's `.d.mts` (a `.mts` file) and its types could not be inlined.
    esbuild: { exclude: [/node_modules/, /\.d\.[cm]?ts$/] },
  },
});
