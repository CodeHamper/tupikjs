import type { Node } from 'oxc-parser';
import { isCall, memberPath, stringValue, unwrap, walk } from '../ast.js';
import { moduleImports } from '../imports.js';
import { stringParts } from '../taint.js';
import type { RuleDefinition } from '../types.js';

const VM_MODULES = new Set(['vm', 'node:vm']);
const VM_CALLS = new Set(['runInContext', 'runInNewContext', 'runInThisContext', 'compileFunction', 'Script', 'SourceTextModule']);
const TIMERS = /^((globalThis|window|self)\.)?(setTimeout|setInterval|setImmediate)$/;
const EVAL = /^((globalThis|window|self|global)\.)?eval$/;
const FUNCTION = /^((globalThis|window|self|global)\.)?Function$/;

const FIX = 'Replace it with data: a lookup table of functions, `JSON.parse` for data, or a parser for the small language you need.';

export const noDynamicCode: RuleDefinition = {
  id: 'tupik/no-dynamic-code',
  defaultSeverity: 'error',
  category: 'security',
  cwe: 'CWE-95',
  description: 'Code built at runtime: eval, new Function, vm scripts with a dynamic source, or a string passed to setTimeout/setInterval.',
  check({ program, report }) {
    const vm = moduleImports(program, VM_MODULES);
    walk(program, (node) => {
      if (node.type !== 'CallExpression' && node.type !== 'NewExpression') return;
      let callee: Node = unwrap(node.callee);
      // `(0, eval)(code)`: the indirect form.
      if (callee.type === 'SequenceExpression') callee = unwrap(callee.expressions[callee.expressions.length - 1] ?? callee);
      const path = memberPath(callee) ?? '';
      const args = node.arguments;
      const [first] = args;
      if (EVAL.test(path)) {
        if (first && stringValue(first) === undefined) report(node, `\`eval\` of a dynamic value runs whatever text reaches it, with the access of the server. ${FIX}`);
        return;
      }
      if (FUNCTION.test(path)) {
        const body = args[args.length - 1];
        if (body && stringValue(body) === undefined) report(node, `\`Function\` with a dynamic body compiles and runs whatever text reaches it. ${FIX}`);
        return;
      }
      if (isCall(node) && TIMERS.test(path)) {
        if (first && first.type !== 'SpreadElement' && stringParts(first) !== undefined) report(first, `A string passed to \`${path.slice(path.lastIndexOf('.') + 1)}\` is compiled as code, like \`eval\`. Pass a function.`);
        return;
      }
      const name = vm.resolve(node);
      if (name !== undefined && VM_CALLS.has(name) && first && stringValue(first) === undefined) {
        report(node, `\`vm.${name}\` with a dynamic source runs it in this process; the \`vm\` module is not a security boundary. ${FIX}`);
      }
    });
  },
};
