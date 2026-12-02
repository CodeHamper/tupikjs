import { agentFiles } from './agent-files.js';

export const TEMPLATES = ['node', 'bun', 'workers'] as const;

export type TemplateName = (typeof TEMPLATES)[number];

/** Relative path -> file contents. */
export type FileMap = Readonly<Record<string, string>>;

export const TUPIK_RANGE = '^1.0.0';

/** Pinned so generated projects are reproducible across days. */
export const COMPATIBILITY_DATE = '2025-11-01';

/** The `tupik` CLI run through a TypeScript-aware runtime, so it can import `src/app.ts`. */
const TUPIK_BIN = 'node_modules/@tupik/openapi/bin/tupik.mjs';

export function isTemplate(value: string): value is TemplateName {
  return (TEMPLATES as readonly string[]).includes(value);
}

interface TemplateSpec {
  readonly adapter: string;
  readonly scripts: Readonly<Record<string, string>>;
  readonly devDependencies: Readonly<Record<string, string>>;
  readonly types: readonly string[];
  /** Runs a `.mjs` bin that imports TypeScript (`src/app.ts`). */
  readonly tsRunner: string;
  /** Name shown in the hello message and the README. */
  readonly runtime: string;
  readonly run: string;
  /** `src/index.ts`: serves the app from `src/app.ts`. */
  readonly entry: string;
}

const SPECS: Readonly<Record<TemplateName, TemplateSpec>> = {
  node: {
    adapter: '@tupik/node',
    scripts: { dev: 'tsx watch src/index.ts', build: 'tsc', start: 'node dist/index.js', typecheck: 'tsc --noEmit' },
    devDependencies: { '@types/node': '^22.0.0', tsx: '^4.19.0', typescript: '^5.6.0' },
    types: ['node'],
    tsRunner: 'tsx',
    runtime: 'Node.js',
    run: 'npm run dev',
    entry: `import { serve } from '@tupik/node';
import { app } from './app.js';

const port = Number(process.env['PORT'] ?? 3000);
const server = serve(app, { port });

server.on('listening', () => {
  console.log('Tupik listening on http://127.0.0.1:' + port);
});
`,
  },
  bun: {
    adapter: '@tupik/bun',
    scripts: { dev: 'bun --watch run src/index.ts', start: 'bun run src/index.ts', typecheck: 'tsc --noEmit' },
    devDependencies: { '@types/bun': 'latest', typescript: '^5.6.0' },
    types: ['bun'],
    tsRunner: 'bun',
    runtime: 'Bun',
    run: 'bun run src/index.ts',
    entry: `import { serveBun } from '@tupik/bun';
import { app } from './app.js';

// serveBun wraps Bun.serve with the app's fetch handler.
const port = Number(process.env['PORT'] ?? 3000);
serveBun(app, { port });

console.log('Tupik listening on http://localhost:' + port);
`,
  },
  workers: {
    adapter: '@tupik/edge',
    scripts: { dev: 'wrangler dev', deploy: 'wrangler deploy', typecheck: 'tsc --noEmit' },
    devDependencies: { '@cloudflare/workers-types': '^4.0.0', tsx: '^4.19.0', typescript: '^5.6.0', wrangler: '^4.0.0' },
    types: ['@cloudflare/workers-types'],
    tsRunner: 'tsx',
    runtime: 'Cloudflare Workers',
    run: 'npm run dev',
    entry: `import { createEdgeWorker } from '@tupik/edge';
import { app } from './app.js';

export default createEdgeWorker(app);
`,
  },
};

