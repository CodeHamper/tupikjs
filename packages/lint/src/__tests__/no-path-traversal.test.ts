import { describe, expect, it } from 'vitest';
import { findings, route } from './helpers.js';

const RULE = 'tupik/no-path-traversal';

describe('tupik/no-path-traversal', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['readFile with a route param', `import { readFile } from 'node:fs/promises';\n` + route(`async (ctx) => readFile(\`./uploads/\${ctx.params.name}\`)`), /File path built from request data/],
    ['join does not contain the path', `import { readFile } from 'node:fs/promises';\nimport { join } from 'node:path';\n` + route(`async (ctx) => readFile(join(UPLOADS, ctx.params.name), 'utf8')`), /join/],
    ['a namespace import', `import fs from 'node:fs';\n` + route(`(ctx) => fs.readFileSync(ctx.query.file)`), /request data/],
    ['fs.promises', `import fs from 'node:fs';\n` + route(`async (ctx) => fs.promises.unlink('/data/' + ctx.body.file)`), /request data/],
    ['a local built from the request', `import { createReadStream } from 'node:fs';\nimport path from 'node:path';\n` + route(`(ctx) => { const full = path.resolve(ROOT, ctx.params.file); return ctx.stream(createReadStream(full)); }`), /request data/],
    ['the destination of a write', `import { writeFile } from 'node:fs/promises';\n` + route(`async (ctx) => writeFile('/tmp/' + ctx.query.name, 'x')`), /request data/],
    ['Bun.file', route(`(ctx) => new Response(Bun.file('./public/' + ctx.params.path))`), /request data/],
  ];

  it.each(positives)('flags %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['a fixed path', `import { readFile } from 'node:fs/promises';\n` + route(`async () => readFile('./data/terms.md', 'utf8')`)],
    ['only the basename', `import { readFile } from 'node:fs/promises';\nimport { basename, join } from 'node:path';\n` + route(`async (ctx) => readFile(join(UPLOADS, basename(ctx.params.name)))`)],
    ['a prefix check after resolving', `import { readFile } from 'node:fs/promises';\nimport { resolve, sep } from 'node:path';\n` + route(`async (ctx) => { const full = resolve(UPLOADS, ctx.params.name); if (!full.startsWith(UPLOADS + sep)) return ctx.status(400).json({}); return readFile(full); }`)],
    ['an allow-list of characters', `import { readFile } from 'node:fs/promises';\n` + route(`async (ctx) => readFile('./uploads/' + ctx.params.name.replace(/[^a-z0-9]/gi, ''))`)],
    ['a file looked up by id', `import { readFile } from 'node:fs/promises';\n` + route(`async (ctx) => readFile(FILES[ctx.params.id])`)],
    ['request data as the content, not the path', `import { writeFile } from 'node:fs/promises';\n` + route(`async (ctx) => writeFile('./data/last.json', JSON.stringify(ctx.body))`)],
    ['a readFile that is not from the file system module', `import { readFile } from './storage.js';\n` + route(`async (ctx) => readFile(ctx.params.name)`)],
    ['a path that does not come from the request', `import { readFile } from 'node:fs/promises';\n` + `export const load = (file: string) => readFile(file, 'utf8');`],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });

  it('follows every way to import the file system', () => {
    const flagged = [
      "import { promises as fsp } from 'node:fs';\n" + route('async (ctx) => fsp.readFile(ctx.query.file)'),
      "const fs = require('fs');\n" + route('(ctx) => fs.readFileSync(ctx.query.file)'),
      "const { readFile: read } = require('fs/promises');\n" + route('async (ctx) => read(ctx.query.file)'),
      route("async (ctx) => { const { rm } = await import('node:fs/promises'); return rm(ctx.query.file); }"),
      route("async (ctx) => { const fs = await import('node:fs/promises'); return fs.rm(ctx.query.file); }"),
      "import { copyFile } from 'node:fs/promises';\n" + route("async (ctx) => copyFile('./template.txt', ctx.body.target)"),
      route('async (ctx) => Deno.readTextFile(ctx.query.file)'),
      route("async (ctx) => Deno.rename('./a.txt', ctx.body.target)"),
    ];
    for (const source of flagged) expect(findings(RULE, source), source).toHaveLength(1);
    const clean = [
      "import fs from 'node:fs';\n" + route('(ctx) => fs.constants.F_OK + fs.x.y.readFileSync(ctx.query.file)'),
      "import { readFile } from 'node:fs/promises';\n" + route('async (ctx) => readFile(...ctx.deps.args)'),
      "import { readFile } from 'node:fs/promises';\nimport * as other from './x.js';\n" + route('async (ctx) => other.readFile(ctx.query.file)'),
      "const helper = require(name);\nconst { a } = require('./local.js');\n" + route('(ctx) => helper.readFileSync(ctx.query.file)'),
    ];
    for (const source of clean) expect(findings(RULE, source), source).toHaveLength(0);
  });
});
