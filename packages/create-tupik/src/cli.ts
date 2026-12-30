import { lstat, mkdir, readdir, writeFile } from 'node:fs/promises';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { EXAMPLES, isExample, isTemplate, renderExample, renderTemplate, TEMPLATES } from './templates.js';
import type { ExampleName, FileMap, TemplateName } from './templates.js';
import { DEFAULT_PAGES_THEME, isPagesTheme, PAGES_TEMPLATE, PAGES_THEMES, renderPages } from './pages-starter/index.js';
import type { PagesTheme } from './pages-starter/index.js';
import { isMigrationSource, MIGRATION_FILE, MIGRATION_SOURCES, MIGRATION_THEME, renderMigration } from './migrate/index.js';
import type { MigrationSource } from './migrate/index.js';
import { MOBILE_TEMPLATE, renderMobile } from './mobile-starter/index.js';

export { EXAMPLES, TEMPLATES } from './templates.js';
export type { ExampleName, TemplateName } from './templates.js';
export { PAGES_TEMPLATE, PAGES_THEMES } from './pages-starter/index.js';
export type { PagesTheme } from './pages-starter/index.js';
export { MOBILE_TEMPLATE } from './mobile-starter/index.js';

/** Every `--template` value: the three runtime templates, the Pages starter and the mobile app. */
export const TEMPLATE_CHOICES = [...TEMPLATES, PAGES_TEMPLATE, MOBILE_TEMPLATE] as const;

export type TemplateChoice = (typeof TEMPLATE_CHOICES)[number];

/** Keep in sync with package.json (asserted by the test suite). */
export const VERSION = '1.24.12';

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
  /** The environment of the caller; `npm_config_user_agent` names the package manager that started the CLI. */
  readonly env?: Readonly<Record<string, string | undefined>>;
}

