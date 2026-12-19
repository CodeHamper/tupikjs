import type { Node } from 'oxc-parser';
import { stringValue, walk } from '../ast.js';
import type { RuleDefinition } from '../types.js';

/** Module specifier literal of an ESM import, export, dynamic import or type-level import. */
function sourceOf(node: Node): Node | null | undefined {
  switch (node.type) {
    case 'ImportDeclaration':
    case 'ExportAllDeclaration':
    case 'ExportNamedDeclaration':
    case 'ImportExpression':
    case 'TSImportType':
      return node.source;
    default:
      return undefined;
  }
}

const isRelative = (specifier: string): boolean => specifier === '.' || specifier === '..' || specifier.startsWith('./') || specifier.startsWith('../');

/**
 * The file a specifier must name, or `undefined` when it already names one.
 * `./x?raw` is judged by `./x`; a folder (trailing slash, `.`, `..`) gets its `index.js`.
 */
function fixFor(specifier: string): { readonly fix: string; readonly folder: boolean } | undefined {
  const cut = specifier.search(/[?#]/);
  const path = cut === -1 ? specifier : specifier.slice(0, cut);
  const rest = cut === -1 ? '' : specifier.slice(cut);
  const base = path.replace(/\/+$/, '');
  const last = base.slice(base.lastIndexOf('/') + 1);
  if (path.endsWith('/') || last === '.' || last === '..') return { fix: `${base}/index.js${rest}`, folder: true };
  // Any extension counts (`.js`, `.json`, `.css`, `.svg`); a dot that starts the name does not.
  if (/.\.[^.]+$/.test(last)) return undefined;
  return { fix: `${path}.js${rest}`, folder: false };
}

export const relativeImportExtension: RuleDefinition = {
  id: 'tupik/relative-import-extension',
  defaultSeverity: 'warn',
  category: 'convention',
  description: 'Relative import or export without a file extension (native ESM adds none and looks up no index file).',
  check({ program, report }) {
    walk(program, (node) => {
      const source = sourceOf(node);
      const specifier = stringValue(source);
      if (!source || specifier === undefined || !isRelative(specifier)) return;
      const found = fixFor(specifier);
      if (!found) return;
      report(
        source,
        found.folder
          ? `Relative import "${specifier}" points at a folder: native ESM does not look up an index file, so the module is not found when the code runs without a bundler. Name the file: '${found.fix}'.`
          : `Relative import "${specifier}" has no file extension: native ESM does not add one, so the module is not found when the code runs without a bundler. Name the file: '${found.fix}'.`,
      );
    });
  },
};
