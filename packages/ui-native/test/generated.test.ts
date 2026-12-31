// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { beforeAll, describe, expect, it } from 'vitest';
import { staleFiles } from '../scripts/generate.mjs';
import { buildManifest, cell } from '../scripts/manifest.mjs';
import type { Manifest } from '../scripts/manifest.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (file: string): string => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

/** What the app has around each example. A name used by an example and not listed here fails the test. */
const AROUND: Readonly<Record<string, string>> = {
  Button: 'declare const saving: boolean; declare function save(): void;',
  Input: 'declare const email: string; declare function setEmail(text: string): void; declare const errors: { email?: string };',
  Field: 'declare const colour: { name: string; value: string }; declare function pickColour(): void;',
  DateField: 'declare const day: string | null; declare function setDay(day: string | null): void;',
  Alert: 'declare function reload(): void;',
  Sheet: 'declare const open: boolean; declare function close(): void;',
  Tabs: "declare const periods: { value: 'day' | 'week'; label: string }[]; declare const period: 'day' | 'week'; declare function setPeriod(value: 'day' | 'week'): void;",
  ToastProvider: 'declare function undo(): void;',
  CommandPalette: "declare const open: boolean; declare function close(): void; declare const items: import('@tupik/ui-native').CommandItem[]; declare function go(): void;",
  Screen: 'declare const loading: boolean; declare function reload(): void;',
  ListItem: 'declare function open(): void;',
  Avatar: 'declare const photo: string;',
  Checkbox: 'declare const card: boolean; declare function setCard(on: boolean): void;',
  Switch: 'declare const on: boolean; declare function setOn(on: boolean): void;',
  Select: 'declare const times: { value: string; label: string }[]; declare const time: string | null; declare function setTime(value: string): void;',
  Stepper: 'declare const quantity: number; declare function setQuantity(value: number): void;',
  ProgressBar: 'declare const sent: number; declare const total: number;',
  EmptyState: 'declare function order(): void;',
};

/** Each example as a file of an app: its own imports, then the names the package exports that it uses and does not import. */
function exampleFiles(manifest: Manifest): Map<string, string> {
  const exported = new Set([...manifest.components.map((component) => component.name), 'useToast']);
  return new Map(
    manifest.components.map(({ name, example }) => {
      const imports = example.split('\n').filter((line) => line.startsWith('import '));
      const imported = new Set(imports.flatMap((line) => [...line.matchAll(/\w+/g)].map((match) => match[0])));
      const used = [...new Set([...example.matchAll(/<([A-Z]\w*)|\b(use[A-Z]\w*)/g)].map((match) => match[1] ?? match[2] ?? ''))];
      const own = used.filter((id) => exported.has(id) && !imported.has(id));
      const body = example.split('\n').filter((line) => !line.startsWith('import ')).join('\n').trim();
      const code = [
        ...imports,
        own.length === 0 ? '' : `import { ${own.join(', ')} } from '@tupik/ui-native';`,
        AROUND[name] ?? '',
        `export function Example() {\n${body.startsWith('<') ? `return (${body});` : body}\n}`,
      ].join('\n');
      return [`${root}__examples__/${name}.tsx`, code];
    }),
  );
}

function compile(files: ReadonlyMap<string, string>): string[] {
  const options: ts.CompilerOptions = {
    strict: true,
    noUncheckedIndexedAccess: true,
    exactOptionalPropertyTypes: true,
    noEmit: true,
    skipLibCheck: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    types: [],
    paths: { react: [`${root}node_modules/@types/react/index.d.ts`], '@tupik/ui-native': [`${root}src/index.ts`] },
  };
  const host = ts.createCompilerHost(options);
  const { fileExists, readFile, getSourceFile, directoryExists } = host;
  host.fileExists = (file) => files.has(file) || fileExists(file);
  host.readFile = (file) => files.get(file) ?? readFile(file);
  host.directoryExists = (folder) => folder === `${root}__examples__` || (directoryExists?.(folder) ?? true);
  host.getSourceFile = (file, target, ...rest) => {
    const text = files.get(file);
    return text === undefined ? getSourceFile(file, target, ...rest) : ts.createSourceFile(file, text, target, true);
  };
  const program = ts.createProgram([...files.keys()], options, host);
  return [...files.keys()].flatMap((file) =>
    ts.getPreEmitDiagnostics(program, program.getSourceFile(file)).map(
      (problem) => `${file.slice(root.length)}: ${ts.flattenDiagnosticMessageText(problem.messageText, '\n')}`,
    ),
  );
}

describe('generated files', () => {
  // The program of the type checker takes a few seconds on a cold machine.
  it('src/generated/tokens.ts and the props of the README are up to date', async () => {
    expect(await staleFiles(), 'run `pnpm --filter @tupik/ui-native generate`').toEqual([]);
  }, 60_000);
});

