import { defineBuildConfig } from 'unbuild';

// Published libraries ship readable ESM: the consumer's bundler minifies.
export default defineBuildConfig({
  entries: ['src/index'],
  declaration: true,
  clean: true,
  // Reached only through the types of the middleware package: nothing of it is left in the output.
  externals: ['@tupik/core'],
  rollup: {
    emitCJS: false,
    // Only types come from the middleware package. They are copied into the declarations, so the published package
    // needs no dependency on it.
    inlineDependencies: ['@tupik/middleware'],
    esbuild: { exclude: [/node_modules/, /\.d\.[cm]?ts$/] },
  },
});
