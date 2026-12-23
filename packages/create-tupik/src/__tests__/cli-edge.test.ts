import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HELP, parseArgs, run, toPackageName, VERSION } from '../cli.js';
import { renderTemplate } from '../templates.js';
import type { CliIO } from '../cli.js';

function io(cwd: string, input = '', stdoutWrite?: (chunk: string) => boolean) {
  let out = '';
  let err = '';
  const stream = new PassThrough();
  stream.end(input);
  const value: CliIO = {
    cwd,
    input: stream,
    stdout: { write: stdoutWrite ?? ((chunk: string) => { out += chunk; return true; }) },
    stderr: { write: (chunk: string) => { err += chunk; return true; } },
  };
  return { io: value, out: () => out, err: () => err };
}

let cwd = '';

beforeEach(async () => {
  cwd = await mkdtemp(join(tmpdir(), 'create-tupik-edge-'));
});

afterEach(async () => {
  vi.restoreAllMocks();
  await rm(cwd, { recursive: true, force: true });
});

describe('parseArgs — edge cases', () => {
  it('skips holes in argv', () => {
    const argv = Array<string>(2);
    argv[1] = 'app';
    expect(parseArgs(argv)).toMatchObject({ dir: 'app' });
  });

  it('rejects a second positional argument', () => {
    expect(() => parseArgs(['one', 'two'])).toThrow(/Unexpected argument: two/);
  });

  it('rejects a flag passed as the template value', () => {
    expect(() => parseArgs(['-t', '--force'])).toThrow(/-t requires a value/);
  });

  it('accepts short -v and -f', () => {
    expect(parseArgs(['-v', '-f'])).toMatchObject({ version: true, force: true });
  });
});

describe('toPackageName', () => {
  it('lowercases and slugifies names with spaces and capitals', () => {
    expect(toPackageName('/tmp/My Cool API')).toBe('my-cool-api');
    expect(toPackageName('/tmp/Ünïcode App!')).toBe('n-code-app');
  });

  it('falls back to the default name when nothing valid remains', () => {
    expect(toPackageName('/tmp/___')).toBe('tupik-app');
    expect(toPackageName('/tmp/!!!')).toBe('tupik-app');
  });

  it('caps the name at npm\'s 214 characters and does not end the cut name with a hyphen', () => {
    expect(toPackageName('/tmp/' + 'a'.repeat(300))).toBe('a'.repeat(214));
    expect(toPackageName('/tmp/' + 'a'.repeat(213) + '-b')).toBe('a'.repeat(213));
  });
});

describe('renderTemplate — pinned dependencies', () => {
  it('pins @types/bun to a range, never latest', () => {
    expect(renderTemplate('bun', 'app')['package.json']).toMatch(/"@types\/bun": "\^1\.\d+\.\d+"/);
  });
});