/** `src/app.ts`, shared by every template: runtime-free, so `tupik audit` can import it. */
function appSource(spec: TemplateSpec): string {
  return `import { createApp, createModule } from '@tupik/core';

interface User {
  id: string;
}

// The principal type every route sees as \`ctx.principal\`.
declare module '@tupik/core' {
  interface TupikRegister {
    principal: User;
  }
}

// Every route declares who may call it (\`access\`): see AGENTS.md.
const hello = createModule()
  .get('/', { access: 'public', handler: () => ({ message: 'Hello from Tupik on ${spec.runtime}' }) })
  .get('/hello/:name', { access: 'public', handler: (ctx) => ctx.json({ hello: ctx.params.name }) });

const me = createModule('/me').get('/', {
  access: 'authenticated',
  handler: (ctx) => ({ id: ctx.principal.id }),
});

export const app = createApp({
  // Return the signed-in principal (from a session cookie or a verified JWT) or null.
  // While it returns null, routes with access 'authenticated' answer 401.
  authenticate: (): User | null => null,
}).register(hello, me);
`;
}

function json(value: unknown): string {
  return JSON.stringify(value, null, 2) + '\n';
}

function packageJson(name: string, spec: TemplateSpec): string {
  return json({
    name,
    version: '0.0.0',
    private: true,
    type: 'module',
    scripts: {
      ...spec.scripts,
      audit: `${spec.tsRunner} ${TUPIK_BIN} audit src/app.ts`,
      'data-map': `${spec.tsRunner} ${TUPIK_BIN} data-map src/app.ts --out docs/data-map.md`,
    },
    dependencies: { '@tupik/core': TUPIK_RANGE, [spec.adapter]: TUPIK_RANGE },
    devDependencies: { ...spec.devDependencies, '@tupik/openapi': TUPIK_RANGE, '@tupik/testing': TUPIK_RANGE },
  });
}

function tsconfig(spec: TemplateSpec): string {
  return json({
    compilerOptions: {
      target: 'ES2022',
      module: 'NodeNext',
      moduleResolution: 'NodeNext',
      lib: ['ES2023', 'DOM', 'DOM.Iterable'],
      types: spec.types,
      strict: true,
      noUncheckedIndexedAccess: true,
      exactOptionalPropertyTypes: true,
      noImplicitOverride: true,
      skipLibCheck: true,
      outDir: 'dist',
      rootDir: 'src',
    },
    include: ['src'],
  });
}

function readme(name: string, template: TemplateName, spec: TemplateSpec): string {
  const install = template === 'bun' ? 'bun install' : 'npm install';
  return `# ${name}

A [Tupik](https://tupik.pages.dev) app for ${spec.runtime} (template \`${template}\`).

\`\`\`sh
${install}
${spec.run}
\`\`\`

Then open http://localhost:${template === 'workers' ? '8787' : '3000'}/hello/tupik.

Routes live in \`src/app.ts\`, built with \`createModule()\` and mounted with \`createApp().register()\`;
\`src/index.ts\` serves the app on ${spec.runtime}.
Every route declares \`access\` (\`'public'\`, \`'authenticated'\` or a policy); a route without it does not compile.

\`npm run audit\` checks the routes (public routes, personal data, writes without rate limit, ids without an owner rule);
\`npm run data-map\` writes the personal data map to \`docs/data-map.md\`. Rules for coding agents: \`AGENTS.md\`.
`;
}

const GITIGNORE = `node_modules
dist
.wrangler
.dev.vars
.env
*.log
`;

function wrangler(name: string): string {
  return `{
  // Cloudflare Workers configuration: https://developers.cloudflare.com/workers/wrangler/configuration/
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": ${JSON.stringify(name)},
  "main": "src/index.ts",
  "compatibility_date": "${COMPATIBILITY_DATE}"
}
`;
}

/** Build every file of a template in memory; writing is the CLI's job. */
export function renderTemplate(template: TemplateName, name: string): FileMap {
  const spec = SPECS[template];
  const files: Record<string, string> = {
    'package.json': packageJson(name, spec),
    'tsconfig.json': tsconfig(spec),
    'src/app.ts': appSource(spec),
    'src/index.ts': spec.entry,
    'README.md': readme(name, template, spec),
    '.gitignore': GITIGNORE,
    ...agentFiles(name, spec.runtime),
  };
  if (template === 'workers') files['wrangler.jsonc'] = wrangler(name);
  return files;
}
