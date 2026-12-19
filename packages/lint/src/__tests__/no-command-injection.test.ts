import { describe, expect, it } from 'vitest';
import { findings, route } from './helpers.js';

const RULE = 'tupik/no-command-injection';

describe('tupik/no-command-injection', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['exec with a template', `import { exec } from 'node:child_process';
export const run = (name: string) => exec(\`convert \${name} out.png\`);`, /dynamic value reaches a shell/],
    ['exec with request data', `import { exec } from 'node:child_process';\n` + route(`async (ctx) => exec('git log ' + ctx.query.ref)`), /Request data reaches a shell/],
    ['execSync through a namespace import', `import * as cp from 'child_process';
export const run = (dir: string) => cp.execSync('ls ' + dir);`, /execSync/],
    ['require destructuring', `const { exec: sh } = require('child_process');
function run(cmd) { sh(cmd); }`, /shell/],
    ['spawn with shell: true', `import { spawn } from 'node:child_process';
export const run = (file: string) => spawn('cat', [file], { shell: true });`, /shell: true/],
    ['sh -c with a dynamic script', `import { spawn } from 'node:child_process';
export const run = (script: string) => spawn('sh', ['-c', script]);`, /-c/],
    ['Bun.spawn of a shell', `export const run = (script: string) => Bun.spawn(['bash', '-c', script]);`, /-c/],
  ];

  it.each(positives)('flags %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['exec of a literal', `import { exec } from 'node:child_process';
exec('git rev-parse HEAD');`],
    ['exec of a const literal', `import { execSync } from 'node:child_process';
const CMD = 'pnpm build';
execSync(CMD);`],
    ['execFile with an argument array', `import { execFile } from 'node:child_process';
export const run = (file: string) => execFile('convert', [file, 'out.png']);`],
    ['spawn without a shell', `import { spawn } from 'node:child_process';
export const run = (file: string) => spawn('cat', [file], { stdio: 'inherit' });`],
    ['a method called exec on something else', `export const run = (re: RegExp, text: string) => re.exec(text);`],
    ['an exec that is not imported from child_process', `import { exec } from './db.js';
export const run = (sql: string) => exec(sql);`],
    ['Bun.spawn with an argument array', `export const run = (file: string) => Bun.spawn(['cat', file]);`],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });

  it('reads the options of spawn-like calls', () => {
    const header = "import { execFile, spawn, spawnSync } from 'node:child_process';\n";
    expect(findings(RULE, header + 'export const a = (cmd: string) => spawn(cmd, { shell: true });')).toHaveLength(1);
    expect(findings(RULE, header + "export const a = (arg: string) => spawnSync('tool', [arg], { shell: '/bin/sh' });")).toHaveLength(1);
    expect(findings(RULE, header + "export const a = (arg: string) => execFile('cmd.exe', ['/c', arg]);")).toHaveLength(1);
    expect(findings(RULE, header + "export const a = (arg: string) => spawn('tool', [arg], { shell: false });")).toHaveLength(0);
    expect(findings(RULE, header + "export const a = () => spawn('sh', ['-c', 'ls -la'], { shell: true });")).toHaveLength(0);
    expect(findings(RULE, header + 'export const a = (args: [string]) => spawn(...args);')).toHaveLength(0);
    expect(findings(RULE, header + 'export const a = () => spawn();')).toHaveLength(0);
    expect(findings(RULE, "export const a = (script: string) => Bun.spawnSync(['sh', '-c', script], { stdout: 'pipe' });")).toHaveLength(1);
  });
});
