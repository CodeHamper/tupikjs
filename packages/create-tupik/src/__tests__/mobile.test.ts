import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';
import { PassThrough } from 'node:stream';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { run, TEMPLATE_CHOICES } from '../cli.js';
import { MOBILE_RANGE, MOBILE_TEMPLATE, mobileIdentifiers, renderMobile, UI_NATIVE_RANGE } from '../mobile-starter/index.js';
import { TEMPLATES, TUPIK_RANGE } from '../templates.js';

let cwd = '';
beforeEach(async () => { cwd = await mkdtemp(join(tmpdir(), 'create-tupik-mobile-')); });
afterEach(() => rm(cwd, { recursive: true, force: true }));

async function cli(argv: readonly string[], answers = '', userAgent = 'pnpm/10.34.9 npm/? node/v22.12.0 linux x64') {
  let out = '';
  let err = '';
  const input = new PassThrough();
  input.end(answers);
  const code = await run(argv, {
    cwd,
    input,
    stdout: { write: (chunk) => { out += chunk; return true; } },
    stderr: { write: (chunk) => { err += chunk; return true; } },
    env: { npm_config_user_agent: userAgent },
  });
  return { code, out, err };
}

async function readTree(root: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    files[path.slice(root.length + 1).replaceAll('\\', '/')] = await readFile(path, 'utf8');
  }
  return files;
}

const files = renderMobile('acme-shop');
const text = (path: string): string => {
  const contents = files[path];
  if (contents === undefined) throw new Error(`the template has no ${path}`);
  return contents;
};
const manifest = JSON.parse(text('package.json')) as { name: string; scripts: Record<string, string>; dependencies: Record<string, string>; devDependencies: Record<string, string> };

describe('--template mobile', () => {
  it('writes every file of the template to a new folder', async () => {
    const { code, out, err } = await cli(['acme-shop', '--template', 'mobile']);
    expect([code, err]).toEqual([0, '']);
    expect(out).toContain('Created mobile app in acme-shop');
    expect(out).toContain('\n  npm install\n  npm run api\n  npm run android');
    const written = await readTree(join(cwd, 'acme-shop'));
    expect(written).toEqual(files);
    expect(Object.keys(written)).toEqual(expect.arrayContaining([
      '.env.example', '.github/workflows/mobile.yml', '.gitignore', 'README.md', 'app.config.ts', 'babel.config.cjs', 'docs/release.md',
      'eas.json', 'index.ts', 'metro.config.cjs', 'package.json', 'scripts/write-credentials.mjs', 'src/App.tsx', 'src/api/app.ts',
      'src/links.ts', 'src/session.ts', 'src/updates.ts', 'test/api.test.ts', 'tsconfig.json',
    ]));
  });

  it('can be chosen in the prompt, next to the templates that existed', async () => {
    expect(TEMPLATE_CHOICES).toEqual([...TEMPLATES, 'pages', MOBILE_TEMPLATE]);
    const { code, out } = await cli([], 'shop\nmobile\n');
    expect(code).toBe(0);
    expect(out).toContain('Created mobile app in shop');
  });

  it.each([
    [['x', '--template', 'mobile', '--theme', 'blog'], /--template mobile conflicts/],
    [['x', '--template', 'mobile', '--example', 'minimal'], /--template mobile conflicts/],
    [['x', '--template', 'mobile', '--from', 'astro'], /--template mobile conflicts/],
  ])('refuses %j', async (argv, message) => {
    const { code, err } = await cli(argv);
    expect(code).toBe(1);
    expect(err).toMatch(message);
  });
});

describe('names', () => {
  it.each([
    ['acme-shop', { slug: 'acme-shop', scheme: 'acmeshop', appId: 'com.example.acmeshop' }],
    ['shop.v2_beta~1', { slug: 'shop-v2-beta-1', scheme: 'shopv2beta1', appId: 'com.example.shopv2beta1' }],
    ['3d', { slug: '3d', scheme: 'app3d', appId: 'com.example.app3d' }],
    ['@acme/shop', { slug: 'shop', scheme: 'shop', appId: 'com.example.shop' }],
    ['~', { slug: 'app', scheme: 'app', appId: 'com.example.app' }],
  ])('%s is valid as a slug, a URL scheme and an application id', (name, expected) => {
    expect(mobileIdentifiers(name)).toEqual(expected);
    expect(expected.scheme).toMatch(/^[a-z][a-z0-9]*$/);
  });

  it('leaves no placeholder behind', () => {
    for (const [path, contents] of Object.entries(files)) expect(contents, path).not.toContain('__TUPIK');
    expect(text('app.config.ts')).toContain("name: 'Acme Shop'");
    expect(text('app.config.ts')).toContain("scheme: 'acmeshop-dev'");
    expect(text('src/links.ts')).toContain("'acmeshop://', 'acmeshop-dev://', 'acmeshop-preview://'");
  });
});

