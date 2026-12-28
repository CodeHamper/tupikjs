import { MIGRATION_GUIDE } from '../agent-files.js';
import { renderPages } from '../pages-starter/index.js';
import type { PagesTheme } from '../pages-starter/index.js';
import type { FileMap } from '../templates.js';
import { hugoPlaybook } from './hugo.js';
import { jekyllPlaybook } from './jekyll.js';
import { nextPlaybook } from './next.js';
import { todo } from './todo.js';

/** Every `--from` value: the framework the new project replaces. */
export const MIGRATION_SOURCES = ['astro', 'hugo', 'jekyll', 'next'] as const;

export type MigrationSource = (typeof MIGRATION_SOURCES)[number];

/** The theme `--from` scaffolds when `--theme` is not given: the one with a content collection, a feed and post pages. */
export const MIGRATION_THEME: PagesTheme = 'blog';

/** The playbook written at the root of the scaffold. */
export const MIGRATION_FILE = 'MIGRATION.md';

export function isMigrationSource(value: string): value is MigrationSource {
  return (MIGRATION_SOURCES as readonly string[]).includes(value);
}

function astroPlaybook(theme: PagesTheme): string {
  return `# Migrating from Astro to Tupik Pages

This project is the Tupik Pages starter (\`${theme}\` theme) with this playbook. It runs as it is: \`npm install\` and
\`npm run dev\` show the starter, and you replace its content and pages with yours, one part at a time.

\`create-tupik\` does not convert \`.astro\` files, and it did not read your Astro project: nothing here was generated
from your code. An \`.astro\` component is rewritten by hand as a Preact component (\`.tsx\`); the tables below say what
each Astro API becomes. Every line that starts with \`TODO(migration)\` is a decision or a piece of work for you;
tick it when it is done and delete this file at the end.

The full guide, with the mapping tables and the reasons, is at ${MIGRATION_GUIDE}

## 0. Before you move anything

${todo('Keep the Astro site deployed until the last step. Work in this project next to it.')}
${todo('Save the old `sitemap.xml` (or a list of every public URL) in this repository as the golden list.')}
${todo('Save the built HTML of one page of each kind (home, a post, a listing, a 404) to compare against.')}
${todo('Decide the trailing slash policy: Astro `trailingSlash` becomes `createPages({ trailingSlash })` in `src/site.ts`.')}

Port **one route family per pull request** (the blog, then the docs, then the landing pages) and check it against
the golden list before the next one.

## 1. Content collections

Astro declares collections in \`src/content.config.ts\` (or \`src/content/config.ts\`). Tupik declares each one where
you want it, with \`defineCollection\` from \`@tupik/pages/content\`; the starter has one in \`src/content\`.

| Astro | Tupik Pages |
| --- | --- |
| \`defineCollection({ loader: glob({ pattern: '**/*.md', base: './src/content/blog' }), schema })\` | \`defineCollection({ schema, files: import.meta.glob('./blog/**/*.md', { eager: true, query: '?raw', import: 'default' }), slug: 'path', base: './blog' })\` |
| \`schema: z.object({ ... })\` from \`astro:content\` | The same object built with \`s.object({ ... })\` from \`@tupik/schema/builders\` (\`s.string\`, \`s.number\`, \`s.enum\`, ...). Zod also works: any Standard Schema does. Undeclared fields are cut; mark private ones \`secret\` with \`classify\` |
| \`getCollection('blog')\` | \`posts.all()\` (synchronous; newest first by \`date\`, else by slug) |
| \`getEntry('blog', id)\` | \`posts.get(slug)\` |
| \`entry.id\` | \`entry.slug\` (the file name, or the path with \`slug: 'path'\`) |
| \`const { Content } = await render(entry)\` | \`entry.html\` (and \`entry.toc\`), inserted with \`dangerouslySetInnerHTML\` |
| \`draft: true\` filtered by hand | Left out by the collection unless \`drafts: true\` |
| JSON/YAML collections (\`file()\`, \`glob\` of \`.json\`) | \`defineData({ schema, files })\` |
| \`reference('authors')\` | A plain string field, checked with \`checkReferences({ name, collection, references })\` |
| remark/rehype plugins, Shiki | The built-in renderer options, or your pipeline in \`render\`; \`defineCollectionAsync\` when it is asynchronous |
| \`.mdx\` pages | \`@mdx-js/rollup\` in \`vite.config.ts\`; the entry exposes \`Content\` |

${todo('Copy the Markdown files into `src/content/<collection>/` and delete the starter content.')}
${todo('Rewrite each collection of `src/content.config.ts` as a `defineCollection` call; copy the schema fields.')}
${todo('Choose the slug: `basename` (default) or `slug: \'path\'` when files in subfolders share a name.')}
${todo('Compare the HTML of a few entries with the saved pages: the built-in Markdown renderer is not remark. Turn on `slugs: \'github\'` to keep heading ids, and list the raw HTML elements your content uses in `html`.')}
${todo('Move JSON/YAML collections to `defineData` and run `checkReferences` next to the collections.')}

