import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { isTemplate, renderTemplate, TEMPLATES } from './templates.js';
import type { TemplateName } from './templates.js';

export { TEMPLATES } from './templates.js';
export type { TemplateName } from './templates.js';

/** Keep in sync with package.json (asserted by the test suite). */
export const VERSION = '1.3.0';

const DEFAULT_NAME = 'tupik-app';
const DEFAULT_TEMPLATE: TemplateName = 'node';

interface Writable {
  write(chunk: string): boolean;
}

export interface CliIO {
  readonly cwd: string;
  readonly input: NodeJS.ReadableStream;
  readonly stdout: Writable;
  readonly stderr: Writable;
}

export interface CliOptions {
  dir?: string;
  template?: string;
  force: boolean;
  help: boolean;
  version: boolean;
}

export class CliError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CliError';
  }
}

export const HELP = `Usage: create-tupik [directory] [options]

Scaffold a new Tupik app.

Options:
  -t, --template <name>  ${TEMPLATES.join(' | ')}
  -f, --force            write into a non-empty directory
  -h, --help             show this help
  -v, --version          print the version

Missing directory or template are asked interactively.

Examples:
  pnpm create tupik my-api --template node
  npx create-tupik edge-api -t workers
`;

export function parseArgs(argv: readonly string[]): CliOptions {
  const options: CliOptions = { force: false, help: false, version: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === undefined) continue;
    if (arg === '-h' || arg === '--help') options.help = true;
    else if (arg === '-v' || arg === '--version') options.version = true;
    else if (arg === '-f' || arg === '--force') options.force = true;
    else if (arg === '-t' || arg === '--template') {
      const value = argv[++i];
      if (value === undefined || value.startsWith('-')) throw new CliError('Option ' + arg + ' requires a value');
      options.template = value;
    } else if (arg.startsWith('--template=')) options.template = arg.slice('--template='.length);
    else if (arg.startsWith('-')) throw new CliError('Unknown option: ' + arg);
    else if (options.dir === undefined) options.dir = arg;
    else throw new CliError('Unexpected argument: ' + arg);
  }
  return options;
}

/** npm package name derived from the target directory basename. */
export function toPackageName(dir: string): string {
  const slug = basename(resolve(dir))
    .toLowerCase()
    .replace(/[^a-z0-9._~-]+/g, '-')
    .replace(/^[._-]+|-+$/g, '');
  return slug === '' ? DEFAULT_NAME : slug;
}

function assertTemplate(value: string): TemplateName {
  if (!isTemplate(value)) {
    throw new CliError('Invalid template "' + value + '". Use one of: ' + TEMPLATES.join(', '));
  }
  return value;
}

/** Ask for whatever is missing. Lines are read through one buffered iterator so piped input is not lost. */
async function prompt(options: CliOptions, io: CliIO): Promise<{ dir: string; template: TemplateName }> {
  if (options.dir !== undefined && options.template !== undefined) {
    return { dir: options.dir, template: assertTemplate(options.template) };
  }
  const rl = createInterface({ input: io.input, terminal: false });
  const lines = rl[Symbol.asyncIterator]();
  const ask = async (question: string): Promise<string> => {
    io.stdout.write(question);
    const next = await lines.next();
    return next.done === true ? '' : String(next.value).trim();
  };
  try {
    const dir = options.dir ?? ((await ask('Project name (' + DEFAULT_NAME + '): ')) || DEFAULT_NAME);
    const template =
      options.template ??
      ((await ask('Template [' + TEMPLATES.join('/') + '] (' + DEFAULT_TEMPLATE + '): ')) || DEFAULT_TEMPLATE);
    return { dir, template: assertTemplate(template) };
  } finally {
    rl.close();
  }
}

async function isEmptyDir(path: string): Promise<boolean> {
  try {
    return (await readdir(path)).length === 0;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return true;
    throw error;
  }
}

/** Run the CLI and return the process exit code. Never calls `process.exit`. */
export async function run(argv: readonly string[], io: CliIO): Promise<number> {
  try {
    const options = parseArgs(argv);
    if (options.help) {
      io.stdout.write(HELP);
      return 0;
    }
    if (options.version) {
      io.stdout.write(VERSION + '\n');
      return 0;
    }
    if (options.template !== undefined) assertTemplate(options.template);

    const { dir, template } = await prompt(options, io);
    const target = resolve(io.cwd, dir);
    if (!options.force && !(await isEmptyDir(target))) {
      throw new CliError('Directory "' + dir + '" is not empty. Use --force to write into it.');
    }

    const files = renderTemplate(template, toPackageName(target));
    for (const [file, contents] of Object.entries(files)) {
      const path = join(target, file);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, contents);
    }

    const shown = relative(io.cwd, target) || '.';
    io.stdout.write(
      'Created ' + template + ' app in ' + shown + '\n\nNext steps:\n  cd ' + shown + '\n  ' +
        (template === 'bun' ? 'bun install\n  bun run src/index.ts' : 'npm install\n  npm run dev') + '\n',
    );
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    io.stderr.write('create-tupik: ' + message + '\n');
    return 1;
  }
}
