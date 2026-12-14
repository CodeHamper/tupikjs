import { defineBuildConfig } from 'unbuild';

// Published libraries ship readable ESM: the consumer's bundler minifies.
export default defineBuildConfig({
  entries: ['src/index', 'src/builders'],
  declaration: true,
  clean: true,
  rollup: { emitCJS: false },
});
