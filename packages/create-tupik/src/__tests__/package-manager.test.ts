// The next steps name the package manager that started the CLI (npm_config_user_agent), npm when it is unknown,
// and the bun template keeps its bun commands because it runs `src/index.ts` with Bun.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createdMessage, detectPackageManager, run } from '../cli.js';
import type { CliIO } from '../cli.js';

const UA = {
  npm: 'npm/10.9.2 node/v22.12.0 linux x64 workspaces/false',
  pnpm: 'pnpm/10.34.9 npm/? node/v22.12.0 linux x64',
  yarn: 'yarn/1.22.22 npm/? node/v22.12.0 linux x64',
  bun: 'bun/1.4.5 npm/? node/v22.12.0 linux x64',
} as const;

function nextSteps(userAgent: string | undefined, template: 'node' | 'bun' | 'workers'): string {
  return createdMessage(undefined, template, undefined, undefined, 'my-api', detectPackageManager(userAgent));
}

describe('detectPackageManager', () => {
  it('reads the name of npm, pnpm, yarn and bun from the user agent', () => {
    expect(detectPackageManager(UA.npm)).toBe('npm');
    expect(detectPackageManager(UA.pnpm)).toBe('pnpm');
    expect(detectPackageManager(UA.yarn)).toBe('yarn');
    expect(detectPackageManager(UA.bun)).toBe('bun');
  });

  it('falls back to npm for an unknown agent, a missing variable or an empty one', () => {
    expect(detectPackageManager('deno/2.0.0 npm/? node/v22.12.0 linux x64')).toBe('npm');
    expect(detectPackageManager(undefined)).toBe('npm');
    expect(detectPackageManager('')).toBe('npm');
    expect(detectPackageManager('   ')).toBe('npm');
    expect(detectPackageManager('not a user agent')).toBe('npm');
  });
});

describe('next steps of the printed message', () => {
  it('prints npm commands when run through npm or with no agent', () => {
    expect(nextSteps(UA.npm, 'node')).toContain('\n  npm install\n  npm run dev\n');
    expect(nextSteps(undefined, 'node')).toContain('\n  npm install\n  npm run dev\n');
  });

  it('prints pnpm commands when run through pnpm, and never npm ones', () => {
    const message = nextSteps(UA.pnpm, 'node');
    expect(message).toContain('\n  pnpm install\n  pnpm run dev\n');
    expect(message).not.toMatch(/\bnpm (install|run)/);
  });

  it('prints yarn commands when run through yarn', () => {
    expect(nextSteps(UA.yarn, 'node')).toContain('\n  yarn install\n  yarn run dev\n');
  });

  it('prints bun commands for a node template run through bun', () => {
    expect(nextSteps(UA.bun, 'node')).toContain('\n  bun install\n  bun run dev\n');
  });

  it('keeps the bun template on bun, whatever started the CLI', () => {
    for (const userAgent of [UA.npm, UA.pnpm, UA.yarn, undefined]) {
      expect(nextSteps(userAgent, 'bun')).toContain('\n  bun install\n  bun run src/index.ts\n');
    }
  });

  it('keeps the migration hint after the commands', () => {
    const message = createdMessage(undefined, 'node', 'astro', 'blog', 'my-site', 'pnpm');
    expect(message).toContain('\n  pnpm install\n  pnpm run dev\n  open MIGRATION.md and follow the TODO(migration) items\n');
  });
});

describe('run() reads npm_config_user_agent from the environment it is given', () => {
  let cwd = '';

  beforeEach(async () => {
    cwd = await mkdtemp(join(tmpdir(), 'tupik-pm-'));
  });

  afterEach(async () => {
    await rm(cwd, { recursive: true, force: true });
  });

  function io(env: Readonly<Record<string, string | undefined>>): { io: CliIO; out: () => string } {
    let out = '';
    const input = new PassThrough();
    input.end('');
    return {
      io: {
        cwd,
        env,
        input,
        stdout: { write: (chunk: string) => { out += chunk; return true; } },
        stderr: { write: () => true },
      },
      out: () => out,
    };
  }

  it('prints the commands of the manager that ran the CLI', async () => {
    const { io: target, out } = io({ npm_config_user_agent: UA.pnpm });
    expect(await run(['my-api', '--template', 'node'], target)).toBe(0);
    expect(out()).toContain('pnpm install');
    expect(out()).not.toMatch(/\bnpm install/);
  });

  it('prints npm when the variable is absent', async () => {
    const { io: target, out } = io({});
    expect(await run(['npm-api', '--template', 'node'], target)).toBe(0);
    expect(out()).toContain('npm install');
  });
});
