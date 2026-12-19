import type { Node } from 'oxc-parser';
import { isCall, memberPath, propertyOf, stringValue, unwrap, walk } from '../ast.js';
import { moduleImports } from '../imports.js';
import { createTaint } from '../taint.js';
import type { Taint } from '../taint.js';
import type { RuleDefinition } from '../types.js';

const MODULES = new Set(['child_process', 'node:child_process']);
/** Run their first argument through a shell. */
const SHELL_CALLS = new Set(['exec', 'execSync']);
/** Run a program with an argument list; a shell only with `shell: true` or an explicit `sh -c`. */
const SPAWN_CALLS = new Set(['spawn', 'spawnSync', 'execFile', 'execFileSync']);
const SHELLS = /^(.*\/)?(sh|bash|zsh|dash|ksh|cmd|cmd\.exe|powershell|pwsh)$/i;

/** A string the code wrote, directly or through a `const`. */
function isStatic(node: Node | undefined, ancestors: readonly Node[], taint: Taint): boolean {
  if (!node) return true;
  if (stringValue(node) !== undefined) return true;
  const init = taint.initOf(node, ancestors);
  return init !== undefined && stringValue(init) !== undefined;
}

function elementsOf(node: Node | undefined): Node[] | undefined {
  const target = node ? unwrap(node) : undefined;
  return target?.type === 'ArrayExpression' ? target.elements.filter((element): element is NonNullable<typeof element> => element !== null) : undefined;
}

const FIX = 'Call the program with an argument array and no shell (`execFile(file, [arg])`, `spawn(file, [arg])`), and validate each argument against what the program accepts.';

export const noCommandInjection: RuleDefinition = {
  id: 'tupik/no-command-injection',
  defaultSeverity: 'error',
  category: 'security',
  cwe: 'CWE-78',
  description: 'Shell command built from a dynamic value (exec with a non-literal string, spawn with shell: true or sh -c).',
  check({ program, routes, report }) {
    const imports = moduleImports(program, MODULES);
    const taint = createTaint(program, routes);
    const why = (node: Node, ancestors: readonly Node[]): string =>
      taint.isTainted(node, ancestors) ? 'Request data reaches a shell command' : 'A dynamic value reaches a shell command';
    walk(program, (node, ancestors) => {
      if (!isCall(node)) return;
      const path = memberPath(node.callee);
      const name = imports.resolve(node) ?? (path === 'Bun.spawn' || path === 'Bun.spawnSync' ? 'bunSpawn' : undefined);
      if (name === undefined) return;
      const [first, second, third] = node.arguments;
      if (!first || first.type === 'SpreadElement') return;
      if (SHELL_CALLS.has(name)) {
        if (!isStatic(first, ancestors, taint)) report(first, `${why(first, ancestors)}: \`${name}\` runs its argument through a shell, so \`;\`, \`|\`, \`$( )\` and backticks in the value run other commands. ${FIX}`);
        return;
      }
      if (name !== 'bunSpawn' && !SPAWN_CALLS.has(name)) return;
      // `Bun.spawn(['sh', '-c', cmd])` takes the command inside the array.
      const list = name === 'bunSpawn' ? elementsOf(first) : undefined;
      const command = list ? list[0] : first;
      const args = list ? list.slice(1) : (elementsOf(second) ?? []);
      const options = [second, third].map((argument) => (argument ? unwrap(argument) : undefined)).find((argument) => argument?.type === 'ObjectExpression');
      const shellOption = options?.type === 'ObjectExpression' ? propertyOf(options, 'shell')?.value : undefined;
      const shellValue = shellOption ? unwrap(shellOption) : undefined;
      const usesShell = shellValue !== undefined && !(shellValue.type === 'Literal' && (shellValue.value === false || shellValue.value === null));
      const dynamic = [command, ...args].find((argument) => argument !== undefined && argument.type !== 'SpreadElement' && !isStatic(argument, ancestors, taint));
      if (usesShell && dynamic) {
        report(dynamic, `${why(dynamic, ancestors)}: with \`shell: true\` the arguments are joined and parsed by a shell. ${FIX}`);
        return;
      }
      const flag = args.findIndex((argument) => ['-c', '/c', '-Command', '/C'].includes(stringValue(argument) ?? ''));
      const script = flag >= 0 ? args[flag + 1] : undefined;
      if (command && SHELLS.test(stringValue(command) ?? '') && script && !isStatic(script, ancestors, taint)) {
        report(script, `${why(script, ancestors)}: the script passed to a shell with \`-c\` is parsed as shell code. ${FIX}`);
      }
    });
  },
};