## 2. Pages and routes

| Astro | Tupik Pages |
| --- | --- |
| \`src/pages/about.astro\` | \`src/pages/about.tsx\` with \`export default definePage({ access: 'public', component })\` |
| Frontmatter script that loads data | \`load(ctx)\` plus the \`props\` schema its result is cut to |
| \`src/pages/blog/[slug].astro\` | \`src/pages/blog/[slug].tsx\`; the parameter is \`ctx.params.slug\` |
| \`[...path].astro\` | \`[...path].tsx\` |
| \`getStaticPaths()\` returning \`{ params }\` | \`prerender: () => posts.all().map((post) => ({ slug: post.slug }))\` |
| A static page | \`prerender: true\` |
| \`Astro.props\`, \`Astro.params\`, \`Astro.url\` | Component props (from \`load\`), \`ctx.params\`, \`new URL(ctx.req.url)\` |
| \`Astro.redirect('/x')\` | \`return ctx.redirect('/x')\` from \`load\` |
| \`src/pages/404.astro\` | \`src/pages/_404.tsx\` |
| A layout component (\`<Layout>\` with \`<slot />\`) | A Preact component with \`children\`, or \`_layout.tsx\` with \`defineLayout\` for a whole folder |
| \`<head>\` tags in a layout | \`head\` of the page, of the layout or of \`createPages\` (title, description, canonical, meta, JSON-LD) |
| \`redirects\` in \`astro.config\` | \`createPages({ redirects })\` |
| Endpoints (\`src/pages/feed.xml.ts\`) | A route on the app (\`createModule().get(...)\`), listed in \`staticPaths\` to be written by the build |
| \`@astrojs/rss\` | \`rssFeed\` from \`@tupik/pages/feed\` |
| \`@astrojs/sitemap\` | \`createPages({ sitemap: { origin } })\` |
| \`i18n\` in \`astro.config\` | \`createPages({ i18n: { locales, defaultLocale, prefixDefault } })\` and \`localePath\` |
| \`<ClientRouter />\` (view transitions) | \`createPages({ viewTransitions: true })\` |

${todo('List every route of the Astro site (the golden list) and mark the file that will serve each one here.')}
${todo('Rewrite one page family as `.tsx` pages: the markup of the `.astro` template becomes JSX (`class` stays `class` in Preact).')}
${todo('Give every page an `access` rule: `\'public\'` for a site that had no login.')}
${todo('Move each `getStaticPaths` to `prerender`, and check the build writes the same paths as the golden list.')}
${todo('Declare a redirect in `createPages({ redirects })` for every URL that changes.')}

## 3. Components and islands

An \`.astro\` component has no client code unless it says so; a Preact component in a page is the same: it renders
on the server and ships no JavaScript. Only what was a framework component with a \`client:*\` directive is an island.

| Astro | Tupik Pages |
| --- | --- |
| \`Component.astro\` | A Preact function component in \`src/components\` |
| \`<slot />\`, named slots | \`children\`, and props that take JSX |
| \`<style>\` scoped to the component | Classes in your stylesheet (the starter uses Tupik UI), or CSS modules through Vite |
| \`<Counter client:load />\` | \`island('Counter', Counter)\` in \`src/islands/Counter.tsx\` |
| \`client:idle\`, \`client:visible\`, \`client:media="(...)"\` | \`{ hydrate: 'idle' }\`, \`{ hydrate: 'visible' }\`, \`{ hydrate: 'media', media: '(...)' }\` |
| \`client:only="preact"\` | \`{ hydrate: 'only' }\` |
| React components | \`tupikPages({ reactCompat: true })\` renders them through \`preact/compat\` |
| \`<script>\` in a component | A module listed in the page \`head.scripts\`, or an island |

${todo('Rewrite the shared components (header, footer, cards) as Preact components.')}
${todo('Move each `client:*` component to `src/islands` with the matching `hydrate` option. Island props are JSON: pass data, not functions or children.')}
${todo('Vue, Svelte and Solid components have no island here: rewrite them in Preact, or keep that page on Astro.')}

## 4. Middleware and environment

Astro runs \`src/middleware.ts\` (\`defineMiddleware\`) on every request and reads its settings from \`import.meta.env\`.
In Tupik a middleware is attached to a module with \`module.use(...)\`, and the settings are one \`defineEnv\` call that
refuses to start when a value is missing or invalid.

| Astro | Tupik |
| --- | --- |
| \`src/middleware.ts\` with \`defineMiddleware(async (context, next) => ...)\` | A function \`(ctx, next) => ...\` attached with \`module.use(...)\`; it runs before the handlers of that module |
| Sessions, CSRF, rate limits and CORS written by hand | \`session\`, \`csrf\`, \`rateLimit\` and \`cors\` from \`@tupik/middleware\`, with their safe defaults |
| \`import.meta.env.PUBLIC_*\` | Vite \`envPrefix: 'PUBLIC_'\` in \`vite.config.ts\` keeps the names; \`publicEnv(definition, env, keys)\` from \`@tupik/env\` gives the browser only the listed keys |
| Server variables read from \`import.meta.env\` or \`astro:env\` | \`defineEnv({ ... })\` from \`@tupik/env\` with \`string\`, \`number\`, \`boolean\`, \`url\`, \`oneOf\` and \`secret\` fields, checked once at startup |

${todo('Turn each function of `src/middleware.ts` into a `module.use(...)` call on the module it guards, in the same order.')}
${todo('Replace the hand-written session, CSRF, rate limit and CORS code with the `@tupik/middleware` options; keep an Astro setting only where it was safe.')}
${todo('Declare every server variable in one `defineEnv` call and mark the secrets with `secret`, so they never print.')}
${todo('Rename the browser variables to `PUBLIC_*`, set `envPrefix: \'PUBLIC_\'` and pass only the listed keys to `publicEnv`.')}