describe('contents', () => {
  it('has JSON that parses and code without syntax errors', () => {
    for (const [path, contents] of Object.entries(files)) {
      if (path.endsWith('.json')) expect(() => JSON.parse(contents) as unknown, path).not.toThrow();
      if (!/\.(?:tsx?|mjs|cjs)$/.test(path)) continue;
      const { diagnostics } = ts.transpileModule(contents, { fileName: path, reportDiagnostics: true, compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
      expect(diagnostics?.map((entry) => ts.flattenDiagnosticMessageText(entry.messageText, '\n')), path).toEqual([]);
    }
  });

  it('declares every package it imports, and every relative import exists', () => {
    const declared = { ...manifest.dependencies, ...manifest.devDependencies };
    for (const [path, contents] of Object.entries(files)) {
      if (!/\.(?:tsx?|mjs)$/.test(path)) continue;
      for (const { fileName } of ts.preProcessFile(contents).importedFiles) {
        if (fileName.startsWith('node:')) continue;
        if (fileName.startsWith('.')) {
          const target = posix.join(posix.dirname(path), fileName);
          expect([`${target}.ts`, `${target}.tsx`].some((file) => file in files), `${path} -> ${fileName}`).toBe(true);
        } else {
          const name = fileName.split('/').slice(0, fileName.startsWith('@') ? 2 : 1).join('/');
          expect(declared, `${path} -> ${fileName}`).toHaveProperty([name]);
        }
      }
    }
  });

  it('declares the preset babel.config.cjs names, which npm 10 and pnpm do not hoist', () => {
    const [, preset = ''] = /presets: \['([^']+)'\]/.exec(text('babel.config.cjs')) ?? [];
    expect(manifest.devDependencies).toHaveProperty([preset]);
  });

  it('keeps the code of the API out of the app: only types cross', () => {
    for (const [path, contents] of Object.entries(files)) {
      if (!path.startsWith('src/') || path.startsWith('src/api/')) continue;
      for (const line of contents.split('\n').filter((entry) => /from '[^']*\/api\//.test(entry))) expect(line, path).toMatch(/^import type /);
    }
  });

  it('depends on the versions of this repository', async () => {
    const version = async (dir: string) => (JSON.parse(await readFile(new URL(`../../../${dir}/package.json`, import.meta.url), 'utf8')) as { version: string }).version;
    expect(MOBILE_RANGE).toBe(`^${await version('mobile')}`);
    expect(UI_NATIVE_RANGE).toBe(`^${await version('ui-native')}`);
    for (const [name, range] of Object.entries({ ...manifest.dependencies, ...manifest.devDependencies })) {
      if (!name.startsWith('@tupik/')) continue;
      expect(range, name).toBe(name === '@tupik/mobile' ? MOBILE_RANGE : name === '@tupik/ui-native' ? UI_NATIVE_RANGE : TUPIK_RANGE);
    }
  });

  it('leaves the updates off: no server, verifier nor installer', () => {
    expect(text('src/updates.ts')).toContain('createUpdates({');
    expect(text('src/updates.ts')).not.toMatch(/^\s*(?:current|transport|verifier|installer):/m);
    expect(text('.env.example')).toMatch(/^EXPO_PUBLIC_UPDATES_URL=$/m);
    // The checklist names everything the hook asks for.
    for (const part of ['EXPO_PUBLIC_UPDATES_URL', 'EXPO_PUBLIC_UPDATES_CHANNEL', 'current', 'transport', 'verifier', 'installer']) {
      expect(text('docs/release.md')).toMatch(new RegExp(`^- \\[ \\] .*\`${part}\``, 'm'));
    }
  });
});

describe('secrets', () => {
  const workflow = text('.github/workflows/mobile.yml');

  // A long literal assigned to a secret-like name. A dependency range such as `"@tupik/password": "^1.24.10"`
  // starts with `^` or `~` and a digit, so it is not read as one; a literal that merely contains them still is.
  const assigned = /(?:password|secret|token|api_?key)["']?\s*[:=]\s*["'](?![\^~]\d)[^"'$\s]{8,}["']/i;

  it('reads a long literal as a secret, a dependency range as none', () => {
    expect('"@tupik/password": "^1.24.10"').not.toMatch(assigned);
    expect('"@tupik/password": "~1.24.10"').not.toMatch(assigned);
    expect('"password": "hunter2hunter2"').toMatch(assigned);
    expect("apiKey = 'a1b2c3d4e5f6'").toMatch(assigned);
    expect('"password": "Ab^cdefgh12"').toMatch(assigned);
    expect('token = "abc~defghijk"').toMatch(assigned);
  });

  it('has none in the files', () => {
    for (const [path, contents] of Object.entries(files)) {
      expect(contents, path).not.toMatch(/-----BEGIN|gh[pousr]_[A-Za-z0-9]{20}|AKIA[0-9A-Z]{16}|AIza[\w-]{30}|eyJ[\w-]{20}/);
      expect(contents, path).not.toMatch(assigned);
    }
    for (const line of text('.env.example').split('\n')) if (!line.startsWith('#') && line !== '') expect(line).toMatch(/^EXPO_PUBLIC_\w+=$/);
  });

  it('takes the keys of a build from the secrets of the repository, and git ignores where they land', () => {
    const passed = [...workflow.matchAll(/^\s+(\w+): (.*)$/gm)].filter(([, name = '']) => /PASSWORD|BASE64|TOKEN|ALIAS/.test(name));
    expect(passed.length).toBeGreaterThan(7);
    for (const [, name, value] of passed) expect(value).toBe(`\${{ secrets.${name} }}`);
    for (const entry of ['.env', 'credentials', 'credentials.json', '*.keystore', '*.p12', '*.mobileprovision']) expect(text('.gitignore').split('\n')).toContain(entry);
    // Each secret and variable of the workflow is in the guide.
    for (const [, name = ''] of workflow.matchAll(/(?:secrets|vars)\.(\w+)/g)) expect(text('docs/release.md')).toContain(name);
  });

  it('writes credentials.json readable by its owner only', async () => {
    const script = join(cwd, 'write.mjs');
    await cli(['app', '--template', 'mobile']);
    const env = {
      PATH: process.env['PATH'], ANDROID_KEYSTORE_BASE64: 'aGk=', ANDROID_KEYSTORE_PASSWORD: 'a"b$c', ANDROID_KEY_ALIAS: 'upload', ANDROID_KEY_PASSWORD: 'd',
      IOS_CERTIFICATE_BASE64: 'aGk=', IOS_CERTIFICATE_PASSWORD: 'e', IOS_PROVISIONING_PROFILE_BASE64: 'aGk=',
    };
    const write = (platform: string, values: NodeJS.ProcessEnv = env) =>
      execFileSync(process.execPath, ['scripts/write-credentials.mjs', platform], { cwd: join(dirname(script), 'app'), env: values, stdio: 'pipe' });
    write('android');
    const read = async () => JSON.parse(await readFile(join(cwd, 'app/credentials.json'), 'utf8')) as unknown;
    expect(await read()).toEqual({ android: { keystore: { keystorePath: 'credentials/release.keystore', keystorePassword: 'a"b$c', keyAlias: 'upload', keyPassword: 'd' } } });
    expect(await readFile(join(cwd, 'app/credentials/release.keystore'), 'utf8')).toBe('hi');
    write('ios');
    expect(await read()).toEqual({ ios: { provisioningProfilePath: 'credentials/profile.mobileprovision', distributionCertificate: { path: 'credentials/certificate.p12', password: 'e' } } });
    expect(() => write('android', { PATH: env.PATH })).toThrow(/ANDROID_KEYSTORE_BASE64 is not set/);
    expect(() => write('web')).toThrow(/usage/);
  });
});

describe('workflow', () => {
  const workflow = text('.github/workflows/mobile.yml');
  const job = (name: string): string => new RegExp(`^ {2}${name}:\\n((?: {4}.*\\n|\\n| {2}#.*\\n)+)`, 'm').exec(workflow)?.[1] ?? '';

  it('pins every action by commit, as the workflows of this repository, and gives the token read access', async () => {
    const uses = workflow.split('\n').filter((line) => /^\s*(?:- )?uses:/.test(line));
    expect(uses.length).toBeGreaterThan(5);
    for (const line of uses) expect(line).toMatch(/uses: [\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
    expect(workflow).toMatch(/^permissions:\n {2}contents: read\n\n/m);
    // The same pins as our own CI, for the actions both use.
    const ci = await readFile(fileURLToPath(new URL('../../../../.github/workflows/ci.yml', import.meta.url)), 'utf8');
    for (const line of uses.filter((entry) => !entry.includes('setup-java'))) expect(ci).toContain(line.trim().replace(/^- /, ''));
  });

  it('builds on the runner, on request, and never sends the result to a store', () => {
    for (const [name, runner] of [['android', 'ubuntu-latest'], ['ios', 'macos-latest']] as const) {
      expect(job(name)).toContain(`runs-on: ${runner}`);
      expect(job(name)).toContain("if: github.event_name == 'workflow_dispatch'");
      expect(job(name)).toContain('build --local --non-interactive');
      expect(job(name)).toContain('environment: mobile-release');
      expect(job(name)).toMatch(/if: always\(\)\n\s+run: rm -rf credentials credentials\.json/);
    }
    expect(job('check')).not.toContain('secrets.');
    expect(workflow).not.toMatch(/auto-submit|eas submit|fastlane|pull_request_target/);
    // Text of an event inside a shell line is code: it only comes in through the environment.
    for (const line of workflow.split('\n').filter((entry) => /^\s*(?:- )?run:/.test(entry))) expect(line).not.toContain('${{');
  });

  /** What each package manager needs in a workflow: a clean install from the lock file it writes. */
  const CLEAN_INSTALL: Record<string, { run: string; lock: string }> = {
    npm: { run: 'npm ci', lock: 'package-lock.json' },
    pnpm: { run: 'pnpm install --frozen-lockfile', lock: 'pnpm-lock.yaml' },
    yarn: { run: 'yarn install --immutable', lock: 'yarn.lock' },
    bun: { run: 'bun ci', lock: 'bun.lock' },
  };

  it.each(['npm/10.9.2', 'pnpm/10.34.9', 'yarn/1.22.22', 'bun/1.4.5', ''])('installs with the manager the CLI and the README name, run through "%s"', async (userAgent) => {
    const { out } = await cli(['app', '--template', 'mobile'], '', userAgent);
    const [, manager = ''] = /^ {2}(\w+) install$/m.exec(out) ?? [];
    const expected = CLEAN_INSTALL[manager];
    if (expected === undefined) throw new Error(`no install command in: ${out}`);
    // Every command of the message is of the same manager.
    expect([...out.matchAll(/^ {2}(\w+) (?:install|run)\b/gm)].map((match) => match[1])).toEqual([manager, manager, manager]);
    expect(text('README.md')).toMatch(new RegExp(`^${manager} install .*${expected.lock.replace('.', '\\.')}`, 'm'));
    expect(text('docs/release.md')).toContain(`commit \`${expected.lock}\``);
    for (const name of ['check', 'android', 'ios']) {
      const steps = job(name).split('\n').map((line) => line.trim());
      expect(steps.filter((line) => line.startsWith('cache:')), name).toEqual([`cache: ${manager}`]);
      expect(steps.filter((line) => /^- run: (?:npm (?:ci|install)|(?:pnpm|yarn|bun) (?:ci|install))\b/.test(line)), name).toEqual([`- run: ${expected.run}`]);
    }
  });

  it('has a build profile for each choice, signed with local credentials', () => {
    const eas = JSON.parse(text('eas.json')) as { build: Record<string, { credentialsSource: string; env: { APP_VARIANT: string } }> };
    expect(Object.keys(eas.build)).toEqual(['development', 'preview', 'production']);
    for (const [name, profile] of Object.entries(eas.build)) {
      expect(profile.credentialsSource).toBe('local');
      expect(profile.env.APP_VARIANT).toBe(name);
      expect(text('app.config.ts')).toContain(`  ${name}: {`);
    }
    expect(workflow).toContain('options: [production, preview]');
  });
});
