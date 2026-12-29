import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TUPIK_RANGE } from '../templates.js';
import type { FileMap } from '../templates.js';

export const PAGES_TEMPLATE = 'pages';

export const PAGES_THEMES = ['landing', 'blog', 'docs', 'dashboard'] as const;

export type PagesTheme = (typeof PAGES_THEMES)[number];

export const DEFAULT_PAGES_THEME: PagesTheme = 'landing';

/**
 * Ranges of the Pages and UI packages: each one is its current workspace version (a test pins them). `@tupik/pages`
 * moves on its own; `@tupik/ui` and `@tupik/ui-blocks` share the UI lockstep version. The release script
 * (`.github/scripts/version-packages.mjs`) rewrites both when a version pull request bumps them.
 */
export const PAGES_RANGE = '^0.18.2';
export const UI_RANGE = '^0.12.0';
/** The MDX compiler plugin of the `docs` theme. */
export const MDX_RANGE = '^3.1.1';

export function isPagesTheme(value: string): value is PagesTheme {
  return (PAGES_THEMES as readonly string[]).includes(value);
}

const THEME_SUMMARY: Readonly<Record<PagesTheme, string>> = {
  landing: 'a SaaS landing page: hero, features, pricing with a billing toggle island, FAQ, and an authenticated account page',
  blog: 'a blog: a post list and a post page loaded from a typed array (author email is pii, editor notes are secret)',
  docs: 'a documentation site: sidebar, article, previous/next links and a feedback island',
  dashboard: 'an app dashboard: sidebar shell, stats, charts, tables, filters by date, a command palette, a board, an inbox and settings, built with Tupik UI',
};

/** UI packages beyond `@tupik/ui` and `@tupik/ui-blocks`, all on the UI lockstep range. */
const THEME_UI_PACKAGES: Readonly<Record<PagesTheme, readonly string[]>> = {
  landing: ['@tupik/ui-icons', '@tupik/ui-motion'],
  blog: ['@tupik/ui-icons', '@tupik/ui-motion'],
  docs: ['@tupik/ui-icons', '@tupik/ui-motion'],
  dashboard: ['@tupik/ui-charts', '@tupik/ui-icons', '@tupik/ui-motion'],
};

