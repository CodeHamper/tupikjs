import type { Node } from 'oxc-parser';
import { memberPath, walk } from '../ast.js';
import type { RuleDefinition } from '../types.js';

/** Environment objects of the runtimes that expose variables as a global. */
const ENV_OBJECTS = new Set(['process.env', 'Bun.env']);

export const noProcessEnvInHandler: RuleDefinition = {
  id: 'tupik/no-process-env-in-handler',
  defaultSeverity: 'warn',
  category: 'convention',
  description: 'process.env or Bun.env read inside a route handler (validate the environment once at startup and pass it in).',
  check({ routes, report }) {
    // A handler object shared by several routes is walked once.
    const handlers = new Set(routes.map((route) => route.handler));
    for (const handler of handlers) {
      walk(handler, (node) => {
        if (node.type !== 'MemberExpression') return;
        const object = memberPath(node) ?? '';
        if (!ENV_OBJECTS.has(object)) return;
        report(
          node,
          `Read of ${object} inside a route handler: it runs on every request, is not validated or typed, and does not exist on edge runtimes ` +
            '(variables arrive as the env argument of fetch). Validate once at startup with defineEnv(...).parse() from @tupik/env and pass the value in as a dependency.',
        );
        return false;
      });
    }
  },
};
