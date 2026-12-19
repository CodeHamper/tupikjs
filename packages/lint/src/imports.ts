import type { CallExpression, Node, Program } from 'oxc-parser';
import { keyName, memberPath, stringValue, unwrap, walk } from './ast.js';

/** Local names a file binds to a set of modules. */
export interface ModuleImports {
  /** Function the call invokes from the modules (`readFile`, `exec`), or `undefined` when it is not one of theirs. */
  resolve(call: CallExpression | Node): string | undefined;
  /** Whether the file imports any of the modules. */
  readonly used: boolean;
}

/** Module named by `require('x')` or `import('x')` (awaited or not). */
function requiredModule(node: Node | null | undefined): string | undefined {
  if (!node) return undefined;
  const target = unwrap(node);
  if (target.type === 'ImportExpression') return stringValue(target.source);
  if (target.type !== 'CallExpression') return undefined;
  const callee = unwrap(target.callee);
  return callee.type === 'Identifier' && callee.name === 'require' ? stringValue(target.arguments[0]) : undefined;
}

/**
 * Tracks `import { a as b } from 'm'`, `import m from 'm'`, `import * as m from 'm'`,
 * `const { a } = require('m')`, `const m = require('m')` and `await import('m')`,
 * so a rule only reports calls that really reach the module.
 */
export function moduleImports(program: Program, modules: ReadonlySet<string>): ModuleImports {
  /** local name → exported name. */
  const named = new Map<string, string>();
  const namespaces = new Set<string>();
  walk(program, (node) => {
    if (node.type === 'ImportDeclaration' && modules.has(node.source.value)) {
      for (const specifier of node.specifiers) {
        if (specifier.type === 'ImportSpecifier') named.set(specifier.local.name, keyName(specifier.imported) ?? specifier.local.name);
        else namespaces.add(specifier.local.name);
      }
    } else if (node.type === 'VariableDeclarator' && modules.has(requiredModule(node.init) ?? '')) {
      if (node.id.type === 'Identifier') namespaces.add(node.id.name);
      else if (node.id.type === 'ObjectPattern') {
        for (const property of node.id.properties) {
          if (property.type !== 'Property') continue;
          const exported = keyName(property.key);
          if (exported !== undefined && property.value.type === 'Identifier') named.set(property.value.name, exported);
        }
      }
    }
  });
  return {
    used: named.size > 0 || namespaces.size > 0,
    resolve(call) {
      const callee = unwrap('callee' in call ? (call.callee as Node) : call);
      if (callee.type === 'Identifier') return named.get(callee.name);
      const path = memberPath(callee);
      if (path === undefined) return undefined;
      const segments = path.split('.');
      const [root, ...rest] = segments;
      if (root === undefined || rest.length === 0) return undefined;
      // `fs.readFile`, `fs.promises.readFile`, `fs.default.readFile`.
      const tail = rest.filter((segment) => segment !== 'promises' && segment !== 'default');
      if (namespaces.has(root) && tail.length === 1) return tail[0];
      // `import { promises as fsp } from 'node:fs'` → `fsp.readFile`.
      if (named.get(root) === 'promises' && rest.length === 1) return rest[0];
      return undefined;
    },
  };
}
