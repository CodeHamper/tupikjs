import { isCall, memberPath, walk } from '../ast.js';
import { moduleImports } from '../imports.js';
import { createTaint } from '../taint.js';
import type { RuleDefinition } from '../types.js';

const FS_MODULES = new Set(['fs', 'node:fs', 'fs/promises', 'node:fs/promises', 'fs-extra', 'graceful-fs']);
/** File-system calls, with how many leading arguments are paths. */
const FS_CALLS: Readonly<Record<string, number>> = {
  readFile: 1, readFileSync: 1, writeFile: 1, writeFileSync: 1, appendFile: 1, appendFileSync: 1, createReadStream: 1, createWriteStream: 1,
  unlink: 1, unlinkSync: 1, rm: 1, rmSync: 1, rmdir: 1, rmdirSync: 1, readdir: 1, readdirSync: 1, stat: 1, statSync: 1, lstat: 1, lstatSync: 1,
  open: 1, openSync: 1, opendir: 1, opendirSync: 1, mkdir: 1, mkdirSync: 1, access: 1, accessSync: 1, exists: 1, existsSync: 1, truncate: 1, truncateSync: 1,
  chmod: 1, chmodSync: 1, chown: 1, chownSync: 1, copyFile: 2, copyFileSync: 2, cp: 2, cpSync: 2, rename: 2, renameSync: 2, symlink: 2, symlinkSync: 2, link: 2, linkSync: 2,
  readJson: 1, readJsonSync: 1, outputFile: 1, outputFileSync: 1, remove: 1, removeSync: 1, ensureDir: 1, emptyDir: 1, move: 2, copy: 2,
};
/** Runtime globals that open a file by path. */
const GLOBAL_CALLS = /^(Bun\.(file|write)|Deno\.(readFile|readTextFile|writeFile|writeTextFile|open|remove|readDir|stat|mkdir|copyFile|rename)(Sync)?)$/;

export const noPathTraversal: RuleDefinition = {
  id: 'tupik/no-path-traversal',
  defaultSeverity: 'warn',
  category: 'security',
  cwe: 'CWE-22',
  description: 'File-system path built from request data (read, write or delete outside the intended folder with ../).',
  check({ program, routes, report }) {
    const fs = moduleImports(program, FS_MODULES);
    const taint = createTaint(program, routes, { sanitizer: (name) => name === 'basename' });
    walk(program, (node, ancestors) => {
      if (!isCall(node)) return;
      const imported = fs.resolve(node);
      const path = memberPath(node.callee) ?? '';
      const count = imported !== undefined ? FS_CALLS[imported] : GLOBAL_CALLS.test(path) ? (/copyFile|rename/.test(path) ? 2 : 1) : undefined;
      if (count === undefined) return;
      const scope = [...ancestors, node];
      for (const argument of node.arguments.slice(0, count)) {
        if (argument.type === 'SpreadElement' || !taint.flows(argument, scope)) continue;
        report(
          argument,
          'File path built from request data: `../` segments (also percent-encoded) or an absolute path reach files outside the folder, and `join`/`resolve` do not stop that. ' +
            'Resolve the path and check it still starts with the base folder (`if (!full.startsWith(base + sep)) ...`), take only `basename(name)`, or map an id to a file the server chose.',
        );
        break;
      }
    });
  },
};
