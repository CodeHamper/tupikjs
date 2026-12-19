import { lintSource } from '../lint.js';
import type { RuleId } from '../types.js';

/** Ids reported by `rule` for a source (other rules disabled). */
export function findings(rule: RuleId, source: string, filename = 'routes.ts'): Array<{ line: number; message: string }> {
  return lintSource(source, { filename })
    .filter((d) => d.ruleId === rule)
    .map(({ line, message }) => ({ line, message }));
}

/** Wraps handler bodies in a Tupik module (`createModule('/items')`). */
export function route(handler: string, extra = '', method = 'get', path = '/:id'): string {
  return `import { createModule } from '@tupik/core';
export const items = createModule('/items').${method}('${path}', {
  ${extra}
  handler: ${handler},
});
`;
}
