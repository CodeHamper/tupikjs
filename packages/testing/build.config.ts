import { defineBuildConfig } from 'unbuild';

// Published libraries ship readable ESM: the consumer's bundler minifies.
export default defineBuildConfig({
  entries: ['src/index', 'src/cli'],
  declaration: true,
  clean: true,
  rollup: { emitCJS: false },
});