## 5. Images

| Astro | Tupik Pages |
| --- | --- |
| \`<Image src={import('./hero.png')} />\` from \`astro:assets\` | \`<Image src="/img/hero.png" width height />\` from \`@tupik/pages/image\`, with the file in \`public/\` |
| Sizes inferred from the imported file | \`tupikImages()\` from \`@tupik/pages/images\` (needs \`sharp\`): \`virtual:tupik-pages/images\` has the size of every file in \`public/\` |
| \`widths\`, generated formats | \`tupikImages({ widths, format })\` writes the copies and the \`srcset\`; or a \`loader\` for an image CDN |
| Images in Markdown (\`![alt](./img.png)\`) | Paths under \`public/\`, with \`markdown: { image: ({ src }) => images[src] }\` for \`width\` and \`height\` |
| Remote images | A \`loader\` (\`cloudflareImages\`, \`queryLoader\` or your own) |

${todo('Move the images to `public/` and rewrite relative Markdown image paths (`./cover.png`) to site paths (`/img/cover.png`).')}
${todo('Add `tupikImages()` to `vite.config.ts` (and `sharp` to `devDependencies`) if pages must keep `width`, `height` and `srcset`.')}

## 6. Finish

${todo('Run the golden list against `npm run build && npm start`: every old URL answers 200, or 308 to its new address.')}
${todo('Compare titles, descriptions, canonical links and `hreflang` of the saved pages with the new ones.')}
${todo('Port the deploy: `npm run build` writes `dist/client` (static files) and `dist/server/server.mjs`.')}
${todo('Switch the domain, keep the Astro deploy for a rollback, then remove it and this file.')}
`;
}

const PLAYBOOKS: Readonly<Record<MigrationSource, (theme: PagesTheme) => string>> = {
  astro: astroPlaybook,
  hugo: hugoPlaybook,
  jekyll: jekyllPlaybook,
  next: nextPlaybook,
};
const SOURCE_NAME: Readonly<Record<MigrationSource, string>> = {
  astro: 'Astro',
  hugo: 'Hugo',
  jekyll: 'Jekyll',
  next: 'Next.js',
};

/**
 * Every file of a migration scaffold, in memory: the Pages starter of `theme` as it is, the playbook
 * (`MIGRATION.md`) and a pointer to it at the end of the README. Nothing is read from the project being replaced.
 * `render` is a parameter so the missing-README fallback stays testable; production renders the starter.
 */
export function renderMigration(
  source: MigrationSource,
  theme: PagesTheme,
  name: string,
  render: (theme: PagesTheme, name: string) => FileMap = renderPages,
): FileMap {
  const files = render(theme, name);
  const readme = files['README.md'] ?? '';
  return {
    ...files,
    'README.md': `${readme}\n## Migrating from ${SOURCE_NAME[source]}\n\nThis project was created with \`--from ${source}\`. Follow [${MIGRATION_FILE}](${MIGRATION_FILE}): it maps each ${SOURCE_NAME[source]} API to its Tupik Pages equivalent and lists the work as \`TODO(migration)\` items.\n`,
    [MIGRATION_FILE]: PLAYBOOKS[source](theme),
  };
}
