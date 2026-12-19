import type { Node } from 'oxc-parser';
import { isCall, memberPath, stringValue, walk } from '../ast.js';
import type { RuleDefinition } from '../types.js';

const REFLECT_METADATA = 'reflect-metadata';

/** Module specifier literal of an import, re-export, `require(...)` or dynamic `import(...)`. */
function moduleSource(node: Node): Node | undefined {
  switch (node.type) {
    case 'ImportDeclaration':
    case 'ExportAllDeclaration':
    case 'ExportNamedDeclaration':
    case 'ImportExpression':
      return node.source ?? undefined;
    case 'CallExpression':
      return node.callee.type === 'Identifier' && node.callee.name === 'require' ? node.arguments[0] : undefined;
    default:
      return undefined;
  }
}

export const noDecorators: RuleDefinition = {
  id: 'tupik/no-decorators',
  defaultSeverity: 'warn',
  category: 'convention',
  description: 'Decorator (@Something) or a reflect-metadata import: routes, access and dependencies use fluent builders and inferred types.',
  check({ program, report }) {
    walk(program, (node) => {
      if (node.type === 'Decorator') {
        const callee = isCall(node.expression) ? node.expression.callee : node.expression;
        const name = memberPath(callee) ?? 'expression';
        report(
          node,
          `Decorator @${name}: Tupik declares routes, access and dependencies with fluent builders and inferred types, not decorators, ` +
            'so this metadata is not read by the framework. Move it into the builder (`createModule(...).get(...)`, `access`, `deps`).',
        );
        return;
      }
      const source = moduleSource(node);
      if (source && stringValue(source) === REFLECT_METADATA) {
        report(
          source,
          'Import of reflect-metadata: Tupik does not use runtime type metadata; routes, access and dependencies are declared with fluent builders and inferred types. ' +
            'Remove the import and declare what it provided with the builder.',
        );
      }
    });
  },
};
