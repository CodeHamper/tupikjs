import { cpSync } from 'node:fs';
import { defineBuildConfig } from 'unbuild';

// Published libraries ship readable ESM: the consumer's bundler minifies.
export default defineBuildConfig({
  entries: ['src/index'],
  declaration: true,
  clean: true,
  rollup: { emitCJS: false },
  hooks: {
    // The Agent Skill has one source (skills/tupik at the repository root); the package ships a copy in dist/skill.
    'build:done'(ctx) {
      cpSync(new URL('../../skills/tupik/', import.meta.url), `${ctx.options.outDir}/skill`, {
        recursive: true,
        filter: (source) => !source.includes('/.'),
      });
    },
  },
});