describe('run — edge cases', () => {
  it('-h wins over other arguments and prints HELP', async () => {
    const t = io(cwd);
    await expect(run(['some-dir', '-h'], t.io)).resolves.toBe(0);
    expect(t.out()).toBe(HELP);
    await expect(readdir(cwd)).resolves.toEqual([]);
  });

  it('-v prints the version', async () => {
    const t = io(cwd);
    await expect(run(['-v'], t.io)).resolves.toBe(0);
    expect(t.out()).toBe(VERSION + '\n');
  });

  it('rejects a second positional argument with exit code 1', async () => {
    const t = io(cwd);
    await expect(run(['a', 'b'], t.io)).resolves.toBe(1);
    expect(t.err()).toBe('create-tupik: Unexpected argument: b\n');
  });

  it('validates --template before prompting', async () => {
    const t = io(cwd, 'my-app\n');
    await expect(run(['--template=deno'], t.io)).resolves.toBe(1);
    expect(t.err()).toMatch(/Invalid template "deno"/);
    expect(t.out()).toBe('');
  });

  it('uses the defaults when stdin closes before any answer', async () => {
    const t = io(cwd, '');
    await expect(run([], t.io)).resolves.toBe(0);
    const pkg = JSON.parse(await readFile(join(cwd, 'tupik-app', 'package.json'), 'utf8')) as { name: string };
    expect(pkg.name).toBe('tupik-app');
    expect(t.out()).toContain('Created node app in tupik-app');
  });

  it('rejects an invalid template typed interactively', async () => {
    const t = io(cwd, 'app\nrust\n');
    await expect(run([], t.io)).resolves.toBe(1);
    expect(t.err()).toMatch(/Invalid template "rust"/);
  });

  it('asks only for the template when the directory is given', async () => {
    const t = io(cwd, 'bun\n');
    await expect(run(['svc'], t.io)).resolves.toBe(0);
    expect(t.out()).toContain('Template [');
    expect(t.out()).not.toContain('Project name');
    expect(t.out()).toContain('bun install');
  });

  it('scaffolds into the current directory and shows "."', async () => {
    const t = io(cwd);
    await expect(run(['.', '-t', 'workers'], t.io)).resolves.toBe(0);
    expect(t.out()).toContain('Created workers app in .');
    expect(t.out()).toContain('cd .');
  });

  it('derives the package name from a directory with spaces and capitals', async () => {
    const t = io(cwd);
    await expect(run(['My App', '-t', 'node'], t.io)).resolves.toBe(0);
    const pkg = JSON.parse(await readFile(join(cwd, 'My App', 'package.json'), 'utf8')) as { name: string };
    expect(pkg.name).toBe('my-app');
  });

  it('reports a target that is a file (not ENOENT) as an error', async () => {
    await writeFile(join(cwd, 'taken'), 'x');
    const t = io(cwd);
    await expect(run(['taken', '-t', 'node'], t.io)).resolves.toBe(1);
    expect(t.err()).toMatch(/^create-tupik: ENOTDIR/);
  });

  it('refuses a non-empty directory without --force and leaves it untouched', async () => {
    await writeFile(join(cwd, 'keep.txt'), 'mine');
    const t = io(cwd);
    await expect(run(['.', '-t', 'node'], t.io)).resolves.toBe(1);
    expect(t.err()).toMatch(/is not empty\. Use --force/);
    await expect(readdir(cwd)).resolves.toEqual(['keep.txt']);
  });

  it('refuses to write through a symbolic link in the target folder, even with --force', async () => {
    const outside = await mkdtemp(join(tmpdir(), 'create-tupik-outside-'));
    try {
      await mkdir(join(cwd, 'app'));
      await symlink(outside, join(cwd, 'app', 'src'));
      const t = io(cwd);
      await expect(run(['app', '-t', 'node', '--force'], t.io)).resolves.toBe(1);
      expect(t.err()).toMatch(/"src" is a symbolic link/);
      await expect(readdir(outside)).resolves.toEqual([]);
    } finally {
      await rm(outside, { recursive: true, force: true });
    }
  });

  it('reports non-Error throwables via String()', async () => {
    const t = io(cwd, '', () => {
      // A misbehaving stream that throws a plain string.
      throw 'stdout closed';
    });
    await expect(run(['--help'], t.io)).resolves.toBe(1);
    expect(t.err()).toBe('create-tupik: stdout closed\n');
  });
});

describe('bin entry (index.ts)', () => {
  it('runs the CLI with process.argv and sets process.exitCode', async () => {
    const written: string[] = [];
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => {
      written.push(String(chunk));
      return true;
    });
    const argv = process.argv;
    const previousExitCode = process.exitCode;
    process.argv = [argv[0] ?? 'node', 'create-tupik', '--version'];
    try {
      await import('../index.js');
      expect(process.exitCode).toBe(0);
      expect(written.join('')).toBe(VERSION + '\n');
    } finally {
      process.argv = argv;
      process.exitCode = previousExitCode;
    }
  });
});
