import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Line } from './terminal.js';

const EXAMPLES = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');
const SUMMARY = /^\d+ routes?: /;

/** Run the example's own audit script and keep only its summary line. */
export function auditLines(name: string, module: string): Line[] {
  const output = execFileSync('pnpm', ['run', 'audit'], {
    cwd: join(EXAMPLES, name),
    encoding: 'utf8',
    env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1', CI: '1' },
  }).replace(ANSI, '');
  const summary = output
    .split('\n')
    .map((line) => line.trim())
    .find((line) => SUMMARY.test(line));
  if (summary === undefined) throw new Error(`no audit summary for ${name}`);
  return [{ text: `$ tupik audit ${module}`, kind: 'command' }, { text: summary, kind: 'audit' }];
}
