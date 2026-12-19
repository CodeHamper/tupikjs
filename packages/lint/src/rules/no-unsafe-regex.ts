import { memberPath, stringValue, unwrap, walk } from '../ast.js';
import { createTaint } from '../taint.js';
import type { RuleDefinition } from '../types.js';

/**
 * A group whose whole body is one repeated atom, itself repeated without bound:
 * `(a+)+`, `(\d*)*`, `([a-z]+)*`, `(.+)+`, `(?:\w+){2,}`. The engine tries every
 * way to split the input between the two repetitions.
 */
const NESTED_QUANTIFIER = /\((?:\?:|\?<[^>]+>)?(?:\\.|\.|\[(?:\\.|[^\]\\])*\]|[^\\()[\]|+*?{}.])(?:[+*]|\{\d+,\})\)(?:[+*]|\{\d+,\})/;
const ESCAPER = /escape/i;

export const noUnsafeRegex: RuleDefinition = {
  id: 'tupik/no-unsafe-regex',
  defaultSeverity: 'warn',
  category: 'security',
  cwe: 'CWE-1333',
  description: 'Regular expression built from request data, or with a repetition inside a repetition (catastrophic backtracking).',
  check({ program, routes, report }) {
    const taint = createTaint(program, routes, { sanitizer: (name) => name !== undefined && ESCAPER.test(name) });
    const checkPattern = (node: Parameters<typeof report>[0], pattern: string): void => {
      if (!NESTED_QUANTIFIER.test(pattern)) return;
      report(node, 'A repetition inside a repetition (`(a+)+`) backtracks exponentially: a short crafted input keeps the event loop busy for seconds (ReDoS). Keep one repetition (`a+`), or make the inner part unambiguous.');
    };
    walk(program, (node, ancestors) => {
      if (node.type === 'Literal' && 'regex' in node) {
        checkPattern(node, node.regex.pattern);
        return;
      }
      if ((node.type !== 'NewExpression' && node.type !== 'CallExpression') || memberPath(node.callee) !== 'RegExp') return;
      const [first] = node.arguments;
      if (!first || first.type === 'SpreadElement') return;
      const pattern = stringValue(first);
      if (pattern !== undefined) {
        checkPattern(first, pattern);
        return;
      }
      if (unwrap(first).type === 'Literal') return;
      if (taint.flows(first, [...ancestors, node])) {
        report(
          first,
          'Regular expression built from request data: the client chooses the pattern, so it can match what it should not and send one that backtracks for seconds (ReDoS). ' +
            'Escape the value before `new RegExp` (replace `[.*+?^${}()|[\\]\\\\]` with `\\\\$&`), or use `includes`/`startsWith` for plain text.',
        );
      }
    });
  },
};
