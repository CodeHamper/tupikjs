import ts from 'typescript';
import { defineBuildConfig } from 'unbuild';

const STRIP_COMMENTS = 'tupik:strip-comments';

/** Bundler annotations and legal notices: the only comments the published JS keeps. */
const KEEP_COMMENT = /[@#]__(PURE|NO_SIDE_EFFECTS)__|@license|@preserve|^\/[/*]!/;

/**
 * `code` without its comments, token for token otherwise (no reformatting, no
 * renaming: the output stays readable). A comment alone on its line takes the
 * line with it. The documentation lives in the source and in the `.d.ts`.
 */
function stripComments(code: string): string {
  const source = ts.createSourceFile('index.mjs', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const ranges = new Map<number, number>();
  const collect = (node: ts.Node): void => {
    for (const read of [ts.getLeadingCommentRanges, ts.getTrailingCommentRanges]) {
      for (const range of read(code, node.getFullStart()) ?? []) ranges.set(range.pos, range.end);
    }
    ts.forEachChild(node, collect);
  };
  collect(source);
  let output = '';
  let last = 0;
  for (const [pos, end] of [...ranges].sort((a, b) => a[0] - b[0])) {
    if (pos < last || KEEP_COMMENT.test(code.slice(pos, end))) continue;
    const lineStart = code.lastIndexOf('\n', pos - 1) + 1;
    const lineEnd = code.indexOf('\n', end);
    const after = lineEnd === -1 ? code.length : lineEnd;
    const alone = code.slice(lineStart, pos).trim() === '' && code.slice(end, after).trim() === '';
    output += alone ? code.slice(last, lineStart) : code.slice(last, pos).trimEnd();
    last = alone ? Math.min(after + 1, code.length) : end;
  }
  return output + code.slice(last);
}

// Published libraries ship readable ESM: the consumer's bundler minifies. The
// core's JS drops comments (they count against its gzip budget, see
// `pnpm size:core`); its `.d.ts` keeps them for editors.
export default defineBuildConfig({
  entries: ['src/index'],
  declaration: true,
  clean: true,
  rollup: { emitCJS: false },
  hooks: {
    'rollup:options'(_ctx, options) {
      options.plugins = [
        ...options.plugins,
        { name: STRIP_COMMENTS, renderChunk: (code: string) => ({ code: stripComments(code), map: null }) },
      ];
    },
    'rollup:dts:options'(_ctx, options) {
      options.plugins = options.plugins.filter((plugin) => plugin.name !== STRIP_COMMENTS);
    },
  },
});