describe('manifest', () => {
  let manifest: Manifest;
  beforeAll(async () => {
    manifest = await buildManifest();
  }, 60_000);

  it('describes every component with props, contract and an example that uses it', () => {
    expect(manifest.components.length).toBeGreaterThanOrEqual(12);
    for (const component of manifest.components) {
      for (const text of [component.summary, component.use, component.avoid]) expect(text.length).toBeGreaterThan(20);
      expect(component.accessibility.length).toBeGreaterThan(0);
      expect(component.props.length).toBeGreaterThan(0);
      expect(component.example).toMatch(component.name === 'ToastProvider' ? /useToast/ : new RegExp(`<${component.name}\\b`));
    }
  });

  it('writes only props that exist in the examples', () => {
    for (const component of manifest.components) {
      if (component.name === 'ToastProvider') continue;
      const tag = component.example.slice(component.example.indexOf(`<${component.name}`));
      const required = component.props.filter((prop) => prop.required && prop.name !== 'children');
      for (const prop of required) expect(tag, `${component.name}.${prop.name}`).toMatch(new RegExp(`\\s${prop.name}[=\\s]`));
    }
  });

  it('compiles every example in strict TypeScript', () => {
    expect(compile(exampleFiles(manifest))).toEqual([]);
  }, 60_000);

  it('reads types, defaults and accepted values from the source', () => {
    const button = manifest.components.find((component) => component.name === 'Button');
    expect(button?.props.find((prop) => prop.name === 'variant')).toEqual({
      name: 'variant',
      type: 'ButtonVariant',
      required: false,
      default: "'outline'",
      description: expect.stringContaining('primary') as string,
    });
    expect(manifest.values['ButtonVariant']).toEqual(['outline', 'primary', 'secondary', 'ghost', 'danger']);
    expect(manifest.components.find((component) => component.name === 'Input')?.inherits).toBe('TextInputProps');
  });

  it('names classes of @tupik/ui that exist', () => {
    const css = execFileSync('git', ['ls-files', '../ui/src/components/*.css'], { cwd: root, encoding: 'utf8' })
      .trim()
      .split('\n')
      .map((file) => read(file))
      .join('\n');
    for (const component of manifest.components) {
      if (component.name === 'Text') continue; // the type classes live in @tupik/ui-blocks
      for (const name of (component.web ?? '').split(' ').filter(Boolean)) expect(css, `.${name}`).toMatch(new RegExp(`\\.${name}\\b`));
    }
  });
});

describe('package', () => {
  const pkg = JSON.parse(read('package.json')) as Record<string, unknown>;

  it('has no runtime dependency: React and React Native are peers, and the one of the icons is optional', () => {
    expect(pkg['dependencies']).toBeUndefined();
    expect(Object.keys(pkg['peerDependencies'] as object).sort()).toEqual(['react', 'react-native', 'react-native-svg']);
    expect(pkg['peerDependenciesMeta']).toEqual({ 'react-native-svg': { optional: true } });
  });

  it('only src/icons.tsx, a subpath, imports react-native-svg and the drawings', () => {
    const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', 'src'], { cwd: root, encoding: 'utf8' }).trim().split('\n');
    const importers = files.filter((file) => existsSync(new URL(`../${file}`, import.meta.url)) && /from '(react-native-svg|.*icon-paths\.js)'/.test(read(file)));
    expect(importers).toEqual(['src/icons.tsx']);
  });

  it('writes no colour in the components: they all come from the theme', () => {
    const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', 'src/components'], { cwd: root, encoding: 'utf8' }).trim().split('\n');
    for (const file of files) if (existsSync(new URL(`../${file}`, import.meta.url))) expect(read(file), file).not.toMatch(/['"`]#[\da-f]{3,8}['"`]|rgba?\(|hsla?\(/i);
  });

  it('AGENTS.md mentions every component', async () => {
    const { components } = await import('../specs/components.mjs');
    const agents = read('AGENTS.md');
    for (const { name } of components) expect(agents, name).toContain(`\`${name}\``);
  });
});

describe('cell (text of a props table cell)', () => {
  // The previous form plus the backslash, for texts without one (where both agree): the README must stay byte-identical.
  // Texts with a backslash have their own explicit cases below.
  const previous = (text: string): string => text.replace(/[\\|]/g, '\\$&');

  it('matches the previous escaping on every prop of the manifest and on edge cases', async () => {
    const manifest = await buildManifest();
    const props = manifest.components.flatMap((component) => component.props);
    const propTexts = props.flatMap((prop) => [prop.type, prop.default ?? '', prop.description]);
    // No prop text has a backslash today; one that gains it needs an explicit case below.
    expect(propTexts.filter((text) => text.includes('\\'))).toEqual([]);
    const texts = [...propTexts, '', '|', "'a' | 'b'", '`code` | <b>tag</b> "quote"', 'line\nbreak', 'ação → ✓ | 🚀'];
    for (const text of texts) expect(cell(text), text).toBe(previous(text));
  });

  it('leaves a backslash that is not before a pipe as it is', () => {
    expect(cell('a\\b')).toBe('a\\b');
    expect(cell('trailing\\')).toBe('trailing\\');
    expect(cell('\\\\')).toBe('\\\\');
    expect(cell('`C:\\dir` | x')).toBe('`C:\\dir` \\| x');
  });

  it('keeps a pipe escaped after backslashes, so it never breaks the row', () => {
    expect(cell('a\\|b')).toBe('a\\\\\\|b');
    expect(cell('a\\\\|b')).toBe('a\\\\\\\\\\|b');
    expect(cell('\\|')).toBe('\\\\\\|');
  });
});