export interface CliOptions {
  dir?: string;
  template?: string;
  example?: string;
  theme?: string;
  from?: string;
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
  -t, --template <name>  ${TEMPLATE_CHOICES.join(' | ')} (pages: Preact SSR + islands on Tupik UI, a preview;
                         mobile: an Expo app with a Tupik backend)
  --theme <name>         pages theme: ${PAGES_THEMES.join(' | ')} (default ${DEFAULT_PAGES_THEME}; implies --template pages)
  --example <name>       complete example app: ${EXAMPLES.join(' | ')} (implies the Node.js
                         runtime; orthogonal to --template, which may only be node or omitted)
  --from <name>          migration scaffold: ${MIGRATION_SOURCES.join(' | ')} (the pages starter plus
                         MIGRATION.md, a playbook with TODO items; default theme ${MIGRATION_THEME}; no source file is read
                         or converted)
  -f, --force            write into a non-empty directory
  -h, --help             show this help
  -v, --version          print the version

Missing directory, template (and theme, for pages) are asked interactively. With --example, only the directory is asked.

Examples:
  pnpm create tupik my-api --template node
  npx create-tupik edge-api -t workers
  npx create-tupik chat --example realtime
  npx create-tupik site --template pages --theme blog
  npx create-tupik site --from astro
  npx create-tupik my-app --template mobile
`;

/** A project is migrated from one source. A second `--from` is refused: taking the last one would hide the first. */
function setFrom(options: CliOptions, value: string): void {
  if (options.from !== undefined) throw new CliError('Option --from takes one source, but it was given twice: ' + options.from + ', ' + value);
  options.from = value;
}

export function parseArgs(argv: readonly string[]): CliOptions {
  const options: CliOptions = { force: false, help: false, version: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    // `npm create` removes the `--` before the flags; pnpm and bun pass it on.
    if (arg === undefined || arg === '--') continue;
    if (arg === '-h' || arg === '--help') options.help = true;
    else if (arg === '-v' || arg === '--version') options.version = true;
    else if (arg === '-f' || arg === '--force') options.force = true;
    else if (arg === '-t' || arg === '--template') {
      const value = argv[++i];
      if (value === undefined || value.startsWith('-')) throw new CliError('Option ' + arg + ' requires a value');
      options.template = value;
    } else if (arg.startsWith('--template=')) options.template = arg.slice('--template='.length);
    else if (arg === '--example') {
      const value = argv[++i];
      if (value === undefined || value.startsWith('-')) throw new CliError('Option ' + arg + ' requires a value');
      options.example = value;
    } else if (arg.startsWith('--example=')) options.example = arg.slice('--example='.length);
    else if (arg === '--theme') {
      const value = argv[++i];
      if (value === undefined || value.startsWith('-')) throw new CliError('Option ' + arg + ' requires a value');
      options.theme = value;
    } else if (arg.startsWith('--theme=')) options.theme = arg.slice('--theme='.length);
    else if (arg === '--from') {
      const value = argv[++i];
      if (value === undefined || value.startsWith('-')) throw new CliError('Option ' + arg + ' requires a value');
      setFrom(options, value);
    } else if (arg.startsWith('--from=')) setFrom(options, arg.slice('--from='.length));
    else if (arg.startsWith('-')) throw new CliError('Unknown option: ' + arg);
    else if (options.dir === undefined) options.dir = arg;
    else throw new CliError('Unexpected argument: ' + arg);
  }
  return options;
}

/** npm's limit for a package name. */
const NPM_NAME_MAX = 214;

/** npm package name derived from the target directory basename, within npm's 214-character limit. */
export function toPackageName(dir: string): string {
  const slug = basename(resolve(dir))
    .toLowerCase()
    .replace(/[^a-z0-9._~-]+/g, '-')
    .replace(/^[._-]+|-+$/g, '')
    .slice(0, NPM_NAME_MAX)
    .replace(/-+$/, '');
  return slug === '' ? DEFAULT_NAME : slug;
}

function assertTemplate(value: string): TemplateChoice {
  if (value !== PAGES_TEMPLATE && value !== MOBILE_TEMPLATE && !isTemplate(value)) {
    throw new CliError('Invalid template "' + value + '". Use one of: ' + TEMPLATE_CHOICES.join(', '));
  }
  return value;
}

function assertTheme(value: string): PagesTheme {
  if (!isPagesTheme(value)) {
    throw new CliError('Invalid theme "' + value + '". Use one of: ' + PAGES_THEMES.join(', '));
  }
  return value;
}

function assertFrom(value: string): MigrationSource {
  if (!isMigrationSource(value)) {
    throw new CliError('Invalid --from "' + value + '". Use one of: ' + MIGRATION_SOURCES.join(', '));
  }
  return value;
}

/** `--from` scaffolds the Pages starter: it implies `--template pages` and conflicts with any other template or `--example`. */
function resolveFrom(options: CliOptions): MigrationSource | undefined {
  if (options.from === undefined) return undefined;
  const source = assertFrom(options.from);
  if (options.example !== undefined) throw new CliError('--from ' + source + ' scaffolds the pages template; --example conflicts');
  if (options.template !== undefined && options.template !== PAGES_TEMPLATE) {
    throw new CliError('--from ' + source + ' scaffolds the pages template; --template ' + options.template + ' conflicts');
  }
  return source;
}

/** `--theme` belongs to the Pages starter: it implies `--template pages` and conflicts with any other template or `--example`. */
function resolveTemplate(options: CliOptions): string | undefined {
  if (options.from !== undefined && options.theme === undefined) return PAGES_TEMPLATE;
  if (options.theme === undefined) return options.template;
  assertTheme(options.theme);
  if (options.example !== undefined) throw new CliError('--theme applies to --template pages; --example conflicts');
  if (options.template !== undefined && options.template !== PAGES_TEMPLATE) {
    throw new CliError('--theme applies to --template pages; --template ' + options.template + ' conflicts');
  }
  return PAGES_TEMPLATE;
}

function assertExample(value: string): ExampleName {
  if (!isExample(value)) {
    throw new CliError('Invalid example "' + value + '". Use one of: ' + EXAMPLES.join(', '));
  }
  return value;
}

/** `--example` is orthogonal to `--template` but implies Node.js: a non-Node template conflicts. */
function assertExampleFitsTemplate(example: ExampleName, template: string | undefined): void {
  assertExample(example);
  if (template !== undefined && template !== 'node') {
    throw new CliError('--example ' + example + ' runs on Node.js; --template ' + template + ' conflicts (omit --template or use node)');
  }
  if (template !== undefined) assertTemplate(template);
}

interface Prompted {
  dir: string;
  template: TemplateChoice;
  example?: ExampleName;
  theme?: PagesTheme;
}

/** Ask for whatever is missing (the theme only for the pages template). Lines are read through one buffered iterator so piped input is not lost. */
async function prompt(options: CliOptions, io: CliIO, templateFlag: string | undefined): Promise<Prompted> {
  const example = options.example === undefined ? undefined : assertExample(options.example);
  // A migration scaffold has a theme of its own, so it never asks for one.
  const theme = options.theme === undefined ? (options.from === undefined ? undefined : MIGRATION_THEME) : assertTheme(options.theme);
  const pagesNeedsTheme = templateFlag === PAGES_TEMPLATE && theme === undefined;
  if (options.dir !== undefined && !pagesNeedsTheme && (example !== undefined || templateFlag !== undefined)) {
    if (example !== undefined) assertExampleFitsTemplate(example, templateFlag);
    if (example !== undefined) return { dir: options.dir, template: 'node', example };
    const template = assertTemplate(templateFlag as string);
    return { dir: options.dir, template, ...(theme !== undefined ? { theme } : {}) };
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
    if (example !== undefined) {
      assertExampleFitsTemplate(example, templateFlag);
      return { dir, template: 'node', example };
    }
    const template = assertTemplate(
      templateFlag ?? ((await ask('Template [' + TEMPLATE_CHOICES.join('/') + '] (' + DEFAULT_TEMPLATE + '): ')) || DEFAULT_TEMPLATE),
    );
    if (template !== PAGES_TEMPLATE) return { dir, template };
    const chosen = theme ?? assertTheme((await ask('Theme [' + PAGES_THEMES.join('/') + '] (' + DEFAULT_PAGES_THEME + '): ')) || DEFAULT_PAGES_THEME);
    return { dir, template, theme: chosen };
  } finally {
    rl.close();
  }
}

/**
 * Refuses a path that goes through a symbolic link below `root`: `--force` writes into the folder the user chose, and a
 * link inside it would send the file elsewhere. The root itself is the user's choice and is not checked.
 */
async function assertNoLink(root: string, path: string): Promise<void> {
  let current = root;
  for (const part of relative(root, path).split(sep)) {
    current = join(current, part);
    if ((await lstat(current).catch(() => undefined))?.isSymbolicLink() === true) {
      throw new CliError(`"${relative(root, current)}" is a symbolic link; create-tupik does not write through it`);
    }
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

/**
 * The files of a scaffold, in memory. `prompt` already resolves a theme for the pages template, so the
 * defaults here only fire for a direct caller that leaves `theme` out, and they stay unit-testable.
 */
export function scaffoldFiles(
  example: ExampleName | undefined,
  template: TemplateChoice,
  from: MigrationSource | undefined,
  theme: PagesTheme | undefined,
  name: string,
): FileMap {
  return example !== undefined
    ? renderExample(example, name)
    : template === PAGES_TEMPLATE
      ? from !== undefined
        ? renderMigration(from, theme ?? MIGRATION_THEME, name)
        : renderPages(theme ?? DEFAULT_PAGES_THEME, name)
      : template === MOBILE_TEMPLATE
        ? renderMobile(name)
        : renderTemplate(template, name);
}

export type PackageManager = 'npm' | 'pnpm' | 'yarn' | 'bun';

const PACKAGE_MANAGERS: readonly PackageManager[] = ['npm', 'pnpm', 'yarn', 'bun'];

/**
 * The package manager that started the CLI, from the name at the start of `npm_config_user_agent`
 * (`pnpm/10.34.9 npm/? node/v22.12.0 linux x64`). npm when the agent is missing or not one of the four.
 */
export function detectPackageManager(userAgent: string | undefined): PackageManager {
  const name = /^([a-z]+)\//.exec((userAgent ?? '').trim())?.[1];
  return PACKAGE_MANAGERS.find((manager) => manager === name) ?? 'npm';
}

/** The line the CLI prints after writing a scaffold, with the next steps for its template. `packageManager` names the commands. */
export function createdMessage(
  example: ExampleName | undefined,
  template: TemplateChoice,
  from: MigrationSource | undefined,
  theme: PagesTheme | undefined,
  shown: string,
  packageManager: PackageManager = 'npm',
): string {
  // The workflow of the mobile template installs from package-lock.json, so its project uses npm whatever started the CLI.
  const manager = template === MOBILE_TEMPLATE ? 'npm' : packageManager;
  return (
    'Created ' +
    (example !== undefined
      ? example + ' example'
      : template === PAGES_TEMPLATE
        ? 'pages app (' + (theme ?? (from !== undefined ? MIGRATION_THEME : DEFAULT_PAGES_THEME)) + ' theme)'
        : template + ' app') +
    (from !== undefined ? ' for a migration from ' + from : '') +
    ' in ' +
    shown +
    '\n\nNext steps:\n  cd ' +
    shown +
    '\n  ' +
    // The bun template runs `src/index.ts` with Bun, so it keeps its bun commands whatever started the CLI.
    (template === 'bun' ? 'bun install\n  bun run src/index.ts' : manager + ' install\n  ' + manager + ' run ' + (template === MOBILE_TEMPLATE ? 'api' : 'dev')) +
    (template === MOBILE_TEMPLATE ? '\n  ' + manager + ' run android   (or ios, in another terminal)' : '') +
    '\n' +
    (from !== undefined ? '  open ' + MIGRATION_FILE + ' and follow the TODO(migration) items\n' : '')
  );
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
    const from = resolveFrom(options);
    const templateFlag = resolveTemplate(options);
    if (templateFlag !== undefined) assertTemplate(templateFlag);
    if (options.example !== undefined) assertExampleFitsTemplate(assertExample(options.example), templateFlag);

    const { dir, template, example, theme } = await prompt(options, io, templateFlag);
    const target = resolve(io.cwd, dir);
    if (!options.force && !(await isEmptyDir(target))) {
      throw new CliError('Directory "' + dir + '" is not empty. Use --force to write into it.');
    }

    const name = toPackageName(target);
    const files = scaffoldFiles(example, template, from, theme, name);
    // Every path is checked before the first write, so a refused folder is left as it was.
    for (const file of Object.keys(files)) await assertNoLink(target, join(target, file));
    for (const [file, contents] of Object.entries(files)) {
      const path = join(target, file);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, contents);
    }

    const shown = relative(io.cwd, target) || '.';
    io.stdout.write(createdMessage(example, template, from, theme, shown, detectPackageManager(io.env?.npm_config_user_agent)));
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    io.stderr.write('create-tupik: ' + message + '\n');
    return 1;
  }
}