/** "my-site" -> "My Site": the brand shown in the navbar and footer. */
export function toBrand(name: string): string {
  return name
    .replace(/^@[^/]+\//, '')
    .split(/[-_.~]+/)
    .filter((word) => word !== '')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function json(value: unknown): string {
  return JSON.stringify(value, null, 2) + '\n';
}

function packageJson(name: string, theme: PagesTheme): string {
  return json({
    name,
    version: '0.0.0',
    private: true,
    type: 'module',
    scripts: {
      dev: 'vite',
      build: 'vite build',
      start: 'node --import tsx src/node.ts',
      test: 'vitest run',
      typecheck: 'tsc --noEmit',
    },
    engines: { node: '>=22.12' },
    dependencies: {
      '@tupik/core': TUPIK_RANGE,
      '@tupik/node': TUPIK_RANGE,
      '@tupik/pages': PAGES_RANGE,
      '@tupik/schema': TUPIK_RANGE,
      '@tupik/ui': UI_RANGE,
      '@tupik/ui-blocks': UI_RANGE,
      ...Object.fromEntries(THEME_UI_PACKAGES[theme].map((pkg) => [pkg, UI_RANGE])),
      preact: '^10.27.0',
    },
    devDependencies: {
      // The docs theme has one MDX page; the compiler is a build dependency of the site, not of @tupik/pages.
      ...(theme === 'docs' ? { '@mdx-js/rollup': MDX_RANGE } : {}),
      '@types/node': '^22.0.0',
      tsx: '^4.23.15',
      typescript: '^5.6.0',
      vite: '^8.4.1',
      vitest: '^5.1.2',
    },
  });
}

function tsconfig(): string {
  return json({
    compilerOptions: {
      target: 'ES2022',
      module: 'ESNext',
      moduleResolution: 'Bundler',
      lib: ['ES2023', 'DOM', 'DOM.Iterable'],
      jsx: 'react-jsx',
      jsxImportSource: 'preact',
      types: ['@tupik/pages/virtual', 'vite/client', 'node'],
      strict: true,
      noUncheckedIndexedAccess: true,
      exactOptionalPropertyTypes: true,
      noImplicitOverride: true,
      isolatedModules: true,
      noEmit: true,
      skipLibCheck: true,
    },
    include: ['src', 'test'],
  });
}

function readme(name: string, theme: PagesTheme): string {
  return `# ${name}

A [Tupik Pages](https://tupik.org/docs/pages/) site with the \`${theme}\` theme: ${THEME_SUMMARY[theme]}.
Preact renders on the server, islands hydrate only where a page uses one, and the styles are [Tupik UI](https://tupik.org/ui/).

\`\`\`sh
npm install
npm run dev     # Vite dev server
npm run build   # dist/client + dist/server/server.mjs
npm start       # serve the build on Node.js (PORT, default 3000)
npm test
\`\`\`

## Layout

- \`src/pages\`: every file is a GET route. Each page declares \`access\` (a page without it does not compile); a data page
  also declares \`props\` and a \`load\`, and fields marked \`secret\` in \`props\` never reach the HTML.
- \`src/islands\`: interactive components wrapped in \`island(...)\`; their props are public JSON.
- \`src/components\`, \`src/data\`, \`src/config.ts\`: the layout, the content in typed arrays and the site settings.
- \`src/theme.ts\`: light, dark or the system theme, saved under \`tupik-theme\` (the key \`@tupik/ui\` uses).
- \`src/app.ts\` (the app), \`src/server.ts\` (Vite and Workers entry), \`src/client.ts\` (hydration), \`src/node.ts\` (Node entry).

\`authenticate\` in \`src/site.ts\` is a demo: a \`session=demo\` cookie is "Ana". Replace it with a real session lookup.
`;
}

const GITIGNORE = `node_modules
dist
.wrangler
.dev.vars
.env
*.log
`;

/** Placeholder written in the starter files on disk; each occurrence becomes the brand of the project, escaped as a JSON string body. */
const BRAND_TOKEN = '__TUPIK_BRAND__';

/**
 * The `starters/pages` folder of the package: next to `dist/` when built, two folders above `src/pages-starter` when
 * run from source (tests). Walking up from this module finds it in both.
 */
export function startersDir(from: string = dirname(fileURLToPath(import.meta.url))): string {
  let dir = from;
  for (;;) {
    const candidate = join(dir, 'starters', 'pages');
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) throw new Error('create-tupik: the starters/pages folder is missing from the package');
    dir = parent;
  }
}

/** Name order of the starter walk, so the FileMap comes out deterministic whatever order the directory returns. */
export function compareNames(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Every file under `folder` as a FileMap keyed by `/`-separated path, in sorted order, with each token of `values` filled in. */
export function readStarter(folder: string, values: Readonly<Record<string, string>>): FileMap {
  const tokens = Object.entries(values).map(([token, value]) => [token, JSON.stringify(value).slice(1, -1)] as const);
  const fill = (text: string): string => tokens.reduce((filled, [token, value]) => filled.split(token).join(value), text);
  const files: Record<string, string> = {};
  const walk = (dir: string): void => {
    const entries = readdirSync(dir, { withFileTypes: true }).sort((x, y) => compareNames(x.name, y.name));
    for (const entry of entries) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else files[relative(folder, path).split(sep).join('/')] = fill(readFileSync(path, 'utf8'));
    }
  };
  walk(folder);
  return files;
}

/** Build every file of the Pages starter in memory; writing is the CLI's job. */
export function renderPages(theme: PagesTheme, name: string): FileMap {
  const starters = startersDir();
  const values = { [BRAND_TOKEN]: toBrand(name) };
  return {
    'package.json': packageJson(name, theme),
    'tsconfig.json': tsconfig(),
    'README.md': readme(name, theme),
    '.gitignore': GITIGNORE,
    ...readStarter(join(starters, 'shared'), values),
    ...readStarter(join(starters, theme), values),
  };
}
